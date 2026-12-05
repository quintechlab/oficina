// Avis (antes Oficina) de Quintech Studio: panel de presencia del equipo sobre GitHub.
//
// Cada integrante publica su presencia (repo, rama, tarea, desde cuándo) en un comentario
// propio de un Issue de un repositorio privado, con su propio `gh` autenticado. El mod lee
// los comentarios de todos cada `intervalo` segundos y dibuja la oficina.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { ComentarioPresencia, ConfigAvis, Conversa, Info, Miembro, OrdenWidget, Pr, Pregunta, Presencia, Proceso, ResultadoOrden, Subagente, Tarea, Tramo } from '../types'
import type { Llamada, PedidoPermiso } from './logica'
import {
  archivoHoras,
  avanzarTramos,
  cerrarTramoAbierto,
  estaTrabajando,
  leerArchivoHoras,
  pedidoParaPersona,
  pedidoPermiso,
  trabajadoDe,
  actividadDesdeHerramienta,
  carreraConDialogo,
  resultadoDelWidget,
  validarOrden,
  idDeOrden,
  ordenConsumida,
  MS_ENTRE_ORDENES,
  vigilarRespuesta,
  consultaBuzon,
  leerBuzon,
  borrablesDelBuzon,
  rutaComentarioBuzon,
  consultaLimpiezaBuzon,
  errorPermanenteBuzon,
  FALLAS_SEGUIDAS_BUZON,
  INTENTOS_BORRADO_BUZON,
  INTENTOS_LIMPIEZA_BUZON,
  MS_ENTRE_CONSULTAS_BUZON,
  nombreSubagente,
  subagentesEnCurso,
  anotarPaso,
  podarSubagentes,
  idProcesoDesdeResultado,
  procesoDesdeEntrada,
  avisosDeTareas,
  tareaTerminada,
  podarProcesos,
  actividadEnEspera,
  esActividadEnEspera,
  preguntaDesdeEntrada,
  latidoLocal,
  presenciaLocal,
  leerMarca,
  marcarMensaje,
  podarConversas,
  registrarMensaje,
  puedeEscribirLocal,
  ciDesdeRollup,
  choques,
  diferencias,
  estadoVisible,
  archivosDesdeStatus,
  elegirPrincipal,
  envolverComentario,
  configDesdeArchivo,
  extraerComentario,
  ponerSesion,
  podarFantasmas,
  sesionesAbiertas,
  puenteRemoto,
  comentarioDelAutor,
  quitarSesion,
  unirComentarios,
  fechaCorta,
  formatoDuracion,
  horaLocal,
  iniciales,
  mapaNombres,
  ordenar,
  esRepoLocal,
  proyectoDesdeRepo,
  proyectoDesdeCarpeta,
  resumen,
  talleDesdeCuerpo,
  tareaDesdeRama,
  tareaVacia,
} from './logica'

const PANE = 'oficina'
const TITULO = 'Avis · Quintech Studio'

// Paleta Quintech (docs/estilos/quintech.css)
const AMARILLO = '#F2B632'
const NEGRO = '#0B0D12'
const GRIS_CLARO = '#9AA0AC'
const ACENTOS = [AMARILLO, '#7FB3FF', '#8FD694', '#E78FB3']

// Cambiar el tag cuando cambie la forma de Miembro: descarta lo guardado por una versión anterior.
const miembros = atom({ plugin: 'oficina', key: 'miembros' } as const, [] as Miembro[], { shape: 'miembros-3' })
const info = atom({ plugin: 'oficina', key: 'info' } as const, {
  yo: null,
  error: null,
  actualizado: null,
  datos: '',
} as Info)

type Config = { datos: string; issue: number; intervalo: number; nombres: Record<string, string> }
type Yo = { login: string; nombre: string }
// $.store es de la máquina, compartido por todas las sesiones abiertas: lo propio de cada sesión va por su id.
type Ajustes = { tareas?: Record<string, number>; nota?: string }
type Inicio = { clave: string; inicio: string; en: number }

// Variables del módulo: arrancan de cero en cada recarga; lo durable va a $.store.
let config: Config
let yo: Yo | null = null
/** El id de máquina de esta sesión si la store no lo pudo guardar (ver `idMaquina`). */
let maquinaEnMemoria: string | null = null
let ocupado = false
let ultimaPublicacion = ''
const cacheTareas = new Map<string, { en: number; tarea: Tarea }>()
// Lo que pasa adentro de esta sesión (v0.4). Se pierde al recargar el mod: se rearma con lo que sigue pasando.
let actividad: string | null = null
const subagentes = new Map<string, Subagente>()
const preguntas = new Map<string, Pregunta>()
/** Procesos en segundo plano de esta sesión que todavía no avisaron que terminaron (v0.6), por id de tarea. */
const procesos = new Map<string, Proceso>()
/** Conversaciones con otras sesiones (v0.8), armadas con los mensajes que llegan con la marca de Avis. */
let conversa: Conversa[] = []
let publicacionPendiente: Timer | null = null
let cola: Promise<void> = Promise.resolve()
const ESPERA_PUBLICACION_MS = 15000
/** Lo último que esta sesión escribió en su archivo local; null antes de escribir o ya cerrada. */
let ultimaLocal: Presencia | null = null
/** Las sesiones que ya escribieron su cierre: nada vuelve a abrir su archivo (por sesión, ver puedeEscribirLocal). */
const cerradasLocal = new Set<string>()
/** Cada cuánto se renueva la hora del archivo local (el widget descarta lo que no late en 2 min). */
const LATIDO_LOCAL_MS = 30000
// Órdenes del widget (v0.10): mandarle un mensaje a Claude o frenar el turno en curso.
/** El turno del hilo principal que corre ahora (el id de su `turn.start`), o null si la sesión está libre. */
let turnoEnCurso: string | null = null
/**
 * Cuándo empezó o terminó el último turno del hilo principal (ISO), o el arranque de la sesión si
 * todavía no hubo ninguno (v0.12). El widget pliega la sesión que lleva más de 20 min sin turnos.
 */
let ultimoTurno: string | null = null
/** Mensajes del widget que esperan a que termine el turno en curso. */
let enCola = 0
/** Desde cuándo vale una orden: el arranque de la sesión (o del /clear). */
let arranqueOrdenesMs = 0
/** Ids de órdenes ya procesadas, y contenidos de archivos inválidos ya descartados: nada se hace dos veces. */
const ordenesVistas = new Set<string>()
let vigilandoOrdenes = false
let timerOrdenes: Timer | null = null
/**
 * La sesión es de terminal (`CLAUDE_CODE_ENTRYPOINT` = cli): solo esas se pueden cerrar desde el widget
 * (v0.11). En la app de escritorio o en VS Code, salir cerraría su ventana o su panel.
 */
let esTerminal = false
// Horas de trabajo (v0.13): los tramos en que algún agente de la sesión trabaja, en ~/.claude/oficina/horas
/** Los tramos de la sesión `sesionHoras` (la que está abierta), leídos de su archivo al arrancar. */
let tramos: readonly Tramo[] = []
let sesionHoras: string | null = null
/** El repo y la rama de la última publicación: lo que lleva un tramo nuevo. */
let donde: { repo: string | null; rama: string | null } | null = null
/** Las llamadas a herramientas en curso, por tool_use_id (el hilo principal que solo espera a un subagente). */
const llamadas = new Map<string, Llamada>()
/** Las llamadas que pidieron permiso y todavía no se resolvieron, por tool_use_id. */
const permisos = new Map<string, PedidoPermiso & { id: string }>()
/** Las mediciones y escrituras de horas van de a una, en orden. */
let colaHoras: Promise<unknown> = Promise.resolve()
// Buzón del celular (v0.16): las respuestas que el celular deja en el Issue #1 de <login>/avis-privado
let vigilandoBuzon = false
let timerBuzon: Timer | null = null
/**
 * El buzón no responde (sin repo o sin acceso, o 5 fallas seguidas): no se consulta hasta la próxima
 * pregunta, y mientras tanto la sesión no le dice al celular que puede responder.
 */
let buzonSinAcceso = false
/** Fallas seguidas de la consulta al buzón; un corte pasajero no deja de mirar. */
let fallasBuzon = 0
/** La limpieza del buzón entero (sin `since`) ya se hizo en esta sesión. */
let buzonLimpio = false
/** Intentos de esa limpieza en esta sesión: si la lista no llega, se prueba hasta 3 veces. */
let intentosLimpieza = 0
/** Ids de comentarios del buzón ya mirados: ninguno se aplica dos veces. */
const comentariosVistos = new Set<number>()
/** Por pregunta, los comentarios del buzón que se escribieron en su archivo: se borran cuando termina. */
const comentariosAplicados = new Map<string, { login: string; ids: number[] }>()
/** Comentarios del buzón con el borrado en curso, hecho o sin más intentos: no se vuelven a pedir. */
const borradosPedidos = new Set<number>()
/** Borrados que fallaron, por comentario: se reintentan en las consultas siguientes hasta 3 veces. */
const intentosBorrado = new Map<number, number>()

// ------------------------------------------------------------------ gh
async function gh($: EngineInterface, args: readonly string[], cwd?: string): Promise<string> {
  const r = await $.process.run(['gh', ...args], { cwd, timeoutMs: 25000 })
  if (r.exitCode !== 0) throw new Error((r.stderr || r.stdout).trim().split('\n')[0]?.slice(0, 240) || `gh ${args[0]} falló`)
  return r.stdout
}

async function ghJson<T>($: EngineInterface, args: readonly string[], cwd?: string): Promise<T> {
  return JSON.parse(await gh($, args, cwd)) as T
}

async function git($: EngineInterface, args: readonly string[], cwd: string): Promise<string> {
  const r = await $.process.run(['git', ...args], { cwd, timeoutMs: 15000 })
  return r.exitCode === 0 ? r.stdout : ''
}

// ------------------------------------------------------------------ store sin trabas (v0.14)
/**
 * Lee una clave de `$.store`; si la store no se puede leer, `defecto`. El 01/12 un apagón dejó el
 * archivo de la store en nulos y cada `get` fallaba: el mod dejó de publicar en todas las sesiones.
 * Lo que guarda la store es comodidad (quién soy, inicios, nota); publicar nunca depende de ella.
 */
async function leerStore<T>($: EngineInterface, clave: string, defecto: T): Promise<T> {
  return (await leerParaCambiar($, clave, defecto)) ?? defecto
}

/**
 * Como `leerStore`, pero null si la store no se pudo leer (una clave que no está da `defecto`).
 * Para leer, cambiar y volver a guardar: guardar después de una lectura fallida pisaría lo que
 * guardaron las otras sesiones (inicios, tareas, ajustes, el id de la máquina).
 */
async function leerParaCambiar<T>($: EngineInterface, clave: string, defecto: T): Promise<T | null> {
  try {
    return ((await $.store.get(clave)) as T | undefined) ?? defecto
  } catch {
    return null
  }
}

/** Guarda en `$.store` sin frenar a quien llama si la store falla (ver `leerStore`); dice si guardó. */
async function guardarStore($: EngineInterface, clave: string, valor: unknown): Promise<boolean> {
  return $.store.set(clave, valor).then(
    () => true,
    () => false,
  )
}

/** Lo que dicen los comandos que cambian ajustes cuando la store no se puede leer o escribir. */
const SIN_STORE = 'No se pudo leer o guardar la configuración del mod (la store de Claude Code falló). No se cambió nada.'

// ------------------------------------------------------------------ quién soy
async function obtenerYo($: EngineInterface): Promise<Yo> {
  if (yo) return yo
  const guardado = await leerStore<Yo | undefined>($, 'yo', undefined)
  if (guardado?.login) {
    yo = { login: guardado.login, nombre: config.nombres[guardado.login.toLowerCase()] ?? guardado.nombre }
    return yo
  }
  const u = await ghJson<{ login: string; name: string | null }>($, ['api', 'user'])
  yo = { login: u.login, nombre: config.nombres[u.login.toLowerCase()] ?? u.name ?? u.login }
  await guardarStore($, 'yo', yo)
  return yo
}

// ------------------------------------------------------------------ qué estoy haciendo
type Local = { repo: string | null; rama: string | null; archivos: string[]; cwd: string }

async function leerLocal($: EngineInterface): Promise<Local> {
  const cwd = await $.session.cwd()
  const sr = await $.session.repo()
  if (!sr) {
    // Sin git: el nombre de la carpeta abierta (salvo la del usuario o un borrador)
    const casa = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? null
    return { repo: proyectoDesdeCarpeta(cwd, casa), rama: null, archivos: [], cwd }
  }
  const repo = proyectoDesdeRepo(sr.root, sr.remote)
  const rama = (await git($, ['branch', '--show-current'], cwd)).trim() || null
  let archivos: string[] = []
  for (const base of ['origin/main', 'main', 'origin/master', 'master']) {
    const salida = await git($, ['diff', '--name-only', `${base}...HEAD`], cwd)
    if (salida.trim()) {
      archivos = salida.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 40)
      break
    }
  }
  // Lo que todavía no se commiteó también cuenta para avisar un choque
  const pendientes = archivosDesdeStatus(await git($, ['status', '--porcelain'], cwd))
  archivos = [...new Set([...archivos, ...pendientes])].slice(0, 40)
  return { repo, rama, archivos, cwd }
}

type Mio = { id: number; comentario: ComentarioPresencia } | null

async function miComentario($: EngineInterface, login: string): Promise<Mio> {
  const lista = await ghJson<Array<{ id: number; body: string; user: { login: string } }>>($, [
    'api',
    `repos/${config.datos}/issues/${config.issue}/comments?per_page=100`,
  ])
  // Si una sesión vieja dejó un segundo comentario, se escribe en el de formato nuevo y se suma lo del otro
  const mios = lista
    .filter(c => c.user.login.toLowerCase() === login.toLowerCase())
    .map(c => ({ id: c.id, esV2: c.body.includes('"v": 2'), comentario: extraerComentario(c.body) }))
    .filter((c): c is { id: number; esV2: boolean; comentario: ComentarioPresencia } => c.comentario !== null)
    .sort((x, y) => Number(y.esV2) - Number(x.esV2) || x.id - y.id)
  const destino = mios[0]
  if (!destino) return null
  return { id: destino.id, comentario: mios.slice(1).reduce((acc, c) => unirComentarios(acc, c.comentario), destino.comentario) }
}

async function escribirComentario($: EngineInterface, mio: Mio, comentario: ComentarioPresencia): Promise<void> {
  const cuerpo = envolverComentario(comentario)
  if (mio) await gh($, ['api', '-X', 'PATCH', `repos/${config.datos}/issues/comments/${mio.id}`, '-f', `body=${cuerpo}`])
  else await gh($, ['api', '-X', 'POST', `repos/${config.datos}/issues/${config.issue}/comments`, '-f', `body=${cuerpo}`])
}

/**
 * Publica el estado de ESTA sesión dentro de mi comentario, sin tocar las entradas de mis otras
 * sesiones abiertas: cada una escribe la suya. `ausente` cambia el "me fui" de la persona.
 */
async function publicar($: EngineInterface, forzar = false, ausente?: boolean): Promise<void> {
  const quien = await obtenerYo($)
  const local = await leerLocal($)
  const sesion = await $.session.id()
  const ajustes = await leerStore<Ajustes>($, 'ajustes', {})
  const tarea = ajustes.tareas?.[sesion] ?? tareaDesdeRama(local.rama)
  const ahoraMs = await $.clock.now()
  const ahora = new Date(ahoraMs).toISOString()

  const clave = `${local.repo ?? '-'}#${tarea ?? '-'}`
  // Si una lectura falla se trabaja con una copia vacía y no se guarda: guardarla pisaría las otras sesiones
  const iniciosLeidos = await leerParaCambiar<Record<string, Inicio>>($, 'inicios', {})
  const inicios = iniciosLeidos ?? {}
  const previo = inicios[sesion]
  const inicio = previo && previo.clave === clave ? previo.inicio : ahora
  inicios[sesion] = { clave, inicio, en: ahoraMs }
  for (const [id, v] of Object.entries(inicios)) if (ahoraMs - v.en > 24 * 3600000) delete inicios[id]
  if (iniciosLeidos) await guardarStore($, 'inicios', inicios)
  const tareasLeidas = await leerParaCambiar<Record<string, string>>($, 'tareas', {})
  const tareas = tareasLeidas ?? {}
  if (tarea && !tareas[clave]) {
    tareas[clave] = ahora
    if (tareasLeidas) await guardarStore($, 'tareas', tareas)
  }

  const p: Presencia = {
    v: 1,
    sesion,
    usuario: quien.login,
    nombre: quien.nombre,
    estado: 'trabajando',
    repo: local.repo,
    rama: local.rama,
    tarea,
    nota: ajustes.nota ?? null,
    inicio,
    tareaDesde: tarea ? (tareas[clave] ?? null) : null,
    actualizado: ahora,
    archivos: local.archivos,
    actividad,
    agentes: podarSubagentes([...subagentes.values()], ahoraMs),
    preguntas: [...preguntas.values()],
    // Desde la v0.5 el widget puede responder las preguntas de esta sesión
    puedeResponder: true,
    // Desde la v0.16 también el celular, por el buzón (Issue #1 de <login>/avis-privado), mientras se lo pueda leer
    respondeCelular: !buzonSinAcceso,
    // Desde la v0.6: los procesos en segundo plano que la sesión espera (los de más de 2 h se olvidan)
    procesos: podarVivos(ahoraMs),
    // Desde la v0.8: con qué otras sesiones habla (nunca qué se dicen)
    conversa: (conversa = podarConversas(conversa, ahoraMs)),
    // Desde la v0.10: el widget le puede mandar mensajes y frenarla (archivo en ~/.claude/oficina/ordenes)
    puedeControlar: true,
    enCola,
    enTurno: turnoEnCurso !== null,
    // Desde la v0.11: el widget la puede cerrar, solo si es de terminal
    puedeCerrar: esTerminal,
    // Desde la v0.12: el último turno, para plegar la sesión que quedó quieta
    ultimoTurno: (ultimoTurno ??= ahora),
    // Desde la v0.14: de qué máquina es, para descartar las sesiones que Claude Code ya cerró
    maquina: await idMaquina($),
  }
  // La carpeta (v0.11) y el tiempo trabajado (v0.13) van solo en el archivo local: `p`, lo que se
  // publica en GitHub, no los lleva
  await escribirEstadoLocal($, presenciaLocal(p, local.cwd, sesionHoras === sesion ? trabajadoDe(tramos) : { ms: 0, desde: null }))
  // Un cambio de rama (o de repo) parte el tramo abierto; también los procesos olvidados a las 2 h
  donde = { repo: local.repo, rama: local.rama }
  medirHoras($)
  // La mascota y los nombres que eligió en el widget (v0.17): viajan arriba del comentario para el celular
  const configWidget = await leerConfigWidget($)
  // Sin cambios de fondo desde la última vez: no gastar llamadas (el latido igual publica cada 5 min)
  const huella = JSON.stringify({ ...p, actualizado: '', ausente, configWidget })
  if (!forzar && huella === ultimaPublicacion) return
  const mio = await miComentario($, quien.login)
  // Antes de poner la propia, saca las de esta máquina que Claude Code ya no tiene abiertas (v0.14).
  // `abiertas` es null si esta sesión no figura en el registro: entonces no poda ni se marca registrada
  const { abiertas, remoto } = await abiertasEnClaude($, sesion)
  const podado = mio?.comentario ? podarFantasmas(mio.comentario, p.maquina ?? '', abiertas, ahoraMs) : null
  // Con Remote Control activo, su id viaja para que el celular abra esta sesión (v0.15); si se activa
  // sin otro cambio, llega con el latido de 5 min
  const publicada: Presencia = { ...p, ...(abiertas ? { registrada: true } : {}), ...(remoto ? { remoto } : {}) }
  await escribirComentario($, mio, ponerSesion(podado, publicada, ahoraMs, { ausente, config: configWidget }))
  ultimaPublicacion = huella
}

// ------------------------------------------------------------------ agentes en paralelo (v0.4)

/**
 * Id al azar de esta máquina (v0.14): se crea una vez y queda en `$.store`, que comparten todas las
 * sesiones de la máquina. Se lee cada vez para que, si dos sesiones lo crean a la par, gane el guardado.
 * Si la store falla, el de esta sesión queda en memoria: estable mientras dure la sesión. Solo se
 * guarda cuando la store se leyó y no tenía id: con una lectura fallida, guardarlo pisaría el de la
 * máquina y las entradas viejas dejarían de reconocerse como de esta máquina.
 */
async function idMaquina($: EngineInterface): Promise<string> {
  const guardada = await leerParaCambiar<unknown>($, 'maquina', undefined)
  if (typeof guardada === 'string' && guardada) return guardada
  maquinaEnMemoria ??= `${(await $.clock.now()).toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  if (guardada !== null) await guardarStore($, 'maquina', maquinaEnMemoria)
  return maquinaEnMemoria
}

/**
 * Las sesiones que Claude Code tiene abiertas en esta máquina (`~/.claude/sessions/<pid>.json`, v0.14):
 * `abiertas` es null si no se pudo leer el registro o la sesión `propia` no figura en él; `remoto`, el id
 * de Remote Control de la propia si está activo (v0.15).
 */
async function abiertasEnClaude($: EngineInterface, propia: string): Promise<{ abiertas: Set<string> | null; remoto: string | null }> {
  const nada = { abiertas: null, remoto: null }
  const casa = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))
  if (!casa) return nada
  const carpeta = `${casa.replace(/\\/g, '/')}/.claude/sessions`
  const entradas = await $.fs.list(carpeta).catch(() => null)
  if (!entradas) return nada
  const archivos = entradas.filter(e => e.kind === 'file' && /^\d+\.json$/.test(e.name))
  const textos = await Promise.all(archivos.map(e => $.fs.read(`${carpeta}/${e.name}`).then(t => String(t)).catch(() => null)))
  return { abiertas: sesionesAbiertas(textos, propia), remoto: puenteRemoto(textos, propia) }
}

/**
 * La configuración que el widget de escritorio deja en `~/.claude/oficina/config.json` (v0.17): la
 * mascota y los nombres. Null sin widget, sin archivo o con uno roto: entonces el comentario conserva
 * la que ya tenía (la publicó otra PC).
 */
async function leerConfigWidget($: EngineInterface): Promise<ConfigAvis | null> {
  const casa = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))
  if (!casa) return null
  const ruta = `${casa.replace(/\\/g, '/')}/.claude/oficina/config.json`
  // Sin widget no hay archivo: se pregunta antes, así el motor no anota una lectura fallida cada vez
  if (!(await $.fs.exists(ruta).catch(() => false))) return null
  return configDesdeArchivo(await $.fs.read(ruta).then(t => String(t)).catch(() => null))
}

/** Carpeta donde cada sesión deja su estado en vivo para el widget de escritorio. */
async function carpetaLocal($: EngineInterface): Promise<string | null> {
  const casa = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))
  return casa ? `${casa.replace(/\\/g, '/')}/.claude/oficina/sesiones` : null
}

/**
 * Un mensaje que llegó de otra sesión (v0.8): si trae la marca de Avis, anota la conversación,
 * publica sin esperar al debounce (el widget hace cruzar el mensaje cuando lo ve) y devuelve el texto
 * sin la marca; null si no trae marca. Un mensaje de esta misma sesión (a uno de sus subagentes) solo
 * pierde la marca: no es una conversación.
 */
async function recibirMarca($: EngineInterface, texto: string): Promise<string | null> {
  const marca = leerMarca(texto)
  if (!marca) return null
  if (marca.sesion !== (await $.session.id())) {
    const cuando = new Date(await $.clock.now()).toISOString()
    conversa = registrarMensaje(conversa, { con: marca.sesion, conRepo: marca.repo, de: 'otro', cuando })
    cola = cola.then(() => publicar($)).catch(() => undefined)
  }
  return marca.texto
}

/** Archivo donde el widget deja la respuesta a una pregunta (`respuestas/<id de la pregunta>.json`). */
async function rutaRespuesta($: EngineInterface, id: string): Promise<string | null> {
  const carpeta = await carpetaLocal($)
  if (!carpeta || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return null
  return `${carpeta.replace(/\/sesiones$/, '')}/respuestas/${id}.json`
}

/** Espera `ms` con el reloj del motor; termina antes si se aborta. */
function esperarCortable($: EngineInterface, ms: number, senal: AbortSignal): Promise<void> {
  return new Promise(resolver => {
    if (senal.aborted) return resolver()
    const t = $.clock.after(ms, () => resolver())
    senal.addEventListener('abort', () => { t.cancel(); resolver() }, { once: true })
  })
}

// ------------------------------------------------------------------ buzón del celular (v0.16)

/** Sube con cada vigilancia nueva: una consulta de una vigilancia anterior que vuelve tarde no sigue. */
let rondaBuzon = 0

/**
 * Mira el buzón cada 10 s mientras la sesión tiene preguntas pendientes. Un corte pasajero no la
 * frena; sin repo o sin acceso (401, 403, 404), o tras 5 fallas seguidas, para hasta la próxima
 * pregunta, deja de ofrecerle respuestas al celular y lo anota una sola vez: nunca avisa en bucle.
 */
function vigilarBuzon($: EngineInterface): void {
  if (vigilandoBuzon || buzonSinAcceso) return
  vigilandoBuzon = true
  const ronda = ++rondaBuzon
  const vuelta = (): void => {
    if (!vigilandoBuzon || ronda !== rondaBuzon) return
    try {
      timerBuzon = $.clock.after(MS_ENTRE_CONSULTAS_BUZON, () => {
        timerBuzon = null
        void revisarBuzon($).then(
          sigue => {
            if (ronda !== rondaBuzon) return
            fallasBuzon = 0
            if (sigue) vuelta()
            else dejarDeVigilarBuzon()
          },
          err => {
            if (ronda !== rondaBuzon) return
            const mensaje = err instanceof Error ? err.message : String(err)
            fallasBuzon++
            if (!errorPermanenteBuzon(mensaje) && fallasBuzon < FALLAS_SEGUIDAS_BUZON) {
              vuelta()
              return
            }
            buzonSinAcceso = true
            dejarDeVigilarBuzon()
            // El celular deja de ofrecer «Enviar» para esta sesión
            publicarPronto($)
            try {
              $.ui.log(`oficina: el buzón del celular no respondió (${mensaje}); se vuelve a mirar con la próxima pregunta`, { to: 'debug' })
            } catch {
              // Registrar nunca rompe la sesión
            }
          },
        )
      })
    } catch {
      vigilandoBuzon = false
    }
  }
  vuelta()
}

function dejarDeVigilarBuzon(): void {
  vigilandoBuzon = false
  timerBuzon?.cancel()
  timerBuzon = null
}

/**
 * Una consulta al buzón: lo que el celular respondió a una pregunta pendiente de esta sesión se
 * escribe en `respuestas/<pregunta>.json`, y la vigilancia de siempre (`vigilarRespuesta`) decide si
 * vale. Dice si hay que seguir mirando; tira si gh falla.
 */
async function revisarBuzon($: EngineInterface): Promise<boolean> {
  if (preguntas.size === 0) return false
  // Sin carpeta local no hay dónde dejar la respuesta: no se consulta en vano
  if (!(await carpetaLocal($))) return false
  const quien = await obtenerYo($)
  const ruta = consultaBuzon(quien.login, [...preguntas.values()])
  if (!ruta) return false
  if (!buzonLimpio && intentosLimpieza < INTENTOS_LIMPIEZA_BUZON) {
    intentosLimpieza++
    await limpiarBuzon($, quien.login)
  }
  const lista = await ghJson<unknown>($, ['api', ruta])
  const sesion = await $.session.id()
  // Las pendientes de después de la consulta: una pregunta que terminó mientras gh tardaba ya no se responde
  const destino = { login: quien.login, sesion, pendientes: [...preguntas.values()] }
  const { aplicar, descartados } = leerBuzon(lista, destino, comentariosVistos)
  for (const id of descartados) comentariosVistos.add(id)
  // Lo propio que ya no sirve no queda en el Issue: el texto libre puede ser sensible
  borrarComentarios($, quien.login, borrablesDelBuzon(lista, destino, await $.clock.now(), borradosPedidos))
  for (const a of aplicar) {
    const archivo = await rutaRespuesta($, a.pregunta)
    if (!archivo || !preguntas.has(a.pregunta)) continue
    // Se anotan antes de escribir: si la pregunta termina durante la escritura, igual se borran
    const previos = comentariosAplicados.get(a.pregunta)?.ids ?? []
    comentariosAplicados.set(a.pregunta, { login: quien.login, ids: [...new Set([...previos, ...a.comentarios])] })
    const escrito = await $.fs.write(archivo, JSON.stringify(a.archivo)).then(
      () => true,
      () => false,
    )
    // Si no se pudo escribir, la próxima consulta lo vuelve a intentar
    if (escrito) for (const id of a.comentarios) comentariosVistos.add(id)
  }
  return preguntas.size > 0
}

/** Borra del buzón los comentarios que se escribieron para `pregunta`, que ya terminó; si falla, sigue. */
function borrarDelBuzon($: EngineInterface, pregunta: string): void {
  const aplicados = comentariosAplicados.get(pregunta)
  comentariosAplicados.delete(pregunta)
  if (aplicados) borrarComentarios($, aplicados.login, aplicados.ids)
}

/**
 * Una vez por sesión, mira el buzón entero (sin `since`) y borra lo propio que ya no sirve: lo de más
 * de 24 h de cualquier sesión (la regla es la antigüedad: así se va lo que la ventana de las preguntas
 * no ve) y lo de esta sesión sin pregunta pendiente. Si la lista no llega, se reintenta en la próxima
 * consulta, hasta 3 veces por sesión.
 */
async function limpiarBuzon($: EngineInterface, login: string): Promise<void> {
  const ruta = consultaLimpiezaBuzon(login)
  if (!ruta) return
  const lista = await ghJson<unknown>($, ['api', ruta]).catch(() => null)
  if (lista === null) return
  buzonLimpio = true
  const destino = { login, sesion: await $.session.id(), pendientes: [...preguntas.values()] }
  borrarComentarios($, login, borrablesDelBuzon(lista, destino, await $.clock.now(), borradosPedidos))
}

/** Pide borrar cada comentario del buzón; si falla, sigue sin avisar y lo reintenta en otra consulta, hasta 3 veces. */
function borrarComentarios($: EngineInterface, login: string, ids: readonly number[]): void {
  for (const id of ids) {
    const ruta = rutaComentarioBuzon(login, id)
    if (!ruta || borradosPedidos.has(id)) continue
    borradosPedidos.add(id)
    void gh($, ['api', '-X', 'DELETE', ruta]).catch(() => {
      const intentos = (intentosBorrado.get(id) ?? 0) + 1
      intentosBorrado.set(id, intentos)
      if (intentos < INTENTOS_BORRADO_BUZON) borradosPedidos.delete(id)
    })
  }
}

// ------------------------------------------------------------------ órdenes del widget (v0.10)

/** Archivo donde el widget deja una orden para la sesión `sesion` (`ordenes/<id de la sesión>.json`). */
async function rutaOrden($: EngineInterface, sesion: string): Promise<string | null> {
  const carpeta = await carpetaLocal($)
  if (!carpeta || !/^[A-Za-z0-9_-]{1,128}$/.test(sesion)) return null
  return `${carpeta.replace(/\/sesiones$/, '')}/ordenes/${sesion}.json`
}

/** Mira cada segundo si el widget dejó una orden para esta sesión, hasta que la sesión termina. */
function vigilarOrdenes($: EngineInterface): void {
  if (vigilandoOrdenes) return
  vigilandoOrdenes = true
  const vuelta = (): void => {
    if (!vigilandoOrdenes) return
    try {
      timerOrdenes = $.clock.after(MS_ENTRE_ORDENES, () => {
        timerOrdenes = null
        void revisarOrden($)
          .catch(() => undefined)
          .then(vuelta)
      })
    } catch {
      vigilandoOrdenes = false
    }
  }
  vuelta()
}

function dejarDeVigilarOrdenes(): void {
  vigilandoOrdenes = false
  timerOrdenes?.cancel()
  timerOrdenes = null
}

/**
 * Lee la orden de esta sesión y, si es nueva y válida, la ejecuta; después reescribe el archivo con
 * el resultado para el widget. Solo el archivo con el id propio: nunca la orden de otra sesión.
 */
async function revisarOrden($: EngineInterface): Promise<void> {
  const ruta = await rutaOrden($, await $.session.id())
  if (!ruta) return
  // Sin orden (lo normal) no se lee: el motor anota en stderr cada lectura que falla, y esa cola es
  // lo que VS Code muestra cuando el proceso termina
  if (!(await $.fs.exists(ruta).catch(() => false))) return
  const texto = await $.fs.read(ruta).then(t => String(t)).catch(() => null)
  if (texto === null || ordenesVistas.has(`archivo:${texto}`)) return
  let datos: unknown = null
  try {
    datos = JSON.parse(texto)
  } catch {
    datos = null
  }
  if (datos && typeof datos === 'object' && (datos as { consumida?: unknown }).consumida === true) return
  const id = idDeOrden(datos)
  if (id && ordenesVistas.has(`id:${id}`)) return
  const ahoraMs = await $.clock.now()
  const v = validarOrden(datos, { arranqueMs: arranqueOrdenesMs, ahoraMs })
  let resultado: { resultado: ResultadoOrden; motivo?: string }
  if ('error' in v) {
    // Anotada por su contenido: si el archivo no cambia, no se reescribe en cada vuelta
    ordenesVistas.add(`archivo:${texto}`)
    resultado = { resultado: 'descartada', motivo: v.error }
  } else {
    ordenesVistas.add(`id:${v.orden.id}`)
    resultado = await ejecutarOrden($, v.orden)
  }
  const cuando = new Date(await $.clock.now()).toISOString()
  await $.fs.write(ruta, JSON.stringify(ordenConsumida(id, resultado.resultado, cuando, resultado.motivo))).catch(() => undefined)
}

/** Ejecuta una orden válida. Nunca tira: un rechazo del motor es un resultado `fallo`. */
async function ejecutarOrden($: EngineInterface, orden: OrdenWidget): Promise<{ resultado: ResultadoOrden; motivo?: string }> {
  if (orden.tipo === 'mensaje') {
    // El motor lo encola y arranca su turno cuando la sesión queda libre (D3: "Entra al terminar").
    // `asUser`: Claude lo lee como palabras del usuario, sin el marco del mod (decisión del 22/11)
    void $.prompt.submit({ text: orden.texto, asUser: true }).catch(err => {
      try {
        $.ui.log(`oficina: no se pudo enviar el mensaje del widget (${err instanceof Error ? err.message : String(err)})`, { to: 'debug' })
      } catch {
        // Registrar nunca rompe la sesión
      }
    })
    if (turnoEnCurso === null) return { resultado: 'enviado' }
    enCola += 1
    cola = cola.then(() => publicar($)).catch(() => undefined)
    return { resultado: 'en-cola' }
  }
  if (orden.tipo === 'cerrar') return cerrarSesion($)
  const turnId = turnoEnCurso
  if (turnId === null) return { resultado: 'sin-turno' }
  try {
    await $.turn.abort({ turnId })
  } catch (err) {
    return { resultado: 'fallo', motivo: err instanceof Error ? err.message : String(err) }
  }
  if (turnoEnCurso === turnId) turnoEnCurso = null
  actividad = actividadEnEspera(procesos.size)
  medirHoras($)
  cola = cola.then(() => publicar($)).catch(() => undefined)
  return { resultado: 'frenado' }
}

/**
 * Cierra la sesión (v0.11) como si el usuario escribiera /exit: corta antes el turno en curso (un
 * comando espera a que la sesión quede libre) y sale. Medido el 23/11 contra Claude Code 2.1.331:
 * `$.command.run({ command: 'exit' })` resuelve enseguida y la sesión termina unos 2 s después con
 * `session.end` `prompt_input_exit`, que marca el archivo local como cerrado; el resultado `cerrando`
 * llega a escribirse antes. Solo en una sesión de terminal.
 */
async function cerrarSesion($: EngineInterface): Promise<{ resultado: ResultadoOrden; motivo?: string }> {
  if (!esTerminal) return { resultado: 'descartada', motivo: 'solo se cierran las sesiones de terminal' }
  const turnId = turnoEnCurso
  if (turnId !== null) {
    // Si no se puede cortar, igual se sale: /exit queda esperando a que termine el turno
    await $.turn.abort({ turnId }).catch(() => undefined)
    if (turnoEnCurso === turnId) turnoEnCurso = null
  }
  try {
    await $.command.run({ command: 'exit' })
  } catch (err) {
    return { resultado: 'fallo', motivo: err instanceof Error ? err.message : String(err) }
  }
  return { resultado: 'cerrando' }
}

/** Escribe el estado de esta sesión en un archivo propio; el widget lee la carpeta entera. */
async function escribirEstadoLocal($: EngineInterface, p: Presencia, cerrada = false): Promise<void> {
  const carpeta = await carpetaLocal($)
  if (!carpeta || !puedeEscribirLocal(cerradasLocal, p.sesion)) return
  if (!cerrada) ultimaLocal = p
  await $.fs.write(`${carpeta}/${p.sesion}.json`, JSON.stringify({ ...p, cerrada }, null, 2)).catch(() => undefined)
}

/**
 * Escribe al instante en el archivo local si hay un turno que frenar (v0.10), sin git ni GitHub:
 * el botón Frenar del widget no puede esperar al debounce de 15 s de la publicación.
 */
async function escribirTurnoLocal($: EngineInterface): Promise<void> {
  const ahora = new Date(await $.clock.now()).toISOString()
  ultimoTurno = ahora
  if (!ultimaLocal) return
  await escribirEstadoLocal($, { ...ultimaLocal, actividad, enCola, enTurno: turnoEnCurso !== null, actualizado: ahora, ultimoTurno })
}

/** Renueva la hora del archivo local sin consultar git ni GitHub; con un tramo abierto, también la del de horas. */
async function latirLocal($: EngineInterface): Promise<void> {
  const ahora = new Date(await $.clock.now()).toISOString()
  const p = latidoLocal(ultimaLocal, ahora)
  if (p) await escribirEstadoLocal($, p)
  enColaHoras(async () => {
    if (await medir($)) return
    const sesion = sesionHoras
    if (sesion && trabajadoDe(tramos).desde !== null) await guardarHoras($, sesion, new Date(await $.clock.now()).toISOString())
  })
}

// ------------------------------------------------------------------ horas de trabajo (v0.13)

/** Archivo de horas de la sesión `sesion` (`horas/<id de la sesión>.json`), junto a `sesiones/`. */
async function rutaHoras($: EngineInterface, sesion: string): Promise<string | null> {
  const carpeta = await carpetaLocal($)
  if (!carpeta || !/^[A-Za-z0-9_-]{1,128}$/.test(sesion)) return null
  return `${carpeta.replace(/\/sesiones$/, '')}/horas/${sesion}.json`
}

/** Pone una tarea de horas en la cola: de a una, en orden, y nunca tira hacia el hook que la pidió. */
function enColaHoras(tarea: () => Promise<unknown>): Promise<unknown> {
  colaHoras = colaHoras.then(tarea).catch(() => undefined)
  return colaHoras
}

/** Vuelve a mirar si la sesión trabaja; lo llaman los hooks que cambian algo de lo que lo decide. */
function medirHoras($: EngineInterface): void {
  void enColaHoras(() => medir($))
}

/**
 * Lee el archivo de horas de la sesión la primera vez que se mide (al arrancar, tras /reload-plugins y
 * con el id nuevo de un /clear o un /resume). Un tramo abierto que quedó ahí se cierra en su
 * `actualizado` y el archivo se reescribe.
 */
async function cargarHoras($: EngineInterface, sesion: string): Promise<void> {
  if (sesionHoras === sesion) return
  sesionHoras = sesion
  tramos = []
  const ruta = await rutaHoras($, sesion)
  // Sin archivo (lo normal en una sesión nueva) no se lee: el motor anota en stderr cada lectura que falla
  if (!ruta || !(await $.fs.exists(ruta).catch(() => false))) return
  const leido = leerArchivoHoras(await $.fs.read(ruta).then(t => String(t)).catch(() => null))
  tramos = leido.tramos
  if (leido.corregido) await guardarHoras($, sesion, new Date(await $.clock.now()).toISOString())
}

/** Mira si la sesión trabaja y, si cambió algún tramo, escribe. Devuelve si escribió. */
async function medir($: EngineInterface): Promise<boolean> {
  const sesion = await $.session.id()
  if (!puedeEscribirLocal(cerradasLocal, sesion)) return false
  await cargarHoras($, sesion)
  const trabajando = estaTrabajando({
    turno: turnoEnCurso !== null,
    subagentes: [...subagentes.values()],
    preguntas: [...preguntas.values()],
    permisos: [...permisos.values()],
    llamadas: [...llamadas.values()],
    procesos: procesos.size,
  })
  // El repo y la rama solo hacen falta para abrir un tramo; antes de la primera publicación se leen acá
  if (trabajando && !donde) {
    const local = await leerLocal($)
    donde ??= { repo: local.repo, rama: local.rama }
  }
  const ahora = new Date(await $.clock.now()).toISOString()
  const nuevos = avanzarTramos(tramos, { trabajando, ...(donde ?? { repo: null, rama: null }), ahora })
  if (nuevos === tramos) return false
  tramos = nuevos
  await guardarHoras($, sesion, ahora)
  return true
}

/**
 * Escribe el archivo de horas completo y, si cambió lo trabajado, el archivo local de la sesión (el
 * widget muestra el reloj en vivo con `trabajado`).
 */
async function guardarHoras($: EngineInterface, sesion: string, ahora: string): Promise<void> {
  const ruta = await rutaHoras($, sesion)
  if (!ruta || !puedeEscribirLocal(cerradasLocal, sesion)) return
  await $.fs.write(ruta, JSON.stringify(archivoHoras(sesion, ahora, tramos), null, 2)).catch(() => undefined)
  const trabajado = trabajadoDe(tramos)
  const antes = ultimaLocal?.trabajado
  if (ultimaLocal && ultimaLocal.sesion === sesion && (antes?.ms !== trabajado.ms || antes?.desde !== trabajado.desde)) {
    await escribirEstadoLocal($, { ...ultimaLocal, trabajado })
  }
}

/** Al terminar la sesión: cierra el tramo abierto y olvida sus tramos (la que siga tras un /clear tiene los suyos). */
async function cerrarHoras($: EngineInterface, sesion: string): Promise<void> {
  if (sesionHoras !== sesion) return
  const ahora = new Date(await $.clock.now()).toISOString()
  const cerrados = cerrarTramoAbierto(tramos, ahora)
  if (cerrados !== tramos) {
    tramos = cerrados
    await guardarHoras($, sesion, ahora)
  }
  // Que ninguna medición en vuelo la reabra (cerrarEstadoLocal hace lo mismo con el archivo local)
  cerradasLocal.add(sesion)
  sesionHoras = null
  tramos = []
}

/** Un agente terminó su turno: los pedidos de permiso y las llamadas que le quedaron colgados ya no esperan nada. */
function soltarDeAgente(agente: string | null): void {
  for (const [id, p] of permisos) if (p.agente === agente) permisos.delete(id)
  for (const [id, l] of llamadas) if (l.agente === agente) llamadas.delete(id)
}

/** Marca cerrada la sesión en su archivo local, para que el widget la saque. */
async function cerrarEstadoLocal($: EngineInterface, sesion: string): Promise<void> {
  const carpeta = await carpetaLocal($)
  // Que ningún latido ni publicación en vuelo la reviva
  ultimaLocal = null
  cerradasLocal.add(sesion)
  if (!carpeta) return
  const ahora = new Date(await $.clock.now()).toISOString()
  await $.fs.write(`${carpeta}/${sesion}.json`, JSON.stringify({ sesion, cerrada: true, actualizado: ahora })).catch(() => undefined)
}

/**
 * Publica cambios de agentes sin saturar GitHub: junta los que llegan seguidos (varios
 * subagentes lanzados a la vez) y publica una sola vez, de a una publicación por vez.
 */
function publicarPronto($: EngineInterface): void {
  if (publicacionPendiente) return
  publicacionPendiente = $.clock.after(ESPERA_PUBLICACION_MS, () => {
    publicacionPendiente = null
    cola = cola.then(() => publicar($)).catch(() => undefined)
  })
}

/** Los procesos que siguen vivos (olvida los de más de 2 h sin aviso) y, si la sesión espera, su cuenta. */
function podarVivos(ahoraMs: number): Proceso[] {
  const vivos = podarProcesos([...procesos.values()], ahoraMs)
  if (vivos.length !== procesos.size) {
    const ids = new Set(vivos.map(p => p.id))
    for (const id of procesos.keys()) if (!ids.has(id)) procesos.delete(id)
    refrescarEspera()
  }
  return vivos
}

/** Si la sesión está esperando, "esperando N procesos" o "esperándote" según cuántos quedan. */
function refrescarEspera(): void {
  if (esActividadEnEspera(actividad)) actividad = actividadEnEspera(procesos.size)
}

/** Anota el proceso si la llamada de la sesión quedó corriendo en segundo plano. Nunca tira. */
async function anotarProceso($: EngineInterface, e: { agentId?: string }, resultado: unknown): Promise<void> {
  try {
    if (e.agentId !== undefined) return
    const id = idProcesoDesdeResultado(resultado)
    if (!id) return
    procesos.set(id, procesoDesdeEntrada(id, e as unknown as Readonly<Record<string, unknown>>, new Date(await $.clock.now()).toISOString()))
    medirHoras($)
    publicarPronto($)
  } catch {
    // Observar nunca rompe la llamada
  }
}

/** Un proceso terminó (su aviso o TaskStop): sale de la lista y se publica pronto. */
function quitarProceso($: EngineInterface, id: string): void {
  if (!procesos.delete(id)) return
  refrescarEspera()
  medirHoras($)
  publicarPronto($)
}

/** Saca la entrada de una sesión al cerrarla; mis otras sesiones abiertas siguen publicando la suya. */
async function retirar($: EngineInterface, sesion: string): Promise<void> {
  const quien = await obtenerYo($)
  const mio = await miComentario($, quien.login)
  if (!mio) return
  const ahora = new Date(await $.clock.now()).toISOString()
  await escribirComentario($, mio, quitarSesion(mio.comentario, sesion, ahora))
}

// ------------------------------------------------------------------ qué hacen los demás
async function leerTarea($: EngineInterface, repo: string, numero: number, ahoraMs: number): Promise<Tarea | null> {
  const clave = `${repo}#${numero}`
  const c = cacheTareas.get(clave)
  if (c && ahoraMs - c.en < 5 * 60000) return c.tarea
  try {
    const i = await ghJson<{ title: string; body: string | null; state: string; html_url: string }>($, ['api', `repos/${repo}/issues/${numero}`])
    const tarea: Tarea = {
      ...tareaVacia(numero, i.html_url),
      titulo: i.title,
      talle: talleDesdeCuerpo(i.body),
      abierta: i.state === 'open',
    }
    await completarTablero($, repo, numero, tarea)
    cacheTareas.set(clave, { en: ahoraMs, tarea })
    return tarea
  } catch {
    return null
  }
}

/** Campos "Talle", "Tiempo real" y "Status" del tablero de Projects, si el Issue está en uno. */
async function completarTablero($: EngineInterface, repo: string, numero: number, tarea: Tarea): Promise<void> {
  const [owner, name] = repo.split('/')
  const consulta = `query($owner:String!,$name:String!,$n:Int!){repository(owner:$owner,name:$name){issue(number:$n){projectItems(first:5){nodes{fieldValues(first:20){nodes{__typename ... on ProjectV2ItemFieldNumberValue{number field{... on ProjectV2FieldCommon{name}}} ... on ProjectV2ItemFieldSingleSelectValue{name field{... on ProjectV2FieldCommon{name}}}}}}}}}}`
  try {
    const r = await ghJson<{
      data?: { repository?: { issue?: { projectItems?: { nodes?: Array<{ fieldValues?: { nodes?: Array<Record<string, unknown>> } }> } } } }
    }>($, ['api', 'graphql', '-f', `query=${consulta}`, '-F', `owner=${owner}`, '-F', `name=${name}`, '-F', `n=${numero}`])
    const items = r.data?.repository?.issue?.projectItems?.nodes ?? []
    for (const item of items) {
      for (const v of item.fieldValues?.nodes ?? []) {
        const campo = String((v.field as { name?: string } | undefined)?.name ?? '').toLowerCase()
        if (campo === 'tiempo real' && typeof v.number === 'number') tarea.horasRegistradas = v.number
        if (campo === 'status' && typeof v.name === 'string') tarea.estadoTablero = v.name
        if (campo === 'talle' && typeof v.name === 'string' && (v.name === 'S' || v.name === 'M')) tarea.talle = v.name
      }
    }
  } catch {
    // Sin tablero o sin permiso "project": se muestra lo que hay.
  }
}

async function leerPrs($: EngineInterface, repo: string, login: string): Promise<Pr[]> {
  try {
    const lista = await ghJson<Array<{ number: number; title: string; url: string; isDraft: boolean; statusCheckRollup: unknown }>>($, [
      'pr', 'list', '--repo', repo, '--author', login, '--state', 'open', '--limit', '10',
      '--json', 'number,title,url,isDraft,statusCheckRollup',
    ])
    return lista.map(pr => ({ numero: pr.number, titulo: pr.title, url: pr.url, borrador: pr.isDraft, ci: ciDesdeRollup(pr.statusCheckRollup) }))
  } catch {
    return []
  }
}

async function leerUltimoCommit($: EngineInterface, repo: string, login: string): Promise<Miembro['ultimoCommit']> {
  try {
    const lista = await ghJson<Array<{ commit: { message: string; author: { date: string } } }>>($, [
      'api', `repos/${repo}/commits?author=${encodeURIComponent(login)}&per_page=1`,
    ])
    const c = lista[0]
    return c ? { fecha: c.commit.author.date, mensaje: (c.commit.message.split('\n')[0] ?? '').slice(0, 80) } : null
  } catch {
    return null
  }
}

async function refrescar($: EngineInterface): Promise<void> {
  if (ocupado) return
  ocupado = true
  try {
    const quien = yo ?? (await obtenerYo($).catch(() => null))
    const ahoraMs = await $.clock.now()
    const comentarios = await ghJson<Array<{ id: number; body: string; user?: { login?: string } }>>($, [
      'api', `repos/${config.datos}/issues/${config.issue}/comments?per_page=100`,
    ])
    // Una ficha por persona, aunque tenga más de un comentario (ver unirComentarios); solo lo que
    // cada una publica de sí misma
    const porPersona = new Map<string, ComentarioPresencia>()
    for (const c of comentarios) {
      const comentario = comentarioDelAutor(c.body, c.user?.login)
      if (!comentario) continue
      const clave = comentario.usuario.toLowerCase()
      porPersona.set(clave, unirComentarios(porPersona.get(clave), comentario))
    }
    const lista: Miembro[] = []
    for (const comentario of porPersona.values()) {
      const elegida = elegirPrincipal(comentario, ahoraMs)
      const nombre = config.nombres[comentario.usuario.toLowerCase()] ?? comentario.nombre
      const presencia: Presencia = { ...elegida.presencia, nombre }
      const otras = elegida.otras.map(o => ({ ...o, nombre }))
      const sesiones = elegida.todas.map(s => ({ ...s, nombre }))
      // Un repo sin remoto de GitHub no tiene Issues, PRs ni commits que consultar allá
      const enGithub = presencia.repo && !esRepoLocal(presencia.repo) ? presencia.repo : null
      const tarea = enGithub && presencia.tarea ? await leerTarea($, enGithub, presencia.tarea, ahoraMs) : null
      const prs = enGithub ? await leerPrs($, enGithub, presencia.usuario) : []
      const ultimoCommit = enGithub ? await leerUltimoCommit($, enGithub, presencia.usuario) : null
      lista.push({ presencia, otras, sesiones, tarea, prs, ultimoCommit, esYo: !!quien && presencia.usuario.toLowerCase() === quien.login.toLowerCase() })
    }
    const ordenada = ordenar(lista)
    const antes = await read($, miembros)
    if (antes.length > 0) {
      for (const aviso of diferencias(antes, ordenada, quien?.login ?? null)) $.ui.toast(aviso, { timeoutMs: 7000 })
      const previos = new Set(choques(antes, quien?.login ?? null).map(c => `${c.con}:${c.archivos.join(',')}`))
      for (const ch of choques(ordenada, quien?.login ?? null)) {
        if (!previos.has(`${ch.con}:${ch.archivos.join(',')}`)) $.ui.toast(`Atención: ${ch.con} también toca ${ch.archivos.slice(0, 3).join(', ')}`, { timeoutMs: 9000 })
      }
    }
    await update($, miembros, () => ordenada)
    await update($, info, i => ({ ...i, yo: quien?.login ?? null, error: null, actualizado: new Date(ahoraMs).toISOString(), datos: config.datos }))
    $.ui.status(resumen(ordenada, quien?.login ?? null, ahoraMs))
  } catch (err) {
    const mensaje = err instanceof Error ? err.message : String(err)
    await update($, info, i => ({ ...i, error: mensaje, datos: config.datos }))
  } finally {
    ocupado = false
  }
}

// ------------------------------------------------------------------ arranque y comandos
async function arrancar($: EngineInterface): Promise<void> {
  await $.store.delete('sesion').catch(() => undefined) // clave de la v0.2, compartida entre sesiones
  // v0.12.1: tras /reload-plugins el mod arranca sin memoria; los subagentes que siguen corriendo se recuperan
  const enCurso = await $.agent.list().catch(() => [])
  const ahora = new Date(await $.clock.now()).toISOString()
  for (const s of subagentesEnCurso(enCurso, new Set(subagentes.keys()), ahora)) subagentes.set(s.id, s)
  // v0.12.2: sin turno en curso, Claude espera tu mensaje (antes decía "sin actividad" hasta el primer turno)
  if (actividad === null && turnoEnCurso === null) actividad = actividadEnEspera(procesos.size)
  // v0.13: las horas de esta sesión (cierra el tramo que quedó abierto), antes de publicar lo trabajado
  medirHoras($)
  await colaHoras
  try {
    await publicar($, true, false) // abrir una sesión es volver a la oficina
  } catch (err) {
    await update($, info, i => ({ ...i, error: err instanceof Error ? err.message : String(err), datos: config.datos }))
  }
  await refrescar($)
  $.clock.every(Math.max(20, config.intervalo) * 1000, () => {
    void refrescar($)
  })
  $.clock.every(5 * 60000, () => {
    void publicar($, true).catch(() => undefined)
  })
  $.clock.every(LATIDO_LOCAL_MS, () => {
    void latirLocal($).catch(() => undefined)
  })
}

async function iniciar($: EngineInterface): Promise<string> {
  const pasos: string[] = []
  const existe = await $.process.run(['gh', 'repo', 'view', config.datos, '--json', 'name'], { timeoutMs: 20000 })
  if (existe.exitCode !== 0) {
    await gh($, ['repo', 'create', config.datos, '--private', '--description', 'Presencia de la oficina Quintech Studio (datos del mod oficina)'])
    pasos.push(`Repositorio privado ${config.datos} creado.`)
  } else {
    pasos.push(`Repositorio ${config.datos} ya existe.`)
  }
  const issues = await ghJson<Array<{ number: number; title: string }>>($, ['issue', 'list', '--repo', config.datos, '--state', 'all', '--json', 'number,title', '--limit', '50'])
  let presencia = issues.find(i => i.title.toLowerCase() === 'presencia')
  if (!presencia) {
    await gh($, [
      'issue', 'create', '--repo', config.datos, '--title', 'Presencia',
      '--body', 'Cada integrante tiene un comentario en este Issue que el mod "oficina" actualiza solo. No editar a mano.',
    ])
    const otra = await ghJson<Array<{ number: number; title: string }>>($, ['issue', 'list', '--repo', config.datos, '--state', 'all', '--json', 'number,title', '--limit', '50'])
    presencia = otra.find(i => i.title.toLowerCase() === 'presencia')
    pasos.push(`Issue "Presencia" creado (#${presencia?.number ?? '?'}).`)
  } else {
    pasos.push(`Issue "Presencia" ya existe (#${presencia.number}).`)
  }
  if (presencia && presencia.number !== config.issue) {
    pasos.push(`Atención: el Issue es el #${presencia.number}; poné ese número en la opción "issue" del mod (/config).`)
  }
  pasos.push('Invitá al otro integrante como colaborador del repositorio de datos: gh api -X PUT repos/' + config.datos + '/collaborators/<usuario> -f permission=push')
  return pasos.join('\n')
}

const AYUDA = [
  '/avis            muestra esta ayuda (el panel está en Avis, el widget de escritorio)',
  '/avis tarea 42   fija la tarea actual (auto: volver a detectarla por la rama)',
  '/avis nota texto deja una nota visible para el otro (nota - la borra)',
  '/avis fuera      marca que te vas; /avis volver te marca trabajando',
  '/avis init       crea el repositorio privado de datos y el Issue "Presencia"',
  '/oficina …       lo mismo que /avis (el nombre anterior sigue andando)',
].join('\n')

/** Los comandos del mod: /avis y /oficina, el nombre anterior, que hace lo mismo. */
export const COMANDOS = ['avis', 'oficina'] as const

export const register: Register = (on, options) => {
  config = {
    datos: String(options.datos ?? 'quintechlab/oficina-datos'),
    issue: Number(options.issue ?? 1) || 1,
    intervalo: Number(options.intervalo ?? 60) || 60,
    nombres: mapaNombres(String(options.nombres ?? '')),
  }

  on('session.start', async ($, e, next) => {
    const argumentHint = '[tarea N | nota texto | fuera | volver | init]'
    await $.command.register({ name: 'avis', description: 'Avis de Quintech: quién trabaja en qué', argumentHint })
    await $.command.register({ name: 'oficina', description: 'Lo mismo que /avis (nombre anterior)', argumentHint })
    const resultado = await next(e)
    esTerminal = (await $.env.get('CLAUDE_CODE_ENTRYPOINT').catch(() => undefined)) === 'cli'
    // Desde la v0.10: las órdenes del widget, solo las creadas desde ahora
    arranqueOrdenesMs = await $.clock.now()
    vigilarOrdenes($)
    // Sin panel en la sesión (pedido del usuario, 22/11: "ahora lo voy a ver todo desde avis"): el mod
    // solo publica lo que muestra el widget de escritorio Avis
    void arrancar($)
    return resultado
  })

  for (const comando of COMANDOS) on('command.run', { command: comando }, async ($, e) => {
    const [verbo, ...resto] = e.args.trim().split(/\s+/)
    const argumento = resto.join(' ').trim()
    const ajustes = await leerParaCambiar<Ajustes>($, 'ajustes', {})
    switch ((verbo ?? '').toLowerCase()) {
      case '':
        // El panel vive en el widget de escritorio Avis, no en la sesión
        void refrescar($)
        return { text: `El panel ahora está en Avis, el widget de escritorio.\n\n${AYUDA}` }
      case 'ayuda':
      case 'help':
        return { text: AYUDA }
      case 'tarea': {
        if (!ajustes) return { text: SIN_STORE }
        if (!argumento || argumento === 'auto') {
          const sesion = await $.session.id()
          if (ajustes.tareas) delete ajustes.tareas[sesion]
          if (!(await guardarStore($, 'ajustes', ajustes))) return { text: SIN_STORE }
          await publicar($, true).catch(() => undefined)
          return { text: 'Tarea: se detecta por la rama.' }
        }
        const n = Number(argumento.replace('#', ''))
        if (!Number.isInteger(n) || n <= 0) return { text: 'Uso: /avis tarea 42' }
        ajustes.tareas = { ...(ajustes.tareas ?? {}), [await $.session.id()]: n }
        if (!(await guardarStore($, 'ajustes', ajustes))) return { text: SIN_STORE }
        await publicar($, true).catch(() => undefined)
        return { text: `Tarea fijada en esta sesión: #${n}.` }
      }
      case 'nota': {
        if (!ajustes) return { text: SIN_STORE }
        if (!argumento || argumento === '-') delete ajustes.nota
        else ajustes.nota = argumento.slice(0, 140)
        if (!(await guardarStore($, 'ajustes', ajustes))) return { text: SIN_STORE }
        await publicar($, true).catch(() => undefined)
        return { text: ajustes.nota ? `Nota publicada: ${ajustes.nota}` : 'Nota borrada.' }
      }
      case 'fuera':
        await publicar($, true, true).catch(() => undefined)
        await refrescar($)
        return { text: 'Marcado como fuera, en todas tus sesiones, hasta /avis volver.' }
      case 'volver':
        await publicar($, true, false).catch(() => undefined)
        await refrescar($)
        return { text: 'Marcado como trabajando.' }
      case 'init':
        try {
          return { text: await iniciar($) }
        } catch (err) {
          return { text: `No se pudo iniciar: ${err instanceof Error ? err.message : String(err)}` }
        }
      default:
        return { text: `No entiendo "${verbo}".\n${AYUDA}` }
    }
  })

  // ---- Procesos en segundo plano (v0.6): los Bash (o PowerShell) que siguen corriendo después de
  // responder, hasta que llega su aviso o se detienen con TaskStop. Solo los de la sesión: el aviso
  // del proceso de un subagente le llega a él. Observan y nunca cambian lo que pasa: si el mod
  // falla, el comando y el prompt siguen igual (`next` es seguro de repetir en el .catch).

  // Cambio de rama con git: la tarea puede haber cambiado. Y un comando en segundo plano (v0.6).
  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const resultado = await next(e)
    if (e.tool === 'Bash' && /\bgit\s+(switch|checkout)\b/.test(e.command)) void publicar($).catch(() => undefined)
    await anotarProceso($, e, resultado)
    return resultado
  }).catch((_$, e, next) => next(e)) // nunca bloquea un comando: si el mod falla, el comando sigue

  on('tool.call', { tool: 'PowerShell' }, async ($, e, next) => {
    const resultado = await next(e)
    await anotarProceso($, e, resultado)
    return resultado
  }).catch((_$, e, next) => next(e))

  // Claude detuvo una tarea en segundo plano
  on('tool.call', { tool: 'TaskStop' }, async ($, e, next) => {
    const resultado = await next(e)
    try {
      const entrada = e as unknown as Readonly<Record<string, unknown>>
      const id = typeof entrada.task_id === 'string' ? entrada.task_id : typeof entrada.shell_id === 'string' ? entrada.shell_id : null
      if (id) quitarProceso($, id)
    } catch {
      // Observar nunca rompe la llamada
    }
    return resultado
  }).catch((_$, e, next) => next(e))

  // El aviso de una tarea terminada llega como un prompt con origen `task-notification` (cuando la
  // sesión queda libre o adentro del turno en curso). `session.receive` no sirve: ahí llegan los
  // eventos de un relay o un disparador, no los avisos de las tareas locales. El prompt pasa tal cual.
  on('prompt.submit', async ($, e, next) => {
    // El mensaje de otra sesión llega también como prompt (v0.8): si `session.receive` no borró la
    // marca, se la borra acá. Si ya la borró, no queda marca y no se anota dos veces.
    if (e.origin.kind === 'peer' || e.origin.kind === 'peer-send-message') {
      const texto = await recibirMarca($, e.text)
      if (texto !== null) return next({ ...e, text: texto })
    }
    if (e.origin.kind === 'task-notification') {
      try {
        for (const aviso of avisosDeTareas(e.text)) if (tareaTerminada(aviso.estado)) quitarProceso($, aviso.id)
      } catch {
        // Un aviso con otra forma no cambia nada
      }
    }
    return next(e)
  }).catch((_$, e, next) => next(e))

  // ---- Agentes en paralelo (v0.4): qué hace la sesión, sus subagentes y sus preguntas.
  // Todos observan y nunca bloquean: si el mod falla, lo de Claude sigue igual.
  on('agent.spawn', async ($, e, next) => {
    const lanzado = await next(e)
    if (lanzado.agentId !== undefined) {
      const { nombre, tarea, inventado } = nombreSubagente(e.description, lanzado.agentId)
      const desde = new Date(await $.clock.now()).toISOString()
      subagentes.set(lanzado.agentId, { id: lanzado.agentId, nombre, inventado, tipo: e.subagentType, tarea, desde, estado: 'trabajando', hasta: null })
      medirHoras($)
      publicarPronto($)
    }
    return lanzado
  }).catch((_$, e, next) => next(e))

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      actividad = 'pensando'
      // v0.10: el turno que el widget puede frenar. El que arranca es el del mensaje encolado (o uno
      // nuevo): la cola se vacía, y se publica sin esperar para que la tarjeta deje de decir "en cola"
      turnoEnCurso = e.turnId
      const habiaEnCola = enCola > 0
      enCola = 0
      if (habiaEnCola) cola = cola.then(() => publicar($)).catch(() => undefined)
      else publicarPronto($)
      medirHoras($)
      await escribirTurnoLocal($).catch(() => undefined)
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const sub = e.agentId !== undefined ? subagentes.get(e.agentId) : undefined
    // v0.13: un turno terminado no espera ningún permiso ni llamada suya que haya quedado sin cerrar
    soltarDeAgente(e.agentId ?? null)
    if (sub) {
      const hasta = new Date(await $.clock.now()).toISOString()
      subagentes.set(sub.id, { ...sub, estado: e.reason === 'answer' ? 'listo' : 'fallo', hasta, actividad: null })
      medirHoras($)
      publicarPronto($)
    } else if (e.agentId === undefined) {
      // Terminó el turno: espera sus procesos en segundo plano, si hay, o tu mensaje
      turnoEnCurso = null
      actividad = actividadEnEspera(procesos.size)
      medirHoras($)
      publicarPronto($)
      await escribirTurnoLocal($).catch(() => undefined)
    }
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const entrada = e as unknown as Readonly<Record<string, unknown>>
    if (e.agentId === undefined) actividad = actividadDesdeHerramienta(e.tool, entrada)
    // Desde la v0.9: lo que hace cada subagente y sus últimos pasos, para su detalle en el widget
    const sub = e.agentId !== undefined ? subagentes.get(e.agentId) : undefined
    if (sub) {
      subagentes.set(sub.id, anotarPaso(sub, actividadDesdeHerramienta(e.tool, entrada), new Date(await $.clock.now()).toISOString()))
      publicarPronto($)
    }
    const pregunta =
      e.tool === 'AskUserQuestion' && e.tool_use_id
        ? preguntaDesdeEntrada(entrada, e.tool_use_id, e.agentId ?? null, new Date(await $.clock.now()).toISOString())
        : null
    if (pregunta) {
      // Una pregunta no espera al debounce: es lo que más importa ver a tiempo
      preguntas.set(pregunta.id, pregunta)
      cola = cola.then(() => publicar($)).catch(() => undefined)
      // v0.16: el celular la puede responder por el buzón; una pregunta nueva vuelve a probar si antes falló
      buzonSinAcceso = false
      fallasBuzon = 0
      vigilarBuzon($)
    } else if (e.agentId === undefined) {
      publicarPronto($)
    }
    // v0.13: la llamada en curso (el hilo principal que solo espera a su subagente) y, si pregunta, el reloj
    const idLlamada = e.tool_use_id
    if (idLlamada) llamadas.set(idLlamada, { agente: e.agentId ?? null, herramienta: e.tool })
    medirHoras($)
    try {
      if (!pregunta) return await next(e)
      // El diálogo de Claude y el globo del widget compiten: vale lo que el usuario toque primero.
      // Sin una respuesta válida del widget, se espera al diálogo como siempre.
      const ruta = await rutaRespuesta($, pregunta.id)
      if (!ruta) return await next(e)
      const r = await carreraConDialogo(next(e), senal =>
        vigilarRespuesta(pregunta, {
          leer: () => $.fs.read(ruta).then(t => String(t)).catch(() => null),
          esperar: (ms, s) => esperarCortable($, ms, s),
          senal,
          ignorado: motivo => $.ui.log(`oficina: respuesta del widget ignorada (${motivo})`, { to: 'debug' }),
        }),
      )
      if (r.de === 'dialogo') return r.resultado
      // Ganó el widget: desde acá nada puede tirar hacia el .catch del hook (abriría otro diálogo).
      // El archivo queda marcado como usado (el motor no borra archivos); el widget lo limpia.
      return await resultadoDelWidget(entrada.questions, r.answers, async () => {
        const ahora = new Date(await $.clock.now()).toISOString()
        await $.fs.write(ruta, JSON.stringify({ v: 1, consumida: true, tocadoEn: ahora }))
      })
    } finally {
      if (pregunta) {
        preguntas.delete(pregunta.id)
        cola = cola.then(() => publicar($)).catch(() => undefined)
        // v0.16: lo que el celular dejó para esta pregunta ya no sirve; sin preguntas, el buzón no se mira
        borrarDelBuzon($, pregunta.id)
        if (preguntas.size === 0) dejarDeVigilarBuzon()
      }
      // Terminó (o se negó) la llamada: ya no espera permiso ni corre
      if (idLlamada) {
        llamadas.delete(idLlamada)
        permisos.delete(idLlamada)
      }
      medirHoras($)
    }
  }).catch((_$, e, next) => next(e))

  // ---- Pedidos de permiso (v0.13): el reloj se frena mientras se le pregunta a la persona si una
  // herramienta puede correr. Solo observan: devuelven tal cual lo que decidió el motor, y lo propio va
  // en un try para que una falla nunca cambie una decisión ni frene una herramienta (sin `.catch` que
  // vuelva a llamar a `next`: en `tool.run` un segundo `next` niega la llamada).
  //
  // - `tool.check` con veredicto `ask` en una llamada real: el pedido empieza. Lo contesta la persona
  //   (el diálogo, la tarjeta, o el host que la muestra: la app de escritorio, VS Code) si el motor
  //   dice `approver` person o host.
  // - `tool.judge`: en modo automático decide el clasificador, no la persona (el reloj sigue); si el
  //   clasificador no da veredicto (`ask`), se lo pasa a la persona.
  // - `classic.PermissionRequest`: el diálogo de permiso está por mostrarse (cubre un pedido que el
  //   motor no marcó como de la persona).
  // - `tool.run` (la llamada se aprobó y va a correr) o el fin de `tool.call` (se negó o se cortó): el
  //   pedido terminó.
  on('tool.check', async ($, e, next) => {
    const r = await next(e)
    try {
      const pedido = pedidoPermiso(e, r.decision)
      if (pedido) {
        permisos.set(pedido.id, pedido)
        medirHoras($)
      }
    } catch {
      // Observar nunca cambia la decisión
    }
    return r
  })

  on('tool.judge', async ($, e, next) => {
    const id = e.tool_use_id
    try {
      const p = permisos.get(id)
      if (p?.persona) {
        permisos.set(id, { ...p, persona: false })
        medirHoras($)
      }
    } catch {
      // Observar nunca cambia el veredicto
    }
    const r = await next(e)
    try {
      const p = permisos.get(id)
      if (p && r.decision === 'ask') {
        permisos.set(id, { ...p, persona: true })
        medirHoras($)
      }
    } catch {
      // Observar nunca cambia el veredicto
    }
    return r
  })

  on('classic.PermissionRequest', async ($, e, next) => {
    try {
      const id = pedidoParaPersona(permisos.values(), e.agent_id ?? null, e.tool_name)
      const p = id ? permisos.get(id) : undefined
      if (id && p) {
        permisos.set(id, { ...p, persona: true })
        medirHoras($)
      }
    } catch {
      // Observar nunca cambia lo que decidan los hooks de permiso
    }
    return next(e)
  })

  on('tool.run', async ($, e, next) => {
    try {
      if (e.tool_use_id && permisos.delete(e.tool_use_id)) medirHoras($)
    } catch {
      // Observar nunca frena la herramienta
    }
    return next(e)
  })

  // ---- Conversaciones entre sesiones (v0.8). SendMessage direcciona por el nombre de la sesión, nunca
  // por su id: el mensaje que sale lleva una marca con el id y el repo de esta sesión, y el mod de
  // quien lo recibe la lee y la borra antes de que su modelo lo lea. Sin el mod del otro lado, la
  // marca queda visible al final del mensaje y no pasa nada más.
  on('session.send', async ($, e, next) => {
    const sesion = await $.session.id()
    const repo = ultimaLocal?.repo ?? (await leerLocal($)).repo
    return next({ ...e, text: marcarMensaje(e.text, { sesion, repo }) })
  }).catch((_$, e, next) => next(e))

  on('session.receive', async ($, e, next) => {
    const texto = await recibirMarca($, e.text)
    return next(texto === null ? e : { ...e, text: texto })
  }).catch((_$, e, next) => next(e))

  on('session.end', async ($, e, next) => {
    // v0.13: el tramo abierto termina acá (antes de GitHub, que puede tardar)
    await enColaHoras(() => cerrarHoras($, e.sessionId))
    // Solo la entrada de esta sesión. Tras un /clear la sesión nueva vuelve a publicar en el próximo latido.
    await retirar($, e.sessionId).catch(() => undefined)
    await cerrarEstadoLocal($, e.sessionId)
    // Órdenes del widget: tras un /clear o un /resume el proceso sigue con otro id (sin session.start)
    // y la vigilancia sigue con ese, desde cero; cualquier otro fin la para
    turnoEnCurso = null
    enCola = 0
    // v0.16: el buzón del celular se vuelve a mirar con la próxima pregunta
    dejarDeVigilarBuzon()
    if (e.reason === 'clear' || e.reason === 'resume') arranqueOrdenesMs = await $.clock.now().catch(() => arranqueOrdenesMs)
    else dejarDeVigilarOrdenes()
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const tabla = $.ui.resolve(e)
    const { Box, Text, Button } = tabla
    const Svg = e.surface !== 'terminal' && 'Svg' in tabla ? tabla.Svg : null // en terminal un Svg se dibuja vacío
    const lista = await read($, miembros)
    const datos = await read($, info)
    const ahoraMs = await $.clock.now()
    const yoLogin = datos.yo
    const misChoques = choques(lista, yoLogin)

    // ---- Opción A: cabecera en SVG (avatar, nombre, estado) y secciones de texto con marcador.
    // La superficie de VS Code ignora márgenes, paddings y tamaños de las cajas: el aire se hace
    // con líneas en blanco y sangría, y la cabecera con un SVG que dibuja su propio fondo.
    const SANGRIA = '   '
    const VACIA = ' '
    const escapar = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)
    const recortar = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

    const cabecera = (m: Miembro, acento: string) => {
      const p = m.presencia
      const ev = estadoVisible(p, ahoraMs)
      const punto = ev === 'activo' ? '#3FB950' : ev === 'inactivo' ? AMARILLO : GRIS_CLARO
      // El SVG se vuelve a cargar cada vez que cambia su texto, y mientras carga la superficie muestra
      // el `alt`: por eso adentro va solo lo que casi no cambia, y el tiempo, que cambia cada minuto, va abajo.
      const estadoCorto = ev === 'activo' ? 'trabajando' : ev === 'inactivo' ? 'sin señales' : 'fuera'
      const desde = p.inicio ? `desde ${horaLocal(p.inicio)} · lleva ${formatoDuracion(ahoraMs - new Date(p.inicio).getTime())}` : ''
      const detalle =
        ev === 'activo' ? desde
          : ev === 'inactivo' ? `sin señales hace ${formatoDuracion(ahoraMs - new Date(p.actualizado).getTime())}${desde ? ` · ${desde}` : ''}`
            : `última señal ${fechaCorta(p.actualizado)} ${horaLocal(p.actualizado)}`
      const ini = iniciales(p.nombre)
      const alt = `${p.nombre}${m.esYo ? ' (vos)' : ''}, ${estadoCorto}`
      if (Svg) {
        const fuente =
          `<svg xmlns="http://www.w3.org/2000/svg" width="364" height="92" viewBox="0 0 364 92" font-family="Segoe UI, Manrope, Helvetica, Arial, sans-serif">` +
          `<rect x="0" y="0" width="364" height="92" rx="8" fill="#10131B"/>` +
          `<circle cx="44" cy="46" r="24" fill="${NEGRO}" stroke="${ev === 'fuera' ? GRIS_CLARO : acento}" stroke-width="3"/>` +
          `<text x="44" y="52" text-anchor="middle" font-size="17" font-weight="700" fill="#FFFFFF" letter-spacing="1">${escapar(ini)}</text>` +
          `<circle cx="62" cy="64" r="6.5" fill="${punto}" stroke="#10131B" stroke-width="2"/>` +
          `<text x="84" y="40" font-size="17" font-weight="700" fill="#F3F4F6">${escapar(recortar(p.nombre, 18))}` +
          (m.esYo ? `<tspan fill="#8B909C" font-weight="400" font-size="13"> (vos)</tspan>` : '') +
          `</text>` +
          `<text x="84" y="62" font-size="12.5" fill="${punto}">● ${escapar(estadoCorto)}</text>` +
          `<line x1="16" y1="84" x2="348" y2="84" stroke="#2A2D35" stroke-width="1"/>` +
          `</svg>`
        return (
          <Box flexDirection="column">
            <Svg source={fuente} alt={alt} width={364} height={92} />
            {detalle ? <Text dimColor>{SANGRIA}{detalle}</Text> : null}
          </Box>
        )
      }
      return (
        <Box flexDirection="column">
          <Text>{VACIA}</Text>
          <Text>
            {SANGRIA}<Text backgroundColor={acento} color={NEGRO} bold>{` ${ini} `}</Text>{'  '}
            <Text bold>{p.nombre}</Text>{m.esYo ? <Text dimColor> (vos)</Text> : null}
          </Text>
          <Text>
            {SANGRIA}<Text color={punto}>{ev === 'activo' ? '●' : ev === 'inactivo' ? '◐' : '○'}</Text>
            <Text color={punto}> {estadoCorto}</Text><Text dimColor>{detalle ? ` · ${detalle}` : ''}</Text>
          </Text>
          <Text dimColor>{SANGRIA}{'─'.repeat(34)}</Text>
        </Box>
      )
    }

    const Rotulo = (props: { acento: string; texto: string }) => (
      <Text>{SANGRIA}<Text color={props.acento}>▍</Text><Text dimColor> {props.texto.toUpperCase()}</Text></Text>
    )

    const tarjeta = (m: Miembro, i: number) => {
      const p = m.presencia
      const acento = ACENTOS[i % ACENTOS.length] ?? AMARILLO
      const ev = estadoVisible(p, ahoraMs)

      const choque = misChoques.find(c => c.con === p.nombre)
      const [duenio, nombreRepo] = p.repo ? p.repo.split('/') : [null, null]
      const ciColor = (pr: Pr) => (pr.ci === 'ok' ? 'success' : pr.ci === 'falla' ? 'error' : pr.ci === 'pendiente' ? 'warning' : 'inactive')
      const ciSigno = (pr: Pr) => (pr.ci === 'ok' ? '✓' : pr.ci === 'falla' ? '✗' : pr.ci === 'pendiente' ? '…' : '·')
      return (
        <Box key={p.usuario} flexDirection="column" borderStyle="round" borderColor={ev === 'fuera' ? 'inactive' : acento}>
          {cabecera(m, acento)}

          {ev !== 'fuera' ? (
            <Box flexDirection="column">
              <Text>{VACIA}</Text>
              <Rotulo acento={acento} texto="Proyecto" />
              {p.repo ? (
                <Text>{SANGRIA}<Text dimColor>{duenio}/</Text>{nombreRepo}{p.rama ? <Text dimColor> · {p.rama}</Text> : null}</Text>
              ) : (
                <Text dimColor>{SANGRIA}fuera de un repositorio</Text>
              )}
              {m.otras.length > 0 ? (
                <Text dimColor>
                  {SANGRIA}también en: {m.otras.map(o => `${o.repo?.split('/')[1] ?? o.repo}${o.tarea ? ` #${o.tarea}` : ''}`).join(', ')}
                </Text>
              ) : null}
            </Box>
          ) : null}

          {ev !== 'fuera' ? (
            <Box flexDirection="column">
              <Text>{VACIA}</Text>
              <Rotulo acento={acento} texto="Tarea" />
              {p.tarea ? (
                <Text>
                  {SANGRIA}<Text color={acento} bold>#{p.tarea}</Text>
                  {m.tarea?.titulo ? ` ${m.tarea.titulo}` : ' (sin acceso al Issue)'}
                  {m.tarea?.talle ? <Text backgroundColor={acento} color={NEGRO}>{` ${m.tarea.talle} `}</Text> : null}
                  {m.tarea && !m.tarea.abierta ? <Text color="merged"> cerrada</Text> : null}
                </Text>
              ) : (
                <Text dimColor>{SANGRIA}sin tarea · rama sin número, o /avis tarea N</Text>
              )}
              {m.tarea?.estadoTablero ? <Text dimColor>{SANGRIA}tablero: {m.tarea.estadoTablero}</Text> : null}
              {p.tareaDesde && p.inicio && fechaCorta(p.tareaDesde) !== fechaCorta(p.inicio) ? <Text dimColor>{SANGRIA}en esta tarea desde el {fechaCorta(p.tareaDesde)}</Text> : null}
              {m.tarea?.horasRegistradas ? <Text dimColor>{SANGRIA}{m.tarea.horasRegistradas} h cargadas en el tablero</Text> : null}
              {p.nota ? <Text italic color={AMARILLO}>{SANGRIA}“{p.nota}”</Text> : null}
            </Box>
          ) : null}

          {m.prs.length > 0 ? (
            <Box flexDirection="column">
              <Text>{VACIA}</Text>
              <Rotulo acento={acento} texto={m.prs.length === 1 ? 'PR abierto' : 'PRs abiertos'} />
              {m.prs.map(pr => (
                <Text key={`pr-${p.usuario}-${pr.numero}`}>
                  {SANGRIA}<Text color={ciColor(pr)}>{ciSigno(pr)}</Text>
                  {` PR #${pr.numero} ${pr.titulo}`}{pr.borrador ? <Text dimColor> (borrador)</Text> : null}
                </Text>
              ))}
            </Box>
          ) : null}

          {choque ? (
            <Box flexDirection="column">
              <Text>{VACIA}</Text>
              <Text color="warning">{SANGRIA}⚠ toca lo mismo que vos: {choque.archivos.slice(0, 4).join(', ')}{choque.archivos.length > 4 ? ` y ${choque.archivos.length - 4} más` : ''}</Text>
            </Box>
          ) : null}

          {m.ultimoCommit ? (
            <Box flexDirection="column">
              <Text>{VACIA}</Text>
              <Rotulo acento={acento} texto="Último commit" />
              <Text>{SANGRIA}hace {formatoDuracion(ahoraMs - new Date(m.ultimoCommit.fecha).getTime())}<Text dimColor> · {m.ultimoCommit.mensaje}</Text></Text>
            </Box>
          ) : null}
          <Text>{VACIA}</Text>
        </Box>
      )
    }

    return (
      <Box flexDirection="column" paddingX="sm" paddingY="sm">
        <Box flexDirection="row" justifyContent="space-between" alignItems="center" marginBottom="md">
          <Text color={AMARILLO} weight="semibold">OFICINA</Text>
          <Button key="actualizar" label="Actualizar" onPress={() => { void refrescar($) }} />
        </Box>
        {datos.error ? <Box marginBottom="sm"><Text color="error">GitHub: {datos.error}</Text></Box> : null}
        {lista.length === 0 && !datos.error ? <Text dimColor>Leyendo la oficina…</Text> : null}
        {lista.length === 0 && datos.error ? <Text dimColor>¿Primera vez? Corré /avis init (necesita gh autenticado) y revisá la opción "datos" en /config.</Text> : null}
        {lista.map((m, i) => (
          <Box key={`ficha-${m.presencia.usuario}`} flexDirection="column">
            {i > 0 ? <Text>{VACIA}</Text> : null}
            {tarjeta(m, i)}
          </Box>
        ))}
        <Text>{VACIA}</Text>
        {datos.actualizado ? <Text dimColor size="caption">actualizado {horaLocal(datos.actualizado)} · cada {config.intervalo} s</Text> : null}
      </Box>
    )
  })
}
