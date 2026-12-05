// La presencia del equipo vista desde el celular (docs/diseno/avis-celular-ux.md, secciones 5 a 7 y
// 14.1): tus sesiones, las del compañero, las consultas y el botón redondo. Puro, sin DOM: toda la
// lógica de estados y textos se reusa del widget (equipo.js, logica.js, tablero.js, pregunta.js).

import { companeros } from '../widget/src/equipo.js'
import {
  animoSesion, animoSubagente, dormida, textoActividad, preguntasPendientes, tiempoRelativo, tiempoSubagente,
  nombreProyecto, personajeSubagente, variantesEquipo, plural, ANIMOS_DE_TRABAJO,
} from '../widget/src/logica.js'
import { colorEstado, iniciales, ESTADO_CORTO } from '../widget/src/tablero.js'
import { quienPregunta } from '../widget/src/pregunta.js'
import { horaArgentina } from '../widget/src/fechas.js'
import { FUERA_DE_UN_REPO } from '../widget/src/horas.js'
import { especieValida } from '../widget/src/especies.js'

/** Adonde lleva «Responder en Claude» sin una sesión de Remote Control conocida: la lista de sesiones. */
export const CLAUDE_CODE = 'https://claude.ai/code'
/** Igual que FORMA_REMOTO del mod y de equipo.js: solo un id con esta forma arma el enlace. */
const FORMA_REMOTO = /^session_[A-Za-z0-9]+$/

const ms = iso => {
  const t = Date.parse(iso ?? '')
  return Number.isNaN(t) ? 0 : t
}

/** `[{ usuario, cuerpo }]` a partir de la respuesta de la API de comentarios (como `comentarios_desde_json` de equipo.rs). */
export function comentariosDeApi(datos) {
  if (!Array.isArray(datos)) return []
  return datos
    .filter(c => typeof c?.user?.login === 'string' && typeof c?.body === 'string')
    .map(c => ({ usuario: c.user.login, cuerpo: c.body }))
}

/**
 * Cada sesión lleva la mascota que su dueño eligió en el widget de la PC (S9; `config` del comentario,
 * mod v0.17): sin configuración o con una especie que esta versión no conoce, el Avi. También el
 * nombre que le puso (o null), con el que pregunta en Consultas.
 */
function conMascota(c) {
  const mascota = especieValida(c.config?.mascota)
  const nombreMascota = c.config?.nombreMascota ?? null
  const sesiones = c.sesiones.map(s => ({ ...s, mascota, nombreMascota }))
  const principal = c.principal ? sesiones.find(s => s.sesion === c.principal.sesion) ?? null : null
  return { ...c, sesiones, principal }
}

/**
 * Tus sesiones y las de cada compañero. «Yo» es el dueño del token del equipo (14.1). Se reusa
 * `companeros()` tal cual: sin `yo` devuelve a todos, y de ahí sale tu propia entrada. `config`: la
 * tuya (la mascota y los nombres que elegiste en la PC), o null si tu PC todavía no la publicó.
 */
export function leerPresencia(comentarios, yo, ahoraMs) {
  const todos = companeros(comentarios, null, ahoraMs).map(conMascota)
  const propio = yo ? yo.toLowerCase() : null
  const mio = propio ? todos.find(c => c.usuario.toLowerCase() === propio) : null
  return {
    config: mio?.config ?? null,
    mias: mio ? mio.sesiones : [],
    companeros: todos.filter(c => c !== mio && c.usuario.toLowerCase() !== propio),
  }
}

/** El saludo de Tus sesiones (S9): «Hola, Nico» con el nombre que pusiste en la PC; sin nombre, nada. */
export function saludo(config) {
  return config?.nombreUsuario ? `Hola, ${config.nombreUsuario}` : ''
}

/** Cómo se presenta quien pregunta: el hilo principal, con el nombre de tu Avi si le pusiste uno (S9). */
function quienEnConsulta(q, s) {
  return !q.agente && s.nombreMascota ? s.nombreMascota : q.quien
}

/** El grupo de una fila (5.1): 0 pregunta, 1 trabaja, 2 espera tu mensaje, 3 dormida o inactiva. */
function grupoSesion(s, ahoraMs) {
  const animo = animoSesion(s, ahoraMs)
  if (animo === 'teEspera') return 0
  if (ANIMOS_DE_TRABAJO.has(animo)) return 1
  if (animo === 'inactiva' || dormida(s, ahoraMs)) return 3
  return 2
}

/** El orden de las filas (5.1): por grupo y, dentro de cada uno, la de `actualizado` más reciente primero. */
export function ordenarSesiones(sesiones, ahoraMs) {
  return sesiones
    .map((s, i) => ({ s, i, g: grupoSesion(s, ahoraMs), t: ms(s.actualizado) }))
    .sort((a, b) => a.g - b.g || b.t - a.t || a.i - b.i)
    .map(x => x.s)
}

/** El nombre del proyecto de una sesión; sin repo, «fuera de un repo» (6.1). */
export const proyectoDe = s => (s.repo ? nombreProyecto(s.repo) : FUERA_DE_UN_REPO)

/** ¿Está dormida o inactiva? (las que van al fondo de la lista y hacen dormir al botón redondo). */
const dormidaOInactiva = (s, ahoraMs) => grupoSesion(s, ahoraMs) === 3

/**
 * Las filas de una lista de sesiones (6.1), ya ordenadas: título (con « · #tarea» o « · rama» si dos
 * filas comparten repo), la línea de `textoActividad` con su color, el tiempo desde el inicio y el
 * nombre accesible.
 */
export function filasSesiones(sesiones, ahoraMs) {
  const porRepo = new Map()
  for (const s of sesiones) porRepo.set(s.repo ?? null, (porRepo.get(s.repo ?? null) ?? 0) + 1)
  return ordenarSesiones(sesiones, ahoraMs).map(s => {
    const animo = animoSesion(s, ahoraMs)
    const repetido = porRepo.get(s.repo ?? null) > 1
    const sufijo = repetido ? (s.tarea ? ` · #${s.tarea}` : s.rama ? ` · ${s.rama}` : '') : ''
    const proyecto = proyectoDe(s)
    const titulo = `${proyecto}${sufijo}`
    const linea = textoActividad(s, ahoraMs)
    const tiempo = s.inicio ? tiempoRelativo(s.inicio, ahoraMs) : null
    return {
      clave: s.sesion, sesion: s, animo, titulo, proyecto, sufijo, linea, color: colorEstado(animo), tiempo,
      mascota: especieValida(s.mascota),
      espera: animo === 'teEspera',
      nombre: `${titulo}, ${linea}${tiempo ? `, lleva ${tiempo}` : ''}`,
    }
  })
}

/** El enlace de «Responder en Claude» (hueco H1): la sesión de Remote Control o, si no, la lista. */
export function enlaceResponder(remoto) {
  return typeof remoto === 'string' && FORMA_REMOTO.test(remoto) ? `${CLAUDE_CODE}/${remoto}` : CLAUDE_CODE
}

/**
 * Las consultas (5.2 y 6.2): una por ítem de pregunta de **tus** sesiones (S7), la que espera hace más
 * primero y los ítems de una misma llamada en su orden. Cada una con su cabecera, quién pregunta, el
 * estado («Claude te pregunta · hace 2 min» o «pregunta 1 de 2 · hace 2 min»), el enlace y si se
 * puede responder desde el celular.
 */
export function consultas(mias, ahoraMs) {
  const porSesion = new Map(mias.map(s => [s.sesion, s]))
  const lista = preguntasPendientes({ sesiones: mias }).map((q, orden) => {
    const s = porSesion.get(q.sesion)
    const total = q.pregunta.items?.length ?? 1
    const hace = `hace ${tiempoRelativo(q.desde, ahoraMs)}`
    const pj = quienPregunta(q, especieValida(s.mascota))
    const proyecto = proyectoDe(s)
    const resto = s.tarea ? `#${s.tarea}` : s.rama
    return {
      ...q, orden, proyecto, personaje: { pj: pj.pj, color: pj.color, especie: pj.especie, variante: pj.variante ?? null },
      cabecera: resto ? `${proyecto} · ${resto}` : proyecto,
      estado: total > 1 ? `pregunta ${q.indice + 1} de ${total} · ${hace}` : `${quienEnConsulta(q, s)} te pregunta · ${hace}`,
      enlace: enlaceResponder(s.remoto),
      remoto: enlaceResponder(s.remoto) !== CLAUDE_CODE,
      // La sesión toma respuestas del celular (mod v0.16, S8): la tarjeta lleva controles y «Enviar»
      respondeCelular: s.respondeCelular === true,
    }
  })
  return lista.sort((a, b) => ms(a.desde) - ms(b.desde) || a.orden - b.orden)
}

/** La línea de estado de Consultas (5.2): «2 pendientes · tienda-demo las espera juntas» o « · en 2 sesiones». */
export function lineaConsultas(lista) {
  const base = plural(lista.length, 'pendiente', 'pendientes')
  const sesiones = new Set(lista.map(c => c.sesion))
  if (lista.length > 1 && sesiones.size === 1) return `${base} · ${lista[0].proyecto} las espera juntas`
  if (sesiones.size > 1) return `${base} · en ${sesiones.size} sesiones`
  return base
}

/** El contador del botón redondo (10.4): la cifra, «9+» desde 10, o nada. */
export function textoContador(n) {
  if (!n) return null
  return n >= 10 ? '9+' : String(n)
}

/**
 * El botón redondo de Consultas (10.4): pose de Claude, contador y nombre accesible. `hayDatos`: falso
 * con el token vencido o antes de la primera lectura (no se sabe cuántas hay).
 */
export function boton({ hayDatos, mias, ahoraMs }) {
  if (!hayDatos) return { animo: 'esperando', cuenta: null, nombre: 'Consultas' }
  const n = consultas(mias, ahoraMs).length
  if (n) return { animo: 'teEspera', cuenta: textoContador(n), nombre: `Consultas, ${plural(n, 'pendiente', 'pendientes')}` }
  const duerme = !mias.length || mias.every(s => dormidaOInactiva(s, ahoraMs))
  return { animo: duerme ? 'durmiendo' : 'esperando', cuenta: null, nombre: 'Consultas, nada pendiente' }
}

/** Un compañero en Equipo (5.3): iniciales, nombre y la línea de sesiones (o «Fuera»). */
export function persona(c) {
  const n = c.sesiones.length
  const linea = c.ausente ? 'Fuera' : n ? plural(n, 'sesión abierta', 'sesiones abiertas') : 'Sin sesiones abiertas'
  return { iniciales: iniciales(c.nombre).toUpperCase(), nombre: c.nombre, linea }
}

/** El grupo «Sesión» del detalle (7.1), en orden; una fila sin dato no se dibuja. */
export function datosSesion(s, ahoraMs) {
  const filas = []
  if (s.tarea) filas.push({ clave: 'Tarea', valor: `#${s.tarea}` })
  if (s.rama) filas.push({ clave: 'Rama', valor: s.rama })
  if (s.inicio) filas.push({ clave: 'Desde', valor: `${horaArgentina(ms(s.inicio))} · lleva ${tiempoRelativo(s.inicio, ahoraMs)}` })
  if (s.ultimoTurno) filas.push({ clave: 'Último turno', valor: `hace ${tiempoRelativo(s.ultimoTurno, ahoraMs)}` })
  return filas
}

/**
 * El grupo «Equipo» del detalle (7.1): los subagentes en el orden en que se lanzaron, con el color de
 * su personaje, su pose y el estado («escribe · 4 min», «listo · hace 3 min»). Un subagente dormido
 * (terminó hace más de 6 s) dice cómo terminó, como en la PC.
 */
export function equipoSesion(s, ahoraMs) {
  const agentes = [...(s.agentes ?? [])].map((a, i) => ({ a, i })).sort((x, y) => ms(x.a.desde) - ms(y.a.desde) || x.i - y.i).map(x => x.a)
  const variantes = variantesEquipo(agentes)
  const conPregunta = new Set((s.preguntas ?? []).map(p => p.agente).filter(Boolean))
  return agentes.map(a => {
    const animo = animoSubagente(a, ahoraMs, conPregunta.has(a.id))
    const base = animo === 'durmiendo' ? a.estado : animo
    const pj = personajeSubagente(a, especieValida(s.mascota), variantes)
    return {
      id: a.id, nombre: a.nombre, tarea: a.tarea, animo, personaje: pj, color: pj.color,
      estado: `${ESTADO_CORTO[base] ?? base} · ${tiempoSubagente(a, ahoraMs)}`,
      colorEstado: colorEstado(base),
    }
  })
}

/** El grupo «En segundo plano» del detalle (7.1). */
export function procesosSesion(s, ahoraMs) {
  return (s.procesos ?? []).map(p => ({ descripcion: p.descripcion, hace: `hace ${tiempoRelativo(p.desde, ahoraMs)}` }))
}

/** La fila «Preguntas» del detalle: «1 pregunta espera», «2 preguntas esperan». */
export const textoPreguntas = n => (n === 1 ? '1 pregunta espera' : `${n} preguntas esperan`)

/** Las consultas que no estaban en la lectura anterior (`previas`: sus claves). */
export function nuevasConsultas(previas, lista) {
  return lista.filter(c => !previas.has(c.clave))
}

/** Lo que dice la región en vivo cuando llega una pregunta (11.5). */
export function anuncio(nuevas) {
  if (!nuevas.length) return ''
  return `${nuevas[0].quien} te hace una pregunta en ${nuevas[0].proyecto}.`
}
