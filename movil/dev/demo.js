// Modo demostración del celular (solo desarrollo y Playwright): una fuente falsa con la misma forma
// que github.js y tokens en memoria (nunca toca localStorage). La app lo carga solo con `?demo` en la
// URL; sin eso no hay datos falsos. Proyectos y personas inventados, sin nombres de clientes.
//
//   ?demo               tus sesiones (una pregunta doble que se responde desde acá, un equipo trabajando, una
//                       que pregunta y no toma respuestas del celular, una fuera de un repo) y un compañero con
//                       dos sesiones (una con su propia pregunta: no cuenta en Consultas)
//   ?demo=vacio         sin sesiones propias y el compañero sin sesiones
//   ?demo=solo          nadie más en la presencia
//   ?demo=cargando      la primera lectura no termina nunca (a los 8 s, «GitHub tarda en contestar.»)
//   ?demo=error         la primera lectura falla: sin datos anteriores
//   ?demo=sinred        la primera lectura sale bien y las siguientes fallan (sin conexión)
//   ?demo=limite        la primera sale bien y después GitHub pide esperar 25 min
//   ?demo=token         la primera sale bien y después el token vence (401)
//   ?demo=llega         a la segunda lectura llega una pregunta nueva en tienda-demo
//   ?demo=configurar    sin tokens: la pantalla de la primera vez. Solo pasa un token que empiece con
//                       github_pat_ (ghp_… da el error de token clásico). Con «malo» da 401, con «ajeno»
//                       no ve oficina-datos, con «sinred» falla la red; otro, entra
//   &horas              arranca con el token personal guardado (horas y responder, S8). Sin él, la tarjeta
//                       que se responde desde acá pide el token
//   &responde=401|403|404|sinred   enviar una respuesta da ese error; =nunca: se envía pero la PC no la toma
//                       (con &sintomar=8000, «Tu PC todavía no la tomó» a los 8 s en vez de 90). Si no, la
//                       pregunta sale de la presencia unos 4 s después de enviarla. Nunca sale a la red.
//   &mascota=nimbo      tu PC publicó esa mascota (S9, `config` del comentario); &mascotaCompanero=ascua, la
//                       del compañero; &nombre=Pancho&usuario=Nico, los nombres de tu PC. Sin ellas, sin
//                       configuración: el Avi de siempre
//   &cada=4000          lee cada 4 s en vez de 30 (para no esperar en Playwright)
// Desde la consola: window.__avis.leer() fuerza una lectura.

const YO = { login: 'ana-demo', nombre: 'Ana Pereyra' }
const COMPANERO = { login: 'bruno-demo', nombre: 'Bruno Sosa' }

const hace = min => new Date(Date.now() - min * 60000).toISOString()
const cuerpo = d => `<!-- oficina:presencia -->\n\`\`\`json\n${JSON.stringify(d, null, 2)}\n\`\`\``
const op = (etiqueta, descripcion = '') => ({ etiqueta, descripcion })

function preguntaPrecios() {
  return {
    id: 'demo-q-precios', agente: null, desde: hace(2),
    items: [
      { pregunta: '¿Dónde mostramos el precio mayorista en la ficha?', multiple: false, opciones: [op('Debajo del precio de lista (Recomendada)', 'Se ve junto al otro'), op('Solo con sesión iniciada'), op('En una pestaña aparte')] },
      { pregunta: '¿Qué sumamos a la ficha mayorista?', multiple: true, opciones: [op('Precio por bulto'), op('Stock disponible'), op('Costo de envío')] },
    ],
  }
}

/** Una pregunta de una sesión que no toma respuestas del celular: su tarjeta es la de solo lectura. */
const preguntaNotas = () => ({ id: 'demo-q-notas', agente: null, desde: hace(6), items: [{ pregunta: '¿Borro la rama vieja de notas?', multiple: false, opciones: [op('Sí, ya está mergeada'), op('No, la dejo')] }] })

function mias(variante, lectura, tomada = () => false) {
  if (variante === 'vacio') return []
  const conPregunta = (variante !== 'llega' || lectura > 1) && !tomada('demo-q-precios')
  return [
    {
      sesion: 'demo-tienda', repo: 'demo/tienda-demo', rama: 'feat/48-precios', tarea: 48, inicio: hace(12), actualizado: hace(0),
      actividad: conPregunta ? 'esperándote' : 'editando precios.ts', ultimoTurno: hace(2), enTurno: !conPregunta,
      remoto: 'session_01DemoTienda48', respondeCelular: true,
      ...(conPregunta ? { preguntas: [preguntaPrecios()] } : {}),
    },
    {
      sesion: 'demo-oficina', repo: 'demo/oficina', rama: 'feat/71-avis-celular', tarea: 71, inicio: hace(110), actualizado: hace(0),
      actividad: 'lanzando Delfina', ultimoTurno: hace(1), enTurno: true,
      agentes: [
        { id: 'ag-delfina', nombre: 'Delfina', tarea: 'bocetos del celular', desde: hace(4), estado: 'trabajando', tipo: 'general-purpose' },
        { id: 'ag-ramiro', nombre: 'Ramiro', tarea: 'mapear widget/src', desde: hace(2), estado: 'trabajando', tipo: 'Explore' },
        { id: 'ag-lucas', nombre: 'Lucas', tarea: 'tests de horas', desde: hace(30), hasta: hace(3), estado: 'listo', tipo: 'general-purpose' },
      ],
      procesos: [{ id: 'bg-1', descripcion: 'npm run dev', desde: hace(38) }],
    },
    { sesion: 'demo-notas', repo: 'demo/notas-api', rama: 'main', tarea: null, inicio: hace(180), actualizado: hace(0), actividad: 'esperándote', ultimoTurno: hace(40), enTurno: false, preguntas: [preguntaNotas()] },
    { sesion: 'demo-suelta', repo: null, rama: null, tarea: null, inicio: hace(25), actualizado: hace(0), actividad: 'editando notas.md', ultimoTurno: hace(0), enTurno: true },
  ]
}

function delCompanero(variante) {
  if (variante === 'vacio') return []
  return [
    { sesion: 'demo-landing', repo: 'demo/landing-estudio', rama: 'feat/12-hero', tarea: 12, inicio: hace(52), actualizado: hace(0), actividad: 'editando hero.astro', ultimoTurno: hace(0), enTurno: true },
    {
      sesion: 'demo-landing-2', repo: 'demo/landing-estudio', rama: 'feat/14-formulario', tarea: 14, inicio: hace(20), actualizado: hace(1), actividad: 'esperándote', ultimoTurno: hace(3),
      preguntas: [{ id: 'demo-q-bruno', agente: null, desde: hace(3), items: [{ pregunta: '¿El formulario manda a la planilla?', multiple: false, opciones: [op('Sí'), op('No')] }] }],
    },
  ]
}

/** El cuerpo de la API de comentarios para la lectura número `lectura`. */
function comentarios(variante, lectura, tomada, mascotas = {}) {
  const uno = (u, sesiones, config) => ({
    user: { login: u.login },
    body: cuerpo({ v: 2, usuario: u.login, nombre: u.nombre, ausente: false, actualizado: hace(0), ...(config ? { config } : {}), sesiones: sesiones.map(s => ({ ...s, usuario: u.login, nombre: u.nombre })) }),
  })
  const lista = [uno(YO, mias(variante, lectura, tomada), mascotas.mia)]
  if (variante !== 'solo') lista.push(uno(COMPANERO, delCompanero(variante), mascotas.companero))
  return lista
}

const cabeceras = obj => new Map(Object.entries(obj))
const respuesta = (status, datos = null, extra = {}) => ({ status, cabeceras: cabeceras(extra.cabeceras ?? {}), datos, etag: extra.etag ?? null })
const sinRed = () => ({ status: null, cabeceras: null, datos: null, etag: null })
const nunca = () => new Promise(() => {})
const espera = ms => new Promise(r => setTimeout(r, ms))

/** El resultado falso de probar un token (Configurar y Ajustes). */
function probar(token) {
  if (/sinred/i.test(token)) return 'sinred'
  if (/malo/i.test(token)) return 'malo'
  if (/ajeno/i.test(token)) return 'ajeno'
  return 'ok'
}

/**
 * La demostración: `{ fuente, tokens, cada }`. `params`: los de la URL. La fuente responde como
 * github.js (con ETag: si nada cambió, 304).
 */
export function crearDemo(params) {
  const variante = params.get('demo') || 'normal'
  const responde = params.get('responde')
  // La configuración que publicó cada PC (S9): solo las claves que vienen en la URL
  const config = (mascota, nombreMascota, nombreUsuario) => {
    const c = Object.fromEntries(Object.entries({ mascota, nombreMascota, nombreUsuario }).filter(([, v]) => v))
    return Object.keys(c).length ? c : null
  }
  const mascotas = { mia: config(params.get('mascota'), params.get('nombre'), params.get('usuario')), companero: config(params.get('mascotaCompanero')) }
  let lectura = 0
  // Las respuestas enviadas: id de la pregunta → cuándo la «toma la PC» (sale de la presencia)
  const tomadas = new Map()
  const tomada = id => tomadas.has(id) && Date.now() >= tomadas.get(id)
  const fuente = {
    async leerYo(token) {
      await espera(250)
      const r = probar(token)
      if (r === 'sinred') return sinRed()
      if (r === 'malo') return respuesta(401)
      return respuesta(200, { login: YO.login })
    },
    async leerComentarios(token, etag) {
      lectura += 1
      if (variante === 'cargando') return nunca()
      await espera(lectura === 1 ? 700 : 250)
      const r = probar(token)
      if (r === 'sinred') return sinRed()
      if (r === 'malo') return respuesta(401)
      if (r === 'ajeno') return respuesta(404)
      if (variante === 'error' && lectura === 1) return sinRed()
      if (lectura > 1 && variante === 'sinred') return sinRed()
      if (lectura > 1 && variante === 'limite') {
        const reinicio = Math.floor((Date.now() + 25 * 60000) / 1000)
        return respuesta(403, null, { cabeceras: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(reinicio) } })
      }
      if (lectura > 1 && variante === 'token') return respuesta(401)
      const version = variante === 'llega' && lectura > 1 ? 2 : 1
      const nueva = `W/"demo-${variante}-${version}-${[...tomadas.keys()].filter(tomada).length}"`
      if (etag === nueva) return respuesta(304, null, { etag: nueva })
      return respuesta(200, comentarios(variante, lectura, tomada, mascotas), { etag: nueva })
    },
    /** El buzón falso (S8): nunca sale a la red; anota la pregunta y la «toma la PC» a los 4 s. */
    async responder(token, login, cuerpo) {
      await espera(700)
      if (responde === 'sinred') return sinRed()
      if (['401', '403', '404'].includes(responde)) return respuesta(Number(responde))
      let datos = null
      try { datos = JSON.parse(cuerpo.split('```json\n')[1].slice(0, -4)) } catch { return respuesta(422) }
      console.info('[demo] respuesta enviada', datos)
      tomadas.set(datos.pregunta, responde === 'nunca' ? Infinity : Date.now() + 4000)
      return respuesta(201)
    },
  }
  const memoria = new Map()
  if (variante !== 'configurar') memoria.set('equipo', 'github_pat_demo0000000000demo1234')
  if (params.has('horas')) memoria.set('horas', 'github_pat_demo0000000000horas5678')
  const tokens = {
    leer: tipo => memoria.get(tipo) ?? null,
    guardar: (tipo, valor) => {
      const limpio = String(valor ?? '').trim()
      if (limpio) memoria.set(tipo, limpio)
      else memoria.delete(tipo)
      return true
    },
    olvidar: () => memoria.clear(),
  }
  return { fuente, tokens, cada: Number(params.get('cada')) || null, sinTomar: Number(params.get('sintomar')) || null }
}
