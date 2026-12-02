import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crearTokens, ultimos4, errorFormato, ERROR_CLASICO, ERROR_NO_TOKEN } from '../tokens.js'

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

test('ultimos4', () => {
  assert.equal(ultimos4('github_pat_abcd1234'), '1234')
})

// Un token clásico con permiso repo da escritura en todos los repos si se filtra de localStorage:
// solo se acepta uno fine-grained (empieza con github_pat_).
test('errorFormato: solo pasa un token fine-grained; un clásico o cualquier otra cosa da su error', () => {
  assert.equal(errorFormato('github_pat_11ABCDEFG0123456789_abcdef'), null)
  assert.equal(errorFormato('  github_pat_abc  '), null)
  // Vale para los dos campos: el token personal también escribe (Issues), así que no dice «solo lectura»
  assert.equal(ERROR_CLASICO, 'Este es un token clásico. Creá uno fine-grained (empieza con github_pat_) con los permisos de la ayuda.')
  assert.equal(errorFormato('ghp_0123456789abcdefABCDEF0123456789abcd'), ERROR_CLASICO)
  assert.equal(errorFormato('gho_abc'), ERROR_CLASICO)
  assert.equal(errorFormato('0123456789abcdef0123456789abcdef01234567'), ERROR_CLASICO)
  assert.equal(errorFormato('hola'), ERROR_NO_TOKEN)
  assert.equal(errorFormato('Github_Pat_abc'), ERROR_NO_TOKEN)
  assert.match(ERROR_NO_TOKEN, /github_pat_/)
})

test('guardar no guarda un token que no sea fine-grained, y deja el anterior', () => {
  const a = almacen()
  const t = crearTokens(a)
  t.guardar('equipo', 'github_pat_bueno1234')
  assert.equal(t.guardar('equipo', 'ghp_clasico1234'), false)
  assert.equal(t.guardar('horas', 'hola'), false)
  assert.equal(t.leer('equipo'), 'github_pat_bueno1234')
  assert.equal(t.leer('horas'), null)
  assert.deepEqual([...a.m.values()], ['github_pat_bueno1234'])
})

test('leer no devuelve un token guardado antes que no sea fine-grained: la app vuelve a pedir uno', () => {
  const datos = new Map([['avis.movil.token.equipo', 'ghp_' + 'a'.repeat(36)], ['avis.movil.token.horas', 'github_pat_11ABCD_9999']])
  const almacen = { getItem: k => datos.get(k) ?? null, setItem: (k, v) => datos.set(k, v), removeItem: k => datos.delete(k) }
  const t = crearTokens(almacen)
  assert.equal(t.leer('equipo'), null)
  assert.equal(t.leer('horas'), 'github_pat_11ABCD_9999')
})
