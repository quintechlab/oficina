// El HTML de cada pantalla del celular (docs/diseno/avis-celular-ux.md 5 a 8), como texto. Puro: todo
// texto que viene de una sesión pasa por `escapar`. Los Avis salen de avis.js, sin redibujar.

import { avi, claudeDe, nombreClaude, mascotaPrimerosPasos, PERSONAJE_BASE } from '../widget/src/avis.js'
import { escapar, etiquetaOpcion, animoSesion } from '../widget/src/logica.js'
import { ANIMO } from '../widget/src/tablero.js'
import { proyectoDe, datosSesion, equipoSesion, procesosSesion, textoPreguntas, persona, filasSesiones } from './presencia.js'

/** Un id de HTML a partir de una clave de los datos (solo letras, números, - y _). */
const idDe = (prefijo, clave) => `${prefijo}-${String(clave).replace(/[^A-Za-z0-9_-]/g, '_')}`
/** Un Avi solo, con nombre (EA 5.6): «Claude, durmiendo» o «Avis». */
const aviSolo = (pj, animo, tamano, nombre) => avi(pj, animo, tamano, { alt: nombre })
/** Tu Claude con la mascota que elegiste en la PC (S9; sin elección, el Avi), y su nombre como en la PC. */
const claudeSolo = (animo, tamano, mascota) => aviSolo(claudeDe(mascota), animo, tamano, `${nombreClaude(mascota)}, ${ANIMO[animo] ?? animo}`)
const linea = (texto, color) => `<span class="linea" style="--c:${color}"><i class="pt" aria-hidden="true"></i><span class="linea-t">${escapar(texto)}</span></span>`

/** La cara del botón Ajustes: la mascota que elegiste en la PC (S9); sin elección, el Avi base. */
export const caraAjustes = mascota => avi(mascotaPrimerosPasos(mascota), 'esperando', 40)

/**
 * La cabecera de una pestaña (5): título grande, el botón Ajustes en Sesiones y la línea de estado.
 * `saludo`: la línea empieza con el saludo (S9, «Hola, Nico · »), que app.js pone con `textContent`.
 * El botón nace con el Avi base; app.js le pone tu mascota cuando llega la presencia (`caraAjustes`).
 */
export function cabecera(titulo, { ajustes = false, saludo = false } = {}) {
  const boton = ajustes ? `<a class="btn-ajustes" href="#/ajustes" aria-label="Ajustes">${caraAjustes()}</a>` : ''
  return `<div class="tit rv"><h1>${escapar(titulo)}</h1>${boton}</div>`
    + `<p class="tit-sub mono rv" hidden><i class="pt" aria-hidden="true"></i>${saludo ? '<span class="hola"></span>' : ''}<span class="estado-t"></span></p>`
}

/** Una fila de sesión (6.1): enlace al detalle en su pestaña. */
export function filaSesion(f, { pestana, indice = 0 }) {
  const tiempo = f.tiempo ? `<span class="mono">${escapar(f.tiempo)}</span>` : ''
  return `<a class="ses${f.espera ? ' espera' : ''}" href="#/${pestana}/${encodeURIComponent(f.clave)}" aria-label="${escapar(f.nombre)}" data-sesion="${escapar(f.clave)}">`
    + avi(claudeDe(f.mascota), f.animo, 54, { indice })
    + `<span class="ses-t"><b><span class="ses-p">${escapar(f.proyecto)}</span>${f.sufijo ? `<span class="ses-s">${escapar(f.sufijo)}</span>` : ""}</b>${linea(f.linea, f.color)}</span>`
    + `<span class="der">${tiempo}<i class="chev" aria-hidden="true"></i></span></a>`
}

const MODO_VARIAS = '<p class="modo mono">Se pueden elegir varias</p>'
const cabeceraConsulta = (c, indice) => `<div class="cons-cab">${avi(c.personaje, 'teEspera', 44, { indice })}<span><b>${escapar(c.cabecera)}</b><span class="mono">${escapar(c.estado)}</span></span></div>`
const recomendada = e => (e.recomendada ? '<span class="recom">Recomendada</span>' : '')
const enlaceClaude = (c, clase = 'cta') => `<a class="${clase}" href="${escapar(c.enlace)}" target="_blank" rel="noopener noreferrer">Responder en Claude <span class="fl" aria-hidden="true">↗</span></a>`

/**
 * Una tarjeta de consulta (6.2). `vista` sale de `vistaRespuesta` (respuesta.js): en 'lectura' (y sin
 * vista) las opciones no son controles y el único es «Responder en Claude»; en 'sinToken', además,
 * cómo sumar el token personal; en 'controles' (S8), la tarjeta para responder desde acá.
 */
export function tarjetaConsulta(c, indice = 0, vista = { modo: 'lectura' }) {
  if (vista.modo === 'controles') return tarjetaRespuesta(c, indice, vista)
  const id = idDe('c', c.clave)
  const opciones = (c.item.opciones ?? []).map((o, k) => {
    const e = etiquetaOpcion(o.etiqueta)
    return `<li><span class="n" aria-hidden="true">${k + 1}</span><span class="op-t">${escapar(e.texto)}</span>${recomendada(e)}</li>`
  }).join('')
  const nota = c.remoto ? '' : '<p class="nota-h1">Abrí la app de Claude: la sesión te espera ahí.</p>'
  const falta = vista.modo === 'sinToken'
    ? '<p class="resp-falta">Para responder desde acá, sumá tu token personal.</p><button type="button" class="btn-txt resp-token" data-accion="agregar-horas">Agregar el token personal</button>'
    : ''
  return `<article class="cons" aria-labelledby="${id}">`
    + cabeceraConsulta(c, indice)
    + `<p class="preg" id="${id}">${escapar(c.item.pregunta)}</p>`
    + (c.item.multiple ? MODO_VARIAS : '')
    + `<ol class="ops" role="list">${opciones}</ol>`
    + enlaceClaude(c)
    + nota
    + falta
    + '</article>'
}

/**
 * La tarjeta para responder (S8): radios (o casillas si se pueden elegir varias) sin nada elegido,
 * «Otra respuesta» con su campo, y en el último ítem de la llamada «Enviar», el único que manda.
 * Cada control lleva su pregunta y su ítem tal como se dibujaron (`data-pregunta`, `data-item`).
 */
function tarjetaRespuesta(c, indice, v) {
  const id = idDe('c', c.clave)
  const tipo = c.item.multiple ? 'checkbox' : 'radio'
  const destino = `data-pregunta="${escapar(c.pregunta.id)}" data-item="${c.indice}"`
  const control = (op, marcado, contenido) => `<li><label class="resp-op"><input type="${tipo}" class="solo-lector" name="${id}-r" id="${id}-o${op}" ${destino} data-op="${op}"${marcado ? ' checked' : ''}>`
    + `<span class="resp-m" aria-hidden="true"></span>${contenido}</label></li>`
  const e = v.eleccion
  const opciones = (c.item.opciones ?? []).map((o, k) => {
    const et = etiquetaOpcion(o.etiqueta)
    const marcada = !e.otra && (c.item.multiple ? e.opciones.includes(k) : e.opcion === k)
    return control(k, marcada, `<span class="op-t">${escapar(et.texto)}</span>${recomendada(et)}`)
  }).join('')
  const otra = control('otra', e.otra, '<span class="op-t">Otra respuesta</span>')
  const campo = e.otra
    ? `<div class="resp-otra"><label class="campo-r mono" for="${id}-t">Tu respuesta</label><input type="text" id="${id}-t" class="resp-t" ${destino} value="${escapar(e.texto)}" autocomplete="off" enterkeyhint="done" maxlength="2000"></div>`
    : ''
  return `<article class="cons resp" aria-labelledby="${id}">`
    + cabeceraConsulta(c, indice)
    + `<fieldset class="resp-g"${v.bloqueada ? ' disabled' : ''}>`
    + `<legend class="preg" id="${id}">${escapar(c.item.pregunta)}</legend>`
    + (c.item.multiple ? MODO_VARIAS : '')
    + `<ul class="resp-ops" role="list">${opciones}${otra}</ul>${campo}</fieldset>`
    + `<div class="resp-pie">${pieRespuesta(c, v)}</div>`
    + '</article>'
}

/**
 * El pie de la tarjeta para responder. En el último ítem: «Enviar» (deshabilitado hasta que la llamada
 * tiene todas sus respuestas) o el estado del envío; en los otros, adónde está «Enviar».
 */
export function pieRespuesta(c, v) {
  const id = idDe('c', c.clave)
  const texto = (clase, t, extra = '') => `<p class="${clase}" id="${id}-p"${t ? '' : ' hidden'}${extra}>${escapar(t)}</p>`
  if (!v.ultima) return texto('resp-pista mono', v.envio ? v.texto : `Se envía con la pregunta ${v.total} de ${v.total}.`)
  if (v.envio === 'esperando') return `<p class="resp-ok" tabindex="-1" data-foco><i class="resp-pulso" aria-hidden="true"></i>${escapar(v.texto)}</p>`
  if (v.envio === 'sinTomar') {
    return `<p class="resp-ok tarde" tabindex="-1" data-foco><i class="resp-pulso" aria-hidden="true"></i>${escapar(v.texto)}</p>`
      + '<p class="resp-pista mono">Se toma cuando tu PC vuelva a mirar el buzón. Si está apagada, respondé en Claude.</p>'
      + enlaceClaude(c, 'btn-sec resp-claude')
  }
  const enviar = (deshabilitado, contenido) => `<button type="button" id="${id}-enviar" class="cta resp-enviar" data-accion="enviar-respuesta" data-pregunta="${escapar(c.pregunta.id)}" data-item="${c.indice}" aria-describedby="${id}-p" aria-disabled="${deshabilitado}">${contenido}</button>`
  if (v.envio === 'enviando') return enviar(true, `<i class="girando" aria-hidden="true"></i>${escapar(v.texto)}`) + texto('resp-pista mono', '')
  if (v.envio === 'error') {
    const token = ['tokenInvalido', 'sinPermiso', 'noExiste'].includes(v.error)
      ? '<button type="button" class="btn-txt resp-token" data-accion="agregar-horas">Cambiar el token personal</button>'
      : ''
    return enviar(!v.listo, 'Enviar') + texto('resp-error mono', v.texto) + token
  }
  return enviar(!v.listo, 'Enviar') + texto('resp-pista mono', v.pista)
}

/** Un grupo con rótulo (6.4): `h2` y la lista. */
const grupo = (rotulo, filas, clase = '') => `${rotulo ? `<h2 class="grupo-t rv">${escapar(rotulo)}</h2>` : ''}<ul class="grupo rv${clase}">${filas}</ul>`

/**
 * El detalle de una sesión (7.1). `propia`: tus sesiones llevan la fila «Preguntas» hacia Consultas;
 * las del compañero no (16.1). `pestana`: de dónde vino, para «‹ Volver».
 */
export function detalleSesion(s, { propia, pestana, ahoraMs }) {
  const animo = animoSesion(s, ahoraMs)
  const [fila] = filasSesiones([s], ahoraMs)
  const volver = pestana === 'equipo' ? 'Equipo' : 'Tus sesiones'
  const tag = s.tarea ? `<span class="tag">#${escapar(s.tarea)}</span>` : '<span class="tag sin">sin tarea</span>'
  let html = `<a class="atras rv" href="#/${pestana}" data-volver>${volver}</a>`
    + '<p class="cerrada mono" role="status" hidden></p>'
    + `<div class="det-hero rv">${avi(claudeDe(s.mascota), animo, 92)}<div class="det-t">${tag}<h1 tabindex="-1">${escapar(proyectoDe(s))}</h1>${linea(fila.linea, fila.color)}</div></div>`
  const datos = datosSesion(s, ahoraMs)
  if (datos.length) html += grupo('Sesión', datos.map(d => `<li><span class="k">${escapar(d.clave)}</span><span class="v mono">${escapar(d.valor)}</span></li>`).join(''))
  const n = (s.preguntas ?? []).reduce((t, p) => t + (p.items?.length ?? 0), 0)
  if (propia && n) html += grupo('', `<li><a class="fila-preg" href="#/consultas"><i class="pt" aria-hidden="true"></i><span>${textoPreguntas(n)}</span><i class="chev" aria-hidden="true"></i></a></li>`, ' grupo-preg')
  const eq = equipoSesion(s, ahoraMs)
  if (eq.length) {
    html += grupo(`Equipo · ${eq.length}`, eq.map((a, i) => `<li>${avi(a.personaje, a.animo, 38, { indice: i + 1 })}`
      + `<span class="eq"><b style="color:${escapar(a.color)}">${escapar(a.nombre)}</b><span>${escapar(a.tarea)}</span></span>`
      + `<span class="est mono" style="color:${a.colorEstado}">${escapar(a.estado)}</span></li>`).join(''))
  }
  const procesos = procesosSesion(s, ahoraMs)
  if (procesos.length) {
    html += grupo(`En segundo plano · ${procesos.length}`, procesos.map(p => `<li><i class="girando" aria-hidden="true"></i>`
      + `<span class="k proc mono">${escapar(p.descripcion)}</span><span class="v mono">${escapar(p.hace)}</span></li>`).join(''))
  }
  return html
}

/** La sección de un compañero en Equipo (5.3): la persona, el rótulo y sus filas. */
export function seccionPersona(c, ahoraMs) {
  const p = persona(c)
  const filas = filasSesiones(c.sesiones, ahoraMs)
  const lista = filas.length
    ? `<h2 class="grupo-t rv">Sus sesiones</h2><ul class="lista">${filas.map((f, i) => `<li class="rv" data-clave="${escapar(f.clave)}">${filaSesion(f, { pestana: 'equipo', indice: i })}</li>`).join('')}</ul>`
    : ''
  return `<section class="persona-s" aria-labelledby="${idDe('p', c.usuario)}">`
    + `<div class="persona rv"><span class="avatar" aria-hidden="true">${escapar(p.iniciales)}</span><span><b id="${idDe('p', c.usuario)}">${escapar(p.nombre)}</b><span class="mono">${escapar(p.linea)}</span></span></div>`
    + `${lista}</section>`
}

const ICONO_CANDADO = '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>'
/** La nota de privacidad de Equipo (5.3). */
export const notaPrivada = `<p class="privado mono rv">${ICONO_CANDADO}Las horas son privadas: acá no se ven las suyas.</p>`

/**
 * Un estado centrado (8): Avi, texto principal, secundario y, si hace falta, un botón. `boton`:
 * `{ texto, accion, clase }` (`accion` va en `data-accion`).
 */
export function estado({ figura, principal, secundario = '', boton = null, extra = '' }) {
  const b = boton ? `<button type="button" class="${boton.clase ?? 'cta'}" data-accion="${boton.accion}">${escapar(boton.texto)}</button>` : ''
  return `<div class="estado rv">${figura}${principal ? `<p class="estado-p">${escapar(principal)}</p>` : ''}`
    + `${secundario ? `<p class="estado-s">${escapar(secundario)}</p>` : ''}${b}${extra}</div>`
}

/** Los estados de las pestañas de presencia (8.1 a 8.4 y 7.3). `mascota`: la tuya, si tu PC ya la publicó. */
export const ESTADOS = {
  cargando: mascota => estado({ figura: claudeSolo('esperando', 96, mascota), principal: '', secundario: 'Buscando sesiones…', extra: '<p class="tarda mono" hidden>GitHub tarda en contestar.</p>' }),
  vacioSesiones: mascota => estado({ figura: claudeSolo('durmiendo', 120, mascota), principal: 'No hay sesiones de Claude Code abiertas.', secundario: 'Cuando abras una en la PC, aparece acá.' }),
  vacioEquipo: () => estado({ figura: aviSolo(PERSONAJE_BASE, 'esperando', 96, 'Avis'), principal: 'Todavía no hay nadie más en la presencia.', secundario: 'Cuando un compañero abra una sesión, aparece acá.' }),
  vacioConsultas: mascota => estado({ figura: claudeSolo('esperando', 96, mascota), principal: 'Nada pendiente.', secundario: 'Cuando Claude te pregunte algo, aparece acá y en el botón.' }),
  sinDatos: mascota => estado({ figura: claudeSolo('fallo', 96, mascota), principal: 'No se pudo leer la presencia.', secundario: 'Revisá la conexión.', boton: { texto: 'Probar de nuevo', accion: 'reintentar', clase: 'btn-sec' } }),
  tokenEquipo: mascota => estado({ figura: claudeSolo('fallo', 96, mascota), principal: 'El token del equipo venció o ya no es válido.', secundario: 'Creá uno nuevo en GitHub y pegalo acá.', boton: { texto: 'Cambiar el token', accion: 'cambiar-equipo' } }),
}

/** La tarjeta de error arriba de la lista, con datos anteriores (8.4). */
export const avisoError = texto => `<p class="aviso-error mono" role="status">${escapar(texto)}</p>`

/**
 * Horas en esta entrega (8.5 y hueco H2): sin token de horas, la invitación a sumarlo; con token,
 * solo que las horas viven en el repositorio privado (el lector de horas llega con T5).
 */
export function pantallaHoras(conToken) {
  const figura = aviSolo(PERSONAJE_BASE, 'esperando', 96, 'Avis')
  return cabecera('Horas') + (conToken
    ? estado({ figura, principal: 'Tus horas viven en tu repositorio privado.' })
    : estado({ figura, principal: 'Tus horas viven en tu repositorio privado.', secundario: 'Sumá tu token personal para verlas acá.', boton: { texto: 'Agregar el token', accion: 'agregar-horas' } }))
}

/** El ícono de compartir del iPhone, en 16 px (7.2, punto 10). */
const ICONO_COMPARTIR = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 6.5H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1h-1.5"/><path d="M8 10V1.5M5.5 4 8 1.5 10.5 4"/></svg>'

/**
 * Un campo de token (7.2, puntos 4 y 5): rótulo, campo de contraseña con «Mostrar», ayuda y el error
 * (vacío y oculto hasta que haga falta; un token clásico es un error, no un aviso: tokens.js).
 */
export function campoToken(tipo, { rotulo, ayuda }) {
  const id = `tk-${tipo}`
  return `<div class="campo" data-campo="${tipo}">`
    + `<label class="campo-r mono" for="${id}">${escapar(rotulo)}</label>`
    + `<div class="campo-c"><input id="${id}" name="${id}" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="github_pat_…" aria-describedby="${id}-ayuda ${id}-error">`
    + `<button type="button" class="mostrar" data-accion="mostrar" aria-controls="${id}">Mostrar</button></div>`
    + `<p class="campo-a mono" id="${id}-ayuda">${escapar(ayuda)}</p>`
    + `<p class="campo-e mono" id="${id}-error" hidden></p></div>`
}

export const AYUDA_EQUIPO = 'Fine-grained · solo oficina-datos · Issues: lectura. Ponele vencimiento de 30 a 90 días.'
/** El token personal (S8): lee tus horas y manda tus respuestas al buzón de avis-privado. */
export const AYUDA_PERSONAL = 'Fine-grained · dueño: tu cuenta personal · solo avis-privado · Contenido: lectura · Issues: lectura y escritura. Ponele vencimiento de 30 a 90 días.'

/** Configurar, la primera vez (7.2). `instalada`: la app corre desde el inicio del iPhone. */
export function pantallaConfigurar(instalada) {
  const inicio = instalada ? '' : `<p class="agregar rv">${ICONO_COMPARTIR}<span>Para tenerla como app: Compartir › Agregar a inicio.</span></p>`
  return `${inicio}<div class="conf-avi rv">${aviSolo(PERSONAJE_BASE, 'esperando', 64, 'Avis')}</div>`
    + '<h1 class="conf-h rv">Conectá Avis</h1>'
    + '<p class="conf-p rv">Avis lee la presencia del equipo en GitHub con el token del equipo, de solo lectura. El personal es opcional: lee tus horas y manda tus respuestas. Quedan guardados en este celular.</p>'
    + '<form class="conf-f rv" novalidate>'
    + campoToken('equipo', { rotulo: 'Token del equipo', ayuda: AYUDA_EQUIPO })
    + campoToken('horas', { rotulo: 'Token personal · opcional', ayuda: AYUDA_PERSONAL })
    + '<button type="submit" class="cta guardar" aria-disabled="true">Guardar y ver</button>'
    + '</form>'
}

/**
 * Ajustes (7.4). `tokens`: `{ equipo, horas }` con los últimos 4 o null. `editando`: el campo abierto
 * en el lugar ('equipo', 'horas' o null).
 */
export function pantallaAjustes(tokens, editando) {
  const fila = (tipo, nombre) => {
    if (editando === tipo) {
      return `<li class="editando">${campoToken(tipo, { rotulo: tipo === 'equipo' ? 'Token del equipo' : 'Token personal', ayuda: tipo === 'equipo' ? AYUDA_EQUIPO : AYUDA_PERSONAL })}`
        + `<div class="acciones"><button type="button" class="btn-sec" data-accion="cancelar">Cancelar</button><button type="button" class="cta-chica" data-accion="guardar-${tipo}">Guardar</button></div></li>`
    }
    const valor = tokens[tipo] ? `guardado · termina en ${escapar(tokens[tipo])}` : 'sin token'
    const accion = tokens[tipo] ? 'Cambiar' : 'Agregar'
    return `<li><span class="k">${nombre}</span><span class="v mono">${valor}</span><button type="button" class="btn-txt" data-accion="editar-${tipo}">${accion}</button></li>`
  }
  return '<a class="atras rv" href="#/sesiones" data-volver>Tus sesiones</a>'
    + '<div class="tit rv"><h1 tabindex="-1">Ajustes</h1></div>'
    + grupo('Tokens', fila('equipo', 'Equipo') + fila('horas', 'Personal'))
    + '<button type="button" class="btn-sec olvidar rv" data-accion="olvidar">Olvidar los dos tokens</button>'
    + '<p class="pie mono rv">Avis responde las preguntas de tus sesiones con tu token personal. Para escribirle a una sesión, frenarla o cerrarla, usá Remote Control en la app de Claude.</p>'
}
