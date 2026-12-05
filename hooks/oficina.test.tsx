import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

import type { ArchivoHoras, ComentarioPresencia, Miembro, Pregunta, Presencia, Subagente } from '../types'
import {
  leerMarca,
  marcarMensaje,
  MINUTOS_CONVERSA_QUIETA,
  podarConversas,
  registrarMensaje,
  archivosDesdeStatus,
  archivosEnComun,
  choques,
  configAvis,
  configDesdeArchivo,
  ciDesdeRollup,
  diferencias,
  elegirPrincipal,
  envolverComentario,
  esRepoLocal,
  proyectoDesdeRepo,
  proyectoDesdeCarpeta,
  estadoVisible,
  extraerComentario,
  formatoDuracion,
  actividadDesdeHerramienta,
  iniciales,
  latidoLocal,
  presenciaLocal,
  puedeEscribirLocal,
  mapaNombres,
  NOMBRES_INVENTADOS,
  nombreSubagente,
  subagentesEnCurso,
  anotarPaso,
  MAX_PASOS,
  podarSubagentes,
  ponerSesion,
  podarFantasmas,
  sesionesAbiertas,
  puenteRemoto,
  comentarioDelAutor,
  preguntaDesdeEntrada,
  quitarSesion,
  unirComentarios,
  repoDesdeRemoto,
  restante,
  talleDesdeCuerpo,
  tareaDesdeRama,
  validarRespuesta,
  vigilarRespuesta,
  carreraConDialogo,
  resultadoDelWidget,
  MS_ENTRE_LECTURAS,
  consultaBuzon,
  respuestaDelBuzon,
  leerBuzon,
  borrablesDelBuzon,
  consultaLimpiezaBuzon,
  errorPermanenteBuzon,
  FALLAS_SEGUIDAS_BUZON,
  MS_ENTRE_CONSULTAS_BUZON,
  idProcesoDesdeResultado,
  procesoDesdeEntrada,
  avisosDeTareas,
  tareaTerminada,
  podarProcesos,
  actividadEnEspera,
  esActividadEnEspera,
  HORAS_PROCESO,
  validarOrden,
  MAX_EDAD_ORDEN_MS,
  MS_ENTRE_ORDENES,
  estaTrabajando,
  avanzarTramos,
  cerrarTramoAbierto,
  leerArchivoHoras,
  trabajadoDe,
  pedidoPermiso,
  pedidoParaPersona,
  MS_REABRIR_TRAMO,
} from './logica'
import type { EstadoTrabajo } from './logica'

const PANE = {
  plugin: 'oficina',
  component: 'Pane',
  requestId: 'oficina',
  props: {
    title: 'Avis · Quintech Studio',
    isFocused: false,
    bodyColumns: 80,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

const AHORA = '2026-11-12T17:00:00.000Z'

function presencia(extra: Partial<Presencia>): Presencia {
  return {
    v: 1,
    sesion: 'sesion-1',
    usuario: 'campos',
    nombre: 'Campos',
    estado: 'trabajando',
    repo: 'quintechlab/catalogo',
    rama: 'feat/51-carrito',
    tarea: 51,
    nota: null,
    inicio: '2026-11-12T15:40:00.000Z',
    tareaDesde: '2026-11-12T15:40:00.000Z',
    actualizado: AHORA,
    archivos: ['src/carrito.ts'],
    ...extra,
  }
}

function miembro(extra: Omit<Partial<Miembro>, 'presencia'> & { presencia?: Partial<Presencia> }): Miembro {
  const { presencia: parcial, ...resto } = extra
  return {
    presencia: presencia(parcial ?? {}),
    otras: [],
    sesiones: [presencia(parcial ?? {})],
    tarea: { numero: 51, titulo: 'Carrito de compras', talle: 'M', abierta: true, url: '', horasRegistradas: 3, estadoTablero: 'En progreso' },
    prs: [],
    ultimoCommit: null,
    esYo: false,
    ...resto,
  }
}

test('la tarea se detecta de la rama tipo/<n>-slug', async () => {
  expect(tareaDesdeRama('feat/12-login-google')).toBe(12)
  expect(tareaDesdeRama('fix/7-typo')).toBe(7)
  expect(tareaDesdeRama('42-sin-tipo')).toBe(42)
  expect(tareaDesdeRama('main')).toBe(null)
  expect(tareaDesdeRama(null)).toBe(null)
})

test('un repo sin remoto de GitHub se reconoce por el nombre de su carpeta', async () => {
  expect(proyectoDesdeRepo('C:\\Users\\Nico\\Desktop\\catalogo', 'git@github.com:quintechlab/catalogo.git')).toBe('quintechlab/catalogo')
  expect(proyectoDesdeRepo('C:\\Users\\Nico\\OneDrive\\Desktop\\Proyecto Inmobiliaria', null)).toBe('local/Proyecto Inmobiliaria')
  expect(proyectoDesdeRepo('/home/nico/mis-gastos/', 'https://gitlab.com/nico/mis-gastos.git')).toBe('local/mis-gastos')
  expect(proyectoDesdeRepo('', null)).toBe(null)
  expect(esRepoLocal('local/Proyecto Inmobiliaria')).toBe(true)
  expect(esRepoLocal('quintechlab/catalogo')).toBe(false)
  expect(esRepoLocal(null)).toBe(false)
})

test('el talle se lee del cuerpo del Issue del formulario', async () => {
  expect(talleDesdeCuerpo('### Áreas que toca\n\napi\n\n### Talle\n\nM\n\n### Notas')).toBe('M')
  expect(talleDesdeCuerpo('### Talle\r\n\r\nS\r\n')).toBe('S')
  expect(talleDesdeCuerpo('sin talle')).toBe(null)
})

test('el repositorio se deduce del remoto ssh o https', async () => {
  expect(repoDesdeRemoto('git@github.com:quintechlab/catalogo.git')).toBe('quintechlab/catalogo')
  expect(repoDesdeRemoto('https://github.com/quintechlab/catalogo')).toBe('quintechlab/catalogo')
  expect(repoDesdeRemoto('https://gitlab.com/x/y.git')).toBe(null)
})

test('el comentario sobrevive ida y vuelta, y el formato v1 se lee como una sola sesión', async () => {
  const ahora = Date.parse(AHORA)
  const c = ponerSesion(null, presencia({ nota: 'viendo el bug del login' }), ahora)
  expect(extraerComentario(envolverComentario(c))).toEqual(c)
  expect(extraerComentario('un comentario cualquiera')).toBe(null)

  // Lo que publicaban las versiones 0.1 y 0.2: un solo estado, sin id de sesión
  const v1: Record<string, unknown> = { ...presencia({}) }
  delete v1.sesion
  const cuerpo = (d: Record<string, unknown>) => `<!-- oficina:presencia -->\n\`\`\`json\n${JSON.stringify(d)}\n\`\`\``
  const leido = extraerComentario(cuerpo(v1))
  expect(leido?.sesiones.map(s => s.sesion)).toEqual(['v1'])
  expect(leido?.ausente).toBe(false)
  expect(elegirPrincipal(leido as ComentarioPresencia, ahora).presencia.tarea).toBe(51)
  const fuera = extraerComentario(cuerpo({ ...v1, estado: 'fuera' }))
  expect(fuera?.sesiones).toEqual([])
  expect(fuera?.ausente).toBe(true)
  // La primera publicación con el formato nuevo descarta la entrada heredada
  const crm = presencia({ sesion: 'crm' })
  expect(ponerSesion(leido, crm, ahora).sesiones.map(s => s.sesion)).toEqual(['crm'])
})

test('la configuración del widget (mascota y nombres) viaja arriba del comentario y no se pierde', async () => {
  const ahora = Date.parse(AHORA)
  const config = { mascota: 'nimbo', nombreMascota: 'Pancho', nombreUsuario: 'Nico' }
  const c = ponerSesion(null, presencia({}), ahora, { config })
  expect(c.config).toEqual(config)
  expect(extraerComentario(envolverComentario(c))).toEqual(c)
  // Una sesión sin el archivo del widget (otra PC) conserva la que ya estaba en el comentario
  expect(ponerSesion(c, presencia({ sesion: 'otra' }), ahora).config).toEqual(config)
  // La nueva pisa a la vieja
  expect(ponerSesion(c, presencia({}), ahora, { config: { mascota: 'ascua' } }).config).toEqual({ mascota: 'ascua' })
  // Sin configuración en ningún lado, el comentario no lleva la clave (igual que antes de la v0.17)
  expect('config' in ponerSesion(null, presencia({}), ahora)).toBe(false)
  // Al unir dos comentarios de la misma persona, si el más reciente no la trae queda la del otro
  const viejo = { ...c, actualizado: '2026-11-12T16:00:00.000Z' }
  const nuevo = { ...ponerSesion(null, presencia({ sesion: 'b' }), ahora), actualizado: '2026-11-12T17:30:00.000Z' }
  expect(unirComentarios(viejo, nuevo).config).toEqual(config)
})

test('la configuración se limpia: especie con forma de id, nombres de hasta 40 sin controles', async () => {
  expect(configAvis({ v: 1, mascota: 'nimbo', nombreMascota: ' Pancho ', nombreUsuario: 'Nico' })).toEqual({ mascota: 'nimbo', nombreMascota: 'Pancho', nombreUsuario: 'Nico' })
  // Un nombre vacío es "el de siempre": no viaja
  expect(configAvis({ mascota: 'avi', nombreMascota: '', nombreUsuario: '  ' })).toEqual({ mascota: 'avi' })
  expect(configAvis({ mascota: '<img src=x>', nombreMascota: 'a\nb', nombreUsuario: 'x'.repeat(41) })).toBe(null)
  expect(configAvis({ mascota: 7, nombreUsuario: 'Ana' })).toEqual({ nombreUsuario: 'Ana' })
  expect(configAvis(null)).toBe(null)
  expect(configAvis([1])).toBe(null)
  expect(configAvis('nimbo')).toBe(null)
  // Los que cambian la dirección del texto o no se ven tampoco: los nombres se muestran en el celular
  expect(configAvis({ nombreMascota: 'Pan‮cho', nombreUsuario: 'Ni​co' })).toBe(null)
  // Un config.json de más de 4 KB no se lee: el widget escribe unos 100 bytes
  expect(configDesdeArchivo(JSON.stringify({ mascota: 'nimbo', relleno: 'x'.repeat(5000) }))).toBe(null)
  expect(configDesdeArchivo(JSON.stringify({ mascota: 'nimbo' }))).toEqual({ mascota: 'nimbo' })
  // Lo que llega de GitHub pasa por la misma limpieza
  const cuerpo = (d: Record<string, unknown>) => '<!-- oficina:presencia -->\n```json\n' + JSON.stringify(d) + '\n```'
  const base = { v: 2, usuario: 'nicoequintana', nombre: 'Quintana', ausente: false, actualizado: AHORA, sesiones: [] }
  expect(extraerComentario(cuerpo({ ...base, config: { mascota: '<img src=x>' } }))).toEqual(base)
  expect(extraerComentario(cuerpo({ ...base, config: { mascota: 'lumen', extra: 1 } }))?.config).toEqual({ mascota: 'lumen' })
})

test('cada sesión escribe su entrada sin pisar las otras', async () => {
  const ahora = Date.parse(AHORA)
  const quintana = { usuario: 'nicoequintana', nombre: 'Quintana' }
  const crm = presencia({ ...quintana, sesion: 'crm', repo: 'nicoequintana/quintech-crm', rama: 'feat/34-bandeja', tarea: 34 })
  // Esta sesión publicó después, pero no está en un repositorio
  const playbook = presencia({ ...quintana, sesion: 'playbook', repo: null, rama: null, tarea: null, archivos: [], actualizado: '2026-11-12T17:00:30.000Z' })
  let c = ponerSesion(null, crm, ahora)
  c = ponerSesion(c, playbook, ahora)
  expect(c.sesiones.map(s => s.sesion)).toEqual(['crm', 'playbook'])
  // Se muestra la sesión del CRM: está en un repo y con tarea. La del playbook no se lista aparte.
  expect(elegirPrincipal(c, ahora).presencia.sesion).toBe('crm')
  expect(elegirPrincipal(c, ahora).otras).toEqual([])
  // Volver a publicar la misma sesión reemplaza su entrada, no agrega otra
  c = ponerSesion(c, { ...crm, rama: 'feat/35-filtros', tarea: 35 }, ahora)
  expect(c.sesiones.filter(s => s.sesion === 'crm').map(s => s.tarea)).toEqual([35])
  // Cerrar el playbook no saca a la persona de la oficina
  c = quitarSesion(c, 'playbook', AHORA)
  expect(elegirPrincipal(c, ahora).presencia.estado).toBe('trabajando')
  expect(elegirPrincipal(c, ahora).presencia.tarea).toBe(35)
  // Cerrar la última sí
  c = quitarSesion(c, 'crm', AHORA)
  expect(elegirPrincipal(c, ahora).presencia.estado).toBe('fuera')
})

test('otra sesión activa en otro repositorio se lista aparte', async () => {
  const ahora = Date.parse(AHORA)
  const crm = presencia({ sesion: 'crm', repo: 'nicoequintana/quintech-crm', tarea: 34 })
  const web = presencia({ sesion: 'web', repo: 'quintechlab/web', tarea: 8, actualizado: '2026-11-12T16:59:00.000Z' })
  const elegida = elegirPrincipal(ponerSesion(ponerSesion(null, crm, ahora), web, ahora), ahora)
  expect(elegida.presencia.sesion).toBe('crm')
  expect(elegida.otras.map(o => o.sesion)).toEqual(['web'])
})

test('las sesiones abiertas salen del registro de Claude Code; sin la propia no hay registro confiable', async () => {
  const archivo = (sessionId: string) => JSON.stringify({ pid: 1, sessionId, cwd: 'C:\\x', kind: 'interactive' })
  expect(sesionesAbiertas([archivo('a'), archivo('b'), 'roto', null, '{"pid":3}'], 'a')).toEqual(new Set(['a', 'b']))
  // La sesión que pregunta no figura: el registro cambió de forma o no se pudo leer, no se poda nada
  expect(sesionesAbiertas([archivo('b')], 'a')).toBe(null)
  expect(sesionesAbiertas([], 'a')).toBe(null)
})

test('el id de Remote Control sale del registro de la sesión propia, solo si tiene la forma conocida', async () => {
  const archivo = (sessionId: string, bridgeSessionId?: unknown) => JSON.stringify({ pid: 1, sessionId, bridgeSessionId })
  // Medido el 02/12 con Remote Control activo: `bridgeSessionId` es el id de https://claude.ai/code/<id>
  expect(puenteRemoto([archivo('b', 'session_otra'), archivo('a', 'session_01PMQw9C6YEs8E7o9FR8S287')], 'a')).toBe('session_01PMQw9C6YEs8E7o9FR8S287')
  // Sin Remote Control, de otra sesión, o con una forma que no es un id: nada
  expect(puenteRemoto([archivo('a')], 'a')).toBe(null)
  expect(puenteRemoto([archivo('b', 'session_otra')], 'a')).toBe(null)
  expect(puenteRemoto([archivo('a', 'https://ejemplo.com')], 'a')).toBe(null)
  expect(puenteRemoto([archivo('a', 'session_../x')], 'a')).toBe(null)
  expect(puenteRemoto([archivo('a', 7), 'roto', null], 'a')).toBe(null)
  // El id viaja en el comentario; uno con otra forma no pasa la lectura
  const conRemoto = presencia({ sesion: 'a', remoto: 'session_01PMQw9C6YEs8E7o9FR8S287' })
  expect(extraerComentario(envolverComentario(ponerSesion(null, conRemoto, Date.parse(AHORA))))?.sesiones[0]?.remoto).toBe('session_01PMQw9C6YEs8E7o9FR8S287')
  const malo = presencia({ sesion: 'a', remoto: 'javascript:alert(1)' })
  expect(extraerComentario(envolverComentario(ponerSesion(null, malo, Date.parse(AHORA))))?.sesiones[0]?.remoto).toBe(undefined)
})

test('un comentario cuenta solo si lo publicó la persona que dice ser', async () => {
  const cuerpo = envolverComentario(ponerSesion(null, presencia({ sesion: 'a' }), Date.parse(AHORA)))
  expect(comentarioDelAutor(cuerpo, 'campos')?.usuario).toBe('campos')
  expect(comentarioDelAutor(cuerpo, 'Campos')?.usuario).toBe('campos')
  // Otro integrante publica un comentario a nombre de Campos: no cuenta
  expect(comentarioDelAutor(cuerpo, 'nicoequintana')).toBe(null)
  expect(comentarioDelAutor(cuerpo, undefined)).toBe(null)
  expect(comentarioDelAutor('sin json', 'campos')).toBe(null)
})

test('un comentario de presencia cuyo JSON no es un objeto se ignora sin romper la lectura de los demás', async () => {
  for (const json of ['null', '[]', '5', '"texto"']) {
    expect(extraerComentario(`<!-- oficina:presencia -->\n\`\`\`json\n${json}\n\`\`\``)).toBe(null)
  }
})

test('al volver a publicar, las otras sesiones conservan su último turno, si están en turno y su Remote Control', async () => {
  const ahora = Date.parse(AHORA)
  const otra = presencia({ sesion: 'otra', ultimoTurno: '2026-11-12T16:40:00.000Z', enTurno: true, remoto: 'session_abc123' })
  const propia = presencia({ sesion: 'propia' })
  // La otra sesión publicó antes; esta sesión lee el comentario y pone la suya
  const leido = extraerComentario(envolverComentario(ponerSesion(null, otra, ahora)))
  const despues = extraerComentario(envolverComentario(ponerSesion(leido, propia, ahora)))?.sesiones.find(s => s.sesion === 'otra')
  expect([despues?.ultimoTurno, despues?.enTurno, despues?.remoto]).toEqual(['2026-11-12T16:40:00.000Z', true, 'session_abc123'])
})

test('al volver a publicar, las otras sesiones conservan que aceptan respuestas del celular (v0.16)', async () => {
  const ahora = Date.parse(AHORA)
  const otra = presencia({ sesion: 'otra', respondeCelular: true })
  const vieja = presencia({ sesion: 'vieja' })
  const leido = extraerComentario(envolverComentario(ponerSesion(ponerSesion(null, otra, ahora), vieja, ahora)))
  const despues = extraerComentario(envolverComentario(ponerSesion(leido, presencia({ sesion: 'propia' }), ahora)))?.sesiones
  expect(despues?.find(s => s.sesion === 'otra')?.respondeCelular).toBe(true)
  // Una sesión con el mod anterior no lo publica, y un valor que no es true no se inventa
  expect(despues?.find(s => s.sesion === 'vieja')?.respondeCelular).toBe(undefined)
  const rara = extraerComentario(envolverComentario(ponerSesion(null, { ...presencia({ sesion: 'rara' }), respondeCelular: 'sí' as never }, ahora)))
  expect(rara?.sesiones[0]?.respondeCelular).toBe(undefined)
})

test('se descartan las sesiones de esta máquina que Claude Code ya no tiene abiertas', async () => {
  const ahora = Date.parse(AHORA)
  const haceMin = (m: number) => new Date(ahora - m * 60000).toISOString()
  const quintana = { usuario: 'nicoequintana', nombre: 'Quintana' }
  const viva = presencia({ ...quintana, sesion: 'viva', maquina: 'm1', registrada: true, actualizado: haceMin(30) })
  const fantasma = presencia({ ...quintana, sesion: 'fantasma', maquina: 'm1', registrada: true, actualizado: haceMin(30) })
  const recien = presencia({ ...quintana, sesion: 'recien', maquina: 'm1', registrada: true, actualizado: haceMin(1) })
  // Abierta, pero cuando publicó no se encontró en el registro (otra superficie, otra forma del
  // registro): nadie la puede dar por cerrada, sigue la regla de las 12 h
  const noRegistrada = presencia({ ...quintana, sesion: 'escritorio', maquina: 'm1', actualizado: haceMin(30) })
  const otraMaquina = presencia({ ...quintana, sesion: 'notebook', maquina: 'm2', registrada: true, actualizado: haceMin(30) })
  const sinMaquina = presencia({ ...quintana, sesion: 'vieja', actualizado: haceMin(30) })
  const propia = presencia({ ...quintana, sesion: 'propia', maquina: 'm1', registrada: true, actualizado: AHORA })
  const c: ComentarioPresencia = {
    v: 2,
    ...quintana,
    ausente: false,
    actualizado: AHORA,
    sesiones: [viva, fantasma, recien, noRegistrada, otraMaquina, sinMaquina, propia],
  }
  const abiertas = new Set(['viva', 'propia'])
  // Solo cae la de esta máquina que estaba registrada y ya no; la que publicó hace menos de 2 min se espera
  expect(podarFantasmas(c, 'm1', abiertas, ahora).sesiones.map(s => s.sesion)).toEqual(['viva', 'recien', 'escritorio', 'notebook', 'vieja', 'propia'])
  // Sin registro confiable no se toca nada
  expect(podarFantasmas(c, 'm1', null, ahora)).toEqual(c)
  // La máquina y el registro viajan en el comentario: la próxima publicación los puede reconocer
  const leida = extraerComentario(envolverComentario(ponerSesion(null, propia, ahora)))?.sesiones[0]
  expect([leida?.maquina, leida?.registrada]).toEqual(['m1', true])
})

test('todas las sesiones vivas se listan, la principal primero, aunque compartan repositorio', async () => {
  const ahora = Date.parse(AHORA)
  const header = presencia({ sesion: 'header', repo: 'quintechlab/catalogo', tarea: 51 })
  const tests = presencia({ sesion: 'tests', repo: 'quintechlab/catalogo', tarea: 51, actualizado: '2026-11-12T16:58:00.000Z' })
  const vieja = presencia({ sesion: 'vieja', actualizado: '2026-11-11T01:00:00.000Z' })
  const c = ponerSesion(ponerSesion(ponerSesion(null, vieja, Date.parse('2026-11-11T01:00:00.000Z')), tests, ahora), header, ahora)
  const elegida = elegirPrincipal(c, ahora)
  expect(elegida.todas.map(s => s.sesion)).toEqual(['header', 'tests'])
  // "otras" sigue siendo solo lo que está en otro repositorio o tarea
  expect(elegida.otras).toEqual([])
  expect(elegirPrincipal(ponerSesion(c, header, ahora, { ausente: true }), ahora).todas).toEqual([])
})

test('los subagentes de una sesión viajan en su entrada, y una entrada sin subagentes se sigue leyendo', async () => {
  const ahora = Date.parse(AHORA)
  const agentes = [{ id: 'a1', nombre: 'Camila', inventado: false, tipo: 'general-purpose', tarea: 'rediseño del header', desde: '2026-11-12T16:57:00.000Z', estado: 'trabajando' as const, hasta: null }]
  const c = ponerSesion(null, presencia({ agentes }), ahora)
  expect(extraerComentario(envolverComentario(c))?.sesiones[0]?.agentes).toEqual(agentes)
  // Lo que publica la v0.3.1 no trae el campo
  expect(extraerComentario(envolverComentario(ponerSesion(null, presencia({}), ahora)))?.sesiones[0]?.agentes).toBe(undefined)
})

// ------------------------------------------------------------------ procesos en segundo plano (v0.6)

test('los procesos de una sesión viajan en su entrada, y una entrada sin procesos se sigue leyendo', async () => {
  const ahora = Date.parse(AHORA)
  const procesos = [{ id: 'b9fejzkst', descripcion: 'Arma el instalador', desde: '2026-11-12T16:58:00.000Z' }]
  const c = ponerSesion(null, presencia({ procesos, agentes: [], actividad: 'esperando 1 proceso' }), ahora)
  const leida = extraerComentario(envolverComentario(c))?.sesiones[0]
  expect(leida?.procesos).toEqual(procesos)
  // Los demás campos siguen igual
  expect(leida?.actividad).toBe('esperando 1 proceso')
  expect(leida?.agentes).toEqual([])
  // Lo que publica la v0.5 no trae el campo; uno mal formado se descarta entero
  expect(extraerComentario(envolverComentario(ponerSesion(null, presencia({}), ahora)))?.sesiones[0]?.procesos).toBe(undefined)
  const roto = { ...presencia({}), procesos: [{ id: 3 }, { id: 'ok', descripcion: 'x', desde: AHORA }, null] }
  const cuerpo = `<!-- oficina:presencia -->\n\`\`\`json\n${JSON.stringify({ v: 2, usuario: 'campos', nombre: 'Campos', ausente: false, actualizado: AHORA, sesiones: [roto] })}\n\`\`\``
  expect(extraerComentario(cuerpo)?.sesiones[0]?.procesos).toEqual([{ id: 'ok', descripcion: 'x', desde: AHORA }])
})

test('el id del proceso en segundo plano sale del resultado de Bash, o de su texto', async () => {
  // El registro de Bash trae backgroundTaskId (también si el usuario lo mandó atrás con Ctrl+B)
  expect(idProcesoDesdeResultado({ result: { stdout: '', stderr: '', interrupted: false, backgroundTaskId: 'b9fejzkst' }, text: '' })).toBe('b9fejzkst')
  // Sin registro, del texto que lee el modelo
  expect(idProcesoDesdeResultado({ text: 'Command running in background with ID: b9fejzkst. Output is being written to: C:\\tmp\\b9fejzkst.output' })).toBe('b9fejzkst')
  // Un comando en primer plano, un rechazo o algo raro: nada
  expect(idProcesoDesdeResultado({ result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' })).toBe(null)
  expect(idProcesoDesdeResultado({ deny: 'no' })).toBe(null)
  expect(idProcesoDesdeResultado(null)).toBe(null)
  expect(idProcesoDesdeResultado({ result: { backgroundTaskId: '../../etc' }, text: '' })).toBe(null)
  expect(idProcesoDesdeResultado({ text: 'background with ID: ' })).toBe(null)
})

test('el proceso guarda su descripción (o el comando), recortada, y desde cuándo', async () => {
  expect(procesoDesdeEntrada('b1', { command: 'npm run build', description: 'Arma el instalador' }, AHORA)).toEqual({ id: 'b1', descripcion: 'Arma el instalador', desde: AHORA })
  expect(procesoDesdeEntrada('b2', { command: 'npm   run dev\n# otra línea' }, AHORA).descripcion).toBe('npm run dev')
  expect(procesoDesdeEntrada('b3', { command: 'x'.repeat(200) }, AHORA).descripcion.length).toBeLessThanOrEqual(80)
  expect(procesoDesdeEntrada('b4', {}, AHORA).descripcion).toBe('proceso en segundo plano')
})

test('el aviso de una tarea terminada trae su id y su estado', async () => {
  const aviso = '<task-notification>\n<task-id>b9fejzkst</task-id>\n<tool-use-id>toolu_1</tool-use-id>\n<status>completed</status>\n<summary>Background command "Arma" completed (exit code 0)</summary>\n</task-notification>'
  expect(avisosDeTareas(aviso)).toEqual([{ id: 'b9fejzkst', estado: 'completed' }])
  // Varios avisos juntos, uno sin estado
  const dos = `${aviso}\n<task-notification><task-id>otro_1</task-id></task-notification>`
  expect(avisosDeTareas(dos)).toEqual([{ id: 'b9fejzkst', estado: 'completed' }, { id: 'otro_1', estado: null }])
  expect(avisosDeTareas('hola, sin aviso')).toEqual([])
  // Terminó: completed, failed, killed o sin estado; sigue: running o pending
  expect(['completed', 'failed', 'killed', null].map(tareaTerminada)).toEqual([true, true, true, true])
  expect(['running', 'pending'].map(tareaTerminada)).toEqual([false, false])
})

test('un proceso sin aviso se olvida a las 2 h', async () => {
  const ahora = Date.parse(AHORA)
  const hace = (min: number) => new Date(ahora - min * 60000).toISOString()
  const lista = [
    { id: 'nuevo', descripcion: 'a', desde: hace(5) },
    { id: 'viejo', descripcion: 'b', desde: hace(HORAS_PROCESO * 60 + 1) },
    { id: 'roto', descripcion: 'c', desde: 'no es fecha' },
  ]
  expect(podarProcesos(lista, ahora).map(p => p.id)).toEqual(['nuevo'])
})

test('sin nada más que hacer, la sesión espera sus procesos o tu mensaje', async () => {
  expect(actividadEnEspera(0)).toBe('esperándote')
  expect(actividadEnEspera(1)).toBe('esperando 1 proceso')
  expect(actividadEnEspera(3)).toBe('esperando 3 procesos')
  // Solo se recalcula si la sesión estaba esperando: una actividad en curso no se pisa
  expect(['esperándote', 'esperando 1 proceso', 'esperando 2 procesos'].every(esActividadEnEspera)).toBe(true)
  expect([null, 'pensando', 'corriendo npm run dev', 'editando a.ts'].some(esActividadEnEspera)).toBe(false)
})

test('el nombre del subagente sale de su descripción "Nombre — tarea"', async () => {
  expect(nombreSubagente('Camila — rediseño del header', 'a1')).toEqual({ nombre: 'Camila', tarea: 'rediseño del header', inventado: false })
  expect(nombreSubagente('Lucas 2 - fix tests', 'a2')).toEqual({ nombre: 'Lucas 2', tarea: 'fix tests', inventado: false })
  expect(nombreSubagente('Tomás – mapa de hooks', 'a3')).toEqual({ nombre: 'Tomás', tarea: 'mapa de hooks', inventado: false })
})

test('un subagente sin nombre recibe uno inventado, siempre el mismo para el mismo agente', async () => {
  const sinNombre = nombreSubagente('Find dead code', 'agente-7f3a')
  expect(sinNombre.inventado).toBe(true)
  expect(sinNombre.tarea).toBe('Find dead code')
  expect(NOMBRES_INVENTADOS).toContain(sinNombre.nombre)
  expect(nombreSubagente('otra descripción', 'agente-7f3a').nombre).toBe(sinNombre.nombre)
  // Varios agentes sin nombre no se llaman todos igual
  const nombres = new Set(['x1', 'x2', 'x3', 'x4', 'x5', 'x6'].map(id => nombreSubagente('', id).nombre))
  expect(nombres.size).toBeGreaterThan(1)
})

test('lo que hace la sesión ahora sale de la última herramienta', async () => {
  expect(actividadDesdeHerramienta('Edit', { file_path: 'C:\\repo\\hooks\\register.tsx' })).toBe('editando register.tsx')
  expect(actividadDesdeHerramienta('Write', { file_path: '/repo/docs/a.md' })).toBe('editando a.md')
  expect(actividadDesdeHerramienta('Read', { file_path: '/repo/src/carrito.ts' })).toBe('leyendo carrito.ts')
  expect(actividadDesdeHerramienta('Bash', { command: 'npm test -- pricing\nmás' })).toBe('corriendo npm test -- pricing')
  expect(actividadDesdeHerramienta('Grep', { pattern: 'TODO' })).toBe('buscando TODO')
  expect(actividadDesdeHerramienta('Agent', { description: 'Camila — header' })).toBe('lanzando a Camila')
  expect(actividadDesdeHerramienta('AskUserQuestion', {})).toBe('esperándote')
  expect(actividadDesdeHerramienta('TodoWrite', {})).toBe('usando TodoWrite')
  expect(actividadDesdeHerramienta('Bash', { command: 'x'.repeat(200) }).length).toBeLessThanOrEqual(60)
})

test('una pregunta de AskUserQuestion se guarda con sus opciones', async () => {
  const entrada = {
    questions: [
      { question: '¿Qué opción elegís?', header: 'Opción', multiSelect: false, options: [{ label: 'Terrario', description: 'Una escena por proyecto' }, { label: 'Vitrina' }] },
    ],
  }
  expect(preguntaDesdeEntrada(entrada, 'toolu_1', null, AHORA)).toEqual({
    id: 'toolu_1',
    agente: null,
    desde: AHORA,
    items: [{ pregunta: '¿Qué opción elegís?', encabezado: 'Opción', multiple: false, opciones: [{ etiqueta: 'Terrario', descripcion: 'Una escena por proyecto' }, { etiqueta: 'Vitrina', descripcion: '' }] }],
  })
  // Una entrada rara no rompe nada: no hay pregunta que mostrar
  expect(preguntaDesdeEntrada({ questions: 'x' }, 'toolu_2', null, AHORA)).toBe(null)
})

test('los subagentes terminados quedan un rato y después se van; los que corren, siempre', async () => {
  const ahora = Date.parse(AHORA)
  const base = { tipo: 'general-purpose', tarea: 't', inventado: false }
  const lista = [
    { ...base, id: 'corre', nombre: 'Camila', desde: '2026-11-12T10:00:00.000Z', estado: 'trabajando' as const, hasta: null },
    { ...base, id: 'reciente', nombre: 'Lucas', desde: '2026-11-12T16:00:00.000Z', estado: 'listo' as const, hasta: '2026-11-12T16:50:00.000Z' },
    { ...base, id: 'viejo', nombre: 'Inés', desde: '2026-11-12T15:00:00.000Z', estado: 'listo' as const, hasta: '2026-11-12T16:00:00.000Z' },
  ]
  expect(podarSubagentes(lista, ahora).map(s => s.id)).toEqual(['corre', 'reciente'])
})

test('/oficina fuera vale para la persona aunque tenga sesiones abiertas', async () => {
  const ahora = Date.parse(AHORA)
  const crm = presencia({ sesion: 'crm' })
  let c = ponerSesion(null, crm, ahora, { ausente: true })
  expect(elegirPrincipal(c, ahora).presencia.estado).toBe('fuera')
  // El latido de otra sesión no la devuelve a la oficina
  c = ponerSesion(c, crm, ahora)
  expect(elegirPrincipal(c, ahora).presencia.estado).toBe('fuera')
  // /oficina volver, o abrir una sesión nueva, sí
  c = ponerSesion(c, crm, ahora, { ausente: false })
  expect(elegirPrincipal(c, ahora).presencia.estado).toBe('trabajando')
})

test('dos comentarios de la misma persona se ven como una sola ficha', async () => {
  const ahora = Date.parse(AHORA)
  const nuevo = ponerSesion(null, presencia({ sesion: 'crm', repo: 'nicoequintana/quintech-crm', tarea: 34 }), ahora)
  // El comentario que dejó una sesión con la versión anterior: formato v1, fuera de un repositorio
  const v1: Record<string, unknown> = { ...presencia({ repo: null, rama: null, tarea: null, actualizado: '2026-11-12T16:59:00.000Z' }) }
  delete v1.sesion
  const viejo = extraerComentario(`<!-- oficina:presencia -->\n\`\`\`json\n${JSON.stringify(v1)}\n\`\`\``) as ComentarioPresencia
  const unido = unirComentarios(unirComentarios(undefined, nuevo), viejo)
  expect(unido.sesiones.map(s => s.sesion).sort()).toEqual(['crm', 'v1'])
  expect(elegirPrincipal(unido, ahora).presencia.tarea).toBe(34)
  // Misma sesión en los dos: queda la entrada más reciente
  const otraVez = ponerSesion(null, presencia({ sesion: 'crm', tarea: 35, actualizado: '2026-11-12T17:01:00.000Z' }), ahora)
  expect(unirComentarios(nuevo, otraVez).sesiones.map(s => s.tarea)).toEqual([35])
})

test('una sesión colgada hace más de 12 h se descarta', async () => {
  const ahora = Date.parse(AHORA)
  const colgada = presencia({ sesion: 'colgada', actualizado: '2026-11-12T04:00:00.000Z' })
  const c: ComentarioPresencia = { v: 2, usuario: 'campos', nombre: 'Campos', ausente: false, actualizado: colgada.actualizado, sesiones: [colgada] }
  expect(elegirPrincipal(c, ahora).presencia.estado).toBe('fuera')
  expect(ponerSesion(c, presencia({ sesion: 'nueva' }), ahora).sesiones.map(s => s.sesion)).toEqual(['nueva'])
})

test('la carpeta de la sesión va solo en el archivo local, nunca en el comentario de GitHub', async () => {
  const p = presencia({ sesion: 'con-carpeta' })
  const local = presenciaLocal(p, 'C:/Users/x/Desktop/catalogo')
  expect(local.cwd).toBe('C:/Users/x/Desktop/catalogo')
  expect({ ...local, cwd: undefined }).toEqual({ ...p, cwd: undefined })
  // Sin carpeta conocida no se agrega la clave
  expect('cwd' in presenciaLocal(p, '  ')).toBe(false)
  // Aunque llegue con carpeta, el comentario la saca (de esta sesión y de cualquier otra)
  const vieja = { ...presencia({ sesion: 'otra' }), cwd: 'C:/otra' }
  const c = ponerSesion({ v: 2, usuario: 'campos', nombre: 'Campos', ausente: false, actualizado: AHORA, sesiones: [vieja] }, local, Date.parse(AHORA))
  expect(c.sesiones.map(s => s.sesion)).toEqual(['otra', 'con-carpeta'])
  expect(c.sesiones.some(s => 'cwd' in s)).toBe(false)
  expect(envolverComentario(c).includes('cwd')).toBe(false)
  expect(envolverComentario(c).includes('catalogo')).toBe(true) // el repo sigue viajando
})

test('el latido local solo renueva la hora de lo último escrito', async () => {
  const ultima = presencia({ sesion: 'viva', actividad: 'editando a.ts' })
  expect(latidoLocal(ultima, '2026-11-12T17:00:30.000Z')).toEqual({ ...ultima, actualizado: '2026-11-12T17:00:30.000Z' })
  // Sin nada escrito todavía (o con la sesión ya cerrada) no hay latido que dar
  expect(latidoLocal(null, '2026-11-12T17:00:30.000Z')).toBe(null)
})

test('los archivos sin commitear salen de git status', async () => {
  expect(archivosDesdeStatus(' M src/a.ts\n?? src/nuevo.ts\nR  viejo.ts -> src/renombrado.ts\r\n\n')).toEqual([
    'src/a.ts',
    'src/nuevo.ts',
    'src/renombrado.ts',
  ])
})

test('duración, iniciales, nombres y CI', async () => {
  expect(formatoDuracion(80 * 60000)).toBe('1 h 20 min')
  expect(formatoDuracion(35 * 60000)).toBe('35 min')
  expect(formatoDuracion(10000)).toBe('menos de 1 min')
  expect(iniciales('Quintana')).toBe('QU')
  expect(iniciales('Juan Campos')).toBe('JC')
  expect(mapaNombres('nicoequintana=Quintana, campos=Campos')).toEqual({ nicoequintana: 'Quintana', campos: 'Campos' })
  expect(ciDesdeRollup([{ conclusion: 'SUCCESS' }])).toBe('ok')
  expect(ciDesdeRollup([{ conclusion: 'SUCCESS' }, { conclusion: 'FAILURE' }])).toBe('falla')
  expect(ciDesdeRollup([{ status: 'IN_PROGRESS', conclusion: null }])).toBe('pendiente')
  expect(ciDesdeRollup([])).toBe('sin')
})

test('lo que queda sale del talle menos lo cargado y la sesión actual', async () => {
  const ahora = new Date(AHORA).getTime()
  // M = 16 h; 3 h cargadas + 1 h 20 de sesión → quedan 11 h 40
  const r = restante('M', 3, '2026-11-12T15:40:00.000Z', ahora)
  expect(r?.quedanMs).toBe((16 - 3) * 3600000 - 80 * 60000)
  expect(r?.excedido).toBe(false)
  expect(restante('S', 5, null, ahora)?.excedido).toBe(true)
  expect(restante(null, 3, AHORA, ahora)).toBe(null)
})

test('estado visible: trabajando, inactivo tras 20 min sin señales, fuera', async () => {
  const ahora = new Date(AHORA).getTime()
  expect(estadoVisible(presencia({}), ahora)).toBe('activo')
  expect(estadoVisible(presencia({ actualizado: '2026-11-12T16:30:00.000Z' }), ahora)).toBe('inactivo')
  expect(estadoVisible(presencia({ estado: 'fuera' }), ahora)).toBe('fuera')
})

test('avisos: tarea nueva, PR nuevo, CI en rojo, entrada y salida', async () => {
  const antes = [miembro({ prs: [{ numero: 9, titulo: 'x', url: '', ci: 'ok', borrador: false }] })]
  const ahora = [
    miembro({
      presencia: { tarea: 52 },
      tarea: { numero: 52, titulo: 'Checkout', talle: 'S', abierta: true, url: '', horasRegistradas: null, estadoTablero: null },
      prs: [
        { numero: 9, titulo: 'x', url: '', ci: 'falla', borrador: false },
        { numero: 10, titulo: 'Checkout', url: '', ci: 'pendiente', borrador: true },
      ],
    }),
  ]
  const avisos = diferencias(antes, ahora, 'nicoequintana')
  expect(avisos).toEqual(['Campos arrancó #52 · Checkout', 'Campos abrió el PR #10: Checkout', 'CI en rojo en el PR #9 de Campos'])
  expect(diferencias([miembro({})], [miembro({ presencia: { estado: 'fuera' } })], 'nicoequintana')).toEqual(['Campos cerró la sesión'])
  // Lo mío no genera avisos
  expect(diferencias([miembro({})], [miembro({ presencia: { tarea: 60 } })], 'campos')).toEqual([])
})

test('choques: archivos en común en el mismo repositorio', async () => {
  const yo = miembro({ esYo: true, presencia: { usuario: 'nicoequintana', nombre: 'Quintana', rama: 'feat/60-cupones', tarea: 60, archivos: ['src/carrito.ts', 'src/cupones.ts'] } })
  const otro = miembro({})
  expect(choques([yo, otro], 'nicoequintana')).toEqual([{ con: 'Campos', archivos: ['src/carrito.ts'] }])
  expect(archivosEnComun(['a', 'b'], ['b', 'c'])).toEqual(['b'])
  const otroRepo = miembro({ presencia: { repo: 'quintechlab/web' } })
  expect(choques([yo, otroRepo], 'nicoequintana')).toEqual([])
})

test('el panel dibuja a cada integrante con su tarea, en cada superficie', async ($, on) => {
  const lista = [
    miembro({ esYo: true, otras: [presencia({ sesion: 'web', usuario: 'nicoequintana', nombre: 'Quintana', repo: 'quintechlab/web', tarea: 8 })], presencia: { usuario: 'nicoequintana', nombre: 'Quintana', rama: 'feat/60-cupones', tarea: 60, archivos: ['src/carrito.ts'] }, tarea: { numero: 60, titulo: 'Cupones', talle: 'S', abierta: true, url: '', horasRegistradas: null, estadoTablero: null } }),
    miembro({ prs: [{ numero: 10, titulo: 'Carrito', url: '', ci: 'ok', borrador: false }] }),
  ]
  on('clock.now', () => ({ value: Date.parse(AHORA) }))
  on('state.get', (_, e) =>
    e.key === 'miembros'
      ? { value: { value: { shape: 'miembros-3', value: lista }, version: 1 } }
      : { value: { value: { yo: 'nicoequintana', error: null, actualizado: AHORA, datos: 'quintechlab/oficina-datos' }, version: 1 } },
  )

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    if (surface === 'terminal') {
      // Sin SVG: la cabecera es texto
      expect((await ui.find({ type: 'Text', text: /Quintana/ }))?.text).toContain('Quintana')
    } else {
      // Con SVG: nombre y estado viven en la cabecera dibujada; su `alt` los repite, sin el tiempo
      expect(String((await ui.find({ type: 'Svg' }))?.props.alt)).toBe('Quintana (vos), trabajando')
    }
    // El tiempo va en texto, fuera del SVG, para que el dibujo no se recargue cada minuto
    expect((await ui.find({ type: 'Text', text: /lleva/ }))?.text).toContain('lleva 1 h 20 min')
    expect((await ui.find({ type: 'Text', text: /también en/ }))?.text).toContain('web #8')
    expect((await ui.find({ type: 'Text', text: /Carrito de compras/ }))?.text).toContain('#51')
    expect((await ui.find({ type: 'Text', text: /PR #10/ }))?.text).toContain('Carrito')
    expect((await ui.find({ type: 'Text', text: /toca lo mismo/ }))?.text).toContain('src/carrito.ts')
    // El talle es un tope, no una estimación: no se muestra tiempo restante. Sí las horas cargadas.
    expect(await ui.find({ type: 'Text', text: /quedan/ })).toBe(undefined)
    expect((await ui.find({ type: 'Text', text: /cargadas/ }))?.text).toContain('3 h cargadas en el tablero')
    await ui.unmount()
  }
})

test('con un valor guardado por otra versión el panel no rompe', async ($, on) => {
  on('clock.now', () => ({ value: Date.parse(AHORA) }))
  on('state.get', (_, e) =>
    e.key === 'miembros'
      ? { value: { value: [{ usuario: 'viejo' }], version: 1 } }
      : { value: { value: { yo: null, error: 'sin gh', actualizado: null, datos: 'x' }, version: 1 } },
  )
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /GitHub:/ }))?.text).toContain('sin gh')
  await ui.unmount()
})

// ------------------------------------------------------------------ responder desde el widget (v0.5)

const PREGUNTA: Pregunta = {
  id: 'toolu_1',
  agente: null,
  desde: '2026-11-12T16:59:00.000Z',
  items: [
    { pregunta: '¿Qué boceto?', encabezado: 'Boceto', multiple: false, opciones: [{ etiqueta: 'Terrario (Recomendada)', descripcion: '' }, { etiqueta: 'Vitrina', descripcion: '' }] },
    { pregunta: '¿Qué incluyo?', encabezado: 'Alcance', multiple: true, opciones: [{ etiqueta: 'Tests, con fixtures', descripcion: '' }, { etiqueta: 'Docs', descripcion: '' }, { etiqueta: 'CI', descripcion: '' }] },
  ],
}
const archivo = (extra: Record<string, unknown>) => ({ v: 1, origen: 'widget', tocadoEn: AHORA, ...extra })

test('respuesta del widget: una opción y varias (aunque una etiqueta lleve coma) se aceptan', async () => {
  const r = validarRespuesta(archivo({ answers: { '¿Qué boceto?': 'Terrario (Recomendada)', '¿Qué incluyo?': 'Tests, con fixtures, CI' } }), PREGUNTA)
  expect(r).toEqual({ answers: { '¿Qué boceto?': 'Terrario (Recomendada)', '¿Qué incluyo?': 'Tests, con fixtures, CI' } })
})

test('respuesta del widget: una etiqueta o una pregunta desconocidas se rechazan', async () => {
  const otra = validarRespuesta(archivo({ answers: { '¿Qué boceto?': 'Vitrina grande', '¿Qué incluyo?': 'CI' } }), PREGUNTA)
  expect('error' in otra).toBe(true)
  const ajena = validarRespuesta(archivo({ answers: { '¿Qué boceto?': 'Vitrina', '¿Qué incluyo?': 'CI', '¿Borro todo?': 'Sí' } }), PREGUNTA)
  expect('error' in ajena).toBe(true)
  // Repetir una opción en la selección múltiple tampoco vale
  expect('error' in validarRespuesta(archivo({ answers: { '¿Qué boceto?': 'Vitrina', '¿Qué incluyo?': 'CI, CI' } }), PREGUNTA)).toBe(true)
})

test('respuesta del widget: el texto libre vale solo si viene marcado y no está vacío', async () => {
  const libre = { '¿Qué boceto?': 'Uno mezclado', '¿Qué incluyo?': 'Docs' }
  expect(validarRespuesta(archivo({ answers: libre, libres: ['¿Qué boceto?'] }), PREGUNTA)).toEqual({ answers: libre })
  expect('error' in validarRespuesta(archivo({ answers: libre }), PREGUNTA)).toBe(true)
  expect('error' in validarRespuesta(archivo({ answers: { ...libre, '¿Qué boceto?': '   ' }, libres: ['¿Qué boceto?'] }), PREGUNTA)).toBe(true)
})

test('respuesta del widget: incompleta, vieja, mal formada o vacía no se acepta', async () => {
  expect('error' in validarRespuesta(archivo({ answers: { '¿Qué boceto?': 'Vitrina' } }), PREGUNTA)).toBe(true)
  expect('error' in validarRespuesta(archivo({ tocadoEn: '2026-11-12T16:58:00.000Z', answers: { '¿Qué boceto?': 'Vitrina', '¿Qué incluyo?': 'CI' } }), PREGUNTA)).toBe(true)
  expect('error' in validarRespuesta(archivo({ answers: {} }), PREGUNTA)).toBe(true)
  expect('error' in validarRespuesta({ v: 1, consumida: true }, PREGUNTA)).toBe(true)
  expect('error' in validarRespuesta(null, PREGUNTA)).toBe(true)
  expect('error' in validarRespuesta('texto', PREGUNTA)).toBe(true)
})

/** Un reloj de mentira: cada espera resuelve enseguida, o al abortar. */
const esperaInmediata = (_ms: number, senal: AbortSignal) => (senal.aborted ? Promise.resolve() : Promise.resolve())

test('vigilar: sin archivo sigue esperando hasta que el diálogo responde; nunca elige solo', async () => {
  const corte = new AbortController()
  let lecturas = 0
  const vigilancia = vigilarRespuesta(PREGUNTA, {
    leer: async () => {
      lecturas++
      if (lecturas === 50) corte.abort() // el diálogo de Claude respondió
      return null
    },
    esperar: esperaInmediata,
    senal: corte.signal,
  })
  expect(await vigilancia).toBe(null)
  expect(lecturas).toBe(50)
})

test('vigilar: un archivo inválido se ignora una vez y se sigue esperando; uno válido gana', async () => {
  const corte = new AbortController()
  const ignorados: string[] = []
  const contenidos = ['{roto', JSON.stringify(archivo({ answers: { '¿Qué boceto?': 'Otra cosa', '¿Qué incluyo?': 'CI' } })), JSON.stringify(archivo({ answers: { '¿Qué boceto?': 'Vitrina', '¿Qué incluyo?': 'Docs, CI' } }))]
  let i = 0
  const r = await vigilarRespuesta(PREGUNTA, {
    leer: async () => contenidos[Math.min(Math.floor(i++ / 3), 2)] ?? null,
    esperar: esperaInmediata,
    senal: corte.signal,
    ignorado: motivo => ignorados.push(motivo),
  })
  expect(r).toEqual({ '¿Qué boceto?': 'Vitrina', '¿Qué incluyo?': 'Docs, CI' })
  // Cada contenido inválido se registra una sola vez aunque se lea varias
  expect(ignorados.length).toBe(2)
})

test('carrera: si el diálogo responde primero, gana el diálogo y la vigilancia se corta', async () => {
  let cortada = false
  const r = await carreraConDialogo(Promise.resolve('respuesta del diálogo'), senal =>
    new Promise(resolver => senal.addEventListener('abort', () => { cortada = true; resolver(null) })))
  expect(r).toEqual({ de: 'dialogo', resultado: 'respuesta del diálogo' })
  expect(cortada).toBe(true)
})

test('carrera: si el widget trae una respuesta válida primero, gana el widget', async () => {
  const dialogo = new Promise<string>(() => undefined) // el diálogo sigue abierto
  const r = await carreraConDialogo(dialogo, async () => ({ '¿Qué boceto?': 'Vitrina' }))
  expect(r).toEqual({ de: 'widget', answers: { '¿Qué boceto?': 'Vitrina' } })
})

test('carrera: si la vigilancia falla, se espera al diálogo como siempre', async () => {
  const r = await carreraConDialogo(Promise.resolve('del diálogo'), async () => { throw new Error('mod roto') })
  expect(r).toEqual({ de: 'dialogo', resultado: 'del diálogo' })
})

test('si algo falla después de que ganó el widget, igual se entrega su respuesta (no se abre otro diálogo)', async () => {
  const r = await resultadoDelWidget(['q'], { '¿Qué boceto?': 'Vitrina' }, async () => { throw new Error('reloj roto') })
  expect(r).toEqual({ result: { questions: ['q'], answers: { '¿Qué boceto?': 'Vitrina' } } })
})

// ------------------------------------------------------------------ responder desde el celular (v0.16)

/** Ejemplo de costura del contrato (odd/tasks/avis-celular.md, S8): el celular usa el mismo en sus tests. */
const DATOS_CELULAR = {
  v: 1,
  origen: 'celular',
  sesion: 'effad5c8-0678-4b95-9e22-aedd6ad18a6b',
  pregunta: 'toolu_01AvisCelular',
  tocadoEn: '2026-12-02T23:30:00.000Z',
  answers: { '¿Dónde mostramos el precio mayorista?': 'Debajo del precio de lista' },
  libres: [],
}
const cuerpoCelular = (datos: Record<string, unknown>) => '<!-- avis:respuesta -->\n```json\n' + JSON.stringify(datos, null, 2) + '\n```'
const PREGUNTA_CELULAR: Pregunta = {
  id: 'toolu_01AvisCelular',
  agente: null,
  desde: '2026-12-02T23:29:10.000Z',
  items: [
    {
      pregunta: '¿Dónde mostramos el precio mayorista?',
      encabezado: 'Precio',
      multiple: false,
      opciones: [{ etiqueta: 'Debajo del precio de lista', descripcion: '' }, { etiqueta: 'En una pestaña aparte', descripcion: '' }],
    },
  ],
}
const OTRA_PREGUNTA: Pregunta = { ...PREGUNTA_CELULAR, id: 'toolu_02Otra', desde: '2026-12-02T23:20:00.000Z' }
const EN_ESTA_SESION = { login: 'nicoequintana', sesion: DATOS_CELULAR.sesion, pendientes: [PREGUNTA_CELULAR] }
/** Como lo devuelve GitHub: sin editar (`updated_at` = `created_at`), del dueño del repo y sin una app de por medio. */
const comentarioCelular = (
  extra: { id?: number; datos?: Record<string, unknown>; body?: string; autor?: string; creado?: string; campos?: Record<string, unknown> } = {},
) => ({
  id: extra.id ?? 501,
  body: extra.body ?? cuerpoCelular({ ...DATOS_CELULAR, ...extra.datos }),
  user: { login: extra.autor ?? 'nicoequintana' },
  created_at: extra.creado ?? '2026-12-02T23:30:01Z',
  updated_at: extra.creado ?? '2026-12-02T23:30:01Z',
  author_association: 'OWNER',
  performed_via_github_app: null,
  ...extra.campos,
})

test('respuesta del widget o del celular: el origen celular también se valida igual; otro origen, no', async () => {
  const answers = { '¿Qué boceto?': 'Vitrina', '¿Qué incluyo?': 'CI' }
  expect(validarRespuesta(archivo({ origen: 'celular', answers }), PREGUNTA)).toEqual({ answers })
  expect('error' in validarRespuesta(archivo({ origen: 'otro', answers }), PREGUNTA)).toBe(true)
  // Las demás reglas siguen: incompleta o vieja no vale, venga de donde venga
  expect('error' in validarRespuesta(archivo({ origen: 'celular', answers: { '¿Qué boceto?': 'Vitrina' } }), PREGUNTA)).toBe(true)
  expect('error' in validarRespuesta(archivo({ origen: 'celular', tocadoEn: '2026-11-12T16:58:00.000Z', answers }), PREGUNTA)).toBe(true)
})

test('celular: el comentario del ejemplo de costura deja el archivo de respuestas de siempre', async () => {
  const r = respuestaDelBuzon(comentarioCelular(), EN_ESTA_SESION)
  const esperado = {
    v: 1,
    origen: 'celular',
    tocadoEn: '2026-12-02T23:30:00.000Z',
    answers: { '¿Dónde mostramos el precio mayorista?': 'Debajo del precio de lista' },
    libres: [],
  }
  expect(r).toEqual({ comentario: 501, pregunta: 'toolu_01AvisCelular', archivo: esperado })
  // El archivo lleva las claves en el orden del contrato, y la validación de siempre lo acepta
  const archivoCelular = 'archivo' in r ? r.archivo : null
  expect(JSON.stringify(archivoCelular)).toBe(JSON.stringify(esperado))
  expect(validarRespuesta(archivoCelular, PREGUNTA_CELULAR)).toEqual({ answers: esperado.answers })
})

test('celular: el autor tiene que ser el login propio, sin distinguir mayúsculas', async () => {
  expect('archivo' in respuestaDelBuzon(comentarioCelular({ autor: 'NicoEQuintana' }), EN_ESTA_SESION)).toBe(true)
  expect('error' in respuestaDelBuzon(comentarioCelular({ autor: 'NCsolucionesdigitales' }), EN_ESTA_SESION)).toBe(true)
  expect('error' in respuestaDelBuzon({ id: 501, body: cuerpoCelular(DATOS_CELULAR) }, EN_ESTA_SESION)).toBe(true)
})

// El celular pone la hora con su propio reloj y la PC fija `desde` con el suyo: un celular atrasado
// no puede dejar una respuesta «anterior a la pregunta» (el comentario ya está atado a esta pregunta)
test('celular: con el reloj del celular atrasado la respuesta vale igual; la hora nunca queda antes de la pregunta', async () => {
  const atrasado = respuestaDelBuzon(comentarioCelular({ datos: { tocadoEn: '2026-12-02T23:28:40.000Z' } }), EN_ESTA_SESION)
  if (!('archivo' in atrasado)) throw new Error(atrasado.error)
  expect(atrasado.archivo.tocadoEn).toBe(PREGUNTA_CELULAR.desde)
  expect(validarRespuesta(atrasado.archivo, PREGUNTA_CELULAR)).toEqual({ answers: { '¿Dónde mostramos el precio mayorista?': 'Debajo del precio de lista' } })
  // Con el reloj al día se conserva la hora del celular
  const alDia = respuestaDelBuzon(comentarioCelular({ datos: { tocadoEn: '2026-12-02T23:30:00.000Z' } }), EN_ESTA_SESION)
  expect('archivo' in alDia && alDia.archivo.tocadoEn).toBe('2026-12-02T23:30:00.000Z')
})

test('celular: un comentario para otra sesión o para una pregunta que no está pendiente se descarta', async () => {
  expect('error' in respuestaDelBuzon(comentarioCelular({ datos: { sesion: 'otra-sesion' } }), EN_ESTA_SESION)).toBe(true)
  expect('error' in respuestaDelBuzon(comentarioCelular({ datos: { pregunta: 'toolu_99Desconocida' } }), EN_ESTA_SESION)).toBe(true)
  expect('error' in respuestaDelBuzon(comentarioCelular(), { ...EN_ESTA_SESION, pendientes: [] })).toBe(true)
})

test('celular: sin la marca, con JSON roto o con otro formato, el comentario se descarta', async () => {
  const roto = '<!-- avis:respuesta -->\n```json\n{ "v": 1, "origen": "celular",\n```'
  expect('error' in respuestaDelBuzon(comentarioCelular({ body: roto }), EN_ESTA_SESION)).toBe(true)
  expect('error' in respuestaDelBuzon(comentarioCelular({ body: cuerpoCelular(DATOS_CELULAR).replace('<!-- avis:respuesta -->', '') }), EN_ESTA_SESION)).toBe(true)
  expect('error' in respuestaDelBuzon(comentarioCelular({ body: 'Respondo: Debajo del precio de lista' }), EN_ESTA_SESION)).toBe(true)
  expect('error' in respuestaDelBuzon(comentarioCelular({ datos: { v: 2 } }), EN_ESTA_SESION)).toBe(true)
  expect('error' in respuestaDelBuzon(comentarioCelular({ datos: { origen: 'widget' } }), EN_ESTA_SESION)).toBe(true)
  expect('error' in respuestaDelBuzon(comentarioCelular({ datos: { answers: 'Debajo del precio de lista' } }), EN_ESTA_SESION)).toBe(true)
  expect('error' in respuestaDelBuzon({ id: 'x', body: cuerpoCelular(DATOS_CELULAR), user: { login: 'nicoequintana' } }, EN_ESTA_SESION)).toBe(true)
  expect('error' in respuestaDelBuzon(null, EN_ESTA_SESION)).toBe(true)
})

// Quien puede escribir en el repo (un colaborador, una app con Issues de escritura) puede editar un
// comentario ajeno y GitHub conserva el autor original: el autor solo no alcanza
test('celular: un comentario editado se descarta, aunque el autor sea el propio', async () => {
  expect(respuestaDelBuzon(comentarioCelular({ campos: { updated_at: '2026-12-02T23:31:00Z' } }), EN_ESTA_SESION)).toEqual({ error: 'editado' })
  expect(respuestaDelBuzon(comentarioCelular({ campos: { created_at: undefined, updated_at: undefined } }), EN_ESTA_SESION)).toEqual({ error: 'editado' })
})

test('celular: un comentario escrito a través de una app de GitHub se descarta', async () => {
  const app = { id: 1, slug: 'una-app', name: 'Una app' }
  expect(respuestaDelBuzon(comentarioCelular({ campos: { performed_via_github_app: app } }), EN_ESTA_SESION)).toEqual({ error: 'escrito por una app' })
  // Sin el campo (como en una respuesta vieja de la API) no cuenta como app
  const { performed_via_github_app: _app, ...sinCampo } = comentarioCelular()
  expect('archivo' in respuestaDelBuzon(sinCampo, EN_ESTA_SESION)).toBe(true)
})

test('celular: un comentario de alguien que no es el dueño del repo se descarta', async () => {
  for (const asociacion of ['COLLABORATOR', 'MEMBER', 'NONE', undefined]) {
    expect(respuestaDelBuzon(comentarioCelular({ campos: { author_association: asociacion } }), EN_ESTA_SESION)).toEqual({ error: 'no es del dueño del repo' })
  }
})

test('celular: lo que manda el celular tiene tope: 2000 caracteres por respuesta y no más libres que preguntas', async () => {
  const pregunta = '¿Dónde mostramos el precio mayorista?'
  const libre = (texto: unknown, libres: unknown[] = [pregunta]) => comentarioCelular({ datos: { answers: { [pregunta]: texto }, libres } })
  expect('archivo' in respuestaDelBuzon(libre('x'.repeat(2000)), EN_ESTA_SESION)).toBe(true)
  expect(respuestaDelBuzon(libre('x'.repeat(2001)), EN_ESTA_SESION)).toEqual({ error: 'respuesta demasiado larga' })
  expect(respuestaDelBuzon(libre(5), EN_ESTA_SESION)).toEqual({ error: 'respuesta que no es texto' })
  expect(respuestaDelBuzon(libre('Uno mezclado', [pregunta, pregunta]), EN_ESTA_SESION)).toEqual({ error: 'demasiados libres' })
})

test('celular: de la lista del buzón se aplica cada comentario una sola vez, el último por pregunta', async () => {
  const t = { ...EN_ESTA_SESION, pendientes: [PREGUNTA_CELULAR, OTRA_PREGUNTA] }
  const lista = [
    comentarioCelular({ id: 1, autor: 'NCsolucionesdigitales' }),
    comentarioCelular({ id: 2, datos: { answers: { '¿Dónde mostramos el precio mayorista?': 'En una pestaña aparte' } } }),
    comentarioCelular({ id: 3 }),
    comentarioCelular({ id: 4, datos: { pregunta: 'toolu_02Otra' } }),
    comentarioCelular({ id: 5, datos: { sesion: 'otra-sesion' } }),
  ]
  const r = leerBuzon(lista, t, new Set())
  // Dos respuestas a la misma pregunta: vale la última que se mandó, y las dos quedan para borrar
  expect(r.aplicar.map(a => [a.pregunta, a.comentarios, a.archivo.answers['¿Dónde mostramos el precio mayorista?']])).toEqual([
    ['toolu_01AvisCelular', [2, 3], 'Debajo del precio de lista'],
    ['toolu_02Otra', [4], 'Debajo del precio de lista'],
  ])
  expect(r.descartados).toEqual([1, 5])
  // Lo que ya se vio no vuelve: ni lo aplicado ni lo descartado
  expect(leerBuzon(lista, t, new Set([1, 2, 3, 4, 5]))).toEqual({ aplicar: [], descartados: [] })
  // Una respuesta que no es una lista no rompe
  expect(leerBuzon({ message: 'Not Found' }, t, new Set())).toEqual({ aplicar: [], descartados: [] })
})

// `since` se compara en GitHub con su reloj: 5 min de margen cubren una PC adelantada. Lo repetido
// no se aplica dos veces (comentarios vistos, sesión y pregunta pendiente)
test('celular: la consulta del buzón pide los comentarios desde 5 min antes de la pregunta pendiente más vieja', async () => {
  expect(consultaBuzon('nicoequintana', [PREGUNTA_CELULAR, OTRA_PREGUNTA])).toBe(
    `repos/nicoequintana/avis-privado/issues/1/comments?since=${encodeURIComponent('2026-12-02T23:15:00.000Z')}&per_page=100`,
  )
  // Sin preguntas pendientes no hay nada que consultar; un login que no es de GitHub no arma una ruta
  expect(consultaBuzon('nicoequintana', [])).toBe(null)
  expect(consultaBuzon('../otro/repo', [PREGUNTA_CELULAR])).toBe(null)
})

test('celular: la limpieza del buzón pide los comentarios sin `since`, los más viejos primero', async () => {
  expect(consultaLimpiezaBuzon('nicoequintana')).toBe('repos/nicoequintana/avis-privado/issues/1/comments?per_page=100')
  expect(consultaLimpiezaBuzon('../otro/repo')).toBe(null)
})

test('celular: sin acceso (401, 403, 404) el buzón no se vuelve a probar; un corte de red o un 5xx, sí', async () => {
  for (const m of ['gh: Not Found (HTTP 404)', 'gh: Resource not accessible by personal access token (HTTP 403)', 'gh: Bad credentials (HTTP 401)']) {
    expect(errorPermanenteBuzon(m)).toBe(true)
  }
  for (const m of ['gh: Server Error (HTTP 502)', 'error connecting to api.github.com', 'gh api falló']) {
    expect(errorPermanenteBuzon(m)).toBe(false)
  }
})

test('celular: se borran los comentarios propios de esta sesión ya sin pregunta pendiente y los de más de 24 h', async () => {
  const ahora = Date.parse('2026-12-03T10:00:00Z')
  const joven = '2026-12-03T09:00:00Z'
  const viejo = '2026-12-02T09:59:00Z'
  const lista = [
    comentarioCelular({ id: 10, creado: joven, datos: { pregunta: 'toolu_03YaRespondida' } }), // esta sesión, ya no pendiente: se borra
    comentarioCelular({ id: 11, creado: joven }), // esta sesión, pendiente: queda para aplicarse
    comentarioCelular({ id: 12, creado: joven, datos: { sesion: 'otra-sesion', pregunta: 'toolu_04DeOtra' } }), // otra sesión, joven: la puede estar esperando
    comentarioCelular({ id: 13, creado: viejo, datos: { sesion: 'otra-sesion', pregunta: 'toolu_04DeOtra' } }), // otra sesión, de más de 24 h: se borra
    comentarioCelular({ id: 14, creado: viejo, body: '<!-- avis:respuesta -->\n```json\n{roto\n```' }), // propio con la marca y roto, viejo: se borra
    comentarioCelular({ id: 15, creado: joven, autor: 'NCsolucionesdigitales', datos: { pregunta: 'toolu_03YaRespondida' } }), // de otra persona: nunca
    comentarioCelular({ id: 16, creado: viejo, autor: 'NCsolucionesdigitales' }), // de otra persona, viejo: nunca
    comentarioCelular({ id: 17, creado: viejo, body: 'Nota suelta sin la marca' }), // propio sin la marca: no es del buzón
  ]
  expect(borrablesDelBuzon(lista, EN_ESTA_SESION, ahora, new Set())).toEqual([10, 13, 14])
  // Un borrado en curso, hecho o que ya agotó sus intentos no se vuelve a pedir
  expect(borrablesDelBuzon(lista, EN_ESTA_SESION, ahora, new Set([10, 13]))).toEqual([14])
  expect(borrablesDelBuzon({ message: 'Not Found' }, EN_ESTA_SESION, ahora, new Set())).toEqual([])
})

test('/avis y /oficina (el nombre anterior) responden lo mismo', async ($, on) => {
  on('store.get', () => ({ value: undefined }))
  const avis = await $.command.run({ command: 'avis', args: 'ayuda' } as never) as { text?: string }
  const oficina = await $.command.run({ command: 'oficina', args: 'ayuda' } as never) as { text?: string }
  expect(avis.text).toContain('/avis tarea 42')
  expect(avis.text).toContain('/oficina')
  expect(oficina.text).toBe(avis.text)
})

test('tras un /clear, cerrar la sesión vieja no bloquea el archivo local de la nueva', async () => {
  const cerradas = new Set(['vieja'])
  // La sesión cerrada no revive (ningún latido ni publicación en vuelo)
  expect(puedeEscribirLocal(cerradas, 'vieja')).toBe(false)
  // La sesión nueva que nace del /clear sí escribe: el widget la ve
  expect(puedeEscribirLocal(cerradas, 'nueva')).toBe(true)
  expect(puedeEscribirLocal(new Set(), 'nueva')).toBe(true)
})

test('sin git, el proyecto es siempre el nombre de la carpeta abierta: nada queda "fuera de un repositorio"', async () => {
  const casa = String.raw`C:\Users\Nico`
  expect(proyectoDesdeCarpeta(String.raw`C:\Users\Nico\OneDrive\Desktop\mi-sitio`, casa)).toBe('local/mi-sitio')
  expect(proyectoDesdeCarpeta('C:/Users/Nico/OneDrive/Desktop/mi-sitio/', casa)).toBe('local/mi-sitio')
  // También la carpeta del usuario y los borradores de la app de escritorio: cada uno su solapa
  expect(proyectoDesdeCarpeta(String.raw`C:\Users\Nico`, casa)).toBe('local/Nico')
  expect(proyectoDesdeCarpeta(String.raw`C:\Users\Nico\AppData\Roaming\Claude\scratch-workspaces\a\b\scratch-2026-11-20-b87f12`, casa)).toBe('local/scratch-2026-11-20-b87f12')
  // Solo sin carpeta no hay proyecto
  expect(proyectoDesdeCarpeta('', casa)).toBe(null)
  // Lo de antes sigue igual: con git manda el repo (o su carpeta si no tiene remoto)
  expect(proyectoDesdeRepo('C:/x/central-nucleo-main', null)).toBe('local/central-nucleo-main')
})

// ------------------------------------------------------------------ conversaciones entre sesiones (v0.8)

const OTRA = '0b7c1e2a-9d3f-4a51-8c6e-2f4d5a6b7c8d'

test('la marca de un mensaje entre sesiones va y vuelve, y el texto queda como estaba', async () => {
  const marcado = marcarMensaje('¿Ya está el endpoint de pagos?', { sesion: OTRA, repo: 'quintechlab/api-pagos' })
  expect(leerMarca(marcado)).toEqual({ texto: '¿Ya está el endpoint de pagos?', sesion: OTRA, repo: 'quintechlab/api-pagos' })
  // Sin repositorio, o con una carpeta con espacios, también vuelve igual
  expect(leerMarca(marcarMensaje('hola', { sesion: OTRA, repo: null }))).toEqual({ texto: 'hola', sesion: OTRA, repo: null })
  expect(leerMarca(marcarMensaje('hola', { sesion: OTRA, repo: 'mis cosas/año' }))?.repo).toBe('mis cosas/año')
})

test('un mensaje sin marca, o con la marca en el medio, no es de una sesión con Avis', async () => {
  expect(leerMarca('hola, sin marca')).toBe(null)
  expect(leerMarca(`antes [avis:${OTRA}|-] después`)).toBe(null)
  expect(leerMarca('[avis:no es un id|-]')).toBe(null)
})

test('el primer mensaje de otra sesión abre la conversación; los siguientes solo mueven el último', async () => {
  const t1 = '2026-11-22T13:00:00.000Z'
  const t2 = '2026-11-22T13:01:30.000Z'
  const una = registrarMensaje([], { con: OTRA, conRepo: 'quintechlab/api-pagos', de: 'otro', cuando: t1 })
  expect(una).toEqual([{ con: OTRA, conRepo: 'quintechlab/api-pagos', desde: t1, empezo: 'otro', ultimo: { de: 'otro', cuando: t1 } }])
  const dos = registrarMensaje(una, { con: OTRA, conRepo: 'quintechlab/api-pagos', de: 'otro', cuando: t2 })
  expect(dos).toEqual([{ con: OTRA, conRepo: 'quintechlab/api-pagos', desde: t1, empezo: 'otro', ultimo: { de: 'otro', cuando: t2 } }])
})

test('pasados 5 minutos sin mensajes, el siguiente empieza otra conversación con la misma sesión', async () => {
  const t1 = Date.parse('2026-11-22T13:00:00.000Z')
  const t2 = new Date(t1 + (MINUTOS_CONVERSA_QUIETA * 60000 + 1000)).toISOString()
  const una = registrarMensaje([], { con: OTRA, conRepo: null, de: 'yo', cuando: new Date(t1).toISOString() })
  const otra = registrarMensaje(una, { con: OTRA, conRepo: null, de: 'otro', cuando: t2 })
  expect(otra).toEqual([{ con: OTRA, conRepo: null, desde: t2, empezo: 'otro', ultimo: { de: 'otro', cuando: t2 } }])
})

test('hasta 4 conversaciones: con una quinta se olvida la de último mensaje más viejo', async () => {
  let lista = [] as ReturnType<typeof registrarMensaje>
  for (let i = 0; i < 5; i++) lista = registrarMensaje(lista, { con: `s${i}`, conRepo: null, de: 'otro', cuando: `2026-11-22T13:0${i}:00.000Z` })
  expect(lista.map(c => c.con)).toEqual(['s1', 's2', 's3', 's4'])
})

test('una conversación se olvida 30 minutos después de quedar quieta', async () => {
  const lista = [
    { con: 'vieja', conRepo: null, desde: '2026-11-22T12:00:00.000Z', empezo: 'otro' as const, ultimo: { de: 'otro' as const, cuando: '2026-11-22T12:20:00.000Z' } },
    { con: 'nueva', conRepo: null, desde: '2026-11-22T12:50:00.000Z', empezo: 'yo' as const, ultimo: { de: 'otro' as const, cuando: '2026-11-22T12:59:00.000Z' } },
  ]
  // 13:00: la vieja quedó quieta a las 12:25 y pasaron más de 30 min; la nueva sigue
  expect(podarConversas(lista, Date.parse('2026-11-22T13:00:00.000Z')).map(c => c.con)).toEqual(['nueva'])
})

test('las conversaciones viajan en la entrada de la sesión, y una entrada sin ellas se sigue leyendo', async () => {
  const ahora = Date.parse(AHORA)
  const conversa = [{ con: OTRA, conRepo: 'quintechlab/api-pagos', desde: AHORA, empezo: 'otro' as const, ultimo: { de: 'otro' as const, cuando: AHORA } }]
  expect(extraerComentario(envolverComentario(ponerSesion(null, presencia({ conversa }), ahora)))?.sesiones[0]?.conversa).toEqual(conversa)
  // Lo que publica la v0.7 no trae el campo; una mal formada se descarta
  expect(extraerComentario(envolverComentario(ponerSesion(null, presencia({}), ahora)))?.sesiones[0]?.conversa).toBe(undefined)
  const roto = { ...presencia({}), conversa: [{ con: 3 }, conversa[0], null] }
  const cuerpo = `<!-- oficina:presencia -->\n\`\`\`json\n${JSON.stringify({ v: 2, usuario: 'campos', nombre: 'Campos', ausente: false, actualizado: AHORA, sesiones: [roto] })}\n\`\`\``
  expect(extraerComentario(cuerpo)?.sesiones[0]?.conversa).toEqual(conversa)
})

test('la marca se encuentra dentro del sobre con que llega el mensaje de otra sesión, y se borra solo su línea', async () => {
  // Medido el 22/11: así le llega a la otra sesión un mensaje de SendMessage
  const sobre = (cuerpo: string) =>
    `Another Claude session sent a message:\n<cross-session-message from="uds:x" from-name="quintech-crm-20" from-mode="bypass">\n${cuerpo}\n</cross-session-message>\n\nThis came from another Claude session.`
  const marcado = marcarMensaje('Hola, soy la sesión de quintech-crm.', { sesion: OTRA, repo: 'nicoequintana/quintech-crm' })
  expect(leerMarca(sobre(marcado))).toEqual({ texto: sobre('Hola, soy la sesión de quintech-crm.'), sesion: OTRA, repo: 'nicoequintana/quintech-crm' })
  // Una marca citada en el medio de una línea sigue sin contar
  expect(leerMarca(sobre(`mirá esto: [avis:${OTRA}|-] raro`))).toBe(null)
})

// ------------------------------------------------------------------ detalle del subagente (v0.9)

const SUB = { id: 'a1', nombre: 'Camila', inventado: false, tipo: 'general-purpose', tarea: 'rediseño del header', desde: '2026-11-12T16:57:00.000Z', estado: 'trabajando' as const, hasta: null }

test('cada herramienta de un subagente es lo que hace ahora y suma un paso', async () => {
  const uno = anotarPaso(SUB, 'leyendo main.js', '2026-11-12T16:58:00.000Z')
  expect(uno.actividad).toBe('leyendo main.js')
  expect(uno.pasos).toEqual([{ texto: 'leyendo main.js', cuando: '2026-11-12T16:58:00.000Z' }])
  const dos = anotarPaso(uno, 'editando tablero.js', '2026-11-12T16:59:00.000Z')
  expect(dos.actividad).toBe('editando tablero.js')
  expect(dos.pasos?.map(p => p.texto)).toEqual(['leyendo main.js', 'editando tablero.js'])
  // Lo demás del subagente no cambia
  expect({ ...dos, actividad: undefined, pasos: undefined }).toEqual({ ...SUB, actividad: undefined, pasos: undefined })
})

test('se guardan solo los últimos 5 pasos', async () => {
  let s = SUB as ReturnType<typeof anotarPaso>
  for (let i = 1; i <= MAX_PASOS + 2; i++) s = anotarPaso(s, `corriendo paso ${i}`, `2026-11-12T17:0${i}:00.000Z`)
  expect(s.pasos?.map(p => p.texto)).toEqual(['corriendo paso 3', 'corriendo paso 4', 'corriendo paso 5', 'corriendo paso 6', 'corriendo paso 7'])
})

test('la misma herramienta dos veces seguidas es un solo paso, con la hora de la última', async () => {
  const uno = anotarPaso(SUB, 'leyendo main.js', '2026-11-12T16:58:00.000Z')
  const dos = anotarPaso(uno, 'leyendo main.js', '2026-11-12T16:58:30.000Z')
  expect(dos.pasos).toEqual([{ texto: 'leyendo main.js', cuando: '2026-11-12T16:58:30.000Z' }])
})

test('la actividad y los pasos de un subagente viajan en la entrada, y un subagente sin ellos se sigue leyendo', async () => {
  const ahora = Date.parse(AHORA)
  const conDetalle = { ...SUB, actividad: 'editando tablero.js', pasos: [{ texto: 'editando tablero.js', cuando: '2026-11-12T16:59:00.000Z' }] }
  const leida = extraerComentario(envolverComentario(ponerSesion(null, presencia({ agentes: [conDetalle, SUB] }), ahora)))?.sesiones[0]
  expect(leida?.agentes).toEqual([conDetalle, SUB])
  // Un paso mal formado se descarta; los demás quedan
  const roto = { ...presencia({}), agentes: [{ ...SUB, pasos: [{ texto: 3 }, { texto: 'ok', cuando: AHORA }, null] }] }
  const cuerpo = `<!-- oficina:presencia -->\n\`\`\`json\n${JSON.stringify({ v: 2, usuario: 'campos', nombre: 'Campos', ausente: false, actualizado: AHORA, sesiones: [roto] })}\n\`\`\``
  expect(extraerComentario(cuerpo)?.sesiones[0]?.agentes?.[0]?.pasos).toEqual([{ texto: 'ok', cuando: AHORA }])
})

// ------------------------------------------------------------------ órdenes del widget (v0.10)

const ARRANQUE = Date.parse('2026-11-22T13:00:00.000Z')
const enIso = (ms: number) => new Date(ms).toISOString()
const orden = (extra: Record<string, unknown>) => ({ v: 1, origen: 'widget', id: 'k3j9x0a1b2c3d4e5', tipo: 'mensaje', texto: 'Seguí con los tests', creada: enIso(ARRANQUE + 5000), ...extra })
const tiempos = { arranqueMs: ARRANQUE, ahoraMs: ARRANQUE + 10000 }
const errorDe = (r: ReturnType<typeof validarOrden>) => ('error' in r ? r.error : null)

test('orden del widget: un mensaje y un frenar válidos se aceptan', async () => {
  expect(validarOrden(orden({}), tiempos)).toEqual({ orden: orden({}) })
  const frenar = { v: 1, origen: 'widget', id: 'abc123', tipo: 'frenar', creada: enIso(ARRANQUE + 5000) }
  expect(validarOrden(frenar, tiempos)).toEqual({ orden: frenar })
  // Desde la v0.11: cerrar la sesión, también sin texto
  const cerrar = { v: 1, origen: 'widget', id: 'abc124', tipo: 'cerrar', creada: enIso(ARRANQUE + 5000) }
  expect(validarOrden(cerrar, tiempos)).toEqual({ orden: cerrar })
  // Justo en el límite de edad todavía vale
  const tarde = { arranqueMs: ARRANQUE, ahoraMs: ARRANQUE + 200000 }
  expect(errorDe(validarOrden(orden({ creada: enIso(tarde.ahoraMs - MAX_EDAD_ORDEN_MS) }), tarde))).toBe(null)
})

test('orden del widget: un formato desconocido se descarta', async () => {
  expect(errorDe(validarOrden(null, tiempos))).not.toBe(null)
  expect(errorDe(validarOrden('texto', tiempos))).not.toBe(null)
  expect(errorDe(validarOrden(orden({ v: 2 }), tiempos))).not.toBe(null)
  expect(errorDe(validarOrden(orden({ origen: 'otro' }), tiempos))).not.toBe(null)
  expect(errorDe(validarOrden(orden({ creada: 'no es fecha' }), tiempos))).not.toBe(null)
})

test('orden del widget: un id fuera de [a-z0-9]{1,64} se descarta', async () => {
  for (const id of ['', 'ABC', '../x', 'a'.repeat(65), 7, undefined]) expect(errorDe(validarOrden(orden({ id }), tiempos))).not.toBe(null)
  expect(errorDe(validarOrden(orden({ id: 'a'.repeat(64) }), tiempos))).toBe(null)
})

test('orden del widget: un tipo desconocido se descarta', async () => {
  expect(errorDe(validarOrden(orden({ tipo: 'borrar' }), tiempos))).not.toBe(null)
  expect(errorDe(validarOrden(orden({ tipo: undefined }), tiempos))).not.toBe(null)
})

test('orden del widget: un mensaje vacío, en blanco, largo o sin texto se descarta', async () => {
  for (const texto of ['', '   \n ', 'x'.repeat(10001), 3, undefined]) expect(errorDe(validarOrden(orden({ texto }), tiempos))).not.toBe(null)
  expect(errorDe(validarOrden(orden({ texto: 'x'.repeat(10000) }), tiempos))).toBe(null)
})

test('orden del widget: una orden anterior al arranque de la sesión se descarta', async () => {
  expect(errorDe(validarOrden(orden({ creada: enIso(ARRANQUE - 1000) }), tiempos))).not.toBe(null)
})

test('orden del widget: una orden de más de 120 s se descarta', async () => {
  const ahoraMs = ARRANQUE + 200000
  expect(errorDe(validarOrden(orden({ creada: enIso(ahoraMs - MAX_EDAD_ORDEN_MS - 1) }), { arranqueMs: ARRANQUE, ahoraMs }))).not.toBe(null)
})

test('orden del widget: una orden de más de 60 s en el futuro se descarta', async () => {
  expect(errorDe(validarOrden(orden({ creada: enIso(tiempos.ahoraMs + 61000) }), tiempos))).not.toBe(null)
  expect(errorDe(validarOrden(orden({ creada: enIso(tiempos.ahoraMs + 59000) }), tiempos))).toBe(null)
})

const CASA = String.raw`C:\Users\prueba`
const SESION = 'ses-prueba-1'
const RUTA_ORDEN = `C:/Users/prueba/.claude/oficina/ordenes/${SESION}.json`
const RUTA_LOCAL = `C:/Users/prueba/.claude/oficina/sesiones/${SESION}.json`
const RUTA_HORAS = `C:/Users/prueba/.claude/oficina/horas/${SESION}.json`

/**
 * Una sesión abierta con el mod: reloj, archivos y motor de mentira. Sin `gh` (cada consulta a
 * GitHub falla), así lo único que se publica es el archivo local, que es lo que lee el widget.
 */
async function abrirSesion(
  $: Engine,
  on: On,
  opciones: {
    abortarFalla?: boolean
    conGh?: boolean
    entrada?: string
    salirFalla?: boolean
    /** Archivos que ya estaban antes de abrir la sesión (ruta con "/"). */
    previos?: Record<string, string>
    /** Un repositorio de git con esta rama (la lee cada publicación); sin esto, una carpeta sin git. */
    rama?: () => string
    /** La store del mod no se puede leer ni escribir (un apagón la dejó en nulos, 01/12). */
    storeRota?: boolean
    /** La store no se puede leer pero sí escribir: cada guardado queda en `guardadosStore`. */
    storeNoSeLee?: boolean
    /** Las sesiones que Claude Code tiene registradas en `~/.claude/sessions` (sin esto, no hay registro). */
    registro?: string[]
    /** El id de Remote Control de la sesión propia en el registro (`bridgeSessionId`). */
    puente?: string
    /** El buzón del celular (`nicoequintana/avis-privado`, Issue #1): lo que contesta cada consulta. */
    buzon?: (ruta: string) => { comentarios: unknown[] } | { error: string }
    /** Borrar un comentario del buzón falla. */
    borrarFalla?: boolean
    /** Sin USERPROFILE ni HOME: la sesión no tiene carpeta local. */
    sinCasa?: boolean
  } = {},
) {
  const reloj = mock.clock(on, { now: ARRANQUE })
  // Por omisión, una sesión de terminal (lo que Claude Code pone en CLAUDE_CODE_ENTRYPOINT)
  mock.env(on, { ...(opciones.sinCasa ? {} : { USERPROFILE: CASA }), CLAUDE_CODE_ENTRYPOINT: opciones.entrada ?? 'cli' })
  const guardadosStore: string[] = []
  if (opciones.storeRota || opciones.storeNoSeLee) {
    const rota = () => {
      throw new Error('Unexpected token in JSON')
    }
    on('store.get', rota)
    on('store.set', opciones.storeRota ? rota : (_, e) => (guardadosStore.push(e.key), { value: undefined }) as never)
    on('store.delete', rota)
  } else mock.store(on, { yo: { login: 'nicoequintana', nombre: 'Quintana' } })
  const archivos = new Map<string, string>(Object.entries(opciones.previos ?? {}))
  const carpetaRegistro = 'C:/Users/prueba/.claude/sessions'
  ;(opciones.registro ?? []).forEach((id, i) =>
    archivos.set(`${carpetaRegistro}/${100 + i}.json`, JSON.stringify({ pid: 100 + i, sessionId: id, ...(id === SESION && opciones.puente ? { bridgeSessionId: opciones.puente } : {}) })),
  )
  if (opciones.registro) {
    on('fs.list', (_, e) => {
      if (e.path.replace(/\\/g, '/') !== carpetaRegistro) throw new Error('no existe')
      return { value: opciones.registro!.map((_, i) => ({ name: `${100 + i}.json`, kind: 'file', size: 1 })) } as never
    })
  }
  const escrituras: string[] = []
  /** Cada `$.fs.read`: el motor anota en stderr cada lectura que falla. */
  const lecturas: string[] = []
  const enviados: string[] = []
  const abortados: string[] = []
  const comoUsuario: boolean[] = []
  /** Lo que pasa, en orden: abortos de turno y comandos corridos (así se ve que frena antes de salir). */
  const hechos: string[] = []
  let idActual = SESION
  on('session.id', () => ({ value: idActual }))
  on('session.cwd', () => ({ value: 'C:/proyectos/demo' }))
  const rama = opciones.rama
  on('session.repo', () => ({ value: rama ? { root: 'C:/proyectos/demo', remote: 'git@github.com:quintechlab/demo.git' } : null }) as never)
  const comentarios: string[] = []
  /** Cada consulta al buzón del celular, cada limpieza (la consulta sin `since`) y cada comentario borrado (la ruta de `gh api`). */
  const consultasBuzon: string[] = []
  const limpiezasBuzon: string[] = []
  const borrados: string[] = []
  on('process.run', (_, e) => {
    if (rama && e.argv[0] === 'git') {
      return { value: { exitCode: 0, stdout: e.argv.includes('branch') ? `${rama()}\n` : '', stderr: '' } } as never
    }
    const rutaBuzon = e.argv.find(a => a.includes('/avis-privado/'))
    if (rutaBuzon && opciones.buzon) {
      if (e.argv.includes('DELETE')) {
        borrados.push(rutaBuzon)
        return { value: opciones.borrarFalla ? { exitCode: 1, stdout: '', stderr: 'HTTP 502' } : { exitCode: 0, stdout: '', stderr: '' } } as never
      }
      ;(rutaBuzon.includes('since=') ? consultasBuzon : limpiezasBuzon).push(rutaBuzon)
      const r = opciones.buzon(rutaBuzon)
      return { value: 'error' in r ? { exitCode: 1, stdout: '', stderr: r.error } : { exitCode: 0, stdout: JSON.stringify(r.comentarios), stderr: '' } } as never
    }
    // Sin buzón en la prueba, la cuenta no tiene avis-privado: la sesión deja de consultarlo enseguida.
    // Importa también porque las sesiones de pruebas anteriores siguen vivas en el motor y usan estos
    // handlers: con un error pasajero seguirían consultando y se meterían en esta prueba
    if (rutaBuzon) return { value: { exitCode: 1, stdout: '', stderr: 'gh: Not Found (HTTP 404)' } } as never
    if (!opciones.conGh) return { value: { exitCode: 1, stdout: '', stderr: 'sin gh en la prueba' } } as never
    // Quién soy, cuando la store no lo tiene
    if (e.argv[1] === 'api' && e.argv[2] === 'user') {
      return { value: { exitCode: 0, stdout: '{"login":"nicoequintana","name":null}', stderr: '' } } as never
    }
    // Con gh: el Issue no tiene comentarios y cada POST o PATCH guarda el cuerpo publicado
    const cuerpo = e.argv.find(a => a.startsWith('body='))
    if (cuerpo) comentarios.push(cuerpo.slice('body='.length))
    return { value: { exitCode: 0, stdout: cuerpo ? '{}' : '[]', stderr: '' } } as never
  })
  on('command.register', (_, e) => ({ value: { command: e.name } }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  // El motor entrega las rutas con la barra de la plataforma: se comparan siempre con "/"
  const barras = (ruta: string) => ruta.replace(/\\/g, '/')
  on('fs.exists', (_, e) => ({ value: archivos.has(barras(e.path)) }) as never)
  on('fs.read', (_, e) => {
    lecturas.push(barras(e.path))
    const texto = archivos.get(barras(e.path))
    if (texto === undefined) throw new Error('no existe')
    return { value: texto }
  })
  on('fs.write', (_, e) => {
    archivos.set(barras(e.path), e.text)
    escrituras.push(barras(e.path))
    return { value: undefined }
  })
  on('prompt.submit', (_, e) => {
    enviados.push(e.text)
    comoUsuario.push(e.origin.kind === 'plugin' && e.origin.asUser === true)
    return { text: e.text }
  })
  on('turn.abort', (_, e) => {
    if (opciones.abortarFalla) return { deny: `${e.turnId} no es el turno en curso` } as never
    abortados.push(e.turnId)
    hechos.push(`abort:${e.turnId}`)
    return { value: undefined }
  })
  // Medido el 23/11 contra Claude Code 2.1.331: `$.command.run({ command: 'exit' })` resuelve `{}` y
  // la sesión termina con session.end `prompt_input_exit` unos 2 s después
  on('command.run', (_, e) => {
    if (opciones.salirFalla) throw new Error('no se puede salir ahora')
    hechos.push(`comando:${e.command}`)
    return { text: '' } as never
  })
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('session.end', (_, e) => ({ sessionId: e.sessionId }))
  await $.session.start({ cwd: 'C:/proyectos/demo', surface: 'desktop', isInteractive: true })
  await reloj.settle()
  const leer = (ruta: string) => JSON.parse(archivos.get(ruta) ?? 'null') as Record<string, unknown> | null
  return {
    reloj,
    archivos,
    guardadosStore,
    comentarios,
    consultasBuzon,
    limpiezasBuzon,
    borrados,
    escrituras,
    lecturas,
    enviados,
    comoUsuario,
    abortados,
    hechos,
    /** El widget deja una orden y pasa una vuelta de la vigilancia. */
    ordenar: async (extra: Record<string, unknown>) => {
      archivos.set(RUTA_ORDEN, JSON.stringify(orden({ creada: enIso(reloj.now()), ...extra })))
      await reloj.advance(MS_ENTRE_ORDENES)
    },
    resultado: () => leer(RUTA_ORDEN),
    presencia: () => leer(RUTA_LOCAL),
    horas: () => leer(RUTA_HORAS) as ArchivoHoras | null,
    empezarTurno: (turnId: string, agentId?: string) => $.turn.start({ text: '', turnId, ...(agentId ? { agentId } : {}) }),
    terminarTurno: (turnId: string) =>
      $.turn.complete({ answer: 'listo', durationMs: 10, isAborted: false, turnId, reason: 'answer', index: 0, toolUses: 0 } as never),
    /** Termina la sesión con `reason`; tras /clear o /resume el proceso sigue con el id `nuevo`. */
    terminarSesion: async (reason: string, nuevo: string) => {
      await $.session.end({ reason, sessionId: idActual } as never)
      idActual = nuevo
      await reloj.settle()
    },
  }
}

for (const reason of ['clear', 'resume']) {
  test(`tras /${reason} el proceso sigue con otro id y las órdenes a ese id se toman`, async ($, on) => {
    const s = await abrirSesion($, on)
    await s.terminarSesion(reason, 'ses-prueba-2')
    const ruta = RUTA_ORDEN.replace(SESION, 'ses-prueba-2')
    s.archivos.set(ruta, JSON.stringify(orden({ creada: enIso(s.reloj.now()) })))
    await s.reloj.advance(MS_ENTRE_ORDENES)
    expect(s.enviados).toEqual(['Seguí con los tests'])
    expect((JSON.parse(s.archivos.get(ruta) ?? 'null') as Record<string, unknown>)?.resultado).toBe('enviado')
  })
}

test('cualquier otro fin de sesión deja de tomar órdenes', async ($, on) => {
  const s = await abrirSesion($, on)
  await s.terminarSesion('logout', SESION)
  await s.ordenar({})
  expect(s.enviados).toEqual([])
})

test('el archivo local lleva la carpeta de la sesión y el comentario de GitHub no', async ($, on) => {
  const s = await abrirSesion($, on, { conGh: true })
  expect(s.presencia()?.cwd).toBe('C:/proyectos/demo')
  expect(s.comentarios.length > 0).toBe(true)
  for (const cuerpo of s.comentarios) {
    expect(cuerpo.includes(SESION)).toBe(true) // la sesión se sigue publicando
    expect(cuerpo.includes('cwd')).toBe(false)
    expect(cuerpo.includes('C:/proyectos/demo')).toBe(false)
  }
  // Escribir el turno al instante y el latido conservan la carpeta en el archivo local
  await s.empezarTurno('t-1')
  await s.reloj.advance(30000)
  expect(s.presencia()?.enTurno).toBe(true)
  expect(s.presencia()?.cwd).toBe('C:/proyectos/demo')
})

test('la presencia de la sesión dice que acepta órdenes del widget, sin nada en cola', async ($, on) => {
  const s = await abrirSesion($, on)
  expect(s.presencia()?.puedeControlar).toBe(true)
  expect(s.presencia()?.enCola).toBe(0)
})

test('el archivo local dice al instante si hay un turno del hilo principal que frenar', async ($, on) => {
  const s = await abrirSesion($, on)
  expect(s.presencia()?.enTurno).toBe(false)
  // Sin esperar al debounce de 15 s: el botón Frenar del widget depende de esto
  await s.empezarTurno('t1')
  expect(s.presencia()?.enTurno).toBe(true)
  expect(s.presencia()?.actividad).toBe('pensando')
  await s.terminarTurno('t1')
  expect(s.presencia()?.enTurno).toBe(false)
  expect(s.presencia()?.actividad).toBe('esperándote')
  // El turno de un subagente no es el que se frena
  await s.empezarTurno('ts', 'agente-1')
  expect(s.presencia()?.enTurno).toBe(false)
})

test('el archivo local dice cuándo fue el último turno del hilo principal, y el latido no lo cambia', async ($, on) => {
  const s = await abrirSesion($, on)
  // Sin turnos todavía: cuenta desde que arrancó la sesión
  const arranque = s.presencia()?.ultimoTurno
  expect(typeof arranque).toBe('string')
  await s.reloj.advance(60000)
  expect(s.presencia()?.ultimoTurno).toBe(arranque)
  await s.empezarTurno('t1')
  const empezo = enIso(s.reloj.now())
  expect(s.presencia()?.ultimoTurno).toBe(empezo)
  await s.reloj.advance(45000)
  await s.terminarTurno('t1')
  const termino = enIso(s.reloj.now())
  expect(s.presencia()?.ultimoTurno).toBe(termino)
  // El turno de un subagente no cuenta
  await s.reloj.advance(45000)
  await s.empezarTurno('ts', 'agente-1')
  expect(s.presencia()?.ultimoTurno).toBe(termino)
})

test('un mensaje con la sesión libre se envía con el texto exacto', async ($, on) => {
  const s = await abrirSesion($, on)
  await s.ordenar({ texto: '  Seguí con los tests\nporfa  ' })
  expect(s.enviados).toEqual(['  Seguí con los tests\nporfa  '])
  // Decisión del usuario (22/11): "Sí, como mío": Claude lo lee como palabras del usuario, sin el marco del mod
  expect(s.comoUsuario).toEqual([true])
  expect(s.resultado()).toEqual({ v: 1, id: 'k3j9x0a1b2c3d4e5', consumida: true, resultado: 'enviado', cuando: enIso(s.reloj.now()) })
})

test('un mensaje con un turno en curso entra en cola, y la cola vuelve a 0 con el siguiente turno', async ($, on) => {
  const s = await abrirSesion($, on)
  await s.empezarTurno('t1')
  await s.ordenar({})
  expect(s.enviados).toEqual(['Seguí con los tests'])
  expect(s.resultado()?.resultado).toBe('en-cola')
  expect(s.presencia()?.enCola).toBe(1)
  // Termina el turno y arranca el del mensaje encolado
  await s.terminarTurno('t1')
  await s.empezarTurno('t2')
  await s.reloj.settle()
  expect(s.presencia()?.enCola).toBe(0)
})

test('frenar con un turno en curso lo corta con su id, y la sesión queda esperándote', async ($, on) => {
  const s = await abrirSesion($, on)
  await s.empezarTurno('t7')
  await s.ordenar({ tipo: 'frenar', texto: undefined })
  expect(s.abortados).toEqual(['t7'])
  expect(s.resultado()?.resultado).toBe('frenado')
  expect(s.presencia()?.actividad).toBe('esperándote')
  // Ya no hay turno: otro frenar no corta nada
  await s.ordenar({ id: 'otra1', tipo: 'frenar', texto: undefined })
  expect(s.abortados).toEqual(['t7'])
  expect(s.resultado()?.resultado).toBe('sin-turno')
})

test('frenar sin turno en curso no corta nada (el turno de un subagente no cuenta)', async ($, on) => {
  const s = await abrirSesion($, on)
  await s.empezarTurno('ts', 'agente-1')
  await s.ordenar({ tipo: 'frenar', texto: undefined })
  expect(s.abortados).toEqual([])
  expect(s.resultado()?.resultado).toBe('sin-turno')
})

test('sin orden del widget, la vigilancia no lee el archivo (el motor anotaría ENOENT en stderr cada segundo)', async ($, on) => {
  const s = await abrirSesion($, on)
  await s.reloj.advance(MS_ENTRE_ORDENES * 5)
  expect(s.lecturas.filter(p => p === RUTA_ORDEN)).toEqual([])
  // Con una orden, la lee y la ejecuta como siempre
  await s.ordenar({ tipo: 'mensaje', texto: 'hola' })
  expect(s.enviados).toEqual(['hola'])
})

test('si el motor rechaza el frenar, la orden queda como fallo con su motivo', async ($, on) => {
  const s = await abrirSesion($, on, { abortarFalla: true })
  await s.empezarTurno('t1')
  await s.ordenar({ tipo: 'frenar', texto: undefined })
  expect(s.resultado()?.resultado).toBe('fallo')
  expect(String(s.resultado()?.motivo)).toContain('t1')
})

test('una orden inválida se descarta una sola vez con su motivo, y sin id válido va con id null', async ($, on) => {
  const s = await abrirSesion($, on)
  const invalida = JSON.stringify(orden({ id: 'NO VALE', texto: '', creada: enIso(ARRANQUE) }))
  s.archivos.set(RUTA_ORDEN, invalida)
  await s.reloj.advance(MS_ENTRE_ORDENES)
  expect(s.enviados).toEqual([])
  const r = s.resultado()
  expect(r?.resultado).toBe('descartada')
  expect(r?.id).toBe(null)
  expect(typeof r?.motivo).toBe('string')
  // Si el mismo archivo inválido vuelve a aparecer, no se reescribe en cada vuelta
  s.archivos.set(RUTA_ORDEN, invalida)
  const antes = s.escrituras.filter(p => p === RUTA_ORDEN).length
  await s.reloj.advance(MS_ENTRE_ORDENES * 3)
  expect(s.escrituras.filter(p => p === RUTA_ORDEN).length).toBe(antes)
  // Una vieja (de antes de que arrancara la sesión) trae id: se descarta con su id
  await s.ordenar({ id: 'vieja1', creada: enIso(ARRANQUE - 1000) })
  expect(s.resultado()?.resultado).toBe('descartada')
  expect(s.resultado()?.id).toBe('vieja1')
})

test('una orden consumida o con un id ya procesado no se ejecuta dos veces', async ($, on) => {
  const s = await abrirSesion($, on)
  await s.ordenar({})
  expect(s.enviados.length).toBe(1)
  // El mismo id otra vez, sin consumir: no se manda de nuevo ni se toca el archivo
  await s.ordenar({})
  expect(s.enviados.length).toBe(1)
  expect(s.resultado()?.consumida).toBe(undefined)
  // Un archivo ya consumido tampoco
  s.archivos.set(RUTA_ORDEN, JSON.stringify({ v: 1, id: 'nueva1', consumida: true, resultado: 'enviado', cuando: enIso(s.reloj.now()) }))
  await s.reloj.advance(MS_ENTRE_ORDENES * 2)
  expect(s.enviados.length).toBe(1)
})

// ------------------------------------------------------------------ cerrar la sesión (v0.11, #25)

test('la presencia dice que se puede cerrar en una sesión de terminal', async ($, on) => {
  const s = await abrirSesion($, on)
  expect(s.presencia()?.puedeCerrar).toBe(true)
})

for (const entrada of ['claude-desktop', 'claude-vscode']) {
  test(`una sesión de ${entrada} no se ofrece para cerrar y descarta la orden`, async ($, on) => {
    const s = await abrirSesion($, on, { entrada })
    expect(s.presencia()?.puedeCerrar).toBe(false)
    await s.ordenar({ tipo: 'cerrar', texto: undefined })
    expect(s.hechos).toEqual([])
    expect(s.resultado()?.resultado).toBe('descartada')
    expect(String(s.resultado()?.motivo)).toContain('terminal')
  })
}

test('cerrar sale de la sesión con /exit y deja el resultado', async ($, on) => {
  const s = await abrirSesion($, on)
  await s.ordenar({ tipo: 'cerrar', texto: undefined })
  expect(s.hechos).toEqual(['comando:exit'])
  expect(s.resultado()).toEqual({ v: 1, id: 'k3j9x0a1b2c3d4e5', consumida: true, resultado: 'cerrando', cuando: enIso(s.reloj.now()) })
  expect(s.enviados).toEqual([])
})

test('cerrar con un turno en curso primero lo corta y después sale', async ($, on) => {
  const s = await abrirSesion($, on)
  await s.empezarTurno('t9')
  await s.ordenar({ tipo: 'cerrar', texto: undefined })
  expect(s.hechos).toEqual(['abort:t9', 'comando:exit'])
  expect(s.resultado()?.resultado).toBe('cerrando')
})

test('si el motor no deja salir, la orden queda como fallo con su motivo', async ($, on) => {
  const s = await abrirSesion($, on, { salirFalla: true })
  await s.ordenar({ tipo: 'cerrar', texto: undefined })
  expect(s.resultado()?.resultado).toBe('fallo')
  expect(String(s.resultado()?.motivo ?? '')).not.toBe('')
})

test('lo de antes sigue: al terminar el turno la sesión publica que te espera', async ($, on) => {
  const s = await abrirSesion($, on)
  await s.empezarTurno('t1')
  await s.terminarTurno('t1')
  // La publicación de la actividad espera su tanda de 15 s, como siempre
  await s.reloj.advance(15000)
  expect(s.presencia()?.actividad).toBe('esperándote')
  expect(s.presencia()?.puedeResponder).toBe(true)
})

// ------------------------------------------------------------------ v0.12.1: subagentes tras /reload-plugins
test('los subagentes que siguen corriendo se recuperan de la lista del motor, sin repetir los conocidos', () => {
  const lista = [
    { id: 'a1', description: 'Panel — T2.2b composición', type: 'general-purpose', status: 'running', kind: 'local_agent' },
    { id: 'a2', description: 'revisar', type: 'Explore', status: 'pending', kind: 'local_agent' },
    { id: 'a3', description: 'Edad — T2.1', type: 'general-purpose', status: 'waiting', kind: 'local_agent' },
    { id: 'a4', description: 'Costos — listo', type: 'general-purpose', status: 'completed', kind: 'local_agent' },
    { id: 'a5', description: 'Equipo — x', type: 'teammate', status: 'running', kind: 'in_process_teammate' },
    { id: 'a6', description: 'Ya conocido — y', type: 'general-purpose', status: 'running', kind: 'local_agent' },
  ]
  const r = subagentesEnCurso(lista, new Set(['a6']), '2026-11-26T18:00:00.000Z')
  expect(r.map(s => s.id)).toEqual(['a1', 'a2', 'a3'])
  expect(r[0]).toEqual({ id: 'a1', nombre: 'Panel', inventado: false, tipo: 'general-purpose', tarea: 'T2.2b composición', desde: '2026-11-26T18:00:00.000Z', estado: 'trabajando', hasta: null })
  expect(r[1]?.inventado).toBe(true)
})

test('al arrancar (también tras /reload-plugins) la presencia trae los subagentes que siguen corriendo', async ($, on) => {
  on('agent.list', () => ({ value: [{ id: 'ag-1', description: 'Panel — composición', type: 'general-purpose', status: 'running', kind: 'local_agent', taskStatus: 'running' }] }) as never)
  const s = await abrirSesion($, on)
  const agentes = s.presencia()?.agentes as Array<Record<string, unknown>>
  expect(agentes.map(a => [a.id, a.nombre, a.estado])).toEqual([['ag-1', 'Panel', 'trabajando']])
})

test('al arrancar sin turno en curso (sesión nueva o /reload-plugins) la presencia dice que te espera (v0.12.2)', async ($, on) => {
  const s = await abrirSesion($, on)
  expect(s.presencia()?.actividad).toBe('esperándote')
  expect(s.presencia()?.enTurno).toBe(false)
  // Con un turno, lo de siempre
  await s.empezarTurno('t1')
  expect(s.presencia()?.actividad).toBe('pensando')
})

// ------------------------------------------------------------------ v0.13: horas de trabajo
const REPOSO: EstadoTrabajo = { turno: false, subagentes: [], preguntas: [], permisos: [], llamadas: [], procesos: 0 }
const sub = (id: string, extra: Partial<Subagente> = {}): Subagente => ({ ...SUB, id, ...extra })
const preguntaDe = (agente: string | null): Pregunta => ({ ...PREGUNTA, id: `p-${agente ?? 'principal'}`, agente })
const permisoDe = (agente: string | null, persona = true) => ({ agente, herramienta: 'Bash', persona })

test('trabaja: el hilo principal con un turno en curso; sin turno, subagentes ni procesos, no', () => {
  expect(estaTrabajando(REPOSO)).toBe(false)
  expect(estaTrabajando({ ...REPOSO, turno: true })).toBe(true)
})

test('trabaja: un subagente en curso, aunque el hilo principal ya no tenga turno; uno terminado, no', () => {
  expect(estaTrabajando({ ...REPOSO, subagentes: [sub('a1')] })).toBe(true)
  expect(estaTrabajando({ ...REPOSO, subagentes: [sub('a1', { estado: 'listo', hasta: AHORA }), sub('a2', { estado: 'fallo', hasta: AHORA })] })).toBe(false)
})

test('trabaja: un proceso en segundo plano pendiente no frena el reloj, aunque haya una pregunta', () => {
  expect(estaTrabajando({ ...REPOSO, procesos: 1 })).toBe(true)
  expect(estaTrabajando({ ...REPOSO, turno: true, procesos: 2, preguntas: [preguntaDe(null)] })).toBe(true)
})

test('una pregunta pendiente frena el reloj del agente que pregunta (hilo principal o subagente)', () => {
  expect(estaTrabajando({ ...REPOSO, turno: true, preguntas: [preguntaDe(null)] })).toBe(false)
  expect(estaTrabajando({ ...REPOSO, subagentes: [sub('a1')], preguntas: [preguntaDe('a1')] })).toBe(false)
})

test('un pedido de permiso que espera a la persona frena el reloj; uno que decide el clasificador, no', () => {
  expect(estaTrabajando({ ...REPOSO, turno: true, permisos: [permisoDe(null)] })).toBe(false)
  expect(estaTrabajando({ ...REPOSO, subagentes: [sub('a1')], permisos: [permisoDe('a1')] })).toBe(false)
  expect(estaTrabajando({ ...REPOSO, turno: true, permisos: [permisoDe(null, false)] })).toBe(true)
})

test('si un agente pregunta y otro sigue trabajando, el reloj sigue', () => {
  // Pregunta un subagente y el hilo principal sigue con su turno
  expect(estaTrabajando({ ...REPOSO, turno: true, subagentes: [sub('a1')], preguntas: [preguntaDe('a1')] })).toBe(true)
  // Pregunta el hilo principal y un subagente sigue
  expect(estaTrabajando({ ...REPOSO, turno: true, subagentes: [sub('a1')], preguntas: [preguntaDe(null)] })).toBe(true)
  // Un subagente pide permiso y otro sigue
  expect(estaTrabajando({ ...REPOSO, subagentes: [sub('a1'), sub('a2')], permisos: [permisoDe('a1')] })).toBe(true)
})

test('el hilo principal que solo espera a un subagente en primer plano trabaja si el subagente trabaja', () => {
  const esperaAgente = { ...REPOSO, turno: true, subagentes: [sub('a1')], llamadas: [{ agente: null, herramienta: 'Agent' }] }
  expect(estaTrabajando(esperaAgente)).toBe(true)
  // El subagente pregunta: nadie avanza, el reloj se frena
  expect(estaTrabajando({ ...esperaAgente, preguntas: [preguntaDe('a1')] })).toBe(false)
  // Con otra herramienta propia corriendo a la par, el hilo principal sí trabaja
  expect(estaTrabajando({ ...esperaAgente, preguntas: [preguntaDe('a1')], llamadas: [...esperaAgente.llamadas, { agente: null, herramienta: 'Bash' }] })).toBe(true)
})

test('un pedido de permiso sale del veredicto "ask" de una llamada real; es de la persona si la persona o el host contestan', () => {
  expect(pedidoPermiso({ tool: 'Bash', tool_use_id: 't1', approver: 'person' }, 'ask')).toEqual({ id: 't1', agente: null, herramienta: 'Bash', persona: true })
  expect(pedidoPermiso({ tool: 'Edit', tool_use_id: 't2', agentId: 'a1', approver: 'host' }, 'ask')).toEqual({ id: 't2', agente: 'a1', herramienta: 'Edit', persona: true })
  // Sin nadie a quien preguntar (un subagente en segundo plano), no frena hasta que se vea el diálogo
  expect(pedidoPermiso({ tool: 'Bash', tool_use_id: 't3' }, 'ask')?.persona).toBe(false)
  // Lo permitido, lo negado, una consulta sin llamada y una operación de un mod no piden nada
  expect(pedidoPermiso({ tool: 'Bash', tool_use_id: 't4', approver: 'person' }, 'allow')).toBe(null)
  expect(pedidoPermiso({ tool: 'Bash', tool_use_id: 't5', approver: 'person' }, 'deny')).toBe(null)
  expect(pedidoPermiso({ tool: 'Bash', approver: 'person' }, 'ask')).toBe(null)
  expect(pedidoPermiso({ tool: 'Write', tool_use_id: 't6', approver: 'person', op: 'fs.write' }, 'ask')).toBe(null)
})

test('el diálogo de permiso (PermissionRequest) marca el primer pedido de ese agente y esa herramienta que no esperaba a la persona', () => {
  const pedidos = [
    { id: 't1', agente: 'a1', herramienta: 'Bash', persona: true },
    { id: 't2', agente: 'a1', herramienta: 'Bash', persona: false },
    { id: 't3', agente: null, herramienta: 'Bash', persona: false },
  ]
  expect(pedidoParaPersona(pedidos, 'a1', 'Bash')).toBe('t2')
  expect(pedidoParaPersona(pedidos, null, 'Bash')).toBe('t3')
  expect(pedidoParaPersona(pedidos, null, 'Edit')).toBe(null)
})

const T0 = Date.parse('2026-11-27T12:00:00.000Z')
const en = (ms: number) => enIso(T0 + ms)
const aca = { repo: 'quintechlab/oficina', rama: 'feat/7-horas' }

test('un tramo se abre al empezar a trabajar y se cierra al parar; sin cambios, la misma lista', () => {
  const abierto = avanzarTramos([], { trabajando: true, ...aca, ahora: en(0) })
  expect(abierto).toEqual([{ desde: en(0), hasta: null, ...aca }])
  expect(avanzarTramos(abierto, { trabajando: true, ...aca, ahora: en(5000) })).toBe(abierto)
  const cerrado = avanzarTramos(abierto, { trabajando: false, ...aca, ahora: en(60000) })
  expect(cerrado).toEqual([{ desde: en(0), hasta: en(60000), ...aca }])
  expect(avanzarTramos(cerrado, { trabajando: false, ...aca, ahora: en(70000) })).toBe(cerrado)
  expect(trabajadoDe(cerrado)).toEqual({ ms: 60000, desde: null })
  expect(trabajadoDe(abierto)).toEqual({ ms: 0, desde: en(0) })
})

test('volver a trabajar en menos de 2 s, en el mismo repo y rama, reabre el tramo anterior', () => {
  const cerrado = [{ desde: en(0), hasta: en(60000), ...aca }]
  expect(avanzarTramos(cerrado, { trabajando: true, ...aca, ahora: en(60000 + MS_REABRIR_TRAMO - 1) })).toEqual([{ desde: en(0), hasta: null, ...aca }])
  // A los 2 s o con otra rama, otro tramo
  expect(avanzarTramos(cerrado, { trabajando: true, ...aca, ahora: en(60000 + MS_REABRIR_TRAMO) })).toEqual([...cerrado, { desde: en(62000), hasta: null, ...aca }])
  expect(avanzarTramos(cerrado, { trabajando: true, repo: aca.repo, rama: 'main', ahora: en(60500) })).toEqual([...cerrado, { desde: en(60500), hasta: null, repo: aca.repo, rama: 'main' }])
})

test('cambiar de rama con el reloj corriendo cierra el tramo y abre otro', () => {
  const abierto = [{ desde: en(0), hasta: null, ...aca }]
  expect(avanzarTramos(abierto, { trabajando: true, repo: aca.repo, rama: 'main', ahora: en(30000) })).toEqual([
    { desde: en(0), hasta: en(30000), ...aca },
    { desde: en(30000), hasta: null, repo: aca.repo, rama: 'main' },
  ])
  // Fuera de un repo
  expect(avanzarTramos(abierto, { trabajando: true, repo: null, rama: null, ahora: en(30000) })[1]).toEqual({ desde: en(30000), hasta: null, repo: null, rama: null })
})

test('varios agentes a la vez cuentan tiempo de reloj: los tramos suman el intervalo, no los agentes', () => {
  const tramos = [
    { desde: en(0), hasta: en(3600000), ...aca },
    { desde: en(4000000), hasta: en(4600000), repo: aca.repo, rama: 'main' },
    { desde: en(5000000), hasta: null, ...aca },
  ]
  expect(trabajadoDe(tramos)).toEqual({ ms: 4200000, desde: en(5000000) })
})

test('al arrancar, un tramo abierto que quedó en el archivo se cierra en su "actualizado"', () => {
  const texto = JSON.stringify({ v: 1, sesion: 's', actualizado: en(90000), tramos: [{ desde: en(0), hasta: en(10000), ...aca }, { desde: en(30000), hasta: null, ...aca }] })
  expect(leerArchivoHoras(texto)).toEqual({ tramos: [{ desde: en(0), hasta: en(10000), ...aca }, { desde: en(30000), hasta: en(90000), ...aca }], corregido: true })
  // Sin tramo abierto queda igual
  const cerrado = JSON.stringify({ v: 1, sesion: 's', actualizado: en(90000), tramos: [{ desde: en(0), hasta: en(10000), ...aca }] })
  expect(leerArchivoHoras(cerrado)).toEqual({ tramos: [{ desde: en(0), hasta: en(10000), ...aca }], corregido: false })
  // Cerrar nunca deja un tramo que termina antes de empezar
  expect(cerrarTramoAbierto([{ desde: en(30000), hasta: null, ...aca }], en(10000))).toEqual([{ desde: en(30000), hasta: en(30000), ...aca }])
})

test('un archivo de horas roto, de otra versión o con tramos inválidos no rompe: se lee lo que sirve', () => {
  for (const texto of [null, '', '{', 'null', '[]', JSON.stringify({ v: 2, tramos: [] }), JSON.stringify({ v: 1, tramos: 'x' })]) {
    expect(leerArchivoHoras(texto).tramos).toEqual([])
  }
  const mezcla = JSON.stringify({
    v: 1,
    sesion: 's',
    actualizado: en(90000),
    tramos: [{ desde: 'no', hasta: null }, { desde: en(0), hasta: en(1000), repo: 7, rama: null }, null, { desde: en(2000), hasta: null, repo: 'r', rama: 'b' }, { desde: en(5000), hasta: en(6000), repo: 'r', rama: 'b' }],
  })
  // Lo inválido se descarta, un repo que no es texto queda null y un abierto que no es el último se cierra donde empieza el siguiente
  expect(leerArchivoHoras(mezcla)).toEqual({
    tramos: [
      { desde: en(0), hasta: en(1000), repo: null, rama: null },
      { desde: en(2000), hasta: en(5000), repo: 'r', rama: 'b' },
      { desde: en(5000), hasta: en(6000), repo: 'r', rama: 'b' },
    ],
    corregido: true,
  })
})

test('el tiempo trabajado va solo en el archivo local, nunca en el comentario de GitHub', () => {
  const p = presencia({ sesion: 'con-horas' })
  const trabajado = { ms: 125000, desde: '2026-11-12T16:59:00.000Z' }
  const local = presenciaLocal(p, 'C:/x', trabajado)
  expect(local.trabajado).toEqual(trabajado)
  expect(local.cwd).toBe('C:/x')
  // Sin tiempo, la presencia local de siempre (sin la clave)
  expect('trabajado' in presenciaLocal(p, 'C:/x')).toBe(false)
  const vieja = { ...presencia({ sesion: 'otra' }), trabajado: { ms: 1, desde: null } }
  const c = ponerSesion({ v: 2, usuario: 'campos', nombre: 'Campos', ausente: false, actualizado: AHORA, sesiones: [vieja] }, local, Date.parse(AHORA))
  expect(c.sesiones.map(s => s.sesion)).toEqual(['otra', 'con-horas'])
  expect(c.sesiones.some(s => 'trabajado' in s || 'cwd' in s)).toBe(false)
  expect(envolverComentario(c).includes('trabajado')).toBe(false)
})

const DEMO = { repo: 'local/demo', rama: null }

test('el reloj corre con el turno del hilo principal y se frena al terminarlo; el archivo local dice lo trabajado', async ($, on) => {
  const s = await abrirSesion($, on)
  // Sin trabajar todavía no hay archivo de horas, y lo trabajado es 0
  expect(s.horas()).toBe(null)
  expect(s.presencia()?.trabajado).toEqual({ ms: 0, desde: null })
  await s.empezarTurno('t1')
  await s.reloj.settle()
  const desde = enIso(s.reloj.now())
  expect(s.horas()).toEqual({ v: 1, sesion: SESION, actualizado: desde, tramos: [{ desde, hasta: null, ...DEMO }] })
  expect(s.presencia()?.trabajado).toEqual({ ms: 0, desde })
  await s.reloj.advance(60000)
  await s.terminarTurno('t1')
  await s.reloj.settle()
  expect(s.horas()?.tramos).toEqual([{ desde, hasta: enIso(s.reloj.now()), ...DEMO }])
  expect(s.presencia()?.trabajado).toEqual({ ms: 60000, desde: null })
})

test('el turno de un subagente no abre el reloj por su cuenta: lo abre el subagente lanzado', async ($, on) => {
  on('agent.spawn', (_, e) => ({ model: 'haiku', agentId: `ag-${e.tool_use_id}` }) as never)
  const s = await abrirSesion($, on)
  await s.empezarTurno('ts', 'ag-x')
  await s.reloj.settle()
  expect(s.horas()).toBe(null)
  await $.agent.spawn({ tool_use_id: 'u1', prompt: 'p', description: 'Camila — header', subagentType: 'general-purpose' } as never)
  await s.reloj.settle()
  expect(s.horas()?.tramos.length).toBe(1)
  expect(s.horas()?.tramos[0]?.hasta).toBe(null)
})

test('tres subagentes trabajando a la vez cuentan tiempo de reloj, no la suma de los tres', async ($, on) => {
  on('agent.spawn', (_, e) => ({ model: 'haiku', agentId: `ag-${e.tool_use_id}` }) as never)
  const s = await abrirSesion($, on)
  for (const id of ['u1', 'u2', 'u3']) await $.agent.spawn({ tool_use_id: id, prompt: 'p', description: `${id} — tarea`, subagentType: 'general-purpose' } as never)
  await s.reloj.settle()
  // (Minutos y no horas: el reloj de prueba corre cada vuelta de la vigilancia de órdenes, una por segundo)
  await s.reloj.advance(60000)
  await $.turn.complete({ answer: 'listo', durationMs: 10, isAborted: false, turnId: 'x1', reason: 'answer', index: 0, toolUses: 0, agentId: 'ag-u1' } as never)
  await s.reloj.advance(60000)
  for (const id of ['ag-u2', 'ag-u3']) await $.turn.complete({ answer: 'listo', durationMs: 10, isAborted: false, turnId: `x-${id}`, reason: 'answer', index: 0, toolUses: 0, agentId: id } as never)
  await s.reloj.settle()
  expect(s.horas()?.tramos.length).toBe(1)
  expect(s.presencia()?.trabajado).toEqual({ ms: 120000, desde: null })
})

test('una pregunta pendiente frena el reloj y responderla lo reanuda', async ($, on) => {
  let responder: (r: unknown) => void = () => undefined
  on('tool.check', () => ({ decision: 'allow' }))
  on('tool.call', { tool: 'AskUserQuestion' }, () => new Promise(r => { responder = r }) as never)
  const s = await abrirSesion($, on)
  await s.empezarTurno('t1')
  await s.reloj.advance(10000)
  const preguntas = [{ question: '¿Seguimos?', header: 'Plan', multiSelect: false, options: [{ label: 'Sí', description: '' }, { label: 'No', description: '' }] }]
  const llamada = $.tool.call({ tool: 'AskUserQuestion', tool_use_id: 'q1', questions: preguntas } as never)
  await s.reloj.settle()
  expect(s.horas()?.tramos[0]?.hasta).toBe(enIso(s.reloj.now()))
  // La persona tarda un minuto en contestar: ese minuto no cuenta
  await s.reloj.advance(60000)
  responder({ result: { questions: preguntas, answers: { '¿Seguimos?': 'Sí' } } })
  await llamada
  await s.reloj.settle()
  const tramos = s.horas()?.tramos ?? []
  expect(tramos.length).toBe(2)
  expect(tramos[1]?.hasta).toBe(null)
  expect(s.presencia()?.trabajado).toEqual({ ms: 10000, desde: tramos[1]?.desde })
})

test('un pedido de permiso que le muestran a la persona frena el reloj, y aprobarlo lo reanuda', async ($, on) => {
  on('tool.check', () => ({ decision: 'ask' }))
  on('tool.run', () => ({ result: 'ok' }) as never)
  const s = await abrirSesion($, on)
  await s.empezarTurno('t1')
  await s.reloj.advance(10000)
  await $.tool.check({ tool: 'Bash', input: { command: 'rm -rf dist' }, tool_use_id: 'b1', approver: 'person' } as never)
  await s.reloj.settle()
  const frenado = enIso(s.reloj.now())
  expect(s.horas()?.tramos.at(-1)?.hasta).toBe(frenado)
  // La persona tarda un minuto en aprobar: ese minuto no cuenta
  await s.reloj.advance(60000)
  await $.tool.run({ tool: 'Bash', command: 'rm -rf dist', tool_use_id: 'b1' } as never)
  await s.reloj.settle()
  const tramos = s.horas()?.tramos ?? []
  expect(tramos.length).toBe(2)
  expect(tramos[1]).toEqual({ desde: enIso(s.reloj.now()), hasta: null, ...DEMO })
  expect(s.presencia()?.trabajado).toEqual({ ms: 10000, desde: enIso(s.reloj.now()) })
})

test('en modo automático, mientras decide el clasificador el reloj sigue; si el clasificador se lo pasa a la persona, se frena', async ($, on) => {
  on('tool.check', () => ({ decision: 'ask' }))
  let decide: 'allow' | 'ask' = 'allow'
  on('tool.judge', () => ({ decision: decide }))
  const s = await abrirSesion($, on)
  await s.empezarTurno('t1')
  await s.reloj.settle()
  await $.tool.check({ tool: 'Bash', input: { command: 'ls' }, tool_use_id: 'b1', approver: 'person' } as never)
  await $.tool.judge({ tool: 'Bash', input: { command: 'ls' }, tool_use_id: 'b1' } as never)
  await s.reloj.settle()
  // Frenó un instante entre check y judge: dentro de los 2 s, el mismo tramo sigue abierto
  expect(s.horas()?.tramos.length).toBe(1)
  expect(s.horas()?.tramos[0]?.hasta).toBe(null)
  decide = 'ask'
  await s.reloj.advance(10000)
  await $.tool.check({ tool: 'Bash', input: { command: 'git push' }, tool_use_id: 'b2', approver: 'person' } as never)
  await $.tool.judge({ tool: 'Bash', input: { command: 'git push' }, tool_use_id: 'b2' } as never)
  await s.reloj.settle()
  expect(s.horas()?.tramos[0]?.hasta).toBe(enIso(s.reloj.now()))
})

test('sin nadie a quien preguntar, el pedido frena recién cuando se muestra el diálogo (PermissionRequest)', async ($, on) => {
  on('tool.check', () => ({ decision: 'ask' }))
  on('classic.PermissionRequest', () => ({}))
  const s = await abrirSesion($, on)
  await s.empezarTurno('t1')
  await $.tool.check({ tool: 'Bash', input: { command: 'ls' }, tool_use_id: 'b1' } as never)
  await s.reloj.advance(10000)
  expect(s.horas()?.tramos[0]?.hasta).toBe(null)
  await $.classic.PermissionRequest({ tool_name: 'Bash', tool_input: { command: 'ls' } })
  await s.reloj.settle()
  expect(s.horas()?.tramos[0]?.hasta).toBe(enIso(s.reloj.now()))
})

test('al terminar el turno se olvidan los pedidos de permiso que quedaron sin resolver', async ($, on) => {
  on('tool.check', () => ({ decision: 'ask' }))
  const s = await abrirSesion($, on)
  await s.empezarTurno('t1')
  await $.tool.check({ tool: 'Bash', input: { command: 'ls' }, tool_use_id: 'b1', approver: 'person' } as never)
  await s.terminarTurno('t1')
  await s.reloj.advance(10000)
  await s.empezarTurno('t2')
  await s.reloj.settle()
  expect(s.horas()?.tramos.at(-1)?.hasta).toBe(null)
})

test('el latido renueva "actualizado" del archivo de horas solo con un tramo abierto', async ($, on) => {
  const s = await abrirSesion($, on)
  await s.empezarTurno('t1')
  await s.reloj.advance(30000)
  expect(s.horas()?.actualizado).toBe(enIso(s.reloj.now()))
  await s.terminarTurno('t1')
  await s.reloj.settle()
  const cerrado = s.horas()?.actualizado
  await s.reloj.advance(60000)
  expect(s.horas()?.actualizado).toBe(cerrado)
})

test('al arrancar, el tramo abierto que dejó la sesión anterior del mod se cierra en su "actualizado" y se suma', async ($, on) => {
  const previo: ArchivoHoras = {
    v: 1,
    sesion: SESION,
    actualizado: enIso(ARRANQUE - 60000),
    tramos: [
      { desde: enIso(ARRANQUE - 600000), hasta: enIso(ARRANQUE - 300000), ...DEMO },
      { desde: enIso(ARRANQUE - 120000), hasta: null, ...DEMO },
    ],
  }
  const s = await abrirSesion($, on, { previos: { [RUTA_HORAS]: JSON.stringify(previo) } })
  expect(s.horas()?.tramos.at(-1)).toEqual({ desde: enIso(ARRANQUE - 120000), hasta: enIso(ARRANQUE - 60000), ...DEMO })
  expect(s.presencia()?.trabajado).toEqual({ ms: 360000, desde: null })
  // Lo nuevo se agrega a lo que ya había
  await s.empezarTurno('t1')
  await s.reloj.settle()
  expect(s.horas()?.tramos.length).toBe(3)
})

test('cambiar de rama con el reloj corriendo cierra el tramo y abre otro con la rama nueva', async ($, on) => {
  let rama = 'feat/7-horas'
  const s = await abrirSesion($, on, { rama: () => rama })
  await s.empezarTurno('t1')
  await s.reloj.advance(20000)
  rama = 'main'
  await $.command.run({ command: 'avis', args: 'nota probando' } as never)
  await s.reloj.settle()
  const tramos = s.horas()?.tramos ?? []
  expect(tramos.map(t => [t.repo, t.rama, t.hasta === null])).toEqual([
    ['quintechlab/demo', 'feat/7-horas', false],
    ['quintechlab/demo', 'main', true],
  ])
})

test('al cerrar la sesión se cierra el tramo abierto, y tras /clear la sesión nueva tiene su propio archivo', async ($, on) => {
  const s = await abrirSesion($, on)
  await s.empezarTurno('t1')
  await s.reloj.advance(5000)
  await s.terminarSesion('clear', 'ses-prueba-2')
  expect(s.horas()?.tramos).toEqual([{ desde: enIso(ARRANQUE), hasta: enIso(ARRANQUE + 5000), ...DEMO }])
  await s.empezarTurno('t2')
  await s.reloj.settle()
  const nueva = JSON.parse(s.archivos.get(RUTA_HORAS.replace(SESION, 'ses-prueba-2')) ?? 'null') as ArchivoHoras | null
  expect(nueva?.sesion).toBe('ses-prueba-2')
  expect(nueva?.tramos.length).toBe(1)
  // La sesión vieja no se reabre
  expect(s.horas()?.tramos.length).toBe(1)
})

test('si la store del mod no se puede leer ni escribir, la sesión igual publica', async ($, on) => {
  const s = await abrirSesion($, on, { conGh: true, storeRota: true })
  await s.reloj.advance(15000)
  expect(s.presencia()?.usuario).toBe('nicoequintana')
  expect(s.comentarios.length > 0).toBe(true)
  // El latido local sigue: la hora del archivo se renueva
  const antes = s.presencia()?.actualizado
  await s.reloj.advance(60000)
  expect(s.presencia()?.actualizado === antes).toBe(false)
})

test('si la store no se puede leer, la sesión no pisa lo que guardaron las otras', async ($, on) => {
  const s = await abrirSesion($, on, { conGh: true, storeNoSeLee: true })
  await s.reloj.advance(15000)
  expect(s.comentarios.length > 0).toBe(true)
  // `yo` sí: es el valor entero, recién traído de GitHub. Inicios, tareas, máquina y ajustes no
  expect(s.guardadosStore.filter(k => k !== 'yo')).toEqual([])
  const tarea = (await $.command.run({ command: 'avis', args: 'tarea 5' } as never)) as { text?: string }
  expect(tarea.text).toContain('No se pudo leer')
  expect(s.guardadosStore.filter(k => k !== 'yo')).toEqual([])
})

test('con la store rota, /avis nota avisa en vez de fallar', async ($, on) => {
  await abrirSesion($, on, { conGh: true, storeRota: true })
  const nota = (await $.command.run({ command: 'avis', args: 'nota hola' } as never)) as { text?: string }
  expect(nota.text).toContain('No se pudo leer')
})

test('la entrada publicada dice si la sesión estaba en el registro de Claude Code', async ($, on) => {
  const registrada = await abrirSesion($, on, { conGh: true, registro: [SESION, 'otra'] })
  await registrada.reloj.advance(15000)
  const ultima = (s: { comentarios: string[] }) => extraerComentario(s.comentarios.at(-1) ?? '')?.sesiones.find(x => x.sesion === SESION)
  expect(ultima(registrada)?.registrada).toBe(true)
})

test('con Remote Control activo, la entrada publicada lleva su id para abrir la sesión desde el celular', async ($, on) => {
  const s = await abrirSesion($, on, { conGh: true, registro: [SESION], puente: 'session_01PMQw9C6YEs8E7o9FR8S287' })
  await s.reloj.advance(15000)
  const propia = extraerComentario(s.comentarios.at(-1) ?? '')?.sesiones.find(x => x.sesion === SESION)
  expect(propia?.remoto).toBe('session_01PMQw9C6YEs8E7o9FR8S287')
})

test('la sesión publica la mascota y los nombres que dejó el widget en config.json', async ($, on) => {
  const ruta = 'C:/Users/prueba/.claude/oficina/config.json'
  const s = await abrirSesion($, on, { conGh: true, previos: { [ruta]: JSON.stringify({ v: 1, mascota: 'ascua', nombreMascota: 'Pancho', nombreUsuario: 'Nico' }) } })
  await s.reloj.advance(15000)
  expect(extraerComentario(s.comentarios.at(-1) ?? '')?.config).toEqual({ mascota: 'ascua', nombreMascota: 'Pancho', nombreUsuario: 'Nico' })
  // Cambiarla en el widget llega con la próxima publicación, aunque la sesión no haya cambiado
  s.archivos.set(ruta, JSON.stringify({ v: 1, mascota: 'lumen', nombreMascota: '', nombreUsuario: 'Nico' }))
  await s.reloj.advance(5 * 60000)
  expect(extraerComentario(s.comentarios.at(-1) ?? '')?.config).toEqual({ mascota: 'lumen', nombreUsuario: 'Nico' })
})

test('sin config.json del widget el comentario no lleva configuración', async ($, on) => {
  const sin = await abrirSesion($, on, { conGh: true })
  await sin.reloj.advance(15000)
  expect(extraerComentario(sin.comentarios.at(-1) ?? '')?.config).toBe(undefined)
})

test('con un config.json roto el comentario no lleva configuración', async ($, on) => {
  const roto = await abrirSesion($, on, { conGh: true, previos: { 'C:/Users/prueba/.claude/oficina/config.json': '{ esto no es json' } })
  await roto.reloj.advance(15000)
  expect(extraerComentario(roto.comentarios.at(-1) ?? '')?.config).toBe(undefined)
})

test('sin registro de Claude Code la entrada no se marca registrada', async ($, on) => {
  const s = await abrirSesion($, on, { conGh: true })
  await s.reloj.advance(15000)
  const propia = extraerComentario(s.comentarios.at(-1) ?? '')?.sesiones.find(x => x.sesion === SESION)
  expect(propia?.registrada).toBe(undefined)
})

test('el tiempo trabajado nunca viaja en el comentario de GitHub', async ($, on) => {
  const s = await abrirSesion($, on, { conGh: true })
  await s.empezarTurno('t1')
  await s.reloj.advance(60000)
  await s.terminarTurno('t1')
  await s.reloj.advance(15000)
  expect(s.presencia()?.trabajado).toEqual({ ms: 60000, desde: null })
  expect(s.comentarios.length > 0).toBe(true)
  for (const cuerpo of s.comentarios) expect(cuerpo.includes('trabajado')).toBe(false)
})

// ------------------------------------------------------------------ el buzón del celular en una sesión (v0.16)

const PREGUNTAS_CELULAR = [
  {
    question: '¿Dónde mostramos el precio mayorista?',
    header: 'Precio',
    multiSelect: false,
    options: [{ label: 'Debajo del precio de lista', description: '' }, { label: 'En una pestaña aparte', description: '' }],
  },
]
const RUTA_RESPUESTA = 'C:/Users/prueba/.claude/oficina/respuestas/toolu_01AvisCelular.json'

/** Claude pregunta en la sesión; el diálogo de Claude queda abierto (nadie lo contesta). */
function preguntarEnSesion($: Engine, id = 'toolu_01AvisCelular') {
  let contestada = false
  const llamada = $.tool.call({ tool: 'AskUserQuestion', tool_use_id: id, questions: PREGUNTAS_CELULAR } as never).then(r => {
    contestada = true
    return r
  })
  // Una pregunta que queda abierta puede rechazarse cuando su prueba ya terminó (el motor de esa
  // prueba ya no tiene `tool.call`): no es de ninguna prueba. Quien hace `await` la ve igual
  llamada.catch(() => undefined)
  return { llamada, contestada: () => contestada }
}

function dialogoAbierto(on: On) {
  on('tool.check', () => ({ decision: 'allow' }))
  on('tool.call', { tool: 'AskUserQuestion' }, () => new Promise(() => undefined) as never)
}

test('la entrada de la sesión dice que acepta respuestas del celular (v0.16)', async ($, on) => {
  const s = await abrirSesion($, on, { conGh: true })
  await s.reloj.advance(15000)
  expect(s.presencia()?.respondeCelular).toBe(true)
  const propia = extraerComentario(s.comentarios.at(-1) ?? '')?.sesiones.find(x => x.sesion === SESION)
  expect(propia?.respondeCelular).toBe(true)
})

test('celular: la respuesta del buzón llega a Claude como la del widget, el comentario se borra y la consulta para', async ($, on) => {
  dialogoAbierto(on)
  let lista: unknown[] = []
  const s = await abrirSesion($, on, { buzon: () => ({ comentarios: lista }) })
  const q = preguntarEnSesion($)
  await s.reloj.settle()
  const desde = enIso(s.reloj.now())
  lista = [comentarioCelular({ id: 77, datos: { sesion: SESION, tocadoEn: enIso(s.reloj.now() + 3000) } })]
  await s.reloj.advance(MS_ENTRE_CONSULTAS_BUZON + MS_ENTRE_LECTURAS)
  expect(q.contestada()).toBe(true)
  expect(await q.llamada).toEqual({ result: { questions: PREGUNTAS_CELULAR, answers: { '¿Dónde mostramos el precio mayorista?': 'Debajo del precio de lista' } } })
  expect(s.consultasBuzon[0]).toBe(`repos/nicoequintana/avis-privado/issues/1/comments?since=${encodeURIComponent(enIso(Date.parse(desde) - 5 * 60000))}&per_page=100`)
  await s.reloj.settle()
  // El archivo de respuestas se usó como el del widget: escrito por el buzón y marcado consumido
  expect(s.escrituras.filter(r => r === RUTA_RESPUESTA).length).toBe(2)
  expect(JSON.parse(s.archivos.get(RUTA_RESPUESTA) ?? 'null')?.consumida).toBe(true)
  expect(s.borrados).toEqual(['repos/nicoequintana/avis-privado/issues/comments/77'])
  // Sin preguntas pendientes no se consulta más
  const consultas = s.consultasBuzon.length
  await s.reloj.advance(60000)
  expect(s.consultasBuzon.length).toBe(consultas)
})

test('celular: si no se puede borrar el comentario, la respuesta igual llega', async ($, on) => {
  dialogoAbierto(on)
  const s = await abrirSesion($, on, { buzon: () => ({ comentarios: [comentarioCelular({ id: 79, datos: { sesion: SESION, tocadoEn: enIso(ARRANQUE + 60000) } })] }), borrarFalla: true })
  const q = preguntarEnSesion($)
  await s.reloj.advance(MS_ENTRE_CONSULTAS_BUZON + MS_ENTRE_LECTURAS)
  expect(q.contestada()).toBe(true)
  await s.reloj.advance(60000)
  expect(s.borrados.length).toBe(1)
})

test('celular: un comentario se aplica una sola vez; si la respuesta no vale, la pregunta sigue esperando a la persona', async ($, on) => {
  dialogoAbierto(on)
  const datos = { sesion: SESION, tocadoEn: enIso(ARRANQUE + 60000), answers: { '¿Dónde mostramos el precio mayorista?': 'Arriba de todo' } }
  const s = await abrirSesion($, on, { buzon: () => ({ comentarios: [comentarioCelular({ id: 78, datos })] }) })
  const q = preguntarEnSesion($)
  await s.reloj.advance(MS_ENTRE_CONSULTAS_BUZON * 3 + MS_ENTRE_LECTURAS)
  expect(s.consultasBuzon.length).toBe(3)
  // Tres consultas traen el mismo comentario: se escribe una sola vez
  expect(s.escrituras.filter(r => r === RUTA_RESPUESTA).length).toBe(1)
  expect(JSON.parse(s.archivos.get(RUTA_RESPUESTA) ?? 'null')).toEqual({ v: 1, origen: 'celular', tocadoEn: datos.tocadoEn, answers: datos.answers, libres: [] })
  // Una opción que no existe no decide por la persona: el diálogo de Claude sigue abierto
  expect(q.contestada()).toBe(false)
  expect(s.borrados).toEqual([])
})

test('celular: un comentario de otra persona o para otra sesión nunca llega al archivo de respuestas', async ($, on) => {
  dialogoAbierto(on)
  const tocadoEn = enIso(ARRANQUE + 60000)
  const lista = [comentarioCelular({ id: 80, autor: 'NCsolucionesdigitales', datos: { sesion: SESION, tocadoEn } }), comentarioCelular({ id: 81, datos: { tocadoEn } })]
  const s = await abrirSesion($, on, { buzon: () => ({ comentarios: lista }) })
  const q = preguntarEnSesion($)
  await s.reloj.advance(MS_ENTRE_CONSULTAS_BUZON * 2 + MS_ENTRE_LECTURAS)
  expect(s.consultasBuzon.length).toBe(2)
  expect(s.escrituras.includes(RUTA_RESPUESTA)).toBe(false)
  expect(q.contestada()).toBe(false)
  expect(s.borrados).toEqual([])
})

test('celular: al consultar, borra lo propio de esta sesión que ya no sirve, y no lo de otra sesión reciente', async ($, on) => {
  dialogoAbierto(on)
  const lista = [
    comentarioCelular({ id: 90, creado: enIso(ARRANQUE), datos: { sesion: SESION, pregunta: 'toolu_03YaRespondida' } }),
    comentarioCelular({ id: 91, creado: enIso(ARRANQUE), datos: { pregunta: 'toolu_04DeOtra' } }),
    comentarioCelular({ id: 92, creado: enIso(ARRANQUE), autor: 'NCsolucionesdigitales', datos: { sesion: SESION, pregunta: 'toolu_03YaRespondida' } }),
  ]
  const s = await abrirSesion($, on, { buzon: () => ({ comentarios: lista }) })
  const q = preguntarEnSesion($)
  await s.reloj.advance(MS_ENTRE_CONSULTAS_BUZON * 3)
  expect(s.consultasBuzon.length).toBe(3)
  // Borrado con éxito: se pide una sola vez
  expect(s.borrados).toEqual(['repos/nicoequintana/avis-privado/issues/comments/90'])
  expect(q.contestada()).toBe(false)
})

test('celular: un borrado que falla se reintenta en las consultas siguientes, hasta 3 veces', async ($, on) => {
  dialogoAbierto(on)
  const lista = [comentarioCelular({ id: 90, creado: enIso(ARRANQUE), datos: { sesion: SESION, pregunta: 'toolu_03YaRespondida' } })]
  const s = await abrirSesion($, on, { buzon: () => ({ comentarios: lista }), borrarFalla: true })
  preguntarEnSesion($)
  await s.reloj.advance(MS_ENTRE_CONSULTAS_BUZON * 8)
  expect(s.consultasBuzon.length).toBe(8)
  expect(s.borrados).toEqual(Array(3).fill('repos/nicoequintana/avis-privado/issues/comments/90'))
})

// Lo que la ventana `since` no ve (sesiones cerradas, respuestas que llegaron tarde, borrados que
// fallaron) se limpia con una consulta sin `since`, una vez por sesión
test('celular: una vez por sesión limpia el buzón entero: borra lo propio de más de 24 h, de cualquier sesión', async ($, on) => {
  dialogoAbierto(on)
  const viejo = enIso(ARRANQUE - 48 * 3600000)
  const lista = [
    comentarioCelular({ id: 95, creado: viejo, datos: { sesion: 'otra-sesion', pregunta: 'toolu_04DeOtra' } }),
    comentarioCelular({ id: 96, creado: enIso(ARRANQUE), datos: { sesion: 'otra-sesion', pregunta: 'toolu_04DeOtra' } }),
    comentarioCelular({ id: 97, creado: viejo, autor: 'NCsolucionesdigitales' }),
  ]
  const s = await abrirSesion($, on, { buzon: () => ({ comentarios: lista }) })
  preguntarEnSesion($, 'toolu_q1')
  await s.reloj.advance(MS_ENTRE_CONSULTAS_BUZON * 3)
  expect(s.limpiezasBuzon).toEqual(['repos/nicoequintana/avis-privado/issues/1/comments?per_page=100'])
  expect(s.borrados).toEqual(['repos/nicoequintana/avis-privado/issues/comments/95'])
  // Otra pregunta en la misma sesión no repite la limpieza
  preguntarEnSesion($, 'toolu_q2')
  await s.reloj.advance(MS_ENTRE_CONSULTAS_BUZON * 2)
  expect(s.limpiezasBuzon.length).toBe(1)
})

test('celular: si la limpieza del buzón falla, se intenta hasta 3 veces por sesión y la consulta sigue', async ($, on) => {
  dialogoAbierto(on)
  const s = await abrirSesion($, on, { buzon: ruta => (ruta.includes('since=') ? { comentarios: [] } : { error: 'gh: Server Error (HTTP 502)' }) })
  preguntarEnSesion($)
  await s.reloj.advance(MS_ENTRE_CONSULTAS_BUZON * 6)
  expect(s.consultasBuzon.length).toBe(6)
  expect(s.limpiezasBuzon.length).toBe(3)
})

test('celular: un corte pasajero no deja de consultar el buzón: la respuesta llega igual', async ($, on) => {
  dialogoAbierto(on)
  let fallas = 2
  const lista = [comentarioCelular({ id: 98, datos: { sesion: SESION, tocadoEn: enIso(ARRANQUE + 1000) } })]
  const s = await abrirSesion($, on, { buzon: () => (fallas-- > 0 ? { error: 'gh: Server Error (HTTP 502)' } : { comentarios: lista }) })
  const q = preguntarEnSesion($)
  await s.reloj.advance(MS_ENTRE_CONSULTAS_BUZON * 4 + MS_ENTRE_LECTURAS)
  expect(q.contestada()).toBe(true)
})

test(`celular: tras ${FALLAS_SEGUIDAS_BUZON} fallas seguidas deja de consultar y la sesión ya no ofrece responder desde el celular`, async ($, on) => {
  dialogoAbierto(on)
  const s = await abrirSesion($, on, { buzon: () => ({ error: 'gh: Server Error (HTTP 502)' }) })
  preguntarEnSesion($, 'toolu_q1')
  await s.reloj.advance(MS_ENTRE_CONSULTAS_BUZON * (FALLAS_SEGUIDAS_BUZON + 3))
  expect(s.consultasBuzon.length).toBe(FALLAS_SEGUIDAS_BUZON)
  await s.reloj.advance(15000)
  expect(s.presencia()?.respondeCelular).toBe(false)
  // Una pregunta nueva vuelve a probar y vuelve a ofrecerlo
  preguntarEnSesion($, 'toolu_q2')
  await s.reloj.advance(1000)
  expect(s.presencia()?.respondeCelular).toBe(true)
})

test('celular: sin carpeta local no consulta el buzón', async ($, on) => {
  dialogoAbierto(on)
  const s = await abrirSesion($, on, { buzon: () => ({ comentarios: [] }), sinCasa: true })
  preguntarEnSesion($)
  await s.reloj.advance(MS_ENTRE_CONSULTAS_BUZON * 3)
  expect(s.consultasBuzon.length + s.limpiezasBuzon.length).toBe(0)
})

test('celular: sin acceso al buzón (404) deja de consultar hasta la próxima pregunta', async ($, on) => {
  dialogoAbierto(on)
  const s = await abrirSesion($, on, { buzon: () => ({ error: 'gh: Not Found (HTTP 404)' }) })
  preguntarEnSesion($, 'toolu_q1')
  await s.reloj.advance(MS_ENTRE_CONSULTAS_BUZON)
  expect(s.consultasBuzon.length).toBe(1)
  await s.reloj.advance(60000)
  expect(s.consultasBuzon.length).toBe(1)
  // Una pregunta nueva vuelve a probar
  preguntarEnSesion($, 'toolu_q2')
  await s.reloj.advance(MS_ENTRE_CONSULTAS_BUZON)
  expect(s.consultasBuzon.length).toBe(2)
  await s.reloj.advance(60000)
  expect(s.consultasBuzon.length).toBe(2)
})

test('celular: al terminar la sesión deja de consultar el buzón', async ($, on) => {
  dialogoAbierto(on)
  const s = await abrirSesion($, on, { buzon: () => ({ comentarios: [] }) })
  preguntarEnSesion($)
  await s.reloj.advance(MS_ENTRE_CONSULTAS_BUZON)
  expect(s.consultasBuzon.length).toBe(1)
  await s.terminarSesion('logout', SESION)
  await s.reloj.advance(60000)
  expect(s.consultasBuzon.length).toBe(1)
})
