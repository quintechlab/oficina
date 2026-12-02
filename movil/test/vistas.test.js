import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filasSesiones, consultas } from '../presencia.js'
import { filaSesion, tarjetaConsulta, detalleSesion } from '../vistas.js'

const AHORA = Date.parse('2026-12-02T19:10:00Z')
const hace = min => new Date(AHORA - min * 60000).toISOString()
const ses = (sesion, extra = {}) => ({ sesion, repo: 'quintechlab/oficina', rama: 'main', tarea: null, inicio: hace(110), actualizado: hace(1), actividad: 'pensando', ...extra })
const preg = (id, items, extra = {}) => ({ id, desde: hace(2), agente: null, items, ...extra })
const item = (pregunta, opciones, multiple = false) => ({ pregunta, multiple, opciones: opciones.map(etiqueta => ({ etiqueta, descripcion: 'detalle largo' })) })

test('tarjetaConsulta: las opciones no son controles y el único control es «Responder en Claude»', () => {
  const s = ses('a', { remoto: 'session_01Abc', preguntas: [preg('q', [item('¿Dónde va el precio?', ['Abajo (Recomendada)', 'Arriba'])])] })
  const [c] = consultas([s], AHORA)
  const html = tarjetaConsulta(c)
  const ol = /<ol[^>]*>([\s\S]*?)<\/ol>/.exec(html)[1]
  assert.doesNotMatch(ol, /<(button|input|a|select|label)\b|tabindex|role="(button|checkbox|radio)"/)
  assert.match(ol, /Abajo/)
  assert.match(ol, />Recomendada</)
  assert.doesNotMatch(html, /detalle largo/) // las descripciones no se muestran
  const enlaces = html.match(/<a\b[^>]*>/g)
  assert.equal(enlaces.length, 1)
  assert.match(enlaces[0], /href="https:\/\/claude\.ai\/code\/session_01Abc"/)
  assert.match(enlaces[0], /rel="noopener noreferrer"/)
  assert.match(html, /Responder en Claude/)
  assert.doesNotMatch(html, /Abrí la app de Claude/)
  assert.match(html, /aria-labelledby="(c-[^"]+)"[\s\S]*id="\1"/)
})

test('tarjetaConsulta: sin Remote Control lleva a la lista de sesiones y suma la nota', () => {
  const [c] = consultas([ses('a', { preguntas: [preg('q', [item('¿Sí?', ['Sí', 'No'], true)])] })], AHORA)
  const html = tarjetaConsulta(c)
  assert.match(html, /href="https:\/\/claude\.ai\/code"/)
  assert.match(html, /Abrí la app de Claude: la sesión te espera ahí\./)
  assert.match(html, /Se pueden elegir varias/)
})

test('tarjetaConsulta escapa lo que viene de la sesión', () => {
  const [c] = consultas([ses('a', { rama: '<b>x</b>', preguntas: [preg('q', [item('<img src=x onerror=alert(1)>', ['<script>alert(1)</script>'])])] })], AHORA)
  const html = tarjetaConsulta(c)
  assert.doesNotMatch(html, /<img src=x|<script>|<b>x<\/b>/)
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/)
})

test('filaSesion: enlace al detalle de su pestaña, con su nombre accesible y el borde de pregunta', () => {
  const [propia] = filasSesiones([ses('a b', { preguntas: [preg('q', [item('¿?', ['x'])])] })], AHORA)
  const html = filaSesion(propia, { pestana: 'sesiones', indice: 0 })
  assert.match(html, /^<a class="ses espera" href="#\/sesiones\/a%20b"/)
  assert.match(html, /aria-label="oficina, ahora · te hace una pregunta, lleva 1 h 50 min"/)
  const [ajena] = filasSesiones([ses('b1')], AHORA)
  assert.match(filaSesion(ajena, { pestana: 'equipo', indice: 0 }), /^<a class="ses" href="#\/equipo\/b1"/)
})

test('detalleSesion: la fila «Preguntas» y el enlace a Consultas solo en tus sesiones', () => {
  const s = ses('a', { tarea: 71, preguntas: [preg('q', [item('¿Uno?', ['x']), item('¿Dos?', ['y'])])], procesos: [{ id: 'p', descripcion: 'npm run dev', desde: hace(38) }] })
  const propia = detalleSesion(s, { propia: true, pestana: 'sesiones', ahoraMs: AHORA })
  assert.match(propia, /href="#\/consultas"/)
  assert.match(propia, /2 preguntas esperan/)
  assert.match(propia, /‹ Tus sesiones|Tus sesiones<\/a>/)
  assert.match(propia, /<h1[^>]*tabindex="-1"[^>]*>oficina<\/h1>/)
  assert.match(propia, /En segundo plano · 1/)
  assert.match(propia, /npm run dev/)
  const ajena = detalleSesion(s, { propia: false, pestana: 'equipo', ahoraMs: AHORA })
  assert.doesNotMatch(ajena, /href="#\/consultas"|preguntas esperan|Responder en Claude|claude\.ai/)
  assert.match(ajena, /Equipo<\/a>/)
})
