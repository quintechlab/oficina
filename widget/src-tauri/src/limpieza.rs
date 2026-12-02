//! Limpieza de `~/.claude/oficina/sesiones` (mod v0.14).
//!
//! Regla: el archivo de presencia de una sesión vive mientras Claude Code la tenga abierta. Abierta
//! quiere decir registrada en `~/.claude/sessions/<pid>.json` con un proceso vivo que arrancó en
//! `procStart` (`registro_claude` y `registrado_vivo` de terminar.rs: un PID reusado no cuenta).
//!
//! Un archivo se borra cuando su sesión no está abierta y nadie lo escribió hace `MINUTOS_MARGEN`.
//! Así se van las sesiones cerradas (`cerrada: true`) y las que se cortaron sin `session.end`
//! (ventana recargada, proceso muerto, máquina apagada). Una sesión viva reescribe su archivo cada
//! 30 s, así que el margen la protege aunque el registro de Claude Code no la muestre.
//! Si el registro no se puede leer o no reconoce ninguna sesión viva, no se borra nada. Solo se
//! tocan archivos `.json` de esta carpeta.

use std::collections::HashSet;
use std::path::Path;
use std::time::{Duration, SystemTime};

use crate::terminar::{registrado_vivo, registro_claude, Procesos};

/// Un archivo sin escribir hace menos que esto nunca se borra.
pub const MINUTOS_MARGEN: u64 = 10;

/// Cada cuánto corre la limpieza mientras el widget está abierto (también corre al arrancar).
pub const MINUTOS_ENTRE_LIMPIEZAS: u64 = 10;

/// Los id de las sesiones que Claude Code tiene abiertas; None si no se pudo leer su registro.
pub fn sesiones_abiertas(claude: &Path, procesos: &dyn Procesos) -> Option<HashSet<String>> {
    Some(registro_claude(claude)?.into_iter().filter(|r| registrado_vivo(r, procesos)).map(|r| r.sesion).collect())
}

/// Borra los archivos de presencia de las sesiones que ya no están abiertas (ver el encabezado).
/// `oficina`: `~/.claude/oficina/sesiones`; `claude`: `~/.claude/sessions`. Devuelve cuántos borró.
pub fn limpiar_con(oficina: &Path, claude: &Path, ahora: SystemTime, procesos: &dyn Procesos) -> usize {
    // Un registro que no reconoce ninguna sesión viva no prueba que estén cerradas: puede haber
    // cambiado de forma. Esperar a que haya al menos una
    let Some(abiertas) = sesiones_abiertas(claude, procesos).filter(|a| !a.is_empty()) else {
        return 0;
    };
    let Ok(entradas) = std::fs::read_dir(oficina) else {
        return 0;
    };
    let margen = Duration::from_secs(MINUTOS_MARGEN * 60);
    let mut borrados = 0;
    for e in entradas.filter_map(Result::ok) {
        let ruta = e.path();
        if ruta.extension().is_none_or(|x| x != "json") {
            continue;
        }
        let Some(sesion) = ruta.file_stem().map(|s| s.to_string_lossy().into_owned()) else {
            continue;
        };
        if abiertas.contains(&sesion) {
            continue;
        }
        // Sin seguir enlaces: un enlace o una carpeta no son archivos de presencia
        let Ok(meta) = e.metadata() else {
            continue;
        };
        if !meta.is_file() {
            continue;
        }
        let quieto = meta.modified().ok().and_then(|m| ahora.duration_since(m).ok()).is_some_and(|d| d >= margen);
        if quieto && std::fs::remove_file(&ruta).is_ok() {
            borrados += 1;
        }
    }
    borrados
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::terminar::Proceso;
    use std::fs;
    use std::path::PathBuf;

    /// Procesos falsos: los vivos, con su arranque.
    struct Falsos(Vec<(u32, u64)>);
    struct Falso(u64);
    impl Proceso for Falso {
        fn arranque(&self) -> Option<u64> {
            Some(self.0)
        }
        fn nombre(&self) -> Option<String> {
            Some(String::from("claude.exe"))
        }
        fn terminar(&self) -> bool {
            panic!("la limpieza nunca termina procesos")
        }
    }
    impl Procesos for Falsos {
        fn abrir(&self, pid: u32) -> Option<Box<dyn Proceso>> {
            self.0.iter().find(|(p, _)| *p == pid).map(|(_, a)| Box::new(Falso(*a)) as Box<dyn Proceso>)
        }
    }

    struct Carpetas {
        raiz: PathBuf,
        oficina: PathBuf,
        claude: PathBuf,
    }
    impl Drop for Carpetas {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.raiz);
        }
    }
    fn carpetas(nombre: &str) -> Carpetas {
        let raiz = std::env::temp_dir().join(format!("avis-limpieza-{nombre}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&raiz);
        let (oficina, claude) = (raiz.join("sesiones"), raiz.join("sessions"));
        fs::create_dir_all(&oficina).unwrap();
        fs::create_dir_all(&claude).unwrap();
        Carpetas { raiz, oficina, claude }
    }
    fn registrar(c: &Carpetas, pid: u32, sesion: &str, arranque: u64) {
        let v = serde_json::json!({ "pid": pid, "sessionId": sesion, "procStart": arranque.to_string() });
        fs::write(c.claude.join(format!("{pid}.json")), v.to_string()).unwrap();
    }
    fn presencia(c: &Carpetas, archivo: &str, contenido: &str) {
        fs::write(c.oficina.join(archivo), contenido).unwrap();
    }
    fn quedan(c: &Carpetas) -> Vec<String> {
        let mut v: Vec<String> =
            fs::read_dir(&c.oficina).unwrap().filter_map(Result::ok).map(|e| e.file_name().to_string_lossy().into_owned()).collect();
        v.sort();
        v
    }
    /// Un momento en que todos los archivos recién escritos ya pasaron el margen.
    fn despues() -> SystemTime {
        SystemTime::now() + Duration::from_secs((MINUTOS_MARGEN + 1) * 60)
    }

    #[test]
    fn borra_las_sesiones_que_claude_code_ya_no_tiene_abiertas() {
        let c = carpetas("borra");
        registrar(&c, 100, "viva", 7);
        // Registrada, pero el PID lo tiene otro proceso (arrancó en otro momento): se cortó de golpe
        registrar(&c, 200, "pid-reusado", 8);
        presencia(&c, "viva.json", r#"{"sesion":"viva","cerrada":false}"#);
        presencia(&c, "pid-reusado.json", r#"{"sesion":"pid-reusado","cerrada":false}"#);
        presencia(&c, "cortada.json", r#"{"sesion":"cortada","cerrada":false}"#);
        presencia(&c, "cerrada.json", r#"{"sesion":"cerrada","cerrada":true}"#);
        presencia(&c, "rota.json", "{no es json");
        presencia(&c, "otra-cosa.txt", "no es una presencia");
        let n = limpiar_con(&c.oficina, &c.claude, despues(), &Falsos(vec![(100, 7), (200, 999)]));
        assert_eq!(n, 4);
        assert_eq!(quedan(&c), vec!["otra-cosa.txt", "viva.json"]);
    }

    #[test]
    fn no_borra_lo_escrito_hace_menos_del_margen() {
        let c = carpetas("margen");
        presencia(&c, "recien.json", r#"{"sesion":"recien","cerrada":false}"#);
        assert_eq!(limpiar_con(&c.oficina, &c.claude, SystemTime::now(), &Falsos(vec![])), 0);
        assert_eq!(quedan(&c), vec!["recien.json"]);
    }

    #[test]
    fn sin_registro_de_claude_code_no_borra_nada() {
        let c = carpetas("sin-registro");
        presencia(&c, "cortada.json", r#"{"sesion":"cortada","cerrada":false}"#);
        fs::remove_dir_all(&c.claude).unwrap();
        assert_eq!(limpiar_con(&c.oficina, &c.claude, despues(), &Falsos(vec![])), 0);
        assert_eq!(quedan(&c), vec!["cortada.json"]);
    }

    #[test]
    fn sin_ninguna_sesion_viva_en_el_registro_no_borra_nada() {
        // El registro existe pero no reconoce ninguna sesión viva: o no hay ninguna abierta o
        // cambió de forma (otro formato de procStart). En los dos casos no prueba nada
        let c = carpetas("registro-vacio");
        registrar(&c, 100, "a", 7);
        fs::write(c.claude.join("200.json"), r#"{"pid":200,"sessionId":"b","procStart":"otro-formato"}"#).unwrap();
        presencia(&c, "cortada.json", r#"{"sesion":"cortada","cerrada":false}"#);
        assert_eq!(limpiar_con(&c.oficina, &c.claude, despues(), &Falsos(vec![(200, 1)])), 0);
        assert_eq!(quedan(&c), vec!["cortada.json"]);
    }

    #[test]
    fn el_registro_lee_solo_archivos_bien_formados() {
        let c = carpetas("registro");
        registrar(&c, 100, "a", 7);
        // El nombre no coincide con el PID, falta procStart, falta sessionId, no es JSON
        fs::write(c.claude.join("300.json"), r#"{"pid":301,"sessionId":"b","procStart":"1"}"#).unwrap();
        fs::write(c.claude.join("400.json"), r#"{"pid":400,"sessionId":"c"}"#).unwrap();
        fs::write(c.claude.join("500.json"), r#"{"pid":500,"procStart":"1"}"#).unwrap();
        fs::write(c.claude.join("600.json"), "roto").unwrap();
        let abiertas = sesiones_abiertas(&c.claude, &Falsos(vec![(100, 7), (301, 1), (400, 1), (500, 1)])).unwrap();
        assert_eq!(abiertas, HashSet::from([String::from("a")]));
    }
}
