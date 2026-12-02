// Movimiento del celular (docs/diseno/avis-celular-ux.md 11): la escalera de entrada y el empuje del
// detalle son CSS (estilos.css: .entra, .empuja, .asienta, .aparece); acá se ponen y se sacan sus
// clases, y con anime.js v4 se mueven la lente, el contador, el golpe del botón y las salidas. Solo
// transform y opacity. Con movimiento reducido (hayMovimiento, como el widget) todo queda en su
// estado final al instante.

import { animate, cubicBezier, utils } from '../widget/src/vendor/animejs/anime.esm.min.js'
import { hayMovimiento } from '../widget/src/tableroMotion.js'
import { crearLente } from './lente.js'

const EASE = cubicBezier(0.16, 1, 0.3, 1)
const REBOTE = cubicBezier(0.34, 1.56, 0.64, 1)
/** Tope de escalones (11.1): lo que sigue entra con el octavo. */
const TOPE = 8
const ESCALON_MS = 50
const PANTALLA_MS = 520
const EMPUJA_MS = 420
const VUELVE_MS = 240
const LENTE_MS = 380
const SALE_MS = 140
const POP_MS = 400
const GOLPE_MS = 1100
const MARCA_MS = 320

const listo = () => Promise.resolve()

/**
 * La escalera (11.2 y 11.3): los bloques `.rv` de `raiz` entran uno cada 50 ms, hasta 8. `clase`:
 * 'entra' (sube 12 px) o 'empuja' (desde la derecha 28 px, el detalle). `base`: retraso inicial.
 */
export function escalera(raiz, { clase = 'entra', base = 0 } = {}) {
  if (!raiz || !hayMovimiento()) return
  const bloques = [...raiz.querySelectorAll('.rv')].filter(b => !b.closest('[hidden]'))
  bloques.forEach((b, i) => {
    b.style.setProperty('--i', Math.min(i, TOPE - 1))
    b.style.setProperty('--base', `${base}ms`)
    b.classList.remove('entra', 'empuja')
    void b.offsetWidth
    b.classList.add(clase)
  })
  const dura = clase === 'empuja' ? EMPUJA_MS : PANTALLA_MS
  setTimeout(() => bloques.forEach(b => b.classList.remove(clase)), base + TOPE * ESCALON_MS + dura + 60)
}

/** La barra y el botón se asientan al abrir la app (11.2, a los 300 ms). */
export function asentarBarra(...piezas) {
  if (!hayMovimiento()) return
  for (const p of piezas) p.classList.add('asienta')
  setTimeout(() => piezas.forEach(p => p.classList.remove('asienta')), 1000)
}

/** Pone la lente sobre `tab` (10.3 y 11.3). `animado`: se desliza y se estira a mitad de camino. */
export function moverLente(lente, tab, { animado, desde }) {
  const x = tab.offsetLeft
  lente.style.width = `${tab.offsetWidth}px`
  if (!animado || !hayMovimiento() || desde === x) {
    utils.set(lente, { translateX: x, scaleX: 1 })
    return
  }
  animate(lente, {
    translateX: { from: desde, to: x, duration: LENTE_MS, ease: EASE },
    scaleX: [{ to: 1.12, duration: LENTE_MS / 2, ease: 'outQuad' }, { to: 1, duration: LENTE_MS / 2, ease: 'inOutQuad' }],
  })
}

/**
 * La visibilidad de la lente (lente.js) con anime.js: la gota del arranque (11.2, a los 620 ms) y el
 * apagado con Consultas elegida (11.3, punto 5). Cada cambio cancela la gota u otro fundido en curso,
 * así una animación con espera nunca vuelve a encender la lente debajo de Consultas.
 */
export function lenteDe(el) {
  return crearLente(el, {
    animar: (t, p) => animate(t, { ...p, ease: Array.isArray(p.ease) ? cubicBezier(...p.ease) : p.ease }),
    fijar: (t, p) => utils.set(t, p),
    cancelar: (t, propiedad) => utils.remove(t, undefined, propiedad),
    conMovimiento: hayMovimiento,
  })
}

/** El contador (11.5): aparece desde escala 0, o late 1 → 1.25 → 1 cuando sube. */
export function contador(badge, como, retraso = 0) {
  if (!hayMovimiento()) return
  if (como === 'aparece') {
    utils.set(badge, { scale: 0 })
    animate(badge, { scale: [0, 1], duration: POP_MS, delay: retraso, ease: REBOTE })
  } else {
    animate(badge, { scale: [{ to: 1.25, duration: POP_MS / 2, ease: 'outQuad' }, { to: 1, duration: POP_MS / 2, ease: REBOTE }] })
  }
}

/** El botón golpea una vez (11.5): un anillo ámbar sale del borde y se apaga. */
export function golpe(anillo) {
  if (!hayMovimiento()) return
  animate(anillo, { scale: [1, 1.18], opacity: [0.8, 0], duration: GOLPE_MS, ease: EASE })
}

/** La pantalla que se va al cambiar de pestaña (140 ms de opacidad). */
export function sale(el) {
  if (!hayMovimiento()) return listo()
  return animate(el, { opacity: [1, 0], duration: SALE_MS, ease: 'linear' }).then(() => utils.set(el, { opacity: 1 }))
}

/** Volver a una pestaña ya vista: solo opacidad, 140 ms, sin escalera (11.3, punto 3). */
export function fundir(el) {
  if (!hayMovimiento()) return
  animate(el, { opacity: [0, 1], duration: SALE_MS, ease: 'linear' })
}

/** El detalle sale hacia la derecha al volver (11.4). */
export function volver(capa) {
  if (!hayMovimiento()) return listo()
  return animate(capa, { translateX: [0, 28], opacity: [1, 0], duration: VUELVE_MS, ease: EASE })
    .then(() => utils.set(capa, { translateX: 0, opacity: 1 }))
}

/** Una fila que llega con una lectura nueva (11.6): opacidad y 8 px en 300 ms. */
export function aparece(el) {
  if (!hayMovimiento()) return
  el.classList.add('aparece')
  setTimeout(() => el.classList.remove('aparece'), 400)
}

/** Una opción recién elegida para responder (S8): su marca late una vez, de .6 a 1 con rebote. */
export function marca(fila) {
  const m = fila?.querySelector('.resp-m')
  if (!m || !hayMovimiento()) return
  animate(m, { scale: [0.6, 1], duration: MARCA_MS, ease: REBOTE })
}

/** Una fila que se va (11.6): opacidad en 140 ms, y afuera. */
export function seVa(el) {
  if (!hayMovimiento()) { el.remove(); return }
  animate(el, { opacity: 0, duration: SALE_MS, ease: 'linear' }).then(() => el.remove())
}
