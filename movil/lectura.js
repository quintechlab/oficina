// Lecturas de GitHub y rutas del celular (docs/diseno/avis-celular-ux.md 3, 7.2, 8.4 y 15): qué dice
// cada respuesta, la línea «al día · hace N s», los avisos de error y cuándo volver a leer. Puro.

import { tiempoRelativo } from '../widget/src/logica.js'
import { horaArgentina } from '../widget/src/fechas.js'

/** Cada cuánto lee el celular con la app a la vista (15). */
export const CADA_MS = 30000
/** Sin pistas del límite secundario, GitHub pide esperar al menos un minuto. */
const ESPERA_MINIMA_MS = 60000

const cabecera = (c, nombre) => (c && typeof c.get === 'function' ? c.get(nombre) : null)

/**
 * Qué dijo GitHub: `status` null es que no hubo respuesta (sin red). El límite (403 o 429) da la
 * hora en que vuelve a dejar: `retry-after` si viene, si no `x-ratelimit-reset` con lo restante en 0.
 */
export function clasificar(status, cabeceras, ahoraMs) {
  if (status == null) return { tipo: 'sinRed' }
  if (status === 200) return { tipo: 'ok' }
  if (status === 304) return { tipo: 'sinCambios' }
  if (status === 401) return { tipo: 'tokenInvalido' }
  if (status === 403 || status === 429) {
    const espera = Number(cabecera(cabeceras, 'retry-after'))
    if (Number.isFinite(espera) && espera > 0) return { tipo: 'limite', hasta: ahoraMs + espera * 1000 }
    const reinicio = Number(cabecera(cabeceras, 'x-ratelimit-reset'))
    if (cabecera(cabeceras, 'x-ratelimit-remaining') === '0' && Number.isFinite(reinicio) && reinicio > 0) return { tipo: 'limite', hasta: reinicio * 1000 }
    if (status === 429) return { tipo: 'limite', hasta: ahoraMs + ESPERA_MINIMA_MS }
    return { tipo: 'sinAcceso' }
  }
  if (status === 404) return { tipo: 'sinAcceso' }
  return { tipo: 'error' }
}

/** «hace 20 s» hasta el minuto; después, el tiempo de la PC: «hace 1 min», «hace 1 h 5 min». */
export function haceTexto(desdeMs, ahoraMs) {
  const s = Math.max(0, Math.floor((ahoraMs - desdeMs) / 1000))
  if (s < 60) return `hace ${s} s`
  return `hace ${tiempoRelativo(new Date(desdeMs).toISOString(), ahoraMs)}`
}

/** La línea de estado de cada pestaña (5.1 y 8.4), contada desde la última lectura buena. */
export function lineaEstado({ ultimaBuena, conError }, ahoraMs) {
  const t = haceTexto(ultimaBuena, ahoraMs)
  return conError
    ? { texto: `sin conexión · datos de ${t}`, color: 'var(--rojo)' }
    : { texto: `al día · ${t}`, color: 'var(--verde)' }
}

/** La tarjeta de arriba de la lista cuando la lectura falla y hay datos anteriores (8.4). */
export function avisoLectura(r) {
  if (r.tipo === 'limite') return `GitHub pide esperar. Vuelvo a probar a las ${horaArgentina(r.hasta)}.`
  if (r.tipo === 'sinRed' || r.tipo === 'error' || r.tipo === 'sinAcceso') return 'Sin conexión. Se ven los últimos datos; vuelvo a probar solo.'
  return null
}

/** El error debajo del campo al probar un token (7.2, punto 8). `campo`: 'equipo' u 'horas'. */
export function errorToken(r, campo) {
  if (r.tipo === 'tokenInvalido') return 'Este token no es válido o venció.'
  if (r.tipo === 'sinAcceso') return campo === 'horas' ? 'Tu token personal no ve tu repo privado avis-privado.' : 'Este token no ve oficina-datos. Dale acceso de lectura a sus Issues.'
  if (r.tipo === 'limite') return avisoLectura(r)
  if (r.tipo === 'sinRed' || r.tipo === 'error') return 'No hay conexión. Probá de nuevo.'
  return null
}

/** En cuánto volver a leer: cada 30 s; con el límite de GitHub, un segundo después del reinicio. */
export function proximaLectura(r, ahoraMs) {
  if (r.tipo === 'limite' && r.hasta > ahoraMs) return r.hasta - ahoraMs + 1000
  return CADA_MS
}

const PESTANAS = ['sesiones', 'equipo', 'horas', 'consultas']

/**
 * La pantalla de un `#/…` (3): una pestaña, el detalle de una sesión (`#/sesiones/<id>`,
 * `#/equipo/<id>`), Ajustes (empujada desde Sesiones) o Configurar. Sin ruta, null.
 */
export function leerRuta(hash) {
  const partes = String(hash ?? '').replace(/^#\/?/, '').split('/').filter(Boolean)
  if (!partes.length) return null
  const [p, id] = partes
  if (p === 'configurar') return { pestana: null, pantalla: 'configurar', detalle: null }
  if (p === 'ajustes') return { pestana: 'sesiones', pantalla: 'ajustes', detalle: null }
  const pestana = PESTANAS.includes(p) ? p : 'sesiones'
  if (id && (pestana === 'sesiones' || pestana === 'equipo')) {
    let detalle = id
    try { detalle = decodeURIComponent(id) } catch { /* queda tal cual */ }
    return { pestana, pantalla: 'detalle', detalle }
  }
  return { pestana, pantalla: pestana, detalle: null }
}

/**
 * ¿Abrir en Consultas? (3, Entrada): con preguntas pendientes, si la app viene de estar cerrada o en
 * segundo plano más de 5 min, y no se abrió con un enlace directo.
 */
export function abrirEnConsultas({ deLejos, enlaceDirecto, cuenta }) {
  return deLejos && !enlaceDirecto && cuenta > 0
}
