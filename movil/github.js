// GitHub desde el celular: el único módulo que hace `fetch`. Las rutas son fijas y el token solo viaja
// en la cabecera Authorization a api.github.com (la CSP de index.html tampoco deja conectar a otro lado).
// Lecturas, como equipo.rs del widget: los comentarios del Issue #1 de oficina-datos, una página de 100.
// Una sola escritura (S8): el comentario de respuesta en el Issue #1 de <login>/avis-privado, donde
// <login> es el dueño del token personal y tiene que tener forma de login de GitHub.

import { loginValido } from './respuesta.js'

const API = 'https://api.github.com'
const COMENTARIOS = '/repos/quintechlab/oficina-datos/issues/1/comments?per_page=100'
const USUARIO = '/user'
/** El buzón de respuestas: el repo privado de la cuenta personal (S3 y S8). */
const BUZON = login => `/repos/${login}/avis-privado/issues/1/comments`

const cabecerasBase = token => ({ Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' })
const COMUNES = { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }

/**
 * Pide una ruta fija. Devuelve `{ status, cabeceras, datos, etag }`; sin red, `status` null. Con
 * `etag`, pide con If-None-Match: un 304 no gasta el límite de GitHub.
 */
async function pedir(ruta, token, etag) {
  const headers = cabecerasBase(token)
  if (etag) headers['If-None-Match'] = etag
  let r
  try {
    r = await fetch(API + ruta, { headers, ...COMUNES })
  } catch {
    return { status: null, cabeceras: null, datos: null, etag: null }
  }
  let datos = null
  if (r.status === 200) {
    try { datos = await r.json() } catch { return { status: 502, cabeceras: r.headers, datos: null, etag: null } }
  }
  return { status: r.status, cabeceras: r.headers, datos, etag: r.headers.get('etag') }
}

/**
 * Deja la respuesta en el buzón: un comentario con `cuerpo`. Devuelve `{ status, cabeceras }` (201 si
 * se creó); sin red, `status` null; con un login que no es de GitHub no pide nada y da 0.
 */
async function responder(token, login, cuerpo) {
  if (!loginValido(login)) return { status: 0, cabeceras: null }
  try {
    const r = await fetch(API + BUZON(login), {
      method: 'POST', headers: { ...cabecerasBase(token), 'Content-Type': 'application/json' }, body: JSON.stringify({ body: cuerpo }), ...COMUNES,
    })
    return { status: r.status, cabeceras: r.headers }
  } catch {
    return { status: null, cabeceras: null }
  }
}

/** La fuente de datos real: quién es el dueño de un token, los comentarios de la presencia y el buzón. */
export function crearFuenteGithub() {
  return {
    leerYo: token => pedir(USUARIO, token, null),
    leerComentarios: (token, etag) => pedir(COMENTARIOS, token, etag),
    responder,
  }
}
