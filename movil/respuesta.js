// Responder desde el celular (S8 de odd/tasks/avis-celular.md): lo que el usuario eligió en una tarjeta
// de Consultas, el comentario que va al buzón (Issue #1 de <login>/avis-privado) y los estados del
// envío. Puro, sin DOM. La respuesta se arma con responder.js del widget, sin duplicar su lógica.
// Regla del usuario: Avis nunca decide por él. Nada viene elegido (ni la recomendada), no hay tiempo
// que elija y solo el botón «Enviar» manda; acá no hay nada que envíe.

import { armarRespuesta, cuerpoRespuesta, siguienteSinResponder } from '../widget/src/responder.js'
import { horaArgentina } from '../widget/src/fechas.js'
import { clasificar } from './lectura.js'

/** La marca del comentario de respuesta; el mod v0.16 solo toma los comentarios que la traen. */
export const MARCA_RESPUESTA = '<!-- avis:respuesta -->'
/** Enviada hace 90 s y la pregunta sigue en la presencia: la PC todavía no la tomó. */
export const MS_SIN_TOMAR = 90000

/** Un login de GitHub (letras, números y guiones sueltos, hasta 39): solo así se arma la ruta del buzón. */
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/
export const loginValido = login => typeof login === 'string' && LOGIN.test(login)

/** Lo elegido en un ítem: nada al principio. */
export const eleccionVacia = () => ({ opcion: null, opciones: [], otra: false, texto: '' })

/**
 * El estado de una llamada (una pregunta de AskUserQuestion, con uno o varios ítems): `elecciones`
 * por índice de ítem y el `envio` (null, o `{ estado: 'enviando'|'enviada'|'error', desde, tipo, texto }`).
 */
export const llamadaVacia = () => ({ elecciones: {}, envio: null })

/** Mientras se envía, o ya enviada, la elección queda fija: no se cambia ni se vuelve a enviar. */
export const bloqueada = llamada => ['enviando', 'enviada'].includes(llamada?.envio?.estado)

/** La llamada con otro estado de envío. */
export const conEnvio = (llamada, envio) => ({ ...llamada, envio })

/**
 * Lo que hizo el usuario en el ítem `indice` de `pregunta`: `{ tipo: 'opcion', k }` (elige o, en
 * selección múltiple, marca y desmarca), `{ tipo: 'otra' }` (Otra respuesta) o `{ tipo: 'texto', texto }`.
 * Una opción y otra respuesta se excluyen. Devuelve la misma llamada si no cambia nada.
 */
export function cambiarEleccion(llamada, pregunta, indice, accion) {
  const item = pregunta?.items?.[indice]
  if (!item || bloqueada(llamada)) return llamada
  const e = llamada.elecciones[indice] ?? eleccionVacia()
  let nueva
  if (accion?.tipo === 'opcion') {
    const k = accion.k
    if (!Number.isInteger(k) || !item.opciones?.[k]) return llamada
    if (item.multiple) {
      const marcadas = new Set(e.opciones)
      if (marcadas.has(k)) marcadas.delete(k)
      else marcadas.add(k)
      nueva = { ...e, opcion: null, opciones: [...marcadas].sort((a, b) => a - b), otra: false }
    } else {
      nueva = { ...e, opcion: k, opciones: [], otra: false }
    }
  } else if (accion?.tipo === 'otra') {
    const otra = item.multiple ? !e.otra : true
    nueva = { ...e, opcion: null, opciones: otra ? [] : e.opciones, otra }
  } else if (accion?.tipo === 'texto' && typeof accion.texto === 'string') {
    nueva = { ...e, opcion: null, opciones: [], otra: true, texto: accion.texto }
  } else {
    return llamada
  }
  return { ...llamada, elecciones: { ...llamada.elecciones, [indice]: nueva } }
}

/** Lo elegido en la forma de `armarRespuesta` del widget, o null si todavía no hay nada. */
function eleccionDe(e, item) {
  if (!e) return null
  if (e.otra) return { texto: e.texto }
  if (item.multiple) return e.opciones.length ? { opciones: e.opciones } : null
  return Number.isInteger(e.opcion) ? { opcion: e.opcion } : null
}

/** El borrador del widget (`{ [texto de la pregunta]: { valor, libre } }`) con los ítems respondidos. */
function borradorDe(pregunta, llamada) {
  const borrador = {}
  ;(pregunta.items ?? []).forEach((item, i) => {
    const r = armarRespuesta(item, eleccionDe(llamada.elecciones[i], item))
    if (r) borrador[item.pregunta] = r
  })
  return borrador
}

/** `{ answers, libres }` cuando todos los ítems de la llamada tienen respuesta; si falta alguno, null. */
export function cuerpoListo(pregunta, llamada) {
  return cuerpoRespuesta(pregunta, borradorDe(pregunta, llamada))
}

/** Los datos del comentario, en el orden acordado con el mod. `libres` siempre es un arreglo. */
export function datosRespuesta({ sesion, pregunta, tocadoEn, answers, libres }) {
  return { v: 1, origen: 'celular', sesion, pregunta, tocadoEn, answers, libres: Array.isArray(libres) ? [...libres] : [] }
}

/** El cuerpo exacto del comentario del buzón. */
export function cuerpoComentario(datos) {
  return `${MARCA_RESPUESTA}\n\`\`\`json\n${JSON.stringify(datos, null, 2)}\n\`\`\``
}

/** En qué anda el envío: null (nada enviado), 'enviando', 'esperando' (a la PC), 'sinTomar' o 'error'. */
export function estadoEnvio(envio, ahoraMs, sinTomarMs = MS_SIN_TOMAR) {
  if (!envio) return null
  if (envio.estado === 'enviando') return 'enviando'
  if (envio.estado === 'error') return 'error'
  return ahoraMs - envio.desde >= sinTomarMs ? 'sinTomar' : 'esperando'
}

const TEXTO_ENVIO = { enviando: 'Enviando…', esperando: 'Enviada · esperando a tu PC', sinTomar: 'Tu PC todavía no la tomó' }

/** Lo que contestó GitHub al crear el comentario (201), o el error con un texto que dice qué hacer. */
export function resultadoEnvio(status, cabeceras, ahoraMs) {
  if (status === 201) return { ok: true }
  const r = clasificar(status, cabeceras, ahoraMs)
  const error = (tipo, texto) => ({ ok: false, tipo, texto })
  if (r.tipo === 'sinRed') return error('sinRed', 'No hay conexión: no se envió. Probá de nuevo.')
  if (r.tipo === 'tokenInvalido') return error('tokenInvalido', 'Tu token personal venció o ya no es válido. Cambialo en Ajustes.')
  if (r.tipo === 'limite') return error('limite', `GitHub pide esperar. Probá de nuevo a las ${horaArgentina(r.hasta)}.`)
  if (status === 403) return error('sinPermiso', 'Tu token personal no puede escribir en avis-privado: dale Issues de lectura y escritura.')
  if (status === 404) return error('noExiste', 'No existe tu repo privado avis-privado o su Issue #1, o tu token personal no lo incluye.')
  return error('error', `GitHub no recibió la respuesta (error ${status}). Probá de nuevo.`)
}

/**
 * Cómo se dibuja la tarjeta de la consulta `c` (de `consultas` de presencia.js): 'lectura' (la sesión
 * no toma respuestas del celular), 'sinToken' (falta el token personal) o 'controles', con lo elegido,
 * si es el último ítem de su llamada (lleva «Enviar»), si está lista y los textos del pie.
 */
export function vistaRespuesta(c, llamada, { conToken, ahoraMs, sinTomarMs = MS_SIN_TOMAR }) {
  if (!c.respondeCelular) return { modo: 'lectura' }
  if (!conToken) return { modo: 'sinToken' }
  const l = llamada ?? llamadaVacia()
  const total = c.pregunta.items?.length ?? 1
  const listo = cuerpoListo(c.pregunta, l) !== null
  const envio = estadoEnvio(l.envio, ahoraMs, sinTomarMs)
  let pista = ''
  if (!listo) {
    const eleccion = l.elecciones[c.indice]
    if (total > 1) pista = `Falta responder la pregunta ${siguienteSinResponder(c.pregunta, borradorDe(c.pregunta, l)) + 1} de ${total}.`
    else if (eleccion?.otra) pista = 'Escribí tu respuesta.'
    else pista = c.item.multiple ? 'Elegí una o varias opciones, o escribí otra respuesta.' : 'Elegí una opción o escribí otra respuesta.'
  } else if (total > 1) {
    pista = `Se envían las ${total} juntas.`
  }
  return {
    modo: 'controles',
    eleccion: l.elecciones[c.indice] ?? eleccionVacia(),
    bloqueada: bloqueada(l),
    ultima: c.indice === total - 1,
    total,
    listo,
    pista,
    envio,
    texto: envio === 'error' ? (l.envio.texto ?? '') : (TEXTO_ENVIO[envio] ?? ''),
    error: envio === 'error' ? (l.envio.tipo ?? 'error') : null,
  }
}

/** La nota al pie de Consultas (5.2), según adónde va cada respuesta. */
export function notaConsultas(lista, conToken) {
  const conEnviar = conToken ? lista.filter(c => c.respondeCelular).length : 0
  if (!conEnviar) return 'Se abre la app de Claude. Avis solo muestra.'
  if (conEnviar === lista.length) return 'Enviar le manda tu respuesta a tu PC por tu repo privado.'
  return 'Las que tienen Enviar van a tu PC por tu repo privado; las demás se responden en Claude.'
}
