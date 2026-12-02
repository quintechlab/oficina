// github.js es el único que habla con GitHub: rutas fijas, el token solo en Authorization, sin
// cookies ni referer. Se prueba con un fetch falso que anota cada pedido.
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { crearFuenteGithub } from '../github.js'

const TOKEN = 'github_pat_11ABCDEFG_secreto'
let pedidos
let original
const respuestaFalsa = (status, datos = null) => ({ status, headers: new Map([['etag', 'W/"1"']]), json: async () => datos })

beforeEach(() => {
  pedidos = []
  original = globalThis.fetch
  globalThis.fetch = async (url, opciones) => { pedidos.push({ url, opciones }); return respuestaFalsa(pedidos.at(-1).opciones.method === 'POST' ? 201 : 200, []) }
})
afterEach(() => { globalThis.fetch = original })

test('responder: un POST al Issue #1 de <login>/avis-privado, con el cuerpo y el token solo en Authorization', async () => {
  const cuerpo = '<!-- avis:respuesta -->\n```json\n{}\n```'
  const r = await crearFuenteGithub().responder(TOKEN, 'nicoequintana', cuerpo)
  assert.equal(r.status, 201)
  assert.equal(pedidos.length, 1)
  const { url, opciones } = pedidos[0]
  assert.equal(url, 'https://api.github.com/repos/nicoequintana/avis-privado/issues/1/comments')
  assert.equal(opciones.method, 'POST')
  assert.equal(opciones.credentials, 'omit')
  assert.equal(opciones.referrerPolicy, 'no-referrer')
  assert.equal(opciones.cache, 'no-store')
  assert.equal(opciones.headers.Authorization, `Bearer ${TOKEN}`)
  assert.equal(opciones.headers['Content-Type'], 'application/json')
  assert.deepEqual(JSON.parse(opciones.body), { body: cuerpo })
  assert.ok(!url.includes(TOKEN) && !opciones.body.includes(TOKEN), 'el token no viaja en la URL ni en el cuerpo')
})

test('responder: con un login que no es de GitHub no sale ningún pedido', async () => {
  for (const login of ['../quintechlab/oficina', 'a/b', '', null, 'x?y=1']) {
    const r = await crearFuenteGithub().responder(TOKEN, login, 'x')
    assert.equal(r.status, 0)
  }
  assert.equal(pedidos.length, 0)
})

test('responder: sin red, status null', async () => {
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch') }
  assert.equal((await crearFuenteGithub().responder(TOKEN, 'nicoequintana', 'x')).status, null)
})

test('las lecturas de siempre no cambian: /user y los comentarios de oficina-datos, con GET', async () => {
  const f = crearFuenteGithub()
  await f.leerYo(TOKEN)
  await f.leerComentarios(TOKEN, 'W/"0"')
  assert.deepEqual(pedidos.map(p => p.url), ['https://api.github.com/user', 'https://api.github.com/repos/quintechlab/oficina-datos/issues/1/comments?per_page=100'])
  for (const { opciones } of pedidos) {
    assert.equal(opciones.method ?? 'GET', 'GET')
    assert.equal(opciones.credentials, 'omit')
    assert.equal(opciones.referrerPolicy, 'no-referrer')
    assert.equal(opciones.headers.Authorization, `Bearer ${TOKEN}`)
  }
  assert.equal(pedidos[1].opciones.headers['If-None-Match'], 'W/"0"')
})
