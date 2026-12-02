// Los tokens de GitHub en el celular (docs/diseno/avis-celular-ux.md 7.2 y 15). Un solo lugar que
// guarda, lee y olvida: hoy `localStorage`; la revisión de seguridad (T7) puede cambiarlo acá sin
// tocar el resto. Nunca se loguea un token ni viaja en una URL: solo va a api.github.com (github.js).

// 'horas' es el token personal (S8): lee las horas y escribe las respuestas en avis-privado. La clave
// sigue siendo la de antes para no perder el token ya guardado en el celular.
const CLAVES = { equipo: 'avis.movil.token.equipo', horas: 'avis.movil.token.horas' }

/** El almacén por defecto, o null si el navegador no deja usarlo. */
function almacenPorDefecto() {
  try { return globalThis.localStorage ?? null } catch { return null }
}

/** `{ leer, guardar, olvidar }` sobre un almacén con la forma de `localStorage`. Si falla, no se cae. */
export function crearTokens(almacen = almacenPorDefecto()) {
  return {
    /**
     * El token de `tipo` ('equipo' u 'horas'), o null. Uno guardado que no es fine-grained (de una
     * versión anterior a 7cfe874) da null: nunca sale hacia GitHub y la app vuelve a pedir uno.
     */
    leer(tipo) {
      if (!almacen || !CLAVES[tipo]) return null
      let valor
      try { valor = almacen.getItem(CLAVES[tipo]) || null } catch { return null }
      return valor && !errorFormato(valor) ? valor : null
    },
    /** Guarda el token (sin espacios alrededor); vacío lo borra. Solo uno fine-grained. Devuelve si se pudo. */
    guardar(tipo, valor) {
      if (!almacen || !CLAVES[tipo]) return false
      const limpio = String(valor ?? '').trim()
      if (limpio && errorFormato(limpio)) return false
      try {
        if (limpio) almacen.setItem(CLAVES[tipo], limpio)
        else almacen.removeItem(CLAVES[tipo])
        return true
      } catch { return false }
    },
    /** Olvida los dos. */
    olvidar() {
      if (!almacen) return
      for (const clave of Object.values(CLAVES)) {
        try { almacen.removeItem(clave) } catch { /* nada que hacer */ }
      }
    },
  }
}

/** Los últimos 4 caracteres, para «guardado · termina en 1234» (7.4). */
export const ultimos4 = token => String(token ?? '').slice(-4)

// Solo tokens fine-grained (revisión de seguridad de T2): uno clásico con permiso `repo` da escritura
// en todos los repositorios si se filtra de localStorage. Reemplaza el aviso de 7.2, punto 8.
const PREFIJO_FINO = 'github_pat_'
/** Los clásicos: `ghp_` y los de OAuth o de apps (`gho_`, `ghu_`, `ghs_`, `ghr_`), o 40 hexadecimales (formato viejo). */
const CLASICO = /^(gh[pousr]_|[0-9a-f]{40}$)/i
export const ERROR_CLASICO = 'Este es un token clásico. Creá uno fine-grained (empieza con github_pat_) con los permisos de la ayuda.'
export const ERROR_NO_TOKEN = 'Esto no es un token de GitHub. Creá uno fine-grained (empieza con github_pat_) con los permisos de la ayuda.'

/** null si el token es fine-grained; si no, el error para mostrar debajo del campo. No consulta a GitHub. */
export function errorFormato(token) {
  const limpio = String(token ?? '').trim()
  if (limpio.startsWith(PREFIJO_FINO)) return null
  return CLASICO.test(limpio) ? ERROR_CLASICO : ERROR_NO_TOKEN
}
