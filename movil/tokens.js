// Los tokens de GitHub en el celular (docs/diseno/avis-celular-ux.md 7.2 y 15). Un solo lugar que
// guarda, lee y olvida: hoy `localStorage`; la revisión de seguridad (T7) puede cambiarlo acá sin
// tocar el resto. Nunca se loguea un token ni viaja en una URL: solo va a api.github.com (github.js).

const CLAVES = { equipo: 'avis.movil.token.equipo', horas: 'avis.movil.token.horas' }

/** El almacén por defecto, o null si el navegador no deja usarlo. */
function almacenPorDefecto() {
  try { return globalThis.localStorage ?? null } catch { return null }
}

/** `{ leer, guardar, olvidar }` sobre un almacén con la forma de `localStorage`. Si falla, no se cae. */
export function crearTokens(almacen = almacenPorDefecto()) {
  return {
    /** El token de `tipo` ('equipo' u 'horas'), o null. */
    leer(tipo) {
      if (!almacen || !CLAVES[tipo]) return null
      try { return almacen.getItem(CLAVES[tipo]) || null } catch { return null }
    },
    /** Guarda el token (sin espacios alrededor); vacío lo borra. Devuelve si se pudo. */
    guardar(tipo, valor) {
      if (!almacen || !CLAVES[tipo]) return false
      const limpio = String(valor ?? '').trim()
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

/** ¿Parece un token clásico? Aviso, no error (7.2, punto 8). */
export const pareceClasico = token => !!token && !String(token).startsWith('github_pat_')
