// Contrato de datos del mod "oficina".

/** Lo que cada integrante publica en su comentario del Issue "Presencia". */
export type Presencia = {
  v: 1
  /** Id de la sesión de Claude Code que publicó esta entrada (una persona puede tener varias abiertas). */
  sesion: string
  /** Usuario de GitHub. */
  usuario: string
  /** Nombre visible (Quintana, Campos). */
  nombre: string
  estado: 'trabajando' | 'fuera'
  /** owner/repo en el que está, o null si no está en un repositorio. */
  repo: string | null
  rama: string | null
  /** Número del Issue en el que trabaja, detectado de la rama o fijado con /oficina tarea N. */
  tarea: number | null
  /** Texto libre fijado con /oficina nota. */
  nota: string | null
  /** Cuándo empezó la sesión actual sobre esta tarea (ISO). */
  inicio: string | null
  /** Primera vez que se lo vio sobre esta tarea (ISO). */
  tareaDesde: string | null
  /** Última publicación (ISO). */
  actualizado: string
  /** Archivos que su rama cambia respecto de main (hasta 40). */
  archivos: string[]
  /** Qué hace la sesión ahora, según su última herramienta ("editando register.tsx"). Desde la v0.4. */
  actividad?: string | null
  /** Subagentes en curso o terminados hace poco. Desde la v0.4. */
  agentes?: Subagente[]
  /** Preguntas de AskUserQuestion que esperan respuesta. Desde la v0.4. */
  preguntas?: Pregunta[]
  /** Esta sesión acepta respuestas del widget de escritorio (archivo en ~/.claude/oficina/respuestas). Desde la v0.5. */
  puedeResponder?: boolean
  /** Procesos en segundo plano de la sesión (Bash con run_in_background) que todavía no avisaron que terminaron. Desde la v0.6. */
  procesos?: Proceso[]
  /** Conversaciones con otras sesiones (SendMessage) que esta sesión recibió hace poco. Desde la v0.8. */
  conversa?: Conversa[]
  /** Esta sesión acepta órdenes del widget de escritorio (archivo en ~/.claude/oficina/ordenes): siempre true. Desde la v0.10. */
  puedeControlar?: boolean
  /** Mensajes del widget que esperan a que termine el turno en curso (vuelve a 0 cuando arranca el siguiente). Desde la v0.10. */
  enCola?: number
  /** Hay un turno del hilo principal en curso que el widget puede frenar; el archivo local lo escribe al instante. Desde la v0.10. */
  enTurno?: boolean
  /**
   * La carpeta abierta de la sesión, para la charla del widget (chat-avis-ux.md, entrega 7). Va **solo en el
   * archivo local** (~/.claude/oficina/sesiones): el comentario de GitHub nunca la lleva. Desde la v0.11.
   */
  cwd?: string
  /** Se puede cerrar desde el widget: solo una sesión de terminal (`CLAUDE_CODE_ENTRYPOINT` = cli). Desde la v0.11. */
  puedeCerrar?: boolean
  /**
   * Cuándo empezó o terminó el último turno del hilo principal (ISO), o el arranque de la sesión si no
   * hubo ninguno. El widget pliega la sesión sin turnos hace más de 20 min. Desde la v0.12.
   */
  ultimoTurno?: string
  /**
   * Id al azar de la máquina que publicó la entrada (se guarda en `$.store`, que es de la máquina).
   * Con él, cada sesión descarta las entradas de su misma máquina que Claude Code ya no tiene
   * abiertas (`~/.claude/sessions`), sin tocar las de otra computadora. Desde la v0.14.
   */
  maquina?: string
  /**
   * La sesión se encontró en el registro de Claude Code (`~/.claude/sessions`) cuando publicó. Solo
   * una entrada registrada se puede dar por cerrada al faltar del registro: una sesión abierta que
   * no figura en él (otra superficie, otra forma del registro) nunca se descarta. Desde la v0.14.
   */
  registrada?: boolean
  /**
   * El id de Remote Control de la sesión (`session_…`, el de https://claude.ai/code/<id>), solo
   * mientras `/remote-control` está activo. Lo anota Claude Code en `~/.claude/sessions/<pid>.json`
   * como `bridgeSessionId`. El celular lo usa para abrir la sesión en la app de Claude. Desde la v0.15.
   */
  remoto?: string
  /**
   * La sesión toma las respuestas que el celular deja en el buzón (Issue #1 de `<login>/avis-privado`):
   * siempre true. El celular muestra los controles para responder solo en estas sesiones. Desde la v0.16.
   */
  respondeCelular?: boolean
  /**
   * El tiempo que trabajaron los agentes de la sesión (ver `ArchivoHoras`). Va **solo en el archivo
   * local**, como `cwd`: el comentario de GitHub nunca lo lleva. Desde la v0.13.
   */
  trabajado?: Trabajado
}

/**
 * Tiempo trabajado de una sesión: `ms` suma sus tramos cerrados y `desde` es el inicio del tramo
 * abierto (ISO), o null si el reloj está frenado. El widget suma en vivo lo que va desde `desde`.
 */
export type Trabajado = { ms: number; desde: string | null }

/**
 * Un intervalo de reloj en el que al menos un agente de la sesión trabajaba: el hilo principal con un
 * turno, un subagente en curso o un proceso en segundo plano pendiente, sin contar a los que esperan a
 * la persona (una pregunta o un pedido de permiso).
 */
export type Tramo = {
  /** Cuándo empezó (ISO). */
  desde: string
  /** Cuándo terminó (ISO), o null mientras sigue: como mucho uno, siempre el último. */
  hasta: string | null
  /** owner/repo de la sesión en ese momento, o null fuera de un repositorio. */
  repo: string | null
  /** Rama de git en ese momento, o null. Repo + rama es la feature. */
  rama: string | null
}

/**
 * Las horas de trabajo de una sesión (v0.13), en `~/.claude/oficina/horas/<id de la sesión>.json`.
 * Solo local: lo escribe el mod, completo en cada cambio, y lo lee el widget.
 */
export type ArchivoHoras = {
  v: 1
  sesion: string
  /** Última escritura (ISO). Con un tramo abierto se renueva con el latido de 30 s. */
  actualizado: string
  tramos: Tramo[]
}

/**
 * Una conversación con otra sesión, vista desde los mensajes que esta sesión recibió. Nunca lleva
 * el contenido. Cuándo terminó lo deduce el widget (5 min sin mensajes, o la otra sesión se fue).
 */
export type Conversa = {
  /** Id de la otra sesión ($.session.id() de la otra), sacado de la marca de su mensaje. */
  con: string
  /** El `repo` que publica la otra sesión, para nombrarla aunque su presencia no se vea. */
  conRepo: string | null
  /** Cuándo empezó (ISO). */
  desde: string
  /** Quién mandó el primer mensaje. */
  empezo: 'yo' | 'otro'
  /** El último mensaje: quién lo mandó y cuándo (ISO). */
  ultimo: { de: 'yo' | 'otro'; cuando: string }
}

/** Un proceso en segundo plano lanzado por la sesión. */
export type Proceso = {
  /** Id de la tarea que da el motor (`backgroundTaskId`, el `<task-id>` de su aviso). */
  id: string
  /** La descripción del comando, o el comando, recortada a 80 caracteres. */
  descripcion: string
  /** Cuándo arrancó (ISO). */
  desde: string
}

/** Un subagente lanzado por una sesión. */
export type Subagente = {
  /** Id del agente que da el motor (`agentId`). */
  id: string
  /** De la descripción "Nombre — tarea", o inventado a partir del id. */
  nombre: string
  inventado: boolean
  /** Tipo de agente (general-purpose, Explore, ...). */
  tipo: string
  tarea: string
  /** Cuándo arrancó (ISO). */
  desde: string
  estado: 'trabajando' | 'listo' | 'fallo'
  /** Cuándo terminó (ISO), o null mientras trabaja. */
  hasta: string | null
  /** Qué hace ahora, según su última herramienta ("editando tablero.js"); null al terminar. Desde la v0.9. */
  actividad?: string | null
  /** Sus últimos pasos (hasta 5), del más viejo al más nuevo. Desde la v0.9. */
  pasos?: Paso[]
}

/** Un paso de un subagente: la actividad de una herramienta y cuándo la usó. */
export type Paso = { texto: string; cuando: string }

export type OpcionPregunta = { etiqueta: string; descripcion: string }

export type ItemPregunta = {
  pregunta: string
  encabezado: string
  multiple: boolean
  opciones: OpcionPregunta[]
}

/**
 * Respuesta que deja el widget en ~/.claude/oficina/respuestas/<id de la pregunta>.json; desde la
 * v0.16 también la sesión, con lo que llegó del celular al buzón (`origen: 'celular'`).
 * `answers` va por texto de pregunta: una etiqueta, varias separadas por ", " (selección múltiple)
 * o el texto libre de "Otra respuesta", que se marca en `libres`.
 */
export type RespuestaWidget = {
  v: 1
  origen: 'widget' | 'celular'
  /** Cuándo se tocó la opción (ISO). */
  tocadoEn: string
  answers: Record<string, string>
  /** Preguntas respondidas con texto libre. */
  libres?: string[]
}

/**
 * Una orden del widget a una sesión (v0.10), en `~/.claude/oficina/ordenes/<id de la sesión>.json`:
 * mandarle un mensaje a Claude o frenar el turno en curso; desde la v0.11, cerrar la sesión (`cerrar`).
 */
export type OrdenWidget =
  | { v: 1; origen: 'widget'; id: string; tipo: 'mensaje'; texto: string; creada: string }
  | { v: 1; origen: 'widget'; id: string; tipo: 'frenar'; creada: string }
  | { v: 1; origen: 'widget'; id: string; tipo: 'cerrar'; creada: string }

/** Cómo terminó una orden del widget. */
export type ResultadoOrden = 'enviado' | 'en-cola' | 'frenado' | 'sin-turno' | 'cerrando' | 'fallo' | 'descartada'

/** Lo que el mod deja en el archivo de la orden al procesarla; el widget lo lee y borra el archivo. */
export type OrdenConsumida = {
  v: 1
  /** Id de la orden, o null si el archivo no traía uno válido. */
  id: string | null
  consumida: true
  resultado: ResultadoOrden
  /** Solo si se descartó o falló. */
  motivo?: string
  /** Cuándo se procesó (ISO). */
  cuando: string
}

/** Una llamada a AskUserQuestion pendiente (puede traer varias preguntas). */
export type Pregunta = {
  /** tool_use_id de la llamada. */
  id: string
  /** Id del subagente que pregunta, o null si pregunta la sesión. */
  agente: string | null
  desde: string
  items: ItemPregunta[]
}

/**
 * Lo que la persona eligió en la configuración del widget de escritorio (v0.17): la especie de su
 * mascota (id en minúsculas; quien la dibuja la valida contra sus especies) y los dos nombres. Cada
 * campo falta si no hay o no sirve. El celular la toma de acá: el escritorio es la fuente.
 */
export type ConfigAvis = {
  mascota?: string
  nombreMascota?: string
  nombreUsuario?: string
}

/**
 * El comentario de una persona en el Issue "Presencia" (formato v2): una entrada por cada sesión
 * de Claude Code abierta, para que una sesión no pise lo que publica otra.
 */
export type ComentarioPresencia = {
  v: 2
  usuario: string
  nombre: string
  /** Marcado con /oficina fuera: la persona se fue aunque tenga sesiones abiertas. */
  ausente: boolean
  /** Última escritura del comentario (ISO). */
  actualizado: string
  /** Desde la v0.17, la configuración del widget (`~/.claude/oficina/config.json`); falta si nunca hubo. */
  config?: ConfigAvis
  sesiones: Presencia[]
}

export type Ci = 'ok' | 'falla' | 'pendiente' | 'sin'

export type Pr = {
  numero: number
  titulo: string
  url: string
  ci: Ci
  borrador: boolean
}

export type Tarea = {
  numero: number
  titulo: string
  talle: 'S' | 'M' | null
  abierta: boolean
  url: string
  /** Campo "Tiempo real" del tablero, en horas, si existe. */
  horasRegistradas: number | null
  /** Campo "Status" del tablero, si existe. */
  estadoTablero: string | null
}

export type Miembro = {
  /** La sesión que se muestra: la más relevante entre las abiertas (ver elegirPrincipal). */
  presencia: Presencia
  /** Otras sesiones activas en otros repositorios o tareas. */
  otras: Presencia[]
  /** Todas sus sesiones vivas, la principal primero. */
  sesiones: Presencia[]
  tarea: Tarea | null
  prs: Pr[]
  ultimoCommit: { fecha: string; mensaje: string } | null
  esYo: boolean
}

export type Info = {
  yo: string | null
  error: string | null
  /** Última lectura de GitHub (ISO). */
  actualizado: string | null
  datos: string
}

declare module 'claude-code' {
  interface PluginState {
    oficina: {
      miembros: Shaped<Miembro[]>
      info: Info
    }
  }
}
