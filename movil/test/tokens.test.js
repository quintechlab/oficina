import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crearTokens, ultimos4, pareceClasico } from '../tokens.js'

/** Un almacén como localStorage, en memoria. */
function almacen() {
  const m = new Map()
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }
}

test('guardar, leer y olvidar los dos tokens', () => {
  const a = almacen()
  const t = crearTokens(a)
  assert.equal(t.leer('equipo'), null)
  assert.equal(t.guardar('equipo', '  github_pat_equipo1234  '), true)
  assert.equal(t.guardar('horas', 'github_pat_horas5678'), true)
  assert.equal(t.leer('equipo'), 'github_pat_equipo1234')
  assert.equal(t.leer('horas'), 'github_pat_horas5678')
  t.olvidar()
  assert.equal(t.leer('equipo'), null)
  assert.equal(t.leer('horas'), null)
  assert.equal(a.m.size, 0)
})

test('un tipo desconocido no se guarda ni se lee; vacío borra', () => {
  const a = almacen()
  const t = crearTokens(a)
  assert.equal(t.guardar('otro', 'x'), false)
  assert.equal(t.leer('otro'), null)
  t.guardar('equipo', 'github_pat_x')
  assert.equal(t.guardar('equipo', '   '), true)
  assert.equal(t.leer('equipo'), null)
})

test('si el almacén falla (Safari privado), no se cae', () => {
  const roto = { getItem() { throw new Error('no') }, setItem() { throw new Error('no') }, removeItem() { throw new Error('no') } }
  const t = crearTokens(roto)
  assert.equal(t.leer('equipo'), null)
  assert.equal(t.guardar('equipo', 'github_pat_x'), false)
  assert.doesNotThrow(() => t.olvidar())
  const nada = crearTokens(undefined)
  assert.equal(nada.leer('equipo'), null)
})

test('ultimos4 y pareceClasico', () => {
  assert.equal(ultimos4('github_pat_abcd1234'), '1234')
  assert.equal(pareceClasico('ghp_abc'), true)
  assert.equal(pareceClasico('github_pat_abc'), false)
  assert.equal(pareceClasico(''), false)
})
