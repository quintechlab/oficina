import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clasificar, haceTexto, lineaEstado, avisoLectura, errorToken, proximaLectura, leerRuta, abrirEnConsultas, CADA_MS } from '../lectura.js'

const AHORA = Date.parse('2026-12-02T19:10:00Z') // 16:10 en Argentina
const cab = obj => new Map(Object.entries(obj))

test('clasificar: lo que dice cada respuesta de GitHub', () => {
  assert.deepEqual(clasificar(200, cab({}), AHORA), { tipo: 'ok' })
  assert.deepEqual(clasificar(304, cab({}), AHORA), { tipo: 'sinCambios' })
  assert.deepEqual(clasificar(401, cab({}), AHORA), { tipo: 'tokenInvalido' })
  assert.deepEqual(clasificar(404, cab({}), AHORA), { tipo: 'sinAcceso' })
  assert.deepEqual(clasificar(403, cab({ 'x-ratelimit-remaining': '4999' }), AHORA), { tipo: 'sinAcceso' })
  assert.deepEqual(clasificar(500, cab({}), AHORA), { tipo: 'error' })
  assert.deepEqual(clasificar(null, null, AHORA), { tipo: 'sinRed' })
})

test('clasificar: el límite de GitHub, con la hora en que vuelve a dejar', () => {
  const reinicio = Math.floor((AHORA + 30 * 60000) / 1000)
  assert.deepEqual(clasificar(403, cab({ 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(reinicio) }), AHORA), { tipo: 'limite', hasta: reinicio * 1000 })
  assert.deepEqual(clasificar(429, cab({ 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(reinicio) }), AHORA), { tipo: 'limite', hasta: reinicio * 1000 })
  // Límite secundario: retry-after en segundos manda
  assert.deepEqual(clasificar(403, cab({ 'retry-after': '90' }), AHORA), { tipo: 'limite', hasta: AHORA + 90000 })
  // 429 sin pistas: al menos un minuto
  assert.deepEqual(clasificar(429, cab({}), AHORA), { tipo: 'limite', hasta: AHORA + 60000 })
})

test('haceTexto: segundos hasta el minuto, después el tiempo de la PC', () => {
  assert.equal(haceTexto(AHORA - 20000, AHORA), 'hace 20 s')
  assert.equal(haceTexto(AHORA - 500, AHORA), 'hace 0 s')
  assert.equal(haceTexto(AHORA - 60000, AHORA), 'hace 1 min')
  assert.equal(haceTexto(AHORA - 65 * 60000, AHORA), 'hace 1 h 5 min')
})

test('lineaEstado: al día con la última lectura buena, o sin conexión con los datos de entonces', () => {
  assert.deepEqual(lineaEstado({ ultimaBuena: AHORA - 20000, conError: false }, AHORA), { texto: 'al día · hace 20 s', color: 'var(--verde)' })
  assert.deepEqual(lineaEstado({ ultimaBuena: AHORA - 120000, conError: true }, AHORA), { texto: 'sin conexión · datos de hace 2 min', color: 'var(--rojo)' })
})

test('avisoLectura: la tarjeta de arriba de la lista', () => {
  assert.equal(avisoLectura({ tipo: 'sinRed' }), 'Sin conexión. Se ven los últimos datos; vuelvo a probar solo.')
  assert.equal(avisoLectura({ tipo: 'error' }), 'Sin conexión. Se ven los últimos datos; vuelvo a probar solo.')
  assert.equal(avisoLectura({ tipo: 'limite', hasta: AHORA + 30 * 60000 }), 'GitHub pide esperar. Vuelvo a probar a las 16:40.')
  assert.equal(avisoLectura({ tipo: 'ok' }), null)
})

test('errorToken: el error debajo del campo al probar un token', () => {
  assert.equal(errorToken({ tipo: 'tokenInvalido' }, 'equipo'), 'Este token no es válido o venció.')
  assert.equal(errorToken({ tipo: 'sinAcceso' }, 'equipo'), 'Este token no ve oficina-datos. Dale acceso de lectura a sus Issues.')
  assert.equal(errorToken({ tipo: 'sinAcceso' }, 'horas'), 'Tu token personal no ve tu repo privado avis-privado.')
  assert.equal(errorToken({ tipo: 'sinRed' }, 'equipo'), 'No hay conexión. Probá de nuevo.')
  assert.equal(errorToken({ tipo: 'error' }, 'horas'), 'No hay conexión. Probá de nuevo.')
  assert.equal(errorToken({ tipo: 'limite', hasta: AHORA + 60000 }, 'equipo'), 'GitHub pide esperar. Vuelvo a probar a las 16:11.')
  assert.equal(errorToken({ tipo: 'ok' }, 'equipo'), null)
})

test('proximaLectura: cada 30 s; con el límite, a la hora del reinicio', () => {
  assert.equal(CADA_MS, 30000)
  assert.equal(proximaLectura({ tipo: 'ok' }, AHORA), 30000)
  assert.equal(proximaLectura({ tipo: 'sinRed' }, AHORA), 30000)
  assert.equal(proximaLectura({ tipo: 'limite', hasta: AHORA + 600000 }, AHORA), 601000)
  assert.equal(proximaLectura({ tipo: 'limite', hasta: AHORA - 5000 }, AHORA), 30000)
})

test('leerRuta: pestañas, detalles, ajustes y configurar', () => {
  assert.equal(leerRuta(''), null)
  assert.equal(leerRuta('#'), null)
  assert.deepEqual(leerRuta('#/sesiones'), { pestana: 'sesiones', pantalla: 'sesiones', detalle: null })
  assert.deepEqual(leerRuta('#/sesiones/abc-123'), { pestana: 'sesiones', pantalla: 'detalle', detalle: 'abc-123' })
  assert.deepEqual(leerRuta('#/equipo/xyz'), { pestana: 'equipo', pantalla: 'detalle', detalle: 'xyz' })
  assert.deepEqual(leerRuta('#/ajustes'), { pestana: 'sesiones', pantalla: 'ajustes', detalle: null })
  assert.deepEqual(leerRuta('#/consultas'), { pestana: 'consultas', pantalla: 'consultas', detalle: null })
  assert.deepEqual(leerRuta('#/horas'), { pestana: 'horas', pantalla: 'horas', detalle: null })
  assert.deepEqual(leerRuta('#/configurar'), { pestana: null, pantalla: 'configurar', detalle: null })
  assert.deepEqual(leerRuta('#/cualquiera'), { pestana: 'sesiones', pantalla: 'sesiones', detalle: null })
  assert.deepEqual(leerRuta('#/sesiones/a%20b'), { pestana: 'sesiones', pantalla: 'detalle', detalle: 'a b' })
})

test('abrirEnConsultas: solo al volver de lejos, con preguntas y sin un enlace directo', () => {
  assert.equal(abrirEnConsultas({ deLejos: true, enlaceDirecto: false, cuenta: 2 }), true)
  assert.equal(abrirEnConsultas({ deLejos: true, enlaceDirecto: false, cuenta: 0 }), false)
  assert.equal(abrirEnConsultas({ deLejos: false, enlaceDirecto: false, cuenta: 2 }), false)
  assert.equal(abrirEnConsultas({ deLejos: true, enlaceDirecto: true, cuenta: 2 }), false)
})
