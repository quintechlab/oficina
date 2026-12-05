import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filasSesiones, consultas } from '../presencia.js'
import { filaSesion, tarjetaConsulta, detalleSesion, caraAjustes } from '../vistas.js'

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

// ---- S8: responder desde el celular en las sesiones que lo aceptan (respondeCelular)
import { llamadaVacia, cambiarEleccion, conEnvio, vistaRespuesta, MS_SIN_TOMAR } from '../respuesta.js'

const DOS = [item('¿Dónde va el precio?', ['Abajo (Recomendada)', 'Arriba']), item('¿Qué sumamos?', ['Stock', 'Envío'], true)]
const sesionResp = (items = DOS, extra = {}) => ses('a', { respondeCelular: true, remoto: 'session_01Abc', preguntas: [preg('q"1', items)], ...extra })
const tarjeta = (c, llamada, { conToken = true, ahoraMs = AHORA } = {}) => tarjetaConsulta(c, 0, vistaRespuesta(c, llamada, { conToken, ahoraMs }))

test('responder: nada viene elegido; opciones como controles, «Otra respuesta» y «Enviar» deshabilitado', () => {
  const [, c] = consultas([sesionResp([DOS[1], DOS[0]])], AHORA)
  const html = tarjeta(c, llamadaVacia())
  assert.equal((html.match(/type="radio"/g) ?? []).length, 3, 'dos opciones y otra respuesta')
  assert.doesNotMatch(html, /\bchecked\b/)
  assert.match(html, /Otra respuesta/)
  assert.match(html, />Recomendada</)
  assert.doesNotMatch(html, /detalle largo/)
  assert.match(html, /<button type="button" id="c-q_1_1-enviar" class="cta resp-enviar" data-accion="enviar-respuesta" data-pregunta="q&quot;1"[^>]*aria-disabled="true"[^>]*>Enviar<\/button>/)
  assert.match(html, /Falta responder la pregunta 1 de 2\./)
  assert.doesNotMatch(html, /type="text"/, 'el campo de texto aparece al elegir otra respuesta')
  assert.doesNotMatch(html, /claude\.ai/, 'con controles, el camino es Enviar')
  assert.match(html, /<legend class="preg" id="(c-[^"]+)">¿Dónde va el precio\?<\/legend>/)
  assert.match(html, /aria-labelledby="(c-[^"]+)"[\s\S]*id="\1"/)
})

test('responder: selección múltiple con casillas; lo elegido queda marcado y habilita Enviar', () => {
  const [c] = consultas([sesionResp([DOS[1]])], AHORA)
  assert.equal((tarjeta(c, llamadaVacia()).match(/type="checkbox"/g) ?? []).length, 3)
  assert.match(tarjeta(c, llamadaVacia()), /Se pueden elegir varias/)
  const l = cambiarEleccion(llamadaVacia(), c.pregunta, 0, { tipo: 'opcion', k: 1 })
  const html = tarjeta(c, l)
  assert.equal((html.match(/\bchecked\b/g) ?? []).length, 1)
  assert.match(html, /data-op="1"[^>]*checked/)
  assert.match(html, /class="cta resp-enviar"[^>]*aria-disabled="false"/)
})

test('responder: con varias preguntas, Enviar va en la última y se habilita con todas respondidas', () => {
  const [c0, c1] = consultas([sesionResp()], AHORA)
  const l1 = cambiarEleccion(llamadaVacia(), c0.pregunta, 0, { tipo: 'opcion', k: 0 })
  const primera = tarjeta(c0, l1)
  assert.doesNotMatch(primera, /enviar-respuesta/)
  assert.match(primera, /Se envía con la pregunta 2 de 2\./)
  assert.match(primera, /data-op="0"[^>]*checked/)
  assert.match(tarjeta(c1, l1), /aria-disabled="true"[^>]*>Enviar</)
  const l2 = cambiarEleccion(l1, c1.pregunta, 1, { tipo: 'opcion', k: 0 })
  assert.match(tarjeta(c1, l2), /aria-disabled="false"[^>]*>Enviar</)
  assert.match(tarjeta(c1, l2), /Se envían las 2 juntas\./)
})

test('responder: otra respuesta muestra el campo con su rótulo y lo escrito, escapado', () => {
  const [c] = consultas([sesionResp([DOS[0]])], AHORA)
  const l = cambiarEleccion(llamadaVacia(), c.pregunta, 0, { tipo: 'texto', texto: 'Al lado "grande" <b>' })
  const html = tarjeta(c, l)
  assert.match(html, /<label class="campo-r mono" for="(c-[^"]+-t)">Tu respuesta<\/label><input type="text" id="\1"/)
  assert.match(html, /value="Al lado &quot;grande&quot; &lt;b&gt;"/)
  assert.match(html, /data-op="otra"[^>]*checked/)
  assert.match(html, /enterkeyhint="done"/)
})

test('responder: enviando, enviada, sin tomar y con error', () => {
  const [c] = consultas([sesionResp([DOS[0]])], AHORA)
  const l = cambiarEleccion(llamadaVacia(), c.pregunta, 0, { tipo: 'opcion', k: 1 })
  const enviando = tarjeta(c, conEnvio(l, { estado: 'enviando', desde: AHORA }))
  assert.match(enviando, /<fieldset class="resp-g" disabled>/)
  assert.match(enviando, /aria-disabled="true"[^>]*><i class="girando" aria-hidden="true"><\/i>Enviando…<\/button>/)
  const enviada = tarjeta(c, conEnvio(l, { estado: 'enviada', desde: AHORA }))
  assert.match(enviada, /<fieldset class="resp-g" disabled>/)
  assert.doesNotMatch(enviada, /enviar-respuesta/)
  assert.match(enviada, /Enviada · esperando a tu PC/)
  assert.match(enviada, /data-op="1"[^>]*checked/, 'se ve lo que se envió')
  const tarde = tarjeta(c, conEnvio(l, { estado: 'enviada', desde: AHORA }), { ahoraMs: AHORA + MS_SIN_TOMAR })
  assert.match(tarde, /Tu PC todavía no la tomó/)
  assert.match(tarde, /href="https:\/\/claude\.ai\/code\/session_01Abc"[^>]*rel="noopener noreferrer"/)
  const error = tarjeta(c, conEnvio(l, { estado: 'error', desde: AHORA, tipo: 'tokenInvalido', texto: 'Tu token personal venció.' }))
  assert.doesNotMatch(error, /disabled>/)
  assert.match(error, /Tu token personal venció\./)
  assert.match(error, /aria-disabled="false"[^>]*>Enviar</)
  assert.match(error, /data-accion="agregar-horas">Cambiar el token personal</)
})

test('responder: sin token personal, la tarjeta de siempre y cómo sumarlo; sin respondeCelular, la de siempre', () => {
  const [c] = consultas([sesionResp([DOS[0]])], AHORA)
  const sinToken = tarjeta(c, llamadaVacia(), { conToken: false })
  assert.doesNotMatch(sinToken, /<input|enviar-respuesta/)
  assert.match(sinToken, /Responder en Claude/)
  assert.match(sinToken, /Para responder desde acá, sumá tu token personal\./)
  assert.match(sinToken, /data-accion="agregar-horas">Agregar el token personal</)
  const [ajena] = consultas([ses('b', { remoto: 'session_01Abc', preguntas: [preg('q', [DOS[0]])] })], AHORA)
  assert.equal(tarjeta(ajena, llamadaVacia()), tarjetaConsulta(ajena))
})

test('responder: escapa la pregunta, las opciones y el id de la pregunta', () => {
  const [c] = consultas([sesionResp([item('<img src=x onerror=alert(1)>', ['<script>alert(1)</script>'])])], AHORA)
  const html = tarjeta(c, llamadaVacia())
  assert.doesNotMatch(html, /<img src=x|<script>/)
  assert.match(html, /data-pregunta="q&quot;1"/)
})

test('el token opcional es el token personal: horas y respuestas, con sus permisos (S8)', async () => {
  const { pantallaConfigurar, pantallaAjustes, pantallaHoras, AYUDA_PERSONAL } = await import('../vistas.js')
  assert.equal(AYUDA_PERSONAL, 'Fine-grained · dueño: tu cuenta personal · solo avis-privado · Contenido: lectura · Issues: lectura y escritura. Ponele vencimiento de 30 a 90 días.')
  const conf = pantallaConfigurar(true)
  assert.match(conf, />Token personal · opcional</)
  assert.match(conf, /Issues: lectura y escritura/)
  assert.doesNotMatch(conf, /Token de tus horas/)
  assert.match(pantallaAjustes({ equipo: '1234', horas: null }, 'horas'), />Token personal</)
  const ajustes = pantallaAjustes({ equipo: '1234', horas: '5678' }, null)
  assert.match(ajustes, /<span class="k">Personal<\/span><span class="v mono">guardado · termina en 5678/)
  assert.match(ajustes, /Avis responde las preguntas de tus sesiones con tu token personal\. Para escribirle a una sesión, frenarla o cerrarla, usá Remote Control en la app de Claude\./)
  assert.match(pantallaHoras(false), /Sumá tu token personal para verlas acá\./)
})

test('filaSesion y detalleSesion dibujan la mascota del dueño de la sesión (S9)', () => {
  const [conNimbo] = filasSesiones([ses('a', { mascota: 'nimbo' })], AHORA)
  assert.match(filaSesion(conNimbo, { pestana: 'sesiones' }), /class="m-nimbo /)
  const [sinMascota] = filasSesiones([ses('b')], AHORA)
  assert.doesNotMatch(filaSesion(sinMascota, { pestana: 'sesiones' }), /class="m-/)
  const det = detalleSesion(ses('a', { mascota: 'ascua' }), { propia: true, pestana: 'sesiones', ahoraMs: AHORA })
  assert.match(det, /class="m-ascua /)
})

test('el botón de ajustes muestra la mascota que elegiste en la PC; sin elección, el Avi base (S9)', () => {
  assert.match(caraAjustes('nodo'), /class="m-nodo /)
  assert.doesNotMatch(caraAjustes(undefined), /class="m-/)
  assert.match(caraAjustes(undefined), /class="copete"/)
  assert.doesNotMatch(caraAjustes('inventada'), /class="m-/)
})
