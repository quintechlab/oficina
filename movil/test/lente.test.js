// La lente de la barra (docs/diseno/avis-celular-ux.md 10.3 y 11.3): con Consultas elegida no hay
// lente en ninguna pestaña, venga de donde venga (arranque con su gota, Sesiones, Equipo, Horas,
// atrás y adelante, movimiento reducido). El controlador recibe las operaciones de animación de
// afuera; acá se cambian por unas falsas que llevan el estado final de cada propiedad.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crearLente } from '../lente.js'

/** Animaciones falsas: `animar` deja tweens pendientes por propiedad; `correr()` los termina en orden. */
function falso({ movimiento = true } = {}) {
  const estilo = { opacity: 1, scale: 1 }
  let pendientes = []
  const ops = {
    conMovimiento: () => movimiento,
    fijar: (_el, props) => Object.assign(estilo, props),
    animar: (_el, props) => {
      for (const [prop, v] of Object.entries(props)) {
        if (!(prop in estilo)) continue
        pendientes.push({ prop, hasta: Array.isArray(v) ? v.at(-1) : v })
      }
    },
    cancelar: (_el, prop) => { pendientes = pendientes.filter(p => p.prop !== prop) },
  }
  const correr = () => { for (const p of pendientes) estilo[p.prop] = p.hasta; pendientes = [] }
  return { ops, estilo, correr }
}

test('crearLente: la gota del arranque no vuelve a encender la lente si Consultas se eligió antes de que termine', () => {
  const f = falso()
  const lente = crearLente({}, f.ops)
  lente.mostrar(true)
  lente.gota()
  lente.mostrar(false)
  f.correr()
  assert.equal(f.estilo.opacity, 0)
  assert.equal(f.estilo.scale, 1)
})

test('crearLente: con Consultas ya elegida al arrancar, la gota no se dibuja', () => {
  const f = falso()
  const lente = crearLente({}, f.ops)
  lente.mostrar(false)
  lente.gota()
  f.correr()
  assert.equal(f.estilo.opacity, 0)
})

test('crearLente: elegir otra pestaña después de Consultas la vuelve a encender, sin gota a medias', () => {
  const f = falso()
  const lente = crearLente({}, f.ops)
  lente.mostrar(true)
  lente.gota()
  lente.mostrar(false)
  lente.mostrar(true)
  f.correr()
  assert.equal(f.estilo.opacity, 1)
  assert.equal(f.estilo.scale, 1)
  lente.mostrar(false)
  f.correr()
  assert.equal(f.estilo.opacity, 0)
})

test('crearLente: con movimiento reducido el cambio es al instante y la gota no existe', () => {
  const f = falso({ movimiento: false })
  const lente = crearLente({}, f.ops)
  lente.mostrar(true)
  lente.gota()
  assert.equal(f.estilo.opacity, 1)
  lente.mostrar(false)
  assert.equal(f.estilo.opacity, 0)
  assert.equal(f.estilo.scale, 1)
})

test('crearLente: la gota sin nada más termina con la lente entera y visible (lo de antes)', () => {
  const f = falso()
  const lente = crearLente({}, f.ops)
  lente.mostrar(true)
  lente.gota()
  f.correr()
  assert.equal(f.estilo.opacity, 1)
  assert.equal(f.estilo.scale, 1)
})
