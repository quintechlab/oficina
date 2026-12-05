//! La configuración que se ve en el celular (S9 de Avis en el celular): la mascota elegida, su
//! nombre y el del usuario. El widget es el dueño (`preferencias.json`); acá deja una copia en
//! `%USERPROFILE%/.claude/oficina/config.json`, que el mod lee al publicar y pone en la presencia.
//! El widget nunca escribe en GitHub: así el comentario de presencia tiene un solo escritor.

use std::path::{Path, PathBuf};

use serde_json::{json, Value};

use crate::{atomico, preferencias};

/// `%USERPROFILE%/.claude/oficina/config.json`.
pub fn ruta_config() -> Option<PathBuf> {
    let base = std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME"))?;
    Some(PathBuf::from(base).join(".claude").join("oficina").join("config.json"))
}

/// Los ajustes de `preferencias.json` que se copian: si uno de estos cambia, hay que exportar.
pub const AJUSTES_EXPORTADOS: [&str; 3] = ["mascota", "nombreMascota", "nombreUsuario"];

/// Lo que va al archivo: `{ v: 1, mascota, nombreMascota, nombreUsuario }`. `mascota` va solo si el
/// usuario eligió una de las ocho: sin elección no se escribe, así un widget sin configurar en otra PC
/// no pisa la que se eligió en la principal (la presencia guarda una sola por persona). Un nombre vacío
/// es "el de siempre".
pub fn contenido(preferencias: &Path) -> Value {
    let nombres = preferencias::leer_nombres(preferencias);
    let mut v = json!({ "v": 1, "nombreMascota": nombres.mascota, "nombreUsuario": nombres.usuario });
    if let Some(m) = mascota_elegida(preferencias) {
        v["mascota"] = Value::String(m);
    }
    v
}

/// La mascota de `preferencias.json` solo si es una de las ocho (texto exacto); si no hay, `None`.
fn mascota_elegida(preferencias: &Path) -> Option<String> {
    let texto = std::fs::read_to_string(preferencias).ok()?;
    let m = serde_json::from_str::<Value>(&texto).ok()?.get("mascota")?.as_str()?.to_string();
    preferencias::ESPECIES.contains(&m.as_str()).then_some(m)
}

/// Escribe la copia si cambió (atómico). Devuelve si escribió.
pub fn exportar(preferencias: &Path, destino: &Path) -> Result<bool, String> {
    let nuevo = contenido(preferencias);
    let actual = std::fs::read_to_string(destino).ok().and_then(|t| serde_json::from_str::<Value>(&t).ok());
    if actual.as_ref() == Some(&nuevo) {
        return Ok(false);
    }
    if let Some(carpeta) = destino.parent() {
        std::fs::create_dir_all(carpeta).map_err(|e| e.to_string())?;
    }
    let texto = serde_json::to_string_pretty(&nuevo).map_err(|e| e.to_string())?;
    atomico::escribir(destino, texto.as_bytes()).map_err(|e| e.to_string())?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    use std::sync::atomic::{AtomicUsize, Ordering};

    static CONTADOR: AtomicUsize = AtomicUsize::new(0);

    /// Una carpeta propia por test: el contador evita que dos tests en paralelo compartan una.
    fn carpeta() -> PathBuf {
        let n = CONTADOR.fetch_add(1, Ordering::SeqCst);
        let d = std::env::temp_dir().join(format!("avis-config-{}-{n}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn copia_mascota_y_nombres_de_las_preferencias() {
        let d = carpeta();
        let prefs = d.join("preferencias.json");
        fs::write(&prefs, r#"{"mascota":"nimbo","nombreMascota":" Pancho ","nombreUsuario":"Nico","arriba":true}"#).unwrap();
        assert_eq!(contenido(&prefs), json!({ "v": 1, "mascota": "nimbo", "nombreMascota": "Pancho", "nombreUsuario": "Nico" }));
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn sin_eleccion_o_con_basura_no_lleva_mascota_y_los_nombres_quedan_vacios() {
        // Sin mascota elegida no se escribe una: una PC con el widget sin configurar no pisa la elección
        // que publicó otra PC de la misma persona (la presencia guarda una sola)
        let d = carpeta();
        let prefs = d.join("preferencias.json");
        assert_eq!(contenido(&prefs), json!({ "v": 1, "nombreMascota": "", "nombreUsuario": "" }));
        fs::write(&prefs, r#"{"mascota":"dragon","nombreMascota":"a\nb","nombreUsuario":7}"#).unwrap();
        assert_eq!(contenido(&prefs), json!({ "v": 1, "nombreMascota": "", "nombreUsuario": "" }));
        // Elegir el Avi a propósito sí cuenta como elección
        fs::write(&prefs, r#"{"mascota":"avi"}"#).unwrap();
        assert_eq!(contenido(&prefs), json!({ "v": 1, "mascota": "avi", "nombreMascota": "", "nombreUsuario": "" }));
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn exportar_escribe_solo_cuando_cambia() {
        let d = carpeta();
        let prefs = d.join("preferencias.json");
        let destino = d.join("oficina").join("config.json");
        fs::write(&prefs, r#"{"mascota":"ascua","nombreUsuario":"Ana"}"#).unwrap();
        assert_eq!(exportar(&prefs, &destino), Ok(true));
        let leido: Value = serde_json::from_str(&fs::read_to_string(&destino).unwrap()).unwrap();
        assert_eq!(leido, json!({ "v": 1, "mascota": "ascua", "nombreMascota": "", "nombreUsuario": "Ana" }));
        assert_eq!(exportar(&prefs, &destino), Ok(false));
        fs::write(&prefs, r#"{"mascota":"lumen","nombreUsuario":"Ana"}"#).unwrap();
        assert_eq!(exportar(&prefs, &destino), Ok(true));
        assert!(fs::read_to_string(&destino).unwrap().contains("\"lumen\""));
        fs::remove_dir_all(d).unwrap();
    }
}
