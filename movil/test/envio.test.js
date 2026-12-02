// Regla del usuario, en el celular: «el widget nunca decide por él. Solo un clic envía; sin opción por
// defecto, sin tiempo que elija». app.js es cableado: se fija leyendo su fuente, como hace el widget con
// main.js (widget/test/responder.test.js). Que nada venga elegido lo fijan respuesta.test.js y vistas.test.js.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

// Con core.autocrlf el checkout puede traer CRLF: se normaliza para buscar los bloques por línea
const fuente = (await readFile(new URL('../app.js', import.meta.url), 'utf8')).replace(/\r\n/g, '\n')
/** El cuerpo de `function nombre(` hasta la llave que la cierra (las funciones de app.js cierran en columna 0). */
function cuerpoDe(nombre) {
  const inicio = fuente.search(new RegExp(`\\n(async )?function ${nombre}\\(`))
  assert.ok(inicio >= 0, `falta ${nombre}()`)
  return { inicio, fin: fuente.indexOf('\n}\n', inicio), texto: fuente.slice(inicio, fuente.indexOf('\n}\n', inicio)) }
}

test('un solo lugar manda la respuesta a GitHub, dentro de enviarRespuesta()', () => {
  const envios = [...fuente.matchAll(/\.responder\(/g)]
  assert.equal(envios.length, 1)
  const def = cuerpoDe('enviarRespuesta')
  assert.ok(envios[0].index > def.inicio && envios[0].index < def.fin, 'responder se llama dentro de enviarRespuesta()')
  // Y antes de mandar, la llamada tiene que estar completa (cuerpoListo) y no bloqueada
  assert.match(def.texto, /R\.bloqueada\(/)
  assert.match(def.texto, /R\.cuerpoListo\(/)
})

test('enviarRespuesta() se llama solo desde el botón «Enviar», por el manejador de clics', () => {
  const llamadas = [...fuente.matchAll(/\benviarRespuesta\(/g)].map(m => m.index).filter(i => !/function $/.test(fuente.slice(i - 9, i)))
  assert.equal(llamadas.length, 1)
  assert.match(fuente.slice(llamadas[0] - 40, llamadas[0] + 40), /'enviar-respuesta': b => enviarRespuesta\(b\)/)
  // ACCIONES se usa solo en alClic: un clic en un botón con data-accion
  const usos = [...fuente.matchAll(/ACCIONES\[/g)].map(m => m.index)
  const clic = cuerpoDe('alClic')
  assert.ok(usos.length === 1 && usos[0] > clic.inicio && usos[0] < clic.fin)
  assert.match(fuente, /document\.addEventListener\('click', alClic\)/)
})

test('elegir, escribir o apretar Enter nunca envían, y ningún temporizador responde', () => {
  for (const nombre of ['alElegir', 'alEscribir', 'alTecla', 'escribirRespuesta']) {
    assert.doesNotMatch(cuerpoDe(nombre).texto, /enviarRespuesta|\.responder\(/, nombre)
  }
  for (const m of fuente.matchAll(/set(Timeout|Interval)\(([^\n]*)/g)) assert.doesNotMatch(m[2], /enviarRespuesta|responder/)
})
