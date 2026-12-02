// Lecturas de GitHub desde el celular. Las únicas dos rutas son fijas y el token solo viaja en la
// cabecera Authorization a api.github.com (la CSP de index.html tampoco deja conectar a otro lado).
// Igual que equipo.rs del widget: los comentarios del Issue #1 de oficina-datos, una página de 100.

const API = 'https://api.github.com'
const COMENTARIOS = '/repos/quintechlab/oficina-datos/issues/1/comments?per_page=100'
const USUARIO = '/user'

/**
 * Pide una ruta fija. Devuelve `{ status, cabeceras, datos, etag }`; sin red, `status` null. Con
 * `etag`, pide con If-None-Match: un 304 no gasta el límite de GitHub.
 */
async function pedir(ruta, token, etag) {
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }
  if (etag) headers['If-None-Match'] = etag
  let r
  try {
    r = await fetch(API + ruta, { headers, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })
  } catch {
    return { status: null, cabeceras: null, datos: null, etag: null }
  }
  let datos = null
  if (r.status === 200) {
    try { datos = await r.json() } catch { return { status: 502, cabeceras: r.headers, datos: null, etag: null } }
  }
  return { status: r.status, cabeceras: r.headers, datos, etag: r.headers.get('etag') }
}

/** La fuente de datos real: quién es el dueño del token y los comentarios de la presencia. */
export function crearFuenteGithub() {
  return {
    leerYo: token => pedir(USUARIO, token, null),
    leerComentarios: (token, etag) => pedir(COMENTARIOS, token, etag),
  }
}
