// Responder desde el celular (S8): la elección del usuario, el cuerpo del comentario y los estados del
// envío. Regla del usuario: «el widget nunca decide por él. Solo un clic envía; sin opción por
// defecto, sin tiempo que elija».
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  MARCA_RESPUESTA, MS_SIN_TOMAR, llamadaVacia, cambiarEleccion, bloqueada, cuerpoListo, datosRespuesta, cuerpoComentario,
  estadoEnvio, resultadoEnvio, loginValido, vistaRespuesta, notaConsultas, conEnvio,
} from '../respuesta.js'

const UNA = { pregunta: '¿Dónde mostramos el precio mayorista?', multiple: false, opciones: [{ etiqueta: 'Debajo del precio de lista', descripcion: '' }, { etiqueta: 'Solo con sesión iniciada (Recomendada)', descripcion: '' }] }
const VARIAS = { pregunta: '¿Qué sumamos a la ficha?', multiple: true, opciones: [{ etiqueta: 'Stock', descripcion: '' }, { etiqueta: 'Envío', descripcion: '' }, { etiqueta: 'Bultos', descripcion: '' }] }
const SOLA = { id: 'toolu_01AvisCelular', desde: '2026-12-02T23:28:00.000Z', agente: null, items: [UNA] }
const DOBLE = { id: 'toolu_doble', desde: '2026-12-02T23:28:00.000Z', agente: null, items: [UNA, VARIAS] }
const AHORA = Date.parse('2026-12-02T23:30:00.000Z')
const consulta = (pregunta, indice, extra = {}) => ({ clave: `${pregunta.id}#${indice}`, sesion: 'effad5c8-0678-4b95-9e22-aedd6ad18a6b', pregunta, indice, item: pregunta.items[indice], respondeCelular: true, ...extra })

test('costura con el mod: el cuerpo del comentario es exactamente el acordado', () => {
  const datos = datosRespuesta({
    sesion: 'effad5c8-0678-4b95-9e22-aedd6ad18a6b', pregunta: 'toolu_01AvisCelular', tocadoEn: '2026-12-02T23:30:00.000Z',
    answers: { '¿Dónde mostramos el precio mayorista?': 'Debajo del precio de lista' }, libres: [],
  })
  assert.deepEqual(Object.keys(datos), ['v', 'origen', 'sesion', 'pregunta', 'tocadoEn', 'answers', 'libres'])
  const esperado = '<!-- avis:respuesta -->\n```json\n{\n  "v": 1,\n  "origen": "celular",\n  "sesion": "effad5c8-0678-4b95-9e22-aedd6ad18a6b",\n'
    + '  "pregunta": "toolu_01AvisCelular",\n  "tocadoEn": "2026-12-02T23:30:00.000Z",\n  "answers": {\n'
    + '    "¿Dónde mostramos el precio mayorista?": "Debajo del precio de lista"\n  },\n  "libres": []\n}\n```'
  assert.equal(cuerpoComentario(datos), esperado)
  assert.equal(MARCA_RESPUESTA, '<!-- avis:respuesta -->')
})

test('costura con el mod: elegir la opción en la tarjeta arma el mismo cuerpo (con responder.js del widget)', () => {
  const llamada = cambiarEleccion(llamadaVacia(), SOLA, 0, { tipo: 'opcion', k: 0 })
  const cuerpo = cuerpoListo(SOLA, llamada)
  assert.deepEqual(cuerpo, { answers: { '¿Dónde mostramos el precio mayorista?': 'Debajo del precio de lista' }, libres: [] })
  const datos = datosRespuesta({ sesion: 'effad5c8-0678-4b95-9e22-aedd6ad18a6b', pregunta: SOLA.id, tocadoEn: new Date(AHORA).toISOString(), ...cuerpo })
  assert.match(cuerpoComentario(datos), /^<!-- avis:respuesta -->\n```json\n\{\n {2}"v": 1,\n {2}"origen": "celular",/)
  assert.deepEqual(JSON.parse(cuerpoComentario(datos).split('```json\n')[1].slice(0, -4)), datos)
})

test('libres siempre es un arreglo, y lleva las preguntas respondidas con texto libre', () => {
  assert.deepEqual(datosRespuesta({ sesion: 's', pregunta: 'q', tocadoEn: 't', answers: {} }).libres, [])
  let l = cambiarEleccion(llamadaVacia(), DOBLE, 0, { tipo: 'otra' })
  l = cambiarEleccion(l, DOBLE, 0, { tipo: 'texto', texto: '  Arriba de todo ' })
  l = cambiarEleccion(l, DOBLE, 1, { tipo: 'opcion', k: 2 })
  l = cambiarEleccion(l, DOBLE, 1, { tipo: 'opcion', k: 0 })
  assert.deepEqual(cuerpoListo(DOBLE, l), {
    answers: { '¿Dónde mostramos el precio mayorista?': 'Arriba de todo', '¿Qué sumamos a la ficha?': 'Stock, Bultos' },
    libres: ['¿Dónde mostramos el precio mayorista?'],
  })
})

test('nada viene elegido: sin tocar no hay respuesta, ni siquiera la recomendada', () => {
  const vacia = llamadaVacia()
  assert.equal(cuerpoListo(SOLA, vacia), null)
  const v = vistaRespuesta(consulta(SOLA, 0), vacia, { conToken: true, ahoraMs: AHORA })
  assert.equal(v.eleccion.opcion, null)
  assert.deepEqual(v.eleccion.opciones, [])
  assert.equal(v.eleccion.otra, false)
  assert.equal(v.listo, false)
  // Otra respuesta elegida pero vacía tampoco alcanza
  assert.equal(cuerpoListo(SOLA, cambiarEleccion(vacia, SOLA, 0, { tipo: 'otra' })), null)
  assert.equal(cuerpoListo(SOLA, cambiarEleccion(vacia, SOLA, 0, { tipo: 'texto', texto: '   ' })), null)
})

test('con varias preguntas en la llamada, Enviar se habilita recién cuando están todas respondidas', () => {
  const l1 = cambiarEleccion(llamadaVacia(), DOBLE, 0, { tipo: 'opcion', k: 1 })
  assert.equal(cuerpoListo(DOBLE, l1), null)
  const v = vistaRespuesta(consulta(DOBLE, 1), l1, { conToken: true, ahoraMs: AHORA })
  assert.equal(v.listo, false)
  assert.equal(v.ultima, true)
  assert.equal(v.pista, 'Falta responder la pregunta 2 de 2.')
  assert.equal(vistaRespuesta(consulta(DOBLE, 0), l1, { conToken: true, ahoraMs: AHORA }).ultima, false)
  const l2 = cambiarEleccion(l1, DOBLE, 1, { tipo: 'opcion', k: 1 })
  const v2 = vistaRespuesta(consulta(DOBLE, 1), l2, { conToken: true, ahoraMs: AHORA })
  assert.equal(v2.listo, true)
  assert.equal(v2.pista, 'Se envían las 2 juntas.')
  // Desmarcar la única opción elegida vuelve a dejarla sin responder
  assert.equal(cuerpoListo(DOBLE, cambiarEleccion(l2, DOBLE, 1, { tipo: 'opcion', k: 1 })), null)
})

test('una opción u otra respuesta: elegir una saca la otra', () => {
  let l = cambiarEleccion(llamadaVacia(), DOBLE, 0, { tipo: 'opcion', k: 0 })
  l = cambiarEleccion(l, DOBLE, 0, { tipo: 'otra' })
  assert.deepEqual(l.elecciones[0], { opcion: null, opciones: [], otra: true, texto: '' })
  l = cambiarEleccion(l, DOBLE, 0, { tipo: 'opcion', k: 1 })
  assert.equal(l.elecciones[0].otra, false)
  assert.equal(l.elecciones[0].opcion, 1)
  // En selección múltiple, otra respuesta reemplaza las marcadas y marcar una opción la apaga
  let m = cambiarEleccion(llamadaVacia(), DOBLE, 1, { tipo: 'opcion', k: 0 })
  m = cambiarEleccion(m, DOBLE, 1, { tipo: 'otra' })
  assert.deepEqual(m.elecciones[1].opciones, [])
  assert.equal(m.elecciones[1].otra, true)
  m = cambiarEleccion(m, DOBLE, 1, { tipo: 'opcion', k: 2 })
  assert.deepEqual([m.elecciones[1].otra, m.elecciones[1].opciones], [false, [2]])
  // Una opción que no existe no cambia nada
  assert.equal(cambiarEleccion(m, DOBLE, 1, { tipo: 'opcion', k: 9 }), m)
})

test('mientras se envía o después de enviada, la elección no cambia (y no se puede volver a enviar)', () => {
  const l = cambiarEleccion(llamadaVacia(), SOLA, 0, { tipo: 'opcion', k: 0 })
  const enviando = conEnvio(l, { estado: 'enviando', desde: AHORA })
  assert.equal(bloqueada(enviando), true)
  assert.equal(cambiarEleccion(enviando, SOLA, 0, { tipo: 'opcion', k: 1 }), enviando)
  const enviada = conEnvio(l, { estado: 'enviada', desde: AHORA })
  assert.equal(bloqueada(enviada), true)
  assert.equal(cambiarEleccion(enviada, SOLA, 0, { tipo: 'otra' }), enviada)
  // Con un error se puede corregir y volver a tocar Enviar
  const conError = conEnvio(l, { estado: 'error', desde: AHORA, tipo: 'sinRed', texto: 'x' })
  assert.equal(bloqueada(conError), false)
  assert.equal(cambiarEleccion(conError, SOLA, 0, { tipo: 'opcion', k: 1 }).elecciones[0].opcion, 1)
})

test('estados del envío: enviando, esperando a tu PC y, a los 90 s, todavía no la tomó', () => {
  assert.equal(MS_SIN_TOMAR, 90000)
  assert.equal(estadoEnvio(null, AHORA), null)
  assert.equal(estadoEnvio({ estado: 'enviando', desde: AHORA }, AHORA + 5000), 'enviando')
  assert.equal(estadoEnvio({ estado: 'enviada', desde: AHORA }, AHORA + MS_SIN_TOMAR - 1), 'esperando')
  assert.equal(estadoEnvio({ estado: 'enviada', desde: AHORA }, AHORA + MS_SIN_TOMAR), 'sinTomar')
  assert.equal(estadoEnvio({ estado: 'enviada', desde: AHORA }, AHORA + 8000, 8000), 'sinTomar')
  assert.equal(estadoEnvio({ estado: 'error', desde: AHORA }, AHORA), 'error')
  const l = conEnvio(cambiarEleccion(llamadaVacia(), SOLA, 0, { tipo: 'opcion', k: 0 }), { estado: 'enviada', desde: AHORA })
  assert.equal(vistaRespuesta(consulta(SOLA, 0), l, { conToken: true, ahoraMs: AHORA + 1000 }).texto, 'Enviada · esperando a tu PC')
  assert.equal(vistaRespuesta(consulta(SOLA, 0), l, { conToken: true, ahoraMs: AHORA + MS_SIN_TOMAR }).texto, 'Tu PC todavía no la tomó')
  assert.equal(vistaRespuesta(consulta(SOLA, 0), conEnvio(l, { estado: 'enviando', desde: AHORA }), { conToken: true, ahoraMs: AHORA }).texto, 'Enviando…')
})

test('lo que contesta GitHub al enviar: 201 es enviada; 401, 403, 404 y sin red con texto claro', () => {
  assert.deepEqual(resultadoEnvio(201, null, AHORA), { ok: true })
  const e401 = resultadoEnvio(401, null, AHORA)
  assert.equal(e401.tipo, 'tokenInvalido')
  assert.equal(e401.texto, 'Tu token personal venció o ya no es válido. Cambialo en Ajustes.')
  assert.equal(resultadoEnvio(403, new Map(), AHORA).texto, 'Tu token personal no puede escribir en avis-privado: dale Issues de lectura y escritura.')
  assert.equal(resultadoEnvio(404, null, AHORA).texto, 'No existe tu repo privado avis-privado o su Issue #1, o tu token personal no lo incluye.')
  assert.equal(resultadoEnvio(null, null, AHORA).texto, 'No hay conexión: no se envió. Probá de nuevo.')
  const limite = resultadoEnvio(403, new Map([['x-ratelimit-remaining', '0'], ['x-ratelimit-reset', String(AHORA / 1000 + 600)]]), AHORA)
  assert.equal(limite.tipo, 'limite')
  assert.match(limite.texto, /^GitHub pide esperar\. Probá de nuevo a las \d{2}:\d{2}\.$/)
  assert.equal(resultadoEnvio(422, null, AHORA).texto, 'GitHub no recibió la respuesta (error 422). Probá de nuevo.')
  assert.equal(resultadoEnvio(200, null, AHORA).ok, false, 'crear un comentario contesta 201')
})

test('solo un login de GitHub arma la ruta del buzón', () => {
  for (const ok of ['nicoequintana', 'NCsolucionesdigitales', 'a-b', 'A1']) assert.equal(loginValido(ok), true, ok)
  for (const malo of ['', '-x', 'x-', 'a--b', '../x', 'a/b', 'a b', 'x'.repeat(40), null, 7]) assert.equal(loginValido(malo), false, String(malo))
})

test('la tarjeta: sin respondeCelular queda de solo lectura; sin token personal, explica que hace falta', () => {
  assert.equal(vistaRespuesta(consulta(SOLA, 0, { respondeCelular: false }), llamadaVacia(), { conToken: true, ahoraMs: AHORA }).modo, 'lectura')
  assert.equal(vistaRespuesta(consulta(SOLA, 0), llamadaVacia(), { conToken: false, ahoraMs: AHORA }).modo, 'sinToken')
  assert.equal(vistaRespuesta(consulta(SOLA, 0), llamadaVacia(), { conToken: true, ahoraMs: AHORA }).modo, 'controles')
})

test('la nota de Consultas dice adónde va la respuesta', () => {
  const resp = consulta(SOLA, 0)
  const lect = consulta(SOLA, 0, { respondeCelular: false })
  assert.equal(notaConsultas([lect], true), 'Se abre la app de Claude. Avis solo muestra.')
  assert.equal(notaConsultas([resp], false), 'Se abre la app de Claude. Avis solo muestra.')
  assert.equal(notaConsultas([resp], true), 'Enviar le manda tu respuesta a tu PC por tu repo privado.')
  assert.equal(notaConsultas([resp, lect], true), 'Las que tienen Enviar van a tu PC por tu repo privado; las demás se responden en Claude.')
})
