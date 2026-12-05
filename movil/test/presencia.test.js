import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  comentariosDeApi, leerPresencia, ordenarSesiones, filasSesiones, consultas, lineaConsultas, textoContador,
  boton, enlaceResponder, persona, saludo, datosSesion, equipoSesion, procesosSesion, textoPreguntas, anuncio, nuevasConsultas,
} from '../presencia.js'

const AHORA = Date.parse('2026-12-02T19:10:00Z') // 16:10 en Argentina
const hace = min => new Date(AHORA - min * 60000).toISOString()
const cuerpo = d => `<!-- oficina:presencia -->\n\`\`\`json\n${JSON.stringify(d)}\n\`\`\``
const ses = (sesion, extra = {}) => ({ sesion, repo: 'quintechlab/oficina', rama: 'main', tarea: null, inicio: hace(110), actualizado: hace(1), actividad: 'pensando', ...extra })
const comentario = (usuario, nombre, sesiones, extra = {}) => ({
  usuario,
  cuerpo: cuerpo({ v: 2, usuario, nombre, ausente: false, actualizado: hace(1), sesiones: sesiones.map(s => ({ ...s, usuario, nombre })), ...extra }),
})
const pregunta = (id, desde, items, agente = null) => ({ id, desde, agente, items: items.map(p => ({ pregunta: p, multiple: false, opciones: [{ etiqueta: 'Sí (Recomendada)' }, { etiqueta: 'No' }] })) })

test('comentariosDeApi toma el login y el cuerpo, y saltea lo que no los trae (como equipo.rs)', () => {
  const api = [
    { user: { login: 'ana-demo' }, body: 'hola' },
    { user: null, body: 'sin autor' },
    { user: { login: 'bruno-demo' } },
    { user: { login: 'carla-demo' }, body: 'otro' },
  ]
  assert.deepEqual(comentariosDeApi(api), [{ usuario: 'ana-demo', cuerpo: 'hola' }, { usuario: 'carla-demo', cuerpo: 'otro' }])
  assert.deepEqual(comentariosDeApi({ message: 'Not Found' }), [])
})

test('leerPresencia separa tus sesiones de las del compañero por el usuario del token, sin distinguir mayúsculas', () => {
  const comentarios = [
    comentario('Bruno-Demo', 'Bruno Sosa', [ses('b1', { repo: 'quintechlab/landing-estudio' })]),
    comentario('ana-demo', 'Ana Pereyra', [ses('a1'), ses('a2', { repo: 'quintechlab/tienda-demo' })]),
  ]
  const p = leerPresencia(comentarios, 'ANA-DEMO', AHORA)
  assert.deepEqual(p.mias.map(s => s.sesion).sort(), ['a1', 'a2'])
  assert.equal(p.companeros.length, 1)
  assert.equal(p.companeros[0].nombre, 'Bruno Sosa')
  assert.deepEqual(p.companeros[0].sesiones.map(s => s.sesion), ['b1'])
})

test('leerPresencia sin saber quién sos no muestra nada como propio', () => {
  const p = leerPresencia([comentario('ana-demo', 'Ana', [ses('a1')])], null, AHORA)
  assert.deepEqual(p.mias, [])
})

test('ordenarSesiones: primero la que pregunta, después las que trabajan, las que esperan tu mensaje y al final las dormidas', () => {
  const sesiones = [
    ses('dormida', { actividad: 'esperándote', ultimoTurno: hace(40), actualizado: hace(0) }),
    ses('espera', { actividad: 'esperándote', actualizado: hace(2) }),
    ses('trabaja-vieja', { actividad: 'editando app.js', actualizado: hace(5) }),
    ses('pregunta', { preguntas: [pregunta('q1', hace(2), ['¿Seguimos?'])], actualizado: hace(9) }),
    ses('trabaja-nueva', { actividad: 'corriendo npm test', actualizado: hace(1) }),
    ses('inactiva', { actualizado: hace(45) }),
  ]
  assert.deepEqual(ordenarSesiones(sesiones, AHORA).map(s => s.sesion), ['pregunta', 'trabaja-nueva', 'trabaja-vieja', 'espera', 'dormida', 'inactiva'])
})

test('filasSesiones: proyecto, línea de textoActividad, tiempo desde el inicio y el nombre accesible', () => {
  const [f] = filasSesiones([ses('a1', { actividad: 'editando app.js' })], AHORA)
  assert.equal(f.titulo, 'oficina')
  assert.equal(f.linea, 'ahora · editando app.js')
  assert.equal(f.color, 'var(--ambar)')
  assert.equal(f.tiempo, '1 h 50 min')
  assert.equal(f.espera, false)
  assert.equal(f.nombre, 'oficina, ahora · editando app.js, lleva 1 h 50 min')
})

test('filasSesiones: dos filas del mismo repo suman la tarea o la rama; sin repo dice «fuera de un repo»; sin inicio no hay tiempo', () => {
  const filas = filasSesiones([
    ses('a', { tarea: 71, rama: 'feat/71-avis-celular' }),
    ses('b', { rama: 'feat/66-sesiones' }),
    ses('c', { repo: null, inicio: null, preguntas: [pregunta('q', hace(1), ['¿Va?'])] }),
  ], AHORA)
  assert.deepEqual(filas.map(f => f.titulo), ['fuera de un repo', 'oficina · #71', 'oficina · feat/66-sesiones'])
  // El sufijo va aparte: la elipsis corta el proyecto y lo que distingue las filas queda a la vista
  assert.deepEqual(filas.map(f => [f.proyecto, f.sufijo]), [['fuera de un repo', ''], ['oficina', ' · #71'], ['oficina', ' · feat/66-sesiones']])
  assert.equal(filas[0].tiempo, null)
  assert.equal(filas[0].espera, true)
  assert.equal(filas[0].nombre, 'fuera de un repo, ahora · te hace una pregunta')
})

test('consultas: solo tus sesiones, una por ítem, la que espera hace más primero y los ítems de una llamada en su orden', () => {
  const comentarios = [
    comentario('ana-demo', 'Ana', [
      ses('a1', { repo: 'quintechlab/tienda-demo', tarea: 48, remoto: 'session_01Abc', preguntas: [pregunta('q2', hace(2), ['¿Dónde va el precio?', '¿Redondeamos?'])] }),
      ses('a2', { rama: 'feat/x', preguntas: [pregunta('q1', hace(6), ['¿Borro la rama?'])] }),
    ]),
    comentario('bruno-demo', 'Bruno', [ses('b1', { preguntas: [pregunta('qb', hace(9), ['¿De Bruno?'])] })]),
  ]
  const { mias } = leerPresencia(comentarios, 'ana-demo', AHORA)
  const lista = consultas(mias, AHORA)
  assert.deepEqual(lista.map(c => c.item.pregunta), ['¿Borro la rama?', '¿Dónde va el precio?', '¿Redondeamos?'])
  assert.equal(lista[0].cabecera, 'oficina · feat/x')
  assert.equal(lista[0].estado, 'Claude te pregunta · hace 6 min')
  assert.equal(lista[0].enlace, 'https://claude.ai/code')
  assert.equal(lista[0].remoto, false)
  assert.equal(lista[1].cabecera, 'tienda-demo · #48')
  assert.equal(lista[1].estado, 'pregunta 1 de 2 · hace 2 min')
  assert.equal(lista[2].estado, 'pregunta 2 de 2 · hace 2 min')
  assert.equal(lista[1].enlace, 'https://claude.ai/code/session_01Abc')
  assert.equal(lista[1].remoto, true)
})

test('consultas: cada una sabe si su sesión toma respuestas del celular (S8), leído del comentario', () => {
  const comentarios = [comentario('ana-demo', 'Ana', [
    ses('a1', { respondeCelular: true, preguntas: [pregunta('q1', hace(2), ['¿Uno?', '¿Dos?'])] }),
    ses('a2', { preguntas: [pregunta('q2', hace(1), ['¿Tres?'])] }),
  ])]
  const lista = consultas(leerPresencia(comentarios, 'ana-demo', AHORA).mias, AHORA)
  assert.deepEqual(lista.map(c => [c.item.pregunta, c.respondeCelular, c.sesion]), [['¿Uno?', true, 'a1'], ['¿Dos?', true, 'a1'], ['¿Tres?', false, 'a2']])
})

test('consultas: un subagente que pregunta va con su nombre', () => {
  const s = ses('a1', { agentes: [{ id: 'ag1', nombre: 'Ramiro', tarea: 'mapear', desde: hace(5), estado: 'trabajando' }], preguntas: [pregunta('q', hace(1), ['¿Sigo?'], 'ag1')] })
  const [c] = consultas([s], AHORA)
  assert.equal(c.quien, 'Ramiro')
  assert.equal(c.estado, 'Ramiro te pregunta · hace 1 min')
})

test('lineaConsultas: cuántas, y si las espera una sola sesión o varias', () => {
  const a = ses('a', { repo: 'quintechlab/tienda-demo', preguntas: [pregunta('q1', hace(1), ['uno', 'dos'])] })
  const b = ses('b', { preguntas: [pregunta('q2', hace(1), ['tres'])] })
  assert.equal(lineaConsultas(consultas([b], AHORA)), '1 pendiente')
  assert.equal(lineaConsultas(consultas([a], AHORA)), '2 pendientes · tienda-demo las espera juntas')
  assert.equal(lineaConsultas(consultas([a, b], AHORA)), '3 pendientes · en 2 sesiones')
})

test('textoContador: la cifra hasta 9 y «9+» desde 10; sin preguntas, nada', () => {
  assert.equal(textoContador(0), null)
  assert.equal(textoContador(3), '3')
  assert.equal(textoContador(9), '9')
  assert.equal(textoContador(10), '9+')
})

test('boton: pose, contador y nombre accesible del botón redondo', () => {
  const conPregunta = ses('a', { preguntas: [pregunta('q', hace(1), ['uno', 'dos'])] })
  const trabaja = ses('b', { actividad: 'editando x' })
  const dormida = ses('c', { actualizado: hace(50) })
  assert.deepEqual(boton({ hayDatos: true, mias: [conPregunta], ahoraMs: AHORA }), { animo: 'teEspera', cuenta: '2', nombre: 'Consultas, 2 pendientes' })
  assert.deepEqual(boton({ hayDatos: true, mias: [trabaja], ahoraMs: AHORA }), { animo: 'esperando', cuenta: null, nombre: 'Consultas, nada pendiente' })
  assert.deepEqual(boton({ hayDatos: true, mias: [], ahoraMs: AHORA }), { animo: 'durmiendo', cuenta: null, nombre: 'Consultas, nada pendiente' })
  assert.deepEqual(boton({ hayDatos: true, mias: [dormida], ahoraMs: AHORA }), { animo: 'durmiendo', cuenta: null, nombre: 'Consultas, nada pendiente' })
  assert.equal(boton({ hayDatos: true, mias: [ses('d', { preguntas: [pregunta('q', hace(1), ['x'])] })], ahoraMs: AHORA }).nombre, 'Consultas, 1 pendiente')
  // Token vencido o todavía sin datos: no se sabe cuántas hay
  assert.deepEqual(boton({ hayDatos: false, mias: [conPregunta], ahoraMs: AHORA }), { animo: 'esperando', cuenta: null, nombre: 'Consultas' })
})

test('enlaceResponder: la sesión de Remote Control solo si el id tiene la forma esperada; si no, la lista de sesiones', () => {
  assert.equal(enlaceResponder('session_01PMQw9C6YEs8E7o9FR8S287'), 'https://claude.ai/code/session_01PMQw9C6YEs8E7o9FR8S287')
  for (const malo of [undefined, null, '', 'session_', 'session_abc/../x', 'session_abc?x=1', 'https://evil.example', 'sesion_abc', 42]) {
    assert.equal(enlaceResponder(malo), 'https://claude.ai/code', String(malo))
  }
})

test('persona: iniciales en mayúsculas y la línea de sesiones, o «Fuera»', () => {
  assert.deepEqual(persona({ nombre: 'Bruno Sosa', ausente: false, sesiones: [ses('x')] }), { iniciales: 'BS', nombre: 'Bruno Sosa', linea: '1 sesión abierta' })
  assert.equal(persona({ nombre: 'campos', ausente: false, sesiones: [] }).iniciales, 'C')
  assert.equal(persona({ nombre: 'campos', ausente: false, sesiones: [] }).linea, 'Sin sesiones abiertas')
  assert.equal(persona({ nombre: 'X', ausente: false, sesiones: [ses('a'), ses('b')] }).linea, '2 sesiones abiertas')
  assert.equal(persona({ nombre: 'X', ausente: true, sesiones: [] }).linea, 'Fuera')
})

test('datosSesion: tarea, rama, desde (hora de Argentina) y último turno; sin dato, sin fila', () => {
  const s = ses('a', { tarea: 71, rama: 'feat/71-avis-celular', inicio: hace(110), ultimoTurno: hace(1) })
  assert.deepEqual(datosSesion(s, AHORA), [
    { clave: 'Tarea', valor: '#71' },
    { clave: 'Rama', valor: 'feat/71-avis-celular' },
    { clave: 'Desde', valor: '14:20 · lleva 1 h 50 min' },
    { clave: 'Último turno', valor: 'hace 1 min' },
  ])
  assert.deepEqual(datosSesion(ses('b', { rama: null, inicio: null }), AHORA), [])
})

test('equipoSesion: subagentes en el orden en que se lanzaron, con su color y su estado', () => {
  const s = ses('a', {
    agentes: [
      { id: 'l', nombre: 'Lucas', tarea: 'tests', desde: hace(30), hasta: hace(3), estado: 'listo' },
      { id: 'r', nombre: 'Ramiro', tarea: 'mapear', desde: hace(2), estado: 'trabajando', tipo: 'Explore' },
      { id: 'd', nombre: 'Delfina', tarea: 'bocetos', desde: hace(4), estado: 'trabajando' },
      { id: 'f', nombre: 'Inés', tarea: 'deploy', desde: hace(20), hasta: hace(1), estado: 'fallo' },
    ],
  })
  const eq = equipoSesion(s, AHORA)
  assert.deepEqual(eq.map(a => a.nombre), ['Lucas', 'Inés', 'Delfina', 'Ramiro'])
  assert.deepEqual(eq.map(a => a.estado), ['listo · hace 3 min', 'falló · hace 1 min', 'escribe · 4 min', 'lee · 2 min'])
  assert.deepEqual(eq.map(a => a.colorEstado), ['var(--verde)', 'var(--rojo)', 'var(--ambar)', 'var(--celeste)'])
  assert.equal(eq[2].color, '#F2B632') // Delfina: el ámbar de su personaje
  assert.equal(eq[0].animo, 'durmiendo') // terminó hace más de 6 s: duerme
})

test('procesosSesion y textoPreguntas', () => {
  const s = ses('a', { procesos: [{ id: 'p1', descripcion: 'npm run dev', desde: hace(38) }] })
  assert.deepEqual(procesosSesion(s, AHORA), [{ descripcion: 'npm run dev', hace: 'hace 38 min' }])
  assert.deepEqual(procesosSesion(ses('b'), AHORA), [])
  assert.equal(textoPreguntas(1), '1 pregunta espera')
  assert.equal(textoPreguntas(2), '2 preguntas esperan')
})

test('nuevasConsultas y anuncio: lo que llegó desde la lectura anterior, dicho una vez', () => {
  const s = ses('a', { repo: 'quintechlab/tienda-demo', preguntas: [pregunta('q1', hace(1), ['uno'])] })
  const antes = consultas([ses('a', { repo: 'quintechlab/tienda-demo' })], AHORA)
  const ahora = consultas([s], AHORA)
  const nuevas = nuevasConsultas(new Set(antes.map(c => c.clave)), ahora)
  assert.equal(nuevas.length, 1)
  assert.equal(anuncio(nuevas), 'Claude te hace una pregunta en tienda-demo.')
  assert.equal(anuncio([]), '')
  assert.deepEqual(nuevasConsultas(new Set(ahora.map(c => c.clave)), ahora), [])
})

test('leerPresencia toma la configuración de la PC: tu mascota y la de cada compañero van con sus sesiones (S9)', () => {
  const comentarios = [
    comentario('ana-demo', 'Ana Pereyra', [ses('a1', { preguntas: [pregunta('q1', hace(2), ['¿Va?'])], agentes: [{ id: 'g1', nombre: 'Lucas', tarea: 'hero', desde: hace(3), estado: 'trabajando', hasta: null }] })], { config: { mascota: 'nimbo', nombreMascota: 'Pancho', nombreUsuario: 'Ana' } }),
    comentario('bruno-demo', 'Bruno Sosa', [ses('b1')], { config: { mascota: 'ascua' } }),
    comentario('carla-demo', 'Carla Ruiz', [ses('c1')]),
  ]
  const p = leerPresencia(comentarios, 'ana-demo', AHORA)
  assert.deepEqual(p.config, { mascota: 'nimbo', nombreMascota: 'Pancho', nombreUsuario: 'Ana' })
  assert.deepEqual(p.mias.map(s => s.mascota), ['nimbo'])
  assert.deepEqual(filasSesiones(p.mias, AHORA).map(f => f.mascota), ['nimbo'])
  // La consulta y los subagentes de tu sesión también, como en la PC (quienPregunta y personajeSubagente)
  assert.equal(consultas(p.mias, AHORA)[0].personaje.especie, 'nimbo')
  assert.equal(equipoSesion(p.mias[0], AHORA)[0].personaje.especie, 'nimbo')
  const bruno = p.companeros.find(c => c.usuario === 'bruno-demo')
  assert.deepEqual(bruno.config, { mascota: 'ascua' })
  assert.deepEqual(bruno.sesiones.map(s => s.mascota), ['ascua'])
  // Sin configuración publicada (un mod anterior a la v0.17), el Avi de siempre
  const carla = p.companeros.find(c => c.usuario === 'carla-demo')
  assert.deepEqual(carla.sesiones.map(s => s.mascota), ['avi'])
  assert.equal(leerPresencia([comentario('ana-demo', 'Ana', [ses('a1')])], 'ana-demo', AHORA).config, null)
  // Una especie que esta versión no conoce cae en el Avi
  const rara = leerPresencia([comentario('ana-demo', 'Ana', [ses('a1')], { config: { mascota: 'dragon' } })], 'ana-demo', AHORA)
  assert.deepEqual(rara.mias.map(s => s.mascota), ['avi'])
})

test('los nombres de la PC: «Hola, Nico» en Sesiones y tu Avi pregunta con su nombre en Consultas (S9)', () => {
  assert.equal(saludo({ nombreUsuario: 'Nico' }), 'Hola, Nico')
  assert.equal(saludo({ mascota: 'nimbo' }), '')
  assert.equal(saludo(null), '')
  const comentarios = [
    comentario('ana-demo', 'Ana', [ses('a1', { preguntas: [pregunta('q1', hace(2), ['¿Va?']), pregunta('q2', hace(1), ['¿Y esto?'], 'g1')] })], { config: { mascota: 'nimbo', nombreMascota: 'Pancho' } }),
  ]
  const lista = consultas(leerPresencia(comentarios, 'ana-demo', AHORA).mias, AHORA)
  assert.match(lista.find(c => c.clave === 'q1#0').estado, /^Pancho te pregunta · /)
  // La pregunta de un subagente sigue con el nombre del subagente
  assert.doesNotMatch(lista.find(c => c.clave === 'q2#0').estado, /Pancho/)
  // Sin nombre elegido, como siempre
  const sinNombre = consultas(leerPresencia([comentario('ana-demo', 'Ana', [ses('a1', { preguntas: [pregunta('q1', hace(2), ['¿Va?'])] })])], 'ana-demo', AHORA).mias, AHORA)
  assert.match(sinNombre[0].estado, /^Claude te pregunta · /)
})
