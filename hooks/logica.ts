// Funciones puras del mod "oficina": sin acceso al motor, fáciles de probar.

import type { ArchivoHoras, Ci, ComentarioPresencia, ConfigAvis, Conversa, Paso, ItemPregunta, Miembro, OrdenConsumida, OrdenWidget, Pregunta, Presencia, Proceso, RespuestaWidget, ResultadoOrden, Subagente, Tarea, Trabajado, Tramo } from '../types'

/** Horas máximas por talle, según el acuerdo (S: hasta medio día; M: hasta 2 días). */
export const HORAS_POR_TALLE: Record<'S' | 'M', number> = { S: 4, M: 16 }

/** Pasados estos minutos sin publicar, un integrante "trabajando" se muestra como inactivo. */
export const MINUTOS_INACTIVO = 20

const MARCA = '<!-- oficina:presencia -->'

/** Número de tarea a partir de una rama `tipo/<n>-slug` (también acepta `<n>-slug`). */
export function tareaDesdeRama(rama: string | null): number | null {
  if (!rama) return null
  const numero = /^(?:[a-z]+\/)?(\d{1,6})-/i.exec(rama)?.[1]
  return numero ? Number(numero) : null
}

/** Talle S o M leído del cuerpo de un Issue creado con el formulario (`### Talle`). */
export function talleDesdeCuerpo(cuerpo: string | null | undefined): 'S' | 'M' | null {
  if (!cuerpo) return null
  const talle = /###\s*Talle\s*\r?\n+\s*(S|M)\b/i.exec(cuerpo)?.[1]
  return talle ? (talle.toUpperCase() as 'S' | 'M') : null
}

/** `owner/repo` a partir de la URL del remoto (ssh o https); null si no es de GitHub. */
export function repoDesdeRemoto(url: string | null): string | null {
  if (!url) return null
  const m = /github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i.exec(url)
  return m ? `${m[1]}/${m[2]}` : null
}

/** Prefijo de los proyectos que no tienen remoto en GitHub: se reconocen por su carpeta. */
const PREFIJO_LOCAL = 'local/'

/**
 * El proyecto de un repositorio: owner/repo si el remoto es de GitHub; si no (sin remoto, o en
 * otro servidor), "local/<carpeta del repo>", para que el widget lo agrupe aparte en lugar de
 * mezclarlo con lo que está fuera de un repositorio.
 */
export function proyectoDesdeRepo(raiz: string, remoto: string | null): string | null {
  const deGithub = repoDesdeRemoto(remoto)
  if (deGithub) return deGithub
  const carpeta = raiz.replace(/[\\/]+$/, '').split(/[\\/]/).pop()
  return carpeta ? `${PREFIJO_LOCAL}${carpeta}` : null
}

/**
 * Sin git: el proyecto es el nombre de la carpeta abierta (la de VS Code o la de la sesión), como un
 * repo local, siempre, también la carpeta del usuario y los borradores de la app de escritorio:
 * cada sesión va a su propia solapa (pedido del usuario, 22/11: sin "fuera de un repositorio").
 * Solo sin carpeta (null) queda sin proyecto. `casa` queda por compatibilidad.
 */
export function proyectoDesdeCarpeta(cwd: string, _casa?: string | null): string | null {
  if (!cwd.trim()) return null
  return proyectoDesdeRepo(cwd, null)
}

/** Un proyecto sin remoto en GitHub: no tiene Issues ni PRs que consultar. */
export function esRepoLocal(repo: string | null): boolean {
  return !!repo && repo.startsWith(PREFIJO_LOCAL)
}

/** Pasadas estas horas sin publicar, una sesión se descarta: quedó colgada (máquina apagada, sesión cerrada a la fuerza). */
export const HORAS_SESION_VIEJA = 12

function normalizar(d: Partial<Presencia>, sesionPorDefecto: string): Presencia | null {
  if (typeof d.usuario !== 'string' || typeof d.actualizado !== 'string') return null
  return {
    v: 1,
    sesion: typeof d.sesion === 'string' && d.sesion ? d.sesion : sesionPorDefecto,
    usuario: d.usuario,
    nombre: typeof d.nombre === 'string' && d.nombre ? d.nombre : d.usuario,
    estado: d.estado === 'fuera' ? 'fuera' : 'trabajando',
    repo: typeof d.repo === 'string' ? d.repo : null,
    rama: typeof d.rama === 'string' ? d.rama : null,
    tarea: typeof d.tarea === 'number' ? d.tarea : null,
    nota: typeof d.nota === 'string' && d.nota ? d.nota : null,
    inicio: typeof d.inicio === 'string' ? d.inicio : null,
    tareaDesde: typeof d.tareaDesde === 'string' ? d.tareaDesde : null,
    actualizado: d.actualizado,
    archivos: Array.isArray(d.archivos) ? d.archivos.filter(a => typeof a === 'string').slice(0, 40) : [],
    // Campos de la v0.4: una entrada publicada por una versión anterior no los trae
    ...(typeof d.actividad === 'string' ? { actividad: d.actividad } : {}),
    ...(Array.isArray(d.agentes) ? { agentes: d.agentes.filter(esSubagente).map(limpiarPasos) } : {}),
    ...(Array.isArray(d.preguntas) ? { preguntas: d.preguntas.filter(esPregunta) } : {}),
    // Campo de la v0.6
    ...(Array.isArray(d.procesos) ? { procesos: d.procesos.filter(esProceso) } : {}),
    // Campo de la v0.8
    ...(Array.isArray(d.conversa) ? { conversa: d.conversa.filter(esConversa) } : {}),
    // Campo de la v0.14
    ...(typeof d.maquina === 'string' && d.maquina ? { maquina: d.maquina } : {}),
    ...(d.registrada === true ? { registrada: true } : {}),
    // Campos de la v0.11 y v0.12 que se perdían al volver a publicar el comentario (el celular los lee)
    ...(typeof d.enTurno === 'boolean' ? { enTurno: d.enTurno } : {}),
    ...(typeof d.ultimoTurno === 'string' ? { ultimoTurno: d.ultimoTurno } : {}),
    // Campo de la v0.15
    ...(typeof d.remoto === 'string' && FORMA_REMOTO.test(d.remoto) ? { remoto: d.remoto } : {}),
    // Campo de la v0.16: el celular ofrece responder solo a las sesiones que lo publican
    ...(d.respondeCelular === true ? { respondeCelular: true } : {}),
  }
}

function esConversa(c: unknown): c is Conversa {
  const v = c as Partial<Conversa> | null
  return (
    !!v &&
    typeof v.con === 'string' &&
    (v.conRepo === null || typeof v.conRepo === 'string') &&
    typeof v.desde === 'string' &&
    (v.empezo === 'yo' || v.empezo === 'otro') &&
    !!v.ultimo &&
    (v.ultimo.de === 'yo' || v.ultimo.de === 'otro') &&
    typeof v.ultimo.cuando === 'string'
  )
}

function esProceso(p: unknown): p is Proceso {
  const q = p as Partial<Proceso> | null
  return !!q && typeof q.id === 'string' && typeof q.descripcion === 'string' && typeof q.desde === 'string'
}

/** Un subagente con `pasos` mal formados se lee igual: se descartan los pasos rotos. */
function limpiarPasos(s: Subagente): Subagente {
  return Array.isArray(s.pasos) ? { ...s, pasos: s.pasos.filter(esPaso) } : s
}

function esPaso(p: unknown): p is Paso {
  const q = p as Partial<Paso> | null
  return !!q && typeof q.texto === 'string' && typeof q.cuando === 'string'
}

function esSubagente(s: unknown): s is Subagente {
  const a = s as Partial<Subagente> | null
  return !!a && typeof a.id === 'string' && typeof a.nombre === 'string' && typeof a.tarea === 'string' && typeof a.desde === 'string'
}

function esPregunta(p: unknown): p is Pregunta {
  const q = p as Partial<Pregunta> | null
  return !!q && typeof q.id === 'string' && typeof q.desde === 'string' && Array.isArray(q.items)
}

/**
 * El objeto del bloque ```json de un comentario que lleva la `marca`; null si no la lleva, si no hay
 * bloque o si su JSON no es un objeto. Lo usan la presencia y el buzón del celular (v0.16).
 */
function jsonConMarca(cuerpo: string | null | undefined, marca: string): Record<string, unknown> | null {
  if (!cuerpo || !cuerpo.includes(marca)) return null
  const json = /```json\s*\r?\n([\s\S]*?)\r?\n\s*```/.exec(cuerpo)?.[1]
  if (!json) return null
  try {
    const d: unknown = JSON.parse(json)
    return d && typeof d === 'object' && !Array.isArray(d) ? (d as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Un id de especie (`avi`, `nimbo`…): el mod no conoce la lista, la valida quien la dibuja. */
const FORMA_ESPECIE = /^[a-z]{1,20}$/
/**
 * Lo que un nombre no puede traer: los caracteres de control (los de `char::is_control` de Rust, como
 * `nombre_valido` del widget) y, porque el celular los muestra, los que no se ven o cambian la
 * dirección del texto (ancho cero, marcas e incrustaciones bidi, BOM). Igual en `widget/src/equipo.js`.
 */
const CONTROLES = /[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁩﻿]/
/** `config.json` lo escribe el widget con unos 100 bytes: más de esto no se lee. */
const MAX_CONFIG_BYTES = 4096

/** Un nombre de la configuración: hasta 40 caracteres sin los espacios de los bordes, sin controles; vacío no cuenta. */
function nombreConfig(v: unknown): string | null {
  if (typeof v !== 'string' || CONTROLES.test(v)) return null
  const n = v.trim()
  return n && [...n].length <= 40 ? n : null
}

/**
 * La configuración del widget (v0.17) limpia: la de `config.json` o la que llega de GitHub. Se queda
 * solo con lo que sirve; null si no queda nada.
 */
export function configAvis(v: unknown): ConfigAvis | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const d = v as Record<string, unknown>
  const c: ConfigAvis = {}
  if (typeof d.mascota === 'string' && FORMA_ESPECIE.test(d.mascota)) c.mascota = d.mascota
  const nombreMascota = nombreConfig(d.nombreMascota)
  if (nombreMascota) c.nombreMascota = nombreMascota
  const nombreUsuario = nombreConfig(d.nombreUsuario)
  if (nombreUsuario) c.nombreUsuario = nombreUsuario
  return Object.keys(c).length ? c : null
}

/** `config.json` del widget (v0.17); null si no hay, es demasiado grande, está roto o no trae nada que sirva. */
export function configDesdeArchivo(texto: string | null): ConfigAvis | null {
  if (!texto || texto.length > MAX_CONFIG_BYTES) return null
  try {
    return configAvis(JSON.parse(texto))
  } catch {
    return null
  }
}

export function envolverComentario(c: ComentarioPresencia): string {
  return `${MARCA}\n\`\`\`json\n${JSON.stringify(c, null, 2)}\n\`\`\``
}

/**
 * El comentario solo si lo publicó la persona que dice ser (`autor`, el login de GitHub de quien lo
 * escribió, sin distinguir mayúsculas): cualquiera del equipo puede comentar el Issue, y un
 * comentario a nombre de otro no debe mostrar sesiones ni preguntas que esa persona no tiene.
 */
export function comentarioDelAutor(cuerpo: string | null | undefined, autor: string | null | undefined): ComentarioPresencia | null {
  const c = extraerComentario(cuerpo)
  return c && typeof autor === 'string' && c.usuario.toLowerCase() === autor.toLowerCase() ? c : null
}

/**
 * El comentario de una persona; null si no es un comentario del mod. Un comentario v1 (un solo
 * estado, versiones 0.1 y 0.2) se lee como una única sesión, así nadie desaparece al actualizar.
 */
export function extraerComentario(cuerpo: string | null | undefined): ComentarioPresencia | null {
  const d = jsonConMarca(cuerpo, MARCA)
  if (!d) return null
  if (d.v === 2 && typeof d.usuario === 'string' && Array.isArray(d.sesiones)) {
    const sesiones = (d.sesiones as Array<Partial<Presencia>>)
      .map((s, i) => normalizar(s ?? {}, `s${i}`))
      .filter((s): s is Presencia => s !== null)
    const masReciente = sesiones.map(s => s.actualizado).sort().at(-1)
    const config = configAvis(d.config)
    return {
      v: 2,
      usuario: d.usuario,
      nombre: typeof d.nombre === 'string' && d.nombre ? d.nombre : d.usuario,
      ausente: d.ausente === true,
      actualizado: typeof d.actualizado === 'string' ? d.actualizado : (masReciente ?? new Date(0).toISOString()),
      ...(config ? { config } : {}),
      sesiones,
    }
  }
  if (d.v === 1) {
    const p = normalizar(d as Partial<Presencia>, 'v1')
    if (!p) return null
    return { v: 2, usuario: p.usuario, nombre: p.nombre, ausente: p.estado === 'fuera', actualizado: p.actualizado, sesiones: p.estado === 'fuera' ? [] : [p] }
  }
  return null
}

/**
 * Pone (o reemplaza) la entrada de una sesión sin tocar las de las otras sesiones de la persona.
 * De paso descarta las sesiones colgadas y la entrada heredada del formato v1.
 */
export function ponerSesion(
  c: ComentarioPresencia | null,
  p: Presencia,
  ahoraMs: number,
  opciones: { ausente?: boolean; config?: ConfigAvis | null } = {},
): ComentarioPresencia {
  const limite = ahoraMs - HORAS_SESION_VIEJA * 3600000
  const otras = (c?.sesiones ?? []).filter(s => s.sesion !== p.sesion && s.sesion !== 'v1' && Date.parse(s.actualizado) >= limite)
  // La configuración del widget de esta PC; sin ella (otra PC, sin widget), la que ya tenía el comentario
  const config = opciones.config ?? c?.config
  return {
    v: 2,
    usuario: p.usuario,
    nombre: p.nombre,
    ausente: opciones.ausente ?? c?.ausente ?? false,
    actualizado: p.actualizado,
    ...(config ? { config } : {}),
    sesiones: [...otras, p].map(sinLoLocal),
  }
}

/**
 * La presencia del archivo local (v0.11): suma la carpeta de la sesión (`cwd`), para que el widget
 * ofrezca la carpeta de cada proyecto de la barra en la charla. Sin carpeta conocida, sin la clave.
 * Desde la v0.13 suma también el tiempo trabajado (`trabajado`), si se lo pasa.
 */
export function presenciaLocal(p: Presencia, cwd: string | null, trabajado?: Trabajado): Presencia {
  const base = sinLoLocal(p)
  const conCarpeta = cwd && cwd.trim() ? { ...base, cwd } : base
  return trabajado ? { ...conCarpeta, trabajado } : conCarpeta
}

/**
 * La carpeta y el tiempo trabajado son solo de esta máquina: nunca viajan en el comentario de GitHub
 * (repositorio compartido).
 */
function sinLoLocal(p: Presencia): Presencia {
  if (!('cwd' in p) && !('trabajado' in p)) return p
  const { cwd: _cwd, trabajado: _trabajado, ...resto } = p
  return resto
}

/**
 * Une dos comentarios de la misma persona. Pasa cuando una sesión con una versión anterior del mod
 * no reconoce el formato nuevo y crea un comentario aparte: la persona sigue siendo una sola ficha.
 * Si dos entradas tienen el mismo id de sesión, queda la más reciente.
 */
export function unirComentarios(a: ComentarioPresencia | undefined, b: ComentarioPresencia): ComentarioPresencia {
  if (!a) return b
  const reciente = Date.parse(b.actualizado) >= Date.parse(a.actualizado) ? b : a
  const porSesion = new Map<string, Presencia>()
  for (const s of [...a.sesiones, ...b.sesiones]) {
    const previa = porSesion.get(s.sesion)
    if (!previa || Date.parse(s.actualizado) > Date.parse(previa.actualizado)) porSesion.set(s.sesion, s)
  }
  // La configuración del más reciente; si no la trae (lo escribió un mod anterior a la v0.17), la del otro
  const config = reciente.config ?? (reciente === a ? b : a).config
  return { ...reciente, ...(config ? { config } : {}), sesiones: [...porSesion.values()] }
}

/**
 * Los id de las sesiones que Claude Code tiene abiertas en esta máquina, leídos de sus archivos
 * `~/.claude/sessions/<pid>.json` (cada uno trae `sessionId`; Claude Code lo borra al terminar el
 * proceso). null si la sesión `propia` no figura: el registro no se pudo leer o cambió de forma, y
 * entonces no se descarta nada.
 */
export function sesionesAbiertas(textos: ReadonlyArray<string | null>, propia: string): Set<string> | null {
  const abiertas = new Set<string>()
  for (const texto of textos) {
    if (!texto) continue
    try {
      const id = (JSON.parse(texto) as { sessionId?: unknown }).sessionId
      if (typeof id === 'string' && id) abiertas.add(id)
    } catch {
      // Un archivo a medio escribir o ajeno no cuenta
    }
  }
  return abiertas.has(propia) ? abiertas : null
}

/** La forma de un id de Remote Control (`session_…`): el único texto que arma un enlace a claude.ai. */
export const FORMA_REMOTO = /^session_[A-Za-z0-9]+$/

/**
 * El id de Remote Control de la sesión `propia` (v0.15): Claude Code lo anota como `bridgeSessionId`
 * en su registro mientras `/remote-control` está activo, y es el de https://claude.ai/code/<id>
 * (medido el 02/12). Con él, el celular abre esa sesión en la app de Claude. Null si no hay.
 */
export function puenteRemoto(textos: ReadonlyArray<string | null>, propia: string): string | null {
  for (const texto of textos) {
    if (!texto) continue
    try {
      const r = JSON.parse(texto) as { sessionId?: unknown; bridgeSessionId?: unknown }
      if (r.sessionId === propia && typeof r.bridgeSessionId === 'string' && FORMA_REMOTO.test(r.bridgeSessionId)) return r.bridgeSessionId
    } catch {
      // Un archivo a medio escribir o ajeno no cuenta
    }
  }
  return null
}

/** Una entrada que publicó hace menos que esto no se descarta: su sesión puede estar recién arrancando. */
export const MINUTOS_GRACIA_FANTASMA = 2

/**
 * Descarta las entradas de esta máquina cuya sesión ya no está abierta: se cortaron sin `session.end`
 * (ventana recargada, proceso muerto, máquina apagada) y si no quedarían hasta 12 h como inactivas.
 * Solo cae una entrada que se encontró en el registro al publicar (`registrada`): si una sesión
 * abierta no figura en él, faltar no prueba que se cerró. Las de otra máquina, las no registradas y
 * las de versiones sin `maquina` siguen la regla de las 12 h.
 */
export function podarFantasmas(
  c: ComentarioPresencia,
  maquina: string,
  abiertas: ReadonlySet<string> | null,
  ahoraMs: number,
): ComentarioPresencia {
  if (!abiertas) return c
  const gracia = MINUTOS_GRACIA_FANTASMA * 60000
  const sesiones = c.sesiones.filter(
    s => s.maquina !== maquina || s.registrada !== true || abiertas.has(s.sesion) || ahoraMs - Date.parse(s.actualizado) < gracia,
  )
  return sesiones.length === c.sesiones.length ? c : { ...c, sesiones }
}

/** Saca la entrada de una sesión (al cerrarla); las demás quedan como estaban. */
export function quitarSesion(c: ComentarioPresencia, sesion: string, ahoraIso: string): ComentarioPresencia {
  return { ...c, actualizado: ahoraIso, sesiones: c.sesiones.filter(s => s.sesion !== sesion) }
}

/**
 * Qué sesión representa a la persona en el panel: primero las activas, después las que están en
 * un repositorio, después las que tienen tarea, y entre iguales la que publicó más recién.
 * `otras` son las demás sesiones activas que están en otro repositorio o en otra tarea.
 */
export function elegirPrincipal(c: ComentarioPresencia, ahoraMs: number): { presencia: Presencia; otras: Presencia[]; todas: Presencia[] } {
  const vivas = c.sesiones.filter(s => s.estado !== 'fuera' && ahoraMs - Date.parse(s.actualizado) <= HORAS_SESION_VIEJA * 3600000)
  const puntaje = (s: Presencia) => (estadoVisible(s, ahoraMs) === 'activo' ? 4 : 0) + (s.repo ? 2 : 0) + (s.tarea ? 1 : 0)
  const orden = [...vivas].sort((a, b) => puntaje(b) - puntaje(a) || Date.parse(b.actualizado) - Date.parse(a.actualizado))
  const principal = orden[0]
  if (c.ausente || !principal) {
    return {
      presencia: {
        v: 1, sesion: '', usuario: c.usuario, nombre: c.nombre, estado: 'fuera', repo: null, rama: null, tarea: null,
        nota: null, inicio: null, tareaDesde: null, actualizado: c.actualizado, archivos: [],
      },
      otras: [],
      todas: [],
    }
  }
  const otras = orden
    .slice(1)
    .filter(s => s.repo && estadoVisible(s, ahoraMs) === 'activo' && !(s.repo === principal.repo && s.tarea === principal.tarea))
  return { presencia: principal, otras, todas: orden }
}

// ------------------------------------------------------------------ agentes en paralelo

/** Nombres para los subagentes que no traen uno en su descripción. */
export const NOMBRES_INVENTADOS = [
  'Bruno', 'Inés', 'Paula', 'Ramiro', 'Sofía', 'Nahuel', 'Agustín', 'Julieta',
  'Martina', 'Joaquín', 'Lola', 'Tobías', 'Abril', 'Mateo', 'Renata', 'Felipe',
] as const

/** Un número estable a partir de un texto (FNV-1a de 32 bits). */
function huellaTexto(texto: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h
}

/**
 * Nombre y tarea de un subagente. La convención del equipo es despacharlos como
 * "Nombre — tarea"; si la descripción no lo sigue, el nombre se inventa a partir del id
 * del agente, así el mismo agente se llama igual en cada publicación.
 */
export function nombreSubagente(descripcion: string, id: string): { nombre: string; tarea: string; inventado: boolean } {
  const m = /^(\p{L}[\p{L}\p{N}]*(?: \d+)?)\s+[—–-]\s+(.+)$/u.exec(descripcion.trim())
  if (m?.[1] && m[2]) return { nombre: m[1], tarea: m[2].trim(), inventado: false }
  const nombre = NOMBRES_INVENTADOS[huellaTexto(id) % NOMBRES_INVENTADOS.length] ?? 'Bruno'
  return { nombre, tarea: descripcion.trim(), inventado: true }
}

/** Lo que importa de cada entrada de `$.agent.list()`. */
type AgenteDelMotor = { id: string; description: string; type: string; status: string; kind: string }

/**
 * Los subagentes que siguen corriendo según el motor (`$.agent.list()`) y el mod no conoce (v0.12.1).
 * Tras /reload-plugins el mod arranca sin memoria: sin esto, una sesión que coordina en segundo plano
 * se veía "sin actividad" y a los 20 min se plegaba con «Terminar». `desde` es ahora (el motor no lo dice).
 */
export function subagentesEnCurso(lista: ReadonlyArray<AgenteDelMotor>, conocidos: ReadonlySet<string>, ahora: string): Subagente[] {
  return lista
    .filter(a => a.kind === 'local_agent' && ['pending', 'running', 'waiting'].includes(a.status) && !conocidos.has(a.id))
    .map(a => {
      const { nombre, tarea, inventado } = nombreSubagente(a.description, a.id)
      return { id: a.id, nombre, inventado, tipo: a.type, tarea, desde: ahora, estado: 'trabajando', hasta: null }
    })
}

const LARGO_ACTIVIDAD = 60

function recortarActividad(texto: string): string {
  const limpio = texto.replace(/\s+/g, ' ').trim()
  return limpio.length > LARGO_ACTIVIDAD ? `${limpio.slice(0, LARGO_ACTIVIDAD - 1)}…` : limpio
}

function nombreArchivo(ruta: unknown): string {
  return typeof ruta === 'string' ? (ruta.split(/[\\/]/).pop() ?? ruta) : ''
}

/** Qué está haciendo una sesión, dicho en una frase corta, a partir de la herramienta que usa. */
export function actividadDesdeHerramienta(herramienta: string, entrada: Readonly<Record<string, unknown>>): string {
  switch (herramienta) {
    case 'Edit':
    case 'Write':
    case 'NotebookEdit':
      return recortarActividad(`editando ${nombreArchivo(entrada.file_path ?? entrada.notebook_path)}`)
    case 'Read':
      return recortarActividad(`leyendo ${nombreArchivo(entrada.file_path)}`)
    case 'Bash':
    case 'PowerShell':
      return recortarActividad(`corriendo ${String(entrada.command ?? '').split('\n')[0] ?? ''}`)
    case 'Grep':
    case 'Glob':
      return recortarActividad(`buscando ${String(entrada.pattern ?? '')}`)
    case 'WebFetch':
    case 'WebSearch':
      return 'investigando en la web'
    case 'Agent': {
      // Antes de lanzarlo no hay id: un agente sin nombre todavía no tiene el suyo inventado
      const quien = nombreSubagente(String(entrada.description ?? ''), '')
      return quien.inventado ? 'lanzando un subagente' : recortarActividad(`lanzando a ${quien.nombre}`)
    }
    case 'AskUserQuestion':
      return 'esperándote'
    default:
      return recortarActividad(`usando ${herramienta}`)
  }
}

/** La pregunta de una llamada a AskUserQuestion, o null si la entrada no tiene la forma esperada. */
export function preguntaDesdeEntrada(entrada: unknown, id: string, agente: string | null, desde: string): Pregunta | null {
  const preguntas = (entrada as { questions?: unknown } | null)?.questions
  if (!Array.isArray(preguntas)) return null
  const items: ItemPregunta[] = []
  for (const q of preguntas) {
    if (!q || typeof q !== 'object') continue
    const p = q as { question?: unknown; header?: unknown; multiSelect?: unknown; options?: unknown }
    if (typeof p.question !== 'string') continue
    const opciones = Array.isArray(p.options)
      ? p.options
          .filter((o): o is { label: string; description?: unknown } => !!o && typeof (o as { label?: unknown }).label === 'string')
          .map(o => ({ etiqueta: o.label, descripcion: typeof o.description === 'string' ? o.description : '' }))
      : []
    items.push({ pregunta: p.question, encabezado: typeof p.header === 'string' ? p.header : '', multiple: p.multiSelect === true, opciones })
  }
  return items.length > 0 ? { id, agente, desde, items } : null
}

/** Cuánto sigue a la vista un subagente que terminó. */
export const MINUTOS_SUBAGENTE_TERMINADO = 30
/**
 * Latido del archivo local: lo último que la sesión escribió, con la hora renovada. Así el widget
 * distingue una sesión quieta de una que murió sin `session.end` en un par de minutos.
 */
export function latidoLocal(ultima: Presencia | null, ahoraIso: string): Presencia | null {
  return ultima ? { ...ultima, actualizado: ahoraIso } : null
}

const MAX_SUBAGENTES = 8
/** Cuántos pasos de cada subagente se guardan para su detalle. */
export const MAX_PASOS = 5

/**
 * Anota una herramienta del subagente: pasa a ser lo que hace ahora y suma un paso (la misma
 * actividad dos veces seguidas es un solo paso, con la hora de la última). Quedan los últimos 5.
 */
export function anotarPaso(sub: Subagente, texto: string, cuando: string): Subagente {
  const previos = sub.pasos ?? []
  const ultimo = previos[previos.length - 1]
  const pasos = ultimo && ultimo.texto === texto ? [...previos.slice(0, -1), { texto, cuando }] : [...previos, { texto, cuando }]
  return { ...sub, actividad: texto, pasos: pasos.slice(-MAX_PASOS) }
}

/** Los que trabajan siempre quedan; los terminados, durante un rato. Como mucho 8. */
export function podarSubagentes(lista: readonly Subagente[], ahoraMs: number): Subagente[] {
  const limite = ahoraMs - MINUTOS_SUBAGENTE_TERMINADO * 60000
  const vivos = lista.filter(s => s.estado === 'trabajando' || (s.hasta !== null && Date.parse(s.hasta) >= limite))
  const trabajando = vivos.filter(s => s.estado === 'trabajando')
  const terminados = vivos.filter(s => s.estado !== 'trabajando')
  return [...trabajando, ...terminados].slice(0, MAX_SUBAGENTES)
}

// ------------------------------------------------------------------ procesos en segundo plano (v0.6)

/** Pasadas estas horas sin su aviso, un proceso se olvida (red de seguridad: el aviso nunca llegó). */
export const HORAS_PROCESO = 2
const LARGO_DESCRIPCION_PROCESO = 80
const ID_TAREA = /^[A-Za-z0-9_-]{1,64}$/

const idValido = (id: unknown): string | null => (typeof id === 'string' && ID_TAREA.test(id) ? id : null)

/**
 * El id de la tarea en segundo plano que dejó una llamada a Bash (o PowerShell): el
 * `backgroundTaskId` de su registro o, si no viene, el del texto que lee el modelo ("Command
 * running in background with ID: b9fejzkst. …"). null para un comando en primer plano, un rechazo
 * o cualquier cosa con otra forma.
 */
export function idProcesoDesdeResultado(resultado: unknown): string | null {
  const r = resultado as { result?: unknown; text?: unknown } | null
  if (!r || typeof r !== 'object') return null
  const registro = r.result as { backgroundTaskId?: unknown } | null | undefined
  if (registro && typeof registro === 'object' && registro.backgroundTaskId !== undefined) return idValido(registro.backgroundTaskId)
  if (typeof r.text !== 'string') return null
  return idValido(/\bin background with ID:\s*([A-Za-z0-9_-]+)/i.exec(r.text)?.[1])
}

/** El proceso de una llamada en segundo plano: su descripción (o la primera línea del comando), recortada. */
export function procesoDesdeEntrada(id: string, entrada: Readonly<Record<string, unknown>>, desde: string): Proceso {
  const descripcion = typeof entrada.description === 'string' && entrada.description.trim()
    ? entrada.description
    : String(entrada.command ?? '').split('\n')[0] ?? ''
  const limpio = descripcion.replace(/\s+/g, ' ').trim()
  const corto = limpio.length > LARGO_DESCRIPCION_PROCESO ? `${limpio.slice(0, LARGO_DESCRIPCION_PROCESO - 1)}…` : limpio
  return { id, descripcion: corto || 'proceso en segundo plano', desde }
}

/**
 * Los avisos de tareas en el texto de un prompt con origen `task-notification`: el `<task-id>` y
 * el `<status>` de cada `<task-notification>` (pueden llegar varios juntos).
 */
export function avisosDeTareas(texto: string): { id: string; estado: string | null }[] {
  const avisos: { id: string; estado: string | null }[] = []
  for (const bloque of texto.split(/<task-notification>/i).slice(1)) {
    const id = idValido(/<task-id>\s*([^<]*?)\s*<\/task-id>/i.exec(bloque)?.[1])
    if (!id) continue
    const estado = /<status>\s*([^<]*?)\s*<\/status>/i.exec(bloque)?.[1]?.toLowerCase() || null
    avisos.push({ id, estado })
  }
  return avisos
}

/** ¿El aviso dice que la tarea terminó? Todo menos "running" o "pending" (sin estado también). */
export function tareaTerminada(estado: string | null): boolean {
  return estado !== 'running' && estado !== 'pending'
}

/** Los procesos que siguen: los de hace menos de 2 h, con fecha válida. */
export function podarProcesos(lista: readonly Proceso[], ahoraMs: number): Proceso[] {
  const limite = ahoraMs - HORAS_PROCESO * 3600000
  return lista.filter(p => {
    const desde = Date.parse(p.desde)
    return !Number.isNaN(desde) && desde >= limite
  })
}

/** Qué hace la sesión cuando terminó su turno: espera sus procesos o tu mensaje. */
export function actividadEnEspera(procesos: number): string {
  if (procesos <= 0) return 'esperándote'
  return `esperando ${procesos} ${procesos === 1 ? 'proceso' : 'procesos'}`
}

/** ¿La sesión está esperando (y no haciendo algo)? Solo entonces la cuenta de procesos cambia la actividad. */
export function esActividadEnEspera(actividad: string | null): boolean {
  return actividad === 'esperándote' || (!!actividad && /^esperando \d+ procesos?$/.test(actividad))
}

/** Rutas de `git status --porcelain` (cambios sin commitear y archivos nuevos). */
export function archivosDesdeStatus(texto: string): string[] {
  return texto
    .split('\n')
    .map(l => l.replace(/\r$/, ''))
    .filter(l => l.length > 3)
    .map(l => {
      const ruta = l.slice(3)
      const flecha = ruta.indexOf(' -> ')
      return (flecha >= 0 ? ruta.slice(flecha + 4) : ruta).replace(/^"|"$/g, '')
    })
    .filter(Boolean)
}

/** "1 h 20 min", "35 min", "menos de 1 min". */
export function formatoDuracion(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60000))
  if (min < 1) return 'menos de 1 min'
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h === 0) return `${m} min`
  if (m === 0) return `${h} h`
  return `${h} h ${m} min`
}

/** "14:30" en la zona horaria de la máquina. */
export function horaLocal(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '?'
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

/** "12/11" en la zona horaria de la máquina. */
export function fechaCorta(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '?'
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
}

export type Restante = { totalMs: number; usadoMs: number; quedanMs: number; excedido: boolean }

/**
 * Tiempo estimado que queda: presupuesto del talle menos lo registrado en el tablero
 * y lo que lleva la sesión actual. Null cuando no hay talle: entonces no se muestra.
 */
export function restante(
  talle: 'S' | 'M' | null,
  horasRegistradas: number | null,
  inicio: string | null,
  ahoraMs: number,
): Restante | null {
  if (!talle) return null
  const totalMs = HORAS_POR_TALLE[talle] * 3600000
  const registradoMs = Math.max(0, horasRegistradas ?? 0) * 3600000
  const sesionMs = inicio ? Math.max(0, ahoraMs - new Date(inicio).getTime()) : 0
  const usadoMs = registradoMs + sesionMs
  return { totalMs, usadoMs, quedanMs: totalMs - usadoMs, excedido: usadoMs > totalMs }
}

export function archivosEnComun(a: readonly string[], b: readonly string[]): string[] {
  const set = new Set(b)
  return a.filter(x => set.has(x))
}

/** Dos letras para el avatar: "Quintana" → "QU", "Juan Campos" → "JC". */
export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean)
  const primera = partes[0]
  const ultima = partes[partes.length - 1]
  if (!primera || !ultima) return '??'
  if (partes.length === 1) return primera.slice(0, 2).toUpperCase()
  return `${primera[0] ?? ''}${ultima[0] ?? ''}`.toUpperCase()
}

export type EstadoVisible = 'activo' | 'inactivo' | 'fuera'

export function estadoVisible(p: Presencia, ahoraMs: number): EstadoVisible {
  if (p.estado === 'fuera') return 'fuera'
  const hace = ahoraMs - new Date(p.actualizado).getTime()
  return hace > MINUTOS_INACTIVO * 60000 ? 'inactivo' : 'activo'
}

/** Mapa usuario→nombre a partir de la opción `nombres` ("usuario=Nombre,otro=Nombre"). */
export function mapaNombres(texto: string): Record<string, string> {
  const mapa: Record<string, string> = {}
  for (const par of texto.split(',')) {
    const [u, n] = par.split('=').map(s => s.trim())
    if (u && n) mapa[u.toLowerCase()] = n
  }
  return mapa
}

/** Resultado de CI a partir del `statusCheckRollup` que devuelve `gh pr list`. */
export function ciDesdeRollup(rollup: unknown): Ci {
  if (!Array.isArray(rollup) || rollup.length === 0) return 'sin'
  let pendiente = false
  for (const c of rollup as Array<Record<string, unknown>>) {
    const conclusion = String(c.conclusion ?? c.state ?? '').toUpperCase()
    const estado = String(c.status ?? '').toUpperCase()
    if (['FAILURE', 'ERROR', 'TIMED_OUT', 'CANCELLED', 'ACTION_REQUIRED', 'STARTUP_FAILURE'].includes(conclusion)) return 'falla'
    if (!conclusion || ['PENDING', 'EXPECTED'].includes(conclusion) || (estado && estado !== 'COMPLETED')) pendiente = true
  }
  return pendiente ? 'pendiente' : 'ok'
}

/** Orden de la oficina: primero uno mismo, después por nombre. */
export function ordenar(lista: Miembro[]): Miembro[] {
  return [...lista].sort((a, b) => Number(b.esYo) - Number(a.esYo) || a.presencia.nombre.localeCompare(b.presencia.nombre, 'es'))
}

/** Avisos (toasts) por lo que cambió en los demás entre dos lecturas. */
export function diferencias(antes: Miembro[], ahora: Miembro[], yo: string | null): string[] {
  const avisos: string[] = []
  const previo = new Map(antes.map(m => [m.presencia.usuario, m]))
  for (const m of ahora) {
    if (m.presencia.usuario === yo) continue
    const p = previo.get(m.presencia.usuario)
    const n = m.presencia.nombre
    if (!p) continue
    if (p.presencia.estado !== 'fuera' && m.presencia.estado === 'fuera') avisos.push(`${n} cerró la sesión`)
    if (p.presencia.estado === 'fuera' && m.presencia.estado === 'trabajando') avisos.push(`${n} entró a la oficina`)
    if (m.presencia.tarea && m.presencia.tarea !== p.presencia.tarea) {
      const titulo = m.tarea?.titulo ? ` · ${m.tarea.titulo}` : ''
      avisos.push(`${n} arrancó #${m.presencia.tarea}${titulo}`)
    }
    const prsPrevios = new Set(p.prs.map(x => x.numero))
    for (const pr of m.prs) if (!prsPrevios.has(pr.numero)) avisos.push(`${n} abrió el PR #${pr.numero}: ${pr.titulo}`)
    for (const pr of m.prs) {
      const antesPr = p.prs.find(x => x.numero === pr.numero)
      if (antesPr && antesPr.ci !== 'falla' && pr.ci === 'falla') avisos.push(`CI en rojo en el PR #${pr.numero} de ${n}`)
    }
  }
  return avisos
}

/** Archivos que dos integrantes tocan a la vez en el mismo repositorio. */
export function choques(lista: Miembro[], yo: string | null): Array<{ con: string; archivos: string[] }> {
  const mio = lista.find(m => m.presencia.usuario === yo)
  if (!mio || !mio.presencia.repo) return []
  const resultado: Array<{ con: string; archivos: string[] }> = []
  for (const otro of lista) {
    if (otro === mio || otro.presencia.repo !== mio.presencia.repo || otro.presencia.estado === 'fuera') continue
    const comunes = archivosEnComun(mio.presencia.archivos, otro.presencia.archivos)
    if (comunes.length > 0) resultado.push({ con: otro.presencia.nombre, archivos: comunes })
  }
  return resultado
}

/** Línea corta para la barra de estado: los demás, en una línea. */
export function resumen(lista: Miembro[], yo: string | null, ahoraMs: number): string | undefined {
  const otros = lista.filter(m => m.presencia.usuario !== yo)
  if (otros.length === 0) return undefined
  return otros
    .map(m => {
      const p = m.presencia
      const ev = estadoVisible(p, ahoraMs)
      if (ev === 'fuera') return `${p.nombre}: fuera`
      const repo = p.repo ? p.repo.split('/')[1] : 'sin repo'
      const tarea = p.tarea ? ` #${p.tarea}` : ''
      const desde = p.inicio ? ` · ${formatoDuracion(ahoraMs - new Date(p.inicio).getTime())}` : ''
      return `${p.nombre}: ${repo}${tarea}${desde}${ev === 'inactivo' ? ' (inactivo)' : ''}`
    })
    .join('  |  ')
}

export function tareaVacia(numero: number, url: string): Tarea {
  return { numero, titulo: '', talle: null, abierta: true, url, horasRegistradas: null, estadoTablero: null }
}

// ------------------------------------------------------------------ responder desde el widget (v0.5)

/**
 * ¿`valor` son etiquetas de `etiquetas` unidas por ", ", sin repetir? Una etiqueta puede llevar
 * coma ("Tests, con fixtures"), así que se prueba partir el texto de todas las formas posibles.
 */
function sonEtiquetas(valor: string, etiquetas: readonly string[], usadas: ReadonlySet<string> = new Set()): boolean {
  for (const e of etiquetas) {
    if (usadas.has(e) || !valor.startsWith(e)) continue
    const resto = valor.slice(e.length)
    if (resto === '') return true
    if (resto.startsWith(', ') && sonEtiquetas(resto.slice(2), etiquetas, new Set([...usadas, e]))) return true
  }
  return false
}

/**
 * Valida el archivo que dejó el widget (o, desde la v0.16, el buzón del celular) antes de entregarle
 * algo al modelo. Solo vale si responde todas las preguntas de esta llamada, con opciones que existen
 * (o texto libre marcado en `libres`), y si se tocó después de que se hizo la pregunta. Cualquier
 * otra cosa se ignora.
 */
export function validarRespuesta(datos: unknown, pregunta: Pregunta): { answers: Record<string, string> } | { error: string } {
  if (!datos || typeof datos !== 'object') return { error: 'no es un objeto' }
  const d = datos as Partial<RespuestaWidget>
  if (d.v !== 1 || (d.origen !== 'widget' && d.origen !== 'celular')) return { error: 'formato desconocido' }
  if (typeof d.tocadoEn !== 'string' || !(Date.parse(d.tocadoEn) >= Date.parse(pregunta.desde))) return { error: 'anterior a la pregunta' }
  if (!d.answers || typeof d.answers !== 'object') return { error: 'sin respuestas' }
  const libres = new Set(Array.isArray(d.libres) ? d.libres.filter(l => typeof l === 'string') : [])
  const textos = new Set(pregunta.items.map(i => i.pregunta))
  for (const clave of Object.keys(d.answers)) {
    if (!textos.has(clave)) return { error: `pregunta desconocida: ${clave}` }
  }
  const answers: Record<string, string> = {}
  for (const item of pregunta.items) {
    const valor = (d.answers as Record<string, unknown>)[item.pregunta]
    if (typeof valor !== 'string') return { error: `falta responder: ${item.pregunta}` }
    const etiquetas = item.opciones.map(o => o.etiqueta)
    const valido = libres.has(item.pregunta)
      ? valor.trim() !== ''
      : item.multiple ? sonEtiquetas(valor, etiquetas) : etiquetas.includes(valor)
    if (!valido) return { error: `opción desconocida para: ${item.pregunta}` }
    answers[item.pregunta] = valor
  }
  return { answers }
}

/** Lo que necesita la vigilancia del archivo de respuesta; el motor lo da en register.tsx. */
export type Vigilancia = {
  /** Texto del archivo, o null si no existe. */
  leer: () => Promise<string | null>
  /** Espera entre lecturas; termina antes si se aborta. */
  esperar: (ms: number, senal: AbortSignal) => Promise<void>
  /** Se aborta cuando el diálogo de Claude respondió. */
  senal: AbortSignal
  /** Un archivo inválido se ignora y se avisa una sola vez por contenido. */
  ignorado?: (motivo: string) => void
}

export const MS_ENTRE_LECTURAS = 500

/**
 * Lee el archivo de respuesta del widget cada medio segundo hasta encontrar uno válido o hasta
 * que el diálogo responda. Sin archivo válido devuelve null: nunca elige una opción por su cuenta.
 */
export async function vigilarRespuesta(pregunta: Pregunta, v: Vigilancia): Promise<Record<string, string> | null> {
  let visto: string | null = null
  while (!v.senal.aborted) {
    const texto = await v.leer().catch(() => null)
    if (v.senal.aborted) return null
    if (texto !== null && texto !== visto) {
      visto = texto
      let datos: unknown = null
      try {
        datos = JSON.parse(texto)
      } catch {
        datos = null
      }
      const r = validarRespuesta(datos, pregunta)
      if ('answers' in r) return r.answers
      v.ignorado?.(r.error)
    }
    await v.esperar(MS_ENTRE_LECTURAS, v.senal)
  }
  return null
}

/**
 * Corre el diálogo de Claude contra la respuesta del widget. Gana el widget solo si trae una
 * respuesta válida antes; si no, o si la vigilancia falla, se espera al diálogo como siempre.
 */
export async function carreraConDialogo<T>(
  dialogo: Promise<T>,
  vigilar: (senal: AbortSignal) => Promise<Record<string, string> | null>,
): Promise<{ de: 'dialogo'; resultado: T } | { de: 'widget'; answers: Record<string, string> }> {
  const corte = new AbortController()
  const terminado = dialogo.then(
    () => corte.abort(),
    () => corte.abort(),
  )
  const answers = await Promise.race([terminado.then(() => null), vigilar(corte.signal).catch(() => null)])
  if (answers) return { de: 'widget', answers }
  corte.abort()
  return { de: 'dialogo', resultado: await dialogo }
}


/**
 * Lo que devuelve el hook cuando ganó el widget. Marcar el archivo como usado no puede fallar
 * hacia afuera: si algo tira ahí, el `.catch` del hook abriría un segundo diálogo.
 */
export async function resultadoDelWidget(
  questions: unknown,
  answers: Record<string, string>,
  marcar: () => Promise<void>,
): Promise<{ result: { questions: unknown; answers: Record<string, string> } }> {
  try {
    await marcar()
  } catch {
    // El widget ve el archivo sin marcar y lo borra; la respuesta igual llega al modelo
  }
  return { result: { questions, answers } }
}

// ------------------------------------------------------------------ responder desde el celular (v0.16)

/** Marca de un comentario del buzón del celular (Issue #1 de `<login>/avis-privado`). */
export const MARCA_RESPUESTA = '<!-- avis:respuesta -->'
/** El repo privado de la cuenta personal que hace de buzón (el mismo de las horas) y su Issue «Respuestas». */
export const REPO_BUZON = 'avis-privado'
export const ISSUE_BUZON = 1
/** Cada cuánto la sesión con preguntas pendientes mira el buzón. */
export const MS_ENTRE_CONSULTAS_BUZON = 10000
/** Un login de GitHub: lo único que entra en la ruta del buzón. */
const FORMA_LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/

/** Para qué sesión se lee el buzón: el login propio, el id de la sesión y sus preguntas pendientes. */
export type DestinoBuzon = { login: string; sesion: string; pendientes: readonly Pregunta[] }

/** Una respuesta del celular lista para el archivo `respuestas/<pregunta>.json`. */
export type RespuestaBuzon = { comentario: number; pregunta: string; archivo: RespuestaWidget }

/**
 * Margen de la consulta al buzón: GitHub compara `since` con el `updated_at` de su propio reloj, y
 * `desde` sale del reloj de la PC; si la PC adelanta, sin margen se perdería una respuesta rápida.
 */
export const MS_MARGEN_BUZON = 5 * 60000

/**
 * La ruta de `gh api` con los comentarios del buzón desde 5 min antes de la pregunta pendiente más
 * vieja; null sin preguntas pendientes o si `login` no tiene la forma de un login de GitHub.
 */
export function consultaBuzon(login: string, pendientes: readonly Pregunta[]): string | null {
  if (!FORMA_LOGIN.test(login)) return null
  const desde = Math.min(...pendientes.map(p => Date.parse(p.desde)).filter(ms => !Number.isNaN(ms)))
  if (!Number.isFinite(desde)) return null
  const since = new Date(desde - MS_MARGEN_BUZON).toISOString()
  return `repos/${login}/${REPO_BUZON}/issues/${ISSUE_BUZON}/comments?since=${encodeURIComponent(since)}&per_page=100`
}

/**
 * La ruta de `gh api` para limpiar el buzón: sin `since`, así trae también lo que la ventana de las
 * preguntas no ve (GitHub lista los más viejos primero). null si el login no es válido.
 */
export function consultaLimpiezaBuzon(login: string): string | null {
  return FORMA_LOGIN.test(login) ? `repos/${login}/${REPO_BUZON}/issues/${ISSUE_BUZON}/comments?per_page=100` : null
}

/** Fallas seguidas de la consulta al buzón (cortes de red, 5xx) antes de dejar de mirar hasta la próxima pregunta. */
export const FALLAS_SEGUIDAS_BUZON = 5
/** Veces que se intenta borrar un comentario del buzón antes de dejarlo para otra sesión. */
export const INTENTOS_BORRADO_BUZON = 3
/** Veces por sesión que se intenta leer el buzón entero para limpiarlo, si la lista no llega. */
export const INTENTOS_LIMPIEZA_BUZON = 3

/** Si el error de gh dice que no hay acceso al buzón (401, 403, 404): no tiene sentido reintentar. */
export function errorPermanenteBuzon(mensaje: string): boolean {
  return /\bHTTP 40[134]\b/.test(mensaje)
}

/** La ruta de `gh api -X DELETE` de un comentario del buzón; null si el login o el id no son válidos. */
export function rutaComentarioBuzon(login: string, id: number): string | null {
  if (!FORMA_LOGIN.test(login) || !Number.isSafeInteger(id) || id <= 0) return null
  return `repos/${login}/${REPO_BUZON}/issues/comments/${id}`
}

/** Tope de cada respuesta que llega del celular (solo por el buzón: el widget no pasa por acá). */
export const MAX_TEXTO_CELULAR = 2000
/** Pasadas estas horas, un comentario propio del buzón se borra aunque sea de otra sesión. */
export const HORAS_COMENTARIO_BUZON = 24

/** Lo que el mod lee de un comentario de la API de Issues de GitHub. */
type ComentarioGithub = {
  id?: unknown
  body?: unknown
  user?: { login?: unknown } | null
  created_at?: unknown
  updated_at?: unknown
  author_association?: unknown
  performed_via_github_app?: unknown
}

/** El comentario, si es un objeto con un id válido y lo escribió el login `login` (sin distinguir mayúsculas). */
function comentarioPropio(comentario: unknown, login: string): (ComentarioGithub & { id: number }) | null {
  const c = comentario as ComentarioGithub | null
  if (!c || typeof c !== 'object' || typeof c.id !== 'number' || !Number.isSafeInteger(c.id) || c.id <= 0) return null
  const autor = c.user?.login
  return typeof autor === 'string' && autor.toLowerCase() === login.toLowerCase() ? (c as ComentarioGithub & { id: number }) : null
}

/**
 * La respuesta que trae un comentario del buzón, si es para esta sesión. Vale solo si lo escribió el
 * login propio (sin distinguir mayúsculas: el repo es privado, pero cada uno publica solo lo suyo)
 * como dueño del repo, sin editarlo después y sin una app de por medio: quien puede escribir en el
 * repo puede editar un comentario ajeno y GitHub conserva el autor original. Lleva la marca y un
 * bloque JSON `{ v: 1, origen: 'celular', sesion, pregunta, tocadoEn, answers, libres }`, con
 * `sesion` = esta sesión, `pregunta` = una pendiente, cada respuesta de hasta 2000 caracteres y no
 * más `libres` que preguntas. Qué responde lo decide después `validarRespuesta`, como con el widget:
 * acá no se elige nada.
 */
export function respuestaDelBuzon(comentario: unknown, t: DestinoBuzon): RespuestaBuzon | { error: string } {
  const c = comentario as ComentarioGithub | null
  if (!c || typeof c !== 'object' || typeof c.id !== 'number' || !Number.isSafeInteger(c.id) || c.id <= 0) return { error: 'no es un comentario' }
  const propio = comentarioPropio(c, t.login)
  if (!propio) return { error: 'de otra persona' }
  if (typeof propio.created_at !== 'string' || propio.updated_at !== propio.created_at) return { error: 'editado' }
  if (propio.performed_via_github_app !== null && propio.performed_via_github_app !== undefined) return { error: 'escrito por una app' }
  if (propio.author_association !== 'OWNER') return { error: 'no es del dueño del repo' }
  const d = jsonConMarca(typeof propio.body === 'string' ? propio.body : null, MARCA_RESPUESTA)
  if (!d || d.v !== 1 || d.origen !== 'celular') return { error: 'formato desconocido' }
  if (d.sesion !== t.sesion) return { error: 'de otra sesión' }
  const pregunta = t.pendientes.find(p => p.id === d.pregunta)
  if (!pregunta) return { error: 'pregunta que no está pendiente' }
  if (typeof d.tocadoEn !== 'string' || !d.answers || typeof d.answers !== 'object' || Array.isArray(d.answers)) return { error: 'sin respuestas' }
  for (const valor of Object.values(d.answers)) {
    if (typeof valor !== 'string') return { error: 'respuesta que no es texto' }
    if (valor.length > MAX_TEXTO_CELULAR) return { error: 'respuesta demasiado larga' }
  }
  if (Array.isArray(d.libres) && d.libres.length > pregunta.items.length) return { error: 'demasiados libres' }
  const libres = Array.isArray(d.libres) ? d.libres.filter((l): l is string => typeof l === 'string') : []
  // La hora la puso el reloj del celular y `desde` el de la PC: un celular atrasado no deja la
  // respuesta «anterior a la pregunta». Es seguro: el comentario ya está atado a esta pregunta pendiente
  const tocadoEn = Date.parse(d.tocadoEn) < Date.parse(pregunta.desde) ? pregunta.desde : d.tocadoEn
  return {
    comentario: propio.id,
    pregunta: pregunta.id,
    archivo: { v: 1, origen: 'celular', tocadoEn, answers: d.answers as Record<string, string>, libres },
  }
}

/**
 * Lo que hay que aplicar de una consulta al buzón. Cada comentario se mira una sola vez (`vistos`):
 * los que no valen van a `descartados`; de los que valen, por pregunta, el último que llegó (la
 * persona cambió de idea), con los ids de todos para borrarlos después.
 */
export function leerBuzon(
  lista: unknown,
  t: DestinoBuzon,
  vistos: ReadonlySet<number>,
): { aplicar: Array<{ pregunta: string; archivo: RespuestaWidget; comentarios: number[] }>; descartados: number[] } {
  const porPregunta = new Map<string, { pregunta: string; archivo: RespuestaWidget; comentarios: number[] }>()
  const descartados: number[] = []
  for (const c of Array.isArray(lista) ? lista : []) {
    const id = (c as { id?: unknown } | null)?.id
    if (typeof id === 'number' && vistos.has(id)) continue
    const r = respuestaDelBuzon(c, t)
    if ('error' in r) {
      if (typeof id === 'number') descartados.push(id)
      continue
    }
    const previa = porPregunta.get(r.pregunta)
    porPregunta.set(r.pregunta, { pregunta: r.pregunta, archivo: r.archivo, comentarios: [...(previa?.comentarios ?? []), r.comentario] })
  }
  return { aplicar: [...porPregunta.values()], descartados }
}

/**
 * Los comentarios del buzón que ya no sirven y se pueden borrar, para que el texto (quizás libre y
 * sensible) no se acumule en el Issue: los propios con la marca que son de esta sesión y cuya
 * pregunta ya no está pendiente, y los propios con la marca de más de 24 h, de cualquier sesión. Uno
 * de otra sesión más nuevo nunca: otra sesión abierta de la misma persona lo puede estar esperando.
 * Nunca uno de otra persona. Los que ya se pidió borrar (`pedidos`: en curso, hechos o sin más intentos) no se repiten.
 */
export function borrablesDelBuzon(lista: unknown, t: DestinoBuzon, ahoraMs: number, pedidos: ReadonlySet<number>): number[] {
  const borrar: number[] = []
  for (const c of Array.isArray(lista) ? lista : []) {
    const propio = comentarioPropio(c, t.login)
    if (!propio || pedidos.has(propio.id) || typeof propio.body !== 'string' || !propio.body.includes(MARCA_RESPUESTA)) continue
    const creado = typeof propio.created_at === 'string' ? Date.parse(propio.created_at) : Number.NaN
    const viejo = ahoraMs - creado > HORAS_COMENTARIO_BUZON * 3600000
    const d = jsonConMarca(propio.body, MARCA_RESPUESTA)
    const yaNoSirve = !!d && d.sesion === t.sesion && !t.pendientes.some(p => p.id === d.pregunta)
    if (viejo || yaNoSirve) borrar.push(propio.id)
  }
  return borrar
}

// ------------------------------------------------------------------ órdenes del widget (v0.10)

/** Cada cuánto la sesión mira si el widget le dejó una orden. */
export const MS_ENTRE_ORDENES = 1000
/** Una orden más vieja que esto se descarta: así nunca se ejecuta tarde. */
export const MAX_EDAD_ORDEN_MS = 120000
/** Tolerancia para un reloj adelantado: una orden de más adelante que esto se descarta. */
export const MAX_FUTURO_ORDEN_MS = 60000
/** Largo máximo del texto de un mensaje. */
export const MAX_TEXTO_ORDEN = 10000

const ID_ORDEN = /^[a-z0-9]{1,64}$/

/** El id de la orden si es válido, o null: con él se responde aunque la orden se descarte. */
export function idDeOrden(datos: unknown): string | null {
  const id = datos && typeof datos === 'object' ? (datos as { id?: unknown }).id : undefined
  return typeof id === 'string' && ID_ORDEN.test(id) ? id : null
}

/**
 * Valida el archivo de orden que dejó el widget antes de ejecutar algo. Solo vale una orden de
 * este formato, creada después de que arrancó la sesión y hace menos de 120 s (o hasta 60 s en el
 * futuro, por relojes desparejos). Cualquier otra cosa se descarta con su motivo.
 */
export function validarOrden(datos: unknown, t: { arranqueMs: number; ahoraMs: number }): { orden: OrdenWidget } | { error: string } {
  if (!datos || typeof datos !== 'object') return { error: 'no es un objeto' }
  const d = datos as Record<string, unknown>
  if (d.v !== 1 || d.origen !== 'widget') return { error: 'formato desconocido' }
  const id = idDeOrden(d)
  if (!id) return { error: 'id inválido' }
  if (d.tipo !== 'mensaje' && d.tipo !== 'frenar' && d.tipo !== 'cerrar') return { error: 'tipo desconocido' }
  const creadaMs = typeof d.creada === 'string' ? Date.parse(d.creada) : Number.NaN
  if (Number.isNaN(creadaMs)) return { error: 'sin fecha de creación' }
  if (creadaMs < t.arranqueMs) return { error: 'anterior al arranque de la sesión' }
  if (t.ahoraMs - creadaMs > MAX_EDAD_ORDEN_MS) return { error: 'demasiado vieja' }
  if (creadaMs - t.ahoraMs > MAX_FUTURO_ORDEN_MS) return { error: 'en el futuro' }
  const creada = d.creada as string
  if (d.tipo === 'frenar' || d.tipo === 'cerrar') return { orden: { v: 1, origen: 'widget', id, tipo: d.tipo, creada } }
  if (typeof d.texto !== 'string' || d.texto.trim() === '') return { error: 'mensaje vacío' }
  if (d.texto.length > MAX_TEXTO_ORDEN) return { error: 'mensaje demasiado largo' }
  return { orden: { v: 1, origen: 'widget', id, tipo: 'mensaje', texto: d.texto, creada } }
}

/** Lo que el mod deja en el archivo de la orden al procesarla. */
export function ordenConsumida(id: string | null, resultado: ResultadoOrden, cuando: string, motivo?: string): OrdenConsumida {
  return { v: 1, id, consumida: true, resultado, ...(motivo !== undefined ? { motivo } : {}), cuando }
}

/**
 * ¿Puede la sesión `sesion` escribir su archivo local? Sí, salvo que ya haya escrito su cierre
 * (`cerradas`). La marca es por sesión: tras un /clear el mismo módulo sigue con una sesión nueva,
 * que tiene que seguir escribiendo aunque la vieja esté cerrada.
 */
export function puedeEscribirLocal(cerradas: ReadonlySet<string>, sesion: string): boolean {
  return !cerradas.has(sesion)
}

// ------------------------------------------------------------------ conversaciones entre sesiones (v0.8)

/** Pasados estos minutos sin mensajes, la conversación terminó: el siguiente mensaje empieza otra. */
export const MINUTOS_CONVERSA_QUIETA = 5
/** Una conversación terminada se guarda estos minutos más, para el rastro "habló con…". */
export const MINUTOS_CONVERSA_RASTRO = 30
const MAX_CONVERSAS = 4

/**
 * Marca al final de un mensaje que sale hacia otra sesión: el id de esta sesión y su `repo`
 * (codificado, puede traer espacios). SendMessage direcciona por el nombre de la sesión, nunca por
 * su id: sin la marca, quien recibe no sabe con qué sesión habla. El mod de quien recibe la borra
 * antes de que su modelo lea el mensaje.
 */
export function marcarMensaje(texto: string, de: { sesion: string; repo: string | null }): string {
  return `${texto}\n\n[avis:${de.sesion}|${de.repo === null ? '-' : encodeURIComponent(de.repo)}]`
}

const MARCA_AVIS = /(?:\r?\n){0,2}^\[avis:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\|([^\]\s]+)\][ \t]*$/gim

/**
 * La marca de `marcarMensaje`: la última que ocupa una línea entera. No siempre queda al final:
 * el mensaje le llega a la otra sesión dentro de un sobre (`<cross-session-message …>` … `</…>` y
 * una nota después, medido el 22/11). Devuelve el texto sin esa línea (ni la línea en blanco que la
 * separaba), o null si no hay marca.
 */
export function leerMarca(texto: string): { texto: string; sesion: string; repo: string | null } | null {
  const m = [...texto.matchAll(MARCA_AVIS)].pop()
  if (!m || m.index === undefined) return null
  let repo: string | null = null
  if (m[2] !== '-') {
    try {
      repo = decodeURIComponent(m[2] as string)
    } catch {
      return null
    }
  }
  return { texto: texto.slice(0, m.index) + texto.slice(m.index + m[0].length), sesion: (m[1] as string).toLowerCase(), repo }
}

/**
 * Anota un mensaje en la lista de conversaciones: el primero con esa sesión (o el primero después de
 * 5 min de silencio) empieza una conversación nueva; los demás solo mueven el último. Una entrada
 * por sesión y hasta 4: con más, se va la de último mensaje más viejo.
 */
export function registrarMensaje(
  lista: readonly Conversa[],
  m: { con: string; conRepo: string | null; de: 'yo' | 'otro'; cuando: string },
): Conversa[] {
  const previa = lista.find(c => c.con === m.con)
  const quieta = MINUTOS_CONVERSA_QUIETA * 60000
  const sigue = previa && Date.parse(m.cuando) - Date.parse(previa.ultimo.cuando) <= quieta
  const nueva: Conversa = sigue
    ? { ...previa, conRepo: m.conRepo, ultimo: { de: m.de, cuando: m.cuando } }
    : { con: m.con, conRepo: m.conRepo, desde: m.cuando, empezo: m.de, ultimo: { de: m.de, cuando: m.cuando } }
  const resto = lista.filter(c => c.con !== m.con)
  return [...resto, nueva].sort((a, b) => Date.parse(a.ultimo.cuando) - Date.parse(b.ultimo.cuando)).slice(-MAX_CONVERSAS)
}

/** Las conversaciones que siguen: en curso, o terminadas hace menos de 30 min (terminó = 5 min sin mensajes). */
export function podarConversas(lista: readonly Conversa[], ahoraMs: number): Conversa[] {
  const vida = (MINUTOS_CONVERSA_QUIETA + MINUTOS_CONVERSA_RASTRO) * 60000
  return lista.filter(c => ahoraMs - Date.parse(c.ultimo.cuando) <= vida)
}

// ------------------------------------------------------------------ horas de trabajo (v0.13)
//
// El reloj de la sesión corre mientras al menos un agente trabaja (tiempo de reloj: tres agentes
// durante una hora son una hora) y se frena mientras todos esperan a la persona: una pregunta
// (AskUserQuestion) o un pedido de permiso que le muestran. Un proceso en segundo plano pendiente
// cuenta como trabajo. Cada intervalo trabajado es un tramo con el repo y la rama de ese momento.

/** Un tramo que empieza antes de esto después del anterior, con el mismo repo y rama, reabre el anterior. */
export const MS_REABRIR_TRAMO = 2000
/** Las herramientas con que un agente lanza un subagente (Agent, y Task en versiones anteriores). */
export const HERRAMIENTAS_SUBAGENTE: readonly string[] = ['Agent', 'Task']

/** Una llamada a una herramienta que todavía no terminó, y de qué agente es (null: el hilo principal). */
export type Llamada = { agente: string | null; herramienta: string }

/**
 * Una llamada que pidió permiso (veredicto `ask` de `tool.check`) y todavía no se resolvió.
 * `persona`: se le está preguntando a la persona (el diálogo, la tarjeta o el host que la muestra);
 * mientras decide el clasificador del modo automático, no.
 */
export type PedidoPermiso = { agente: string | null; herramienta: string; persona: boolean }

/** Lo que dice si la sesión trabaja ahora. */
export type EstadoTrabajo = {
  /** El hilo principal tiene un turno en curso. */
  turno: boolean
  subagentes: readonly Subagente[]
  preguntas: readonly Pregunta[]
  permisos: readonly PedidoPermiso[]
  llamadas: readonly Llamada[]
  /** Procesos en segundo plano pendientes de la sesión. */
  procesos: number
}

/**
 * ¿Trabaja la sesión? Sí con un proceso en segundo plano pendiente, con un subagente en curso que no
 * espera a la persona, o con un turno del hilo principal que no espera a la persona. El hilo principal
 * que solo espera a sus subagentes en primer plano no suma por su cuenta: trabaja si ellos trabajan
 * (si el subagente pregunta, nadie avanza).
 */
export function estaTrabajando(e: EstadoTrabajo): boolean {
  if (e.procesos > 0) return true
  const espera = (agente: string | null): boolean =>
    e.preguntas.some(p => p.agente === agente) || e.permisos.some(p => p.persona && p.agente === agente)
  if (e.subagentes.some(s => s.estado === 'trabajando' && !espera(s.id))) return true
  if (!e.turno || espera(null)) return false
  const propias = e.llamadas.filter(l => l.agente === null)
  return !(propias.length > 0 && propias.every(l => HERRAMIENTAS_SUBAGENTE.includes(l.herramienta)))
}

/**
 * El pedido de permiso que deja un veredicto de `tool.check`: solo un `ask` de una llamada real (con su
 * id; nunca una consulta ni una operación de un mod). Es de la persona si el motor dice que la contesta
 * una persona o el host que la muestra (la app de escritorio, VS Code); sin nadie a quien preguntar
 * (un subagente en segundo plano), recién si se ve el diálogo (PermissionRequest).
 */
export function pedidoPermiso(
  e: { tool: string; tool_use_id?: string; agentId?: string; approver?: string; op?: string },
  decision: string,
): (PedidoPermiso & { id: string }) | null {
  if (decision !== 'ask' || !e.tool_use_id || e.op !== undefined) return null
  return { id: e.tool_use_id, agente: e.agentId ?? null, herramienta: e.tool, persona: e.approver === 'person' || e.approver === 'host' }
}

/**
 * El diálogo de permiso (`classic.PermissionRequest`) no trae el id de la llamada: es el primer pedido
 * de ese agente y esa herramienta que todavía no esperaba a la persona, o null.
 */
export function pedidoParaPersona(
  pedidos: Iterable<PedidoPermiso & { id: string }>,
  agente: string | null,
  herramienta: string,
): string | null {
  for (const p of pedidos) if (p.agente === agente && p.herramienta === herramienta && !p.persona) return p.id
  return null
}

const ms = (iso: string): number => Date.parse(iso)

/**
 * Los tramos después de mirar si la sesión trabaja: se abre uno al empezar (o se reabre el anterior si
 * paró hace menos de 2 s en el mismo repo y rama), se cierra al parar y, si cambió el repo o la rama con
 * el reloj corriendo, se cierra y se abre otro. Sin cambios devuelve la misma lista.
 */
export function avanzarTramos(
  tramos: readonly Tramo[],
  t: { trabajando: boolean; repo: string | null; rama: string | null; ahora: string },
): readonly Tramo[] {
  const ultimo = tramos[tramos.length - 1]
  const resto = tramos.slice(0, -1)
  const nuevo: Tramo = { desde: t.ahora, hasta: null, repo: t.repo, rama: t.rama }
  if (ultimo && ultimo.hasta === null) {
    if (!t.trabajando) return cerrarTramoAbierto(tramos, t.ahora)
    if (ultimo.repo === t.repo && ultimo.rama === t.rama) return tramos
    return [...cerrarTramoAbierto(tramos, t.ahora), nuevo]
  }
  if (!t.trabajando) return tramos
  if (ultimo && ultimo.repo === t.repo && ultimo.rama === t.rama && ms(t.ahora) - ms(ultimo.hasta ?? t.ahora) < MS_REABRIR_TRAMO) {
    return [...resto, { ...ultimo, hasta: null }]
  }
  return [...tramos, nuevo]
}

/** Cierra el tramo abierto (siempre el último) en `hasta`, nunca antes de que empiece; sin abierto, la misma lista. */
export function cerrarTramoAbierto(tramos: readonly Tramo[], hasta: string): readonly Tramo[] {
  const ultimo = tramos[tramos.length - 1]
  if (!ultimo || ultimo.hasta !== null) return tramos
  return [...tramos.slice(0, -1), { ...ultimo, hasta: ms(hasta) < ms(ultimo.desde) ? ultimo.desde : hasta }]
}

/** `ms`: la suma de los tramos cerrados; `desde`: el inicio del tramo abierto, o null. */
export function trabajadoDe(tramos: readonly Tramo[]): Trabajado {
  let total = 0
  let desde: string | null = null
  for (const t of tramos) {
    if (t.hasta === null) desde = t.desde
    else total += Math.max(0, ms(t.hasta) - ms(t.desde))
  }
  return { ms: total, desde }
}

/** El archivo de horas de una sesión (`~/.claude/oficina/horas/<id>.json`), como lo escribe el mod. */
export function archivoHoras(sesion: string, actualizado: string, tramos: readonly Tramo[]): ArchivoHoras {
  return { v: 1, sesion, actualizado, tramos: [...tramos] }
}

/**
 * Lee el archivo de horas al arrancar el mod (o tras /reload-plugins): descarta lo que no es un tramo,
 * cierra un tramo abierto que no es el último donde empieza el siguiente y el último abierto en el
 * `actualizado` del archivo (la sesión dejó de latir ahí). `corregido` dice si hay que reescribirlo.
 * Un archivo roto o de otra versión se lee como vacío.
 */
export function leerArchivoHoras(texto: string | null): { tramos: Tramo[]; corregido: boolean } {
  let datos: unknown = null
  try {
    datos = texto ? JSON.parse(texto) : null
  } catch {
    datos = null
  }
  const d = datos as { v?: unknown; actualizado?: unknown; tramos?: unknown } | null
  if (!d || typeof d !== 'object' || d.v !== 1 || !Array.isArray(d.tramos)) return { tramos: [], corregido: false }
  const fecha = (x: unknown): x is string => typeof x === 'string' && Number.isFinite(Date.parse(x))
  const textoONull = (x: unknown): string | null => (typeof x === 'string' ? x : null)
  const crudos = d.tramos as unknown[]
  const validos: Tramo[] = []
  for (const c of crudos) {
    const t = c as { desde?: unknown; hasta?: unknown; repo?: unknown; rama?: unknown } | null
    if (!t || typeof t !== 'object' || !fecha(t.desde) || !(t.hasta === null || fecha(t.hasta))) continue
    validos.push({ desde: t.desde, hasta: t.hasta, repo: textoONull(t.repo), rama: textoONull(t.rama) })
  }
  const enOrden = validos.map((t, i) => (t.hasta === null && i < validos.length - 1 ? { ...t, hasta: validos[i + 1]?.desde ?? t.desde } : t))
  const ultimo = enOrden[enOrden.length - 1]
  const hasta = fecha(d.actualizado) ? d.actualizado : (ultimo?.desde ?? '')
  const tramos = [...cerrarTramoAbierto(enOrden, hasta)]
  return { tramos, corregido: JSON.stringify(tramos) !== JSON.stringify(crudos) }
}
