// La visibilidad de la lente de la barra (docs/diseno/avis-celular-ux.md 10.3, 11.2 y 11.3): un solo
// dueño de su opacidad y su escala. Con Consultas elegida no hay lente; la gota del arranque (620 ms
// de espera) no puede volver a encenderla: cada cambio cancela lo que estaba en curso sobre esas dos
// propiedades antes de animar. Las operaciones llegan de afuera (movimiento.js las da con anime.js;
// los tests, falsas): `animar(el, props)`, `fijar(el, props)`, `cancelar(el, propiedad)` y
// `conMovimiento()`.

const SALE_MS = 140
const GOTA_MS = 450
const GOTA_ESPERA_MS = 620
const REBOTE = [0.34, 1.56, 0.64, 1]

export function crearLente(el, { animar, fijar, cancelar, conMovimiento }) {
  let visible = true
  const soltar = () => { cancelar(el, 'opacity'); cancelar(el, 'scale') }
  return {
    get visible() { return visible },
    /** Enciende o apaga la lente (Consultas la apaga). Corta la gota si estaba en curso. */
    mostrar(v) {
      visible = v
      soltar()
      fijar(el, { scale: 1 })
      if (!conMovimiento()) { fijar(el, { opacity: v ? 1 : 0 }); return }
      animar(el, { opacity: v ? 1 : 0, duration: SALE_MS, ease: 'linear' })
    },
    /** La gota del arranque (11.2): solo si la lente se tiene que ver y hay movimiento. */
    gota() {
      if (!visible || !conMovimiento()) return
      soltar()
      fijar(el, { scale: 0.5, opacity: 0 })
      animar(el, { scale: [0.5, 1], opacity: [0, 1], duration: GOTA_MS, delay: GOTA_ESPERA_MS, ease: REBOTE })
    },
  }
}
