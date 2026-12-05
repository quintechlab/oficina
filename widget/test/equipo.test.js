// Tests de la lectura de los comentarios del Issue "Presencia" (igual que extraerComentario del mod).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { extraerComentario, companeros, configAvis } from '../src/equipo.js'

const AHORA = Date.parse('2026-11-19T23:50:00Z')
const hace = ms => new Date(AHORA - ms).toISOString()
const MIN = 60000
const MARCA = '<!-- oficina:presencia -->'
const envolver = d => `${MARCA}\n\`\`\`json\n${JSON.stringify(d, null, 2)}\n\`\`\``

const sesion = extra => ({
  v: 1, sesion: 's1', usuario: 'NCsolucionesdigitales', nombre: 'Campos', estado: 'trabajando',
  repo: 'quintechlab/web', rama: 'feat/8-landing', tarea: 8, nota: null, inicio: hace(30 * MIN),
  tareaDesde: hace(30 * MIN), actualizado: hace(MIN), archivos: [], ...extra,
})

test('lee un comentario v2 con varias sesiones y los campos de la v0.4', () => {
  const c = extraerComentario(envolver({
    v: 2, usuario: 'NCsolucionesdigitales', nombre: 'Campos', ausente: false, actualizado: hace(MIN),
    sesiones: [
      sesion({ actividad: 'corriendo tests', agentes: [{ id: 'a1', nombre: 'Lucas', inventado: false, tipo: 'general-purpose', tarea: 'hero', desde: hace(MIN), estado: 'trabajando', hasta: null }, { id: 'roto' }], preguntas: [] }),
      sesion({ sesion: 's2', repo: null, rama: null, tarea: null, archivos: [1, 'a.ts'] }),
      { sesion: 'sin-usuario', actualizado: hace(MIN) },
    ],
  }))
  assert.equal(c.v, 2)
  assert.equal(c.usuario, 'NCsolucionesdigitales')
  assert.equal(c.nombre, 'Campos')
  assert.equal(c.ausente, false)
  assert.deepEqual(c.sesiones.map(s => s.sesion), ['s1', 's2'])
  assert.equal(c.sesiones[0].actividad, 'corriendo tests')
  assert.deepEqual(c.sesiones[0].agentes.map(a => a.id), ['a1'])
  assert.deepEqual(c.sesiones[1].archivos, ['a.ts'])
  assert.equal('actividad' in c.sesiones[1], false)
})

test('lee un comentario v1 como una sola sesión; v1 "fuera" queda ausente y sin sesiones', () => {
  const c = extraerComentario(envolver(sesion({ sesion: undefined })))
  assert.equal(c.v, 2)
  assert.equal(c.ausente, false)
  assert.deepEqual(c.sesiones.map(s => s.sesion), ['v1'])
  const f = extraerComentario(envolver(sesion({ estado: 'fuera' })))
  assert.equal(f.ausente, true)
  assert.deepEqual(f.sesiones, [])
})

test('un comentario que no es del mod o con JSON roto no cuenta', () => {
  assert.equal(extraerComentario('¡Buen día! ```json\n{"v":2}\n```'), null)
  assert.equal(extraerComentario(`${MARCA}\n\`\`\`json\n{"v": 2, "usuario": \n\`\`\``), null)
  assert.equal(extraerComentario(`${MARCA}\nsin bloque json`), null)
  assert.equal(extraerComentario(envolver({ v: 3, usuario: 'x' })), null)
  assert.equal(extraerComentario(null), null)
})

test('compañeros: saca tu propio comentario, junta los duplicados y elige la sesión principal', () => {
  const comentarios = [
    { usuario: 'nicoequintana', cuerpo: envolver({ v: 2, usuario: 'nicoequintana', nombre: 'Quintana', ausente: false, actualizado: hace(MIN), sesiones: [sesion({ usuario: 'nicoequintana', nombre: 'Quintana' })] }) },
    { usuario: 'NCsolucionesdigitales', cuerpo: envolver({ v: 2, usuario: 'NCsolucionesdigitales', nombre: 'Campos', ausente: false, actualizado: hace(2 * MIN), sesiones: [sesion({ sesion: 'fuera-repo', repo: null, rama: null, tarea: null, actualizado: hace(MIN) })] }) },
    // Un comentario viejo de la misma persona (sesión con una versión anterior del mod)
    { usuario: 'NCsolucionesdigitales', cuerpo: envolver(sesion({ sesion: 'web', actualizado: hace(3 * MIN) })) },
    { usuario: 'otro', cuerpo: 'Un comentario cualquiera' },
  ]
  const lista = companeros(comentarios, 'NICOEQUINTANA', AHORA)
  assert.equal(lista.length, 1)
  const [campos] = lista
  assert.equal(campos.nombre, 'Campos')
  assert.equal(campos.ausente, false)
  // La principal es la que está en un repositorio y con tarea, aunque la otra publicó más recién
  assert.equal(campos.principal.sesion, 'web')
  assert.deepEqual(campos.sesiones.map(s => s.sesion).sort(), ['fuera-repo', 'web'])
})

test('compañeros: ausente o con sesiones viejas queda sin sesión principal', () => {
  const ausente = { usuario: 'NCsolucionesdigitales', cuerpo: envolver({ v: 2, usuario: 'NCsolucionesdigitales', nombre: 'Campos', ausente: true, actualizado: hace(MIN), sesiones: [sesion({})] }) }
  assert.equal(companeros([ausente], 'nicoequintana', AHORA)[0].principal, null)
  const viejo = { usuario: 'NCsolucionesdigitales', cuerpo: envolver({ v: 2, usuario: 'NCsolucionesdigitales', nombre: 'Campos', ausente: false, actualizado: hace(13 * 60 * MIN), sesiones: [sesion({ actualizado: hace(13 * 60 * MIN) })] }) }
  assert.equal(companeros([viejo], 'nicoequintana', AHORA)[0].principal, null)
})

test('compañeros: una sesión que no publica hace más de 20 min ya no está abierta', () => {
  // Toda sesión abierta vuelve a publicar cada 5 min aunque esté quieta: 20 min sin publicar es
  // una sesión cortada (o una PC apagada), no una sesión inactiva
  const c = {
    usuario: 'NCsolucionesdigitales',
    cuerpo: envolver({
      v: 2, usuario: 'NCsolucionesdigitales', nombre: 'Campos', ausente: false, actualizado: hace(MIN),
      sesiones: [sesion({ sesion: 'viva', actualizado: hace(19 * MIN) }), sesion({ sesion: 'fantasma', actualizado: hace(21 * MIN) })],
    }),
  }
  const [campos] = companeros([c], 'nicoequintana', AHORA)
  assert.deepEqual(campos.sesiones.map(s => s.sesion), ['viva'])
  assert.equal(campos.principal.sesion, 'viva')
  const soloFantasma = { usuario: c.usuario, cuerpo: envolver({ v: 2, usuario: 'NCsolucionesdigitales', nombre: 'Campos', ausente: false, actualizado: hace(MIN), sesiones: [sesion({ actualizado: hace(8 * 60 * MIN) })] }) }
  const [sinNada] = companeros([soloFantasma], 'nicoequintana', AHORA)
  assert.equal(sinNada.principal, null)
  assert.deepEqual(sinNada.sesiones, [])
})

test('compañeros sin saber quién sos: se muestran todos', () => {
  const c = { usuario: 'nicoequintana', cuerpo: envolver(sesion({ usuario: 'nicoequintana', nombre: 'Quintana' })) }
  assert.equal(companeros([c], null, AHORA).length, 1)
})

test('conserva los procesos, el último turno, si está en turno y el id de Remote Control de cada sesión', () => {
  const c = extraerComentario(envolver({
    v: 2, usuario: 'NCsolucionesdigitales', nombre: 'Campos', ausente: false, actualizado: hace(MIN),
    sesiones: [
      sesion({
        procesos: [{ id: 'b1', descripcion: 'npm run dev', desde: hace(5 * MIN) }, { id: 'roto' }],
        ultimoTurno: hace(25 * MIN), enTurno: false, remoto: 'session_01PMQw9C6YEs8E7o9FR8S287',
      }),
      // Un id con otra forma no arma enlaces: se descarta, igual que en el mod
      sesion({ sesion: 's2', remoto: 'javascript:alert(1)', enTurno: 'si', ultimoTurno: 7, procesos: 'x' }),
    ],
  }))
  const [a, b] = c.sesiones
  assert.deepEqual(a.procesos, [{ id: 'b1', descripcion: 'npm run dev', desde: hace(5 * MIN) }])
  assert.equal(a.ultimoTurno, hace(25 * MIN))
  assert.equal(a.enTurno, false)
  assert.equal(a.remoto, 'session_01PMQw9C6YEs8E7o9FR8S287')
  for (const campo of ['procesos', 'ultimoTurno', 'enTurno', 'remoto']) assert.equal(campo in b, false, campo)
})

test('conserva que la sesión acepta respuestas del celular (mod v0.16) solo cuando es true, ida y vuelta', () => {
  const comentario = envolver({
    v: 2, usuario: 'nicoequintana', nombre: 'Quintana', ausente: false, actualizado: hace(MIN),
    sesiones: [
      sesion({ sesion: 's1', usuario: 'nicoequintana', respondeCelular: true }),
      sesion({ sesion: 's2', usuario: 'nicoequintana', respondeCelular: 'si' }),
      sesion({ sesion: 's3', usuario: 'nicoequintana', respondeCelular: false }),
      sesion({ sesion: 's4', usuario: 'nicoequintana' }),
    ],
  })
  const [a, b, c, d] = extraerComentario(comentario).sesiones
  assert.equal(a.respondeCelular, true)
  for (const s of [b, c, d]) assert.equal('respondeCelular' in s, false, s.sesion)
  // Ida y vuelta: lo que se lee y se vuelve a publicar sigue diciendo lo mismo
  const otra = extraerComentario(envolver({ v: 2, usuario: 'nicoequintana', nombre: 'Quintana', ausente: false, actualizado: hace(MIN), sesiones: [a, b] }))
  assert.equal(otra.sesiones[0].respondeCelular, true)
  assert.equal('respondeCelular' in otra.sesiones[1], false)
  // El celular lee la presencia con companeros(): el campo llega hasta ahí
  const [yo] = companeros([{ usuario: 'nicoequintana', cuerpo: comentario }], null, AHORA)
  assert.equal(yo.sesiones.find(s => s.sesion === 's1').respondeCelular, true)
})

test('un comentario que dice ser de otra persona no cuenta: manda el autor del comentario en GitHub', () => {
  const comentario = d => envolver({ v: 2, usuario: d, nombre: 'X', ausente: false, actualizado: hace(MIN), sesiones: [sesion({ usuario: d })] })
  const lista = companeros([
    { usuario: 'NCsolucionesdigitales', cuerpo: comentario('NCsolucionesdigitales') },
    // Campos publica un comentario que dice ser de Quintana: ni aparece como Quintana ni pisa a Campos
    { usuario: 'NCsolucionesdigitales', cuerpo: comentario('nicoequintana') },
    { usuario: 'otro', cuerpo: comentario('NCsolucionesdigitales') },
  ], null, AHORA)
  assert.deepEqual(lista.map(c => [c.usuario, c.sesiones.length]), [['NCsolucionesdigitales', 1]])
  // Sin distinguir mayúsculas, como el login de GitHub
  assert.equal(companeros([{ usuario: 'ncsolucionesdigitales', cuerpo: comentario('NCsolucionesdigitales') }], null, AHORA).length, 1)
})

test('conserva la configuración del widget (mod v0.17), limpia, y cada compañero la trae', () => {
  const base = { v: 2, usuario: 'NCsolucionesdigitales', nombre: 'Campos', ausente: false, actualizado: hace(MIN), sesiones: [sesion({})] }
  const c = extraerComentario(envolver({ ...base, config: { mascota: 'nimbo', nombreMascota: ' Pancho ', nombreUsuario: 'Nico', extra: 1 } }))
  assert.deepEqual(c.config, { mascota: 'nimbo', nombreMascota: 'Pancho', nombreUsuario: 'Nico' })
  // Igual que el mod: especie con forma de id, nombres de hasta 40 sin controles; si no queda nada, sin la clave
  const sucia = extraerComentario(envolver({ ...base, config: { mascota: '<img src=x>', nombreMascota: 'a\nb', nombreUsuario: 'x'.repeat(41) } }))
  assert.equal('config' in sucia, false)
  assert.equal('config' in extraerComentario(envolver(base)), false)
  assert.deepEqual(extraerComentario(envolver({ ...base, config: { mascota: 'avi', nombreUsuario: '' } })).config, { mascota: 'avi' })
  // El compañero la trae; si un comentario viejo de la misma persona es más reciente y no la tiene, queda la otra
  const lista = companeros([
    { usuario: 'NCsolucionesdigitales', cuerpo: envolver({ ...base, config: { mascota: 'ascua' } }) },
    { usuario: 'NCsolucionesdigitales', cuerpo: envolver({ ...base, actualizado: hace(0), sesiones: [sesion({ sesion: 's9', actualizado: hace(0) })] }) },
  ], 'nicoequintana', AHORA)
  assert.deepEqual(lista[0].config, { mascota: 'ascua' })
  // Sin configuración, el compañero tampoco la trae
  assert.equal(companeros([{ usuario: 'NCsolucionesdigitales', cuerpo: envolver(base) }], null, AHORA)[0].config, undefined)
})

test('la limpieza de la configuración es la misma en el mod y en equipo.js (cruce con hooks/logica.ts)', async () => {
  const { configAvis: delMod } = await import('../../hooks/logica.ts')
  const casos = [
    { mascota: 'nimbo', nombreMascota: ' Pancho ', nombreUsuario: 'Nico' },
    { mascota: 'Nimbo', nombreMascota: 'a\nb', nombreUsuario: 'x'.repeat(41) },
    { mascota: 'avi', nombreMascota: 'x'.repeat(40), nombreUsuario: '  ' },
    { nombreMascota: 'Pan\u202Echo', nombreUsuario: 'Ni\u200Bco' },
    { mascota: 7, nombreUsuario: 'Ana' },
    null, [1], 'nimbo',
  ]
  for (const c of casos) assert.deepEqual(configAvis(c), delMod(c), JSON.stringify(c))
  // Los que cambian la dirección del texto o no se ven no viajan
  assert.equal(configAvis({ nombreMascota: 'Pan\u202Echo', nombreUsuario: 'Ni\u200Bco' }), null)
})
