// Avis en el celular (docs/diseno/avis-celular-ux.md, opción 2): la app. Lee la presencia de GitHub
// cada 30 s con la app a la vista, arma cada pantalla con vistas.js y la navegación con #/… (3).
// Muestra; el único canal hacia la PC es responder las preguntas de tus sesiones (S8): un comentario en
// el buzón de avis-privado, que manda solo el botón «Enviar». Con `?demo` usa dev/demo.js (datos
// falsos, tokens en memoria); sin eso, github.js y tokens.js.

import { defsAvis, avi, claudeDe } from '../widget/src/avis.js'
import { hayMovimiento } from '../widget/src/tableroMotion.js'
import * as P from './presencia.js'
import * as L from './lectura.js'
import * as V from './vistas.js'
import * as M from './movimiento.js'
import * as R from './respuesta.js'
import { crearTokens, ultimos4, errorFormato } from './tokens.js'
import { crearFuenteGithub } from './github.js'

const params = new URLSearchParams(location.search)
const DEMO = params.has('demo')
/** Más de 5 min en segundo plano: al volver, si hay preguntas, abre en Consultas (3). */
const LEJOS_MS = 5 * 60000
const TARDA_MS = 8000
const TIC_MS = 5000
const CONFIRMA_MS = 3000
/** Con una respuesta enviada y esperando a la PC, se lee cada 10 s (el mod mira el buzón cada 10 s). */
const ESPERA_ENVIO_MS = 10000
const CLAVE_PESTANA = 'avis.movil.pestana'
const TITULOS = { sesiones: 'Tus sesiones', equipo: 'Equipo', horas: 'Horas', consultas: 'Consultas' }
const PESTANAS = Object.keys(TITULOS)

const $ = (sel, raiz = document) => raiz.querySelector(sel)
const el = {
  app: $('#app'), encima: $('#encima'), encimaP: $('#encima .pantalla'), conf: $('#configurar'), confP: $('#configurar .pantalla'),
  barra: $('.barra'), pildora: $('.pildora'), lente: $('.lente'), boton: $('.lente-btn'), cara: $('.lente-btn .cara'),
  golpe: $('.lente-btn .golpe'), badge: $('.lente-btn .badge'), anuncio: $('#anuncio'),
  sec: Object.fromEntries(PESTANAS.map(p => [p, $(`#p-${p}`)])),
}
/** La opacidad y la escala de la lente tienen un solo dueño (lente.js): Consultas la apaga siempre. */
const lente = M.lenteDe(el.lente)

const st = {
  fuente: null, tokens: null, cada: null,
  // La presencia: quién sos, los comentarios crudos y cómo salió la última lectura
  yo: null, etag: null, comentarios: null, ultimaBuena: 0, fallo: null, tokenInvalido: false, intentada: false, tarda: false,
  leyendo: false, timer: null, oculta: 0, deLejos: true, enlaceDirecto: false,
  // La navegación
  pestana: null, marcada: null, encima: null, origenFoco: null, scroll: {}, visitadas: new Set(), turno: 0, lenteX: null,
  editando: null, probando: false, confirma: null,
  // Responder (S8): cada llamada por id de pregunta (respuesta.js) y el dueño del token personal
  respuestas: {}, personal: null, sinTomar: null,
  // Lo último dibujado
  consultasVistas: null, botonAnimo: null, botonCuenta: null, horas: null,
}

// ------------------------------------------------------------------ arranque

async function iniciar() {
  document.body.insertAdjacentHTML('afterbegin', defsAvis())
  if (DEMO) {
    const { crearDemo } = await import('./dev/demo.js')
    const d = crearDemo(params)
    Object.assign(st, { fuente: d.fuente, tokens: d.tokens, cada: d.cada, sinTomar: d.sinTomar })
    window.__avis = { leer }
  } else {
    Object.assign(st, { fuente: crearFuenteGithub(), tokens: crearTokens() })
  }
  document.addEventListener('click', alClic)
  document.addEventListener('input', alEscribir)
  document.addEventListener('change', alElegir)
  document.addEventListener('keydown', alTecla)
  document.addEventListener('submit', alEnviar)
  addEventListener('popstate', alCambiarHistorial)
  document.addEventListener('visibilitychange', alCambiarVisibilidad)
  addEventListener('online', () => leer())
  new ResizeObserver(() => colocarLente(false)).observe(el.pildora)
  setInterval(tic, TIC_MS)
  for (const p of PESTANAS) armarSeccion(p)
  if (!st.tokens.leer('equipo')) mostrarConfigurar()
  else abrirApp({ conDatos: false })
}

/** Cada pestaña de presencia: cabecera fija, aviso de error y cuerpo. Horas se arma aparte. */
function armarSeccion(p) {
  if (p === 'horas') return
  el.sec[p].innerHTML = `<div class="cab">${V.cabecera(TITULOS[p], { ajustes: p === 'sesiones', saludo: p === 'sesiones' })}</div><div class="aviso"></div><div class="contenido"></div>`
}

function ultimaPestana() {
  if (DEMO) return 'sesiones'
  try { const p = localStorage.getItem(CLAVE_PESTANA); return PESTANAS.includes(p) ? p : 'sesiones' } catch { return 'sesiones' }
}
function guardarPestana(p) {
  if (DEMO) return
  try { localStorage.setItem(CLAVE_PESTANA, p) } catch { /* sin almacén, no recuerda */ }
}

/** Abre la app con la barra (11.2). `conDatos`: viene de Configurar con la primera lectura hecha. */
function abrirApp({ conDatos }) {
  el.conf.hidden = true
  el.app.hidden = false
  el.barra.hidden = false
  const ruta = L.leerRuta(location.hash)
  st.enlaceDirecto = !!ruta && ruta.pantalla !== 'configurar' && !conDatos
  // Recién configurada, la app pasa a Tus sesiones (7.2, punto 9): no salta sola a Consultas
  if (conDatos) st.deLejos = false
  const pestana = st.enlaceDirecto ? ruta.pestana : (conDatos ? 'sesiones' : ultimaPestana())
  history.replaceState(null, '', st.enlaceDirecto ? location.hash : `#/${pestana}`)
  pintar()
  mostrarPestana(pestana, { base: 100 })
  if (st.enlaceDirecto && (ruta.pantalla === 'detalle' || ruta.pantalla === 'ajustes')) abrirEncima(ruta, { animado: false })
  M.asentarBarra(el.pildora, el.boton)
  lente.gota()
  if (conDatos) programar({ tipo: 'ok' })
  else leer()
}

// ------------------------------------------------------------------ lecturas

/** Lee la presencia: quién sos (una vez por token) y los comentarios, con If-None-Match. */
async function leer() {
  const token = st.tokens.leer('equipo')
  if (st.leyendo || !token) return
  if (st.fallo?.tipo === 'limite' && Date.now() < st.fallo.hasta) { programar(st.fallo); return }
  clearTimeout(st.timer)
  st.leyendo = true
  const reloj = !st.comentarios ? setTimeout(() => { st.tarda = true; mostrarTarda() }, TARDA_MS) : null
  let r = null
  try {
    if (!st.yo) {
      const u = await st.fuente.leerYo(token)
      r = L.clasificar(u.status, u.cabeceras, Date.now())
      if (r.tipo === 'ok') {
        st.yo = typeof u.datos?.login === 'string' ? u.datos.login : null
        if (!st.yo) r = { tipo: 'error' }
      }
    }
    if (!r || r.tipo === 'ok') {
      const c = await st.fuente.leerComentarios(token, st.comentarios ? st.etag : null)
      r = L.clasificar(c.status, c.cabeceras, Date.now())
      if (r.tipo === 'ok') { st.comentarios = P.comentariosDeApi(c.datos); st.etag = c.etag }
    }
  } finally {
    st.leyendo = false
    clearTimeout(reloj)
  }
  // Si el token cambió o se olvidó mientras tanto, esta lectura ya no vale
  if (token !== st.tokens.leer('equipo')) return
  aplicarLectura(r)
  programar(r)
}

function aplicarLectura(r) {
  st.intentada = true
  if (r.tipo === 'ok' || r.tipo === 'sinCambios') Object.assign(st, { ultimaBuena: Date.now(), fallo: null, tokenInvalido: false, tarda: false })
  else if (r.tipo === 'tokenInvalido') Object.assign(st, { tokenInvalido: true, fallo: null })
  else st.fallo = r
  pintar()
  if (hayDatos() && st.deLejos) {
    const cuenta = P.consultas(presencia().mias, Date.now()).length
    if (L.abrirEnConsultas({ deLejos: st.deLejos, enlaceDirecto: st.enlaceDirecto, cuenta })) irAPestana('consultas')
    st.deLejos = false
    st.enlaceDirecto = false
  }
}

function programar(r) {
  clearTimeout(st.timer)
  if (document.visibilityState !== 'visible' || !st.tokens.leer('equipo')) return
  const cada = st.cada ?? L.CADA_MS
  const ms = r.tipo === 'limite' ? L.proximaLectura(r, Date.now()) : (hayEnvioEsperando() ? Math.min(cada, ESPERA_ENVIO_MS) : cada)
  st.timer = setTimeout(leer, ms)
}

function alCambiarVisibilidad() {
  if (document.visibilityState === 'hidden') {
    st.oculta = Date.now()
    clearTimeout(st.timer)
    return
  }
  if (st.oculta && Date.now() - st.oculta > LEJOS_MS) st.deLejos = true
  leer()
}

const hayDatos = () => !!st.comentarios && !!st.yo && !st.tokenInvalido
const presencia = () => (hayDatos() ? P.leerPresencia(st.comentarios, st.yo, Date.now()) : { config: null, mias: [], companeros: [] })
/** La mascota que elegiste en la PC (S9), o undefined si todavía no se sabe: entonces el Avi. */
const miMascota = () => presencia().config?.mascota

// ------------------------------------------------------------------ dibujo

/** Qué muestra el cuerpo de una pestaña de presencia ahora. */
function modo() {
  if (st.tokenInvalido) return 'token'
  if (st.comentarios && st.yo) return 'datos'
  return st.intentada && st.fallo ? 'sinDatos' : 'cargando'
}

/** Redibuja todo con los datos de ahora: cambia el texto en su lugar, sin entradas (11.6). */
function pintar() {
  const ahora = Date.now()
  const pres = presencia()
  const lista = hayDatos() ? P.consultas(pres.mias, ahora) : []
  pintarSesiones(pres, ahora)
  pintarEquipo(pres, ahora)
  pintarConsultas(lista)
  pintarHoras()
  pintarBoton(pres, lista, ahora)
  if (st.encima?.tipo === 'detalle') pintarDetalle(pres, ahora)
  tic()
}

/** Pone un estado (cargando, vacío, error, token) en el cuerpo si no está ya. */
function ponerEstado(sec, clave, html) {
  const cuerpo = $('.contenido', sec)
  if (cuerpo.dataset.modo === clave) return
  cuerpo.dataset.modo = clave
  cuerpo.innerHTML = html
  if (clave === 'cargando' && st.tarda) mostrarTarda()
}

/** El contenedor de la lista del cuerpo, creado una vez. Devuelve `{ caja, nueva }`. */
function cajaLista(sec, clase, despues = '', etiqueta = 'div') {
  const cuerpo = $('.contenido', sec)
  if (cuerpo.dataset.modo === 'lista') return { caja: $(`.${clase}`, cuerpo), nueva: false }
  cuerpo.dataset.modo = 'lista'
  // Una lista de filas es una <ul> con role="list" (Safari le quita la semántica con list-style: none)
  const rol = etiqueta === 'ul' ? ' role="list"' : ''
  cuerpo.innerHTML = `<${etiqueta} class="${clase}"${rol}></${etiqueta}>${despues}`
  return { caja: $(`.${clase}`, cuerpo), nueva: true }
}

/** Estados comunes de las pestañas de presencia. Devuelve true si dibujó uno. */
function estadoComun(sec) {
  const m = modo()
  $('.tit-sub', sec).hidden = m !== 'datos'
  $('.aviso', sec).innerHTML = m === 'datos' && st.fallo ? V.avisoError(L.avisoLectura(st.fallo)) : ''
  if (m === 'datos') return false
  const mascota = miMascota()
  ponerEstado(sec, m, m === 'token' ? V.ESTADOS.tokenEquipo(mascota) : m === 'sinDatos' ? V.ESTADOS.sinDatos(mascota) : V.ESTADOS.cargando(mascota))
  return true
}

/** ¿Se está escribiendo en un campo de texto dentro de `h`? (respuesta libre de una consulta, S8) */
const escribiendoEn = h => h.contains(document.activeElement) && document.activeElement.matches('input[type="text"]')

/**
 * Una tarjeta en la que se está escribiendo no se reescribe (se perdería lo que el teclado está
 * componiendo): solo se cambia su pie («Enviar» y su pista). Se reescribe entera al salir del campo.
 */
function cambiarSoloPie(h, html) {
  const molde = document.createElement('template')
  molde.innerHTML = html
  const nuevo = molde.content.querySelector('.resp-pie')
  const viejo = h.querySelector('.resp-pie')
  if (nuevo && viejo && viejo.innerHTML !== nuevo.innerHTML) viejo.innerHTML = nuevo.innerHTML
}

/**
 * Pone los hijos de `caja` en el orden de `items` (`{ clave, html }`), por clave: los que llegan
 * aparecen, los que se van salen, y los que cambian se reescriben en su lugar sin perder el foco (vuelve
 * al control con el mismo id; si ya no está, al primero que se pueda usar).
 */
function reconciliar(caja, items, etiqueta, nueva, { rv = true } = {}) {
  const vivos = new Map([...caja.children].filter(h => !h.dataset.sale).map(h => [h.dataset.clave, h]))
  const claves = new Set(items.map(i => i.clave))
  for (const [clave, h] of vivos) if (!claves.has(clave)) { h.dataset.sale = '1'; M.seVa(h) }
  let ancla = null
  for (const it of items) {
    let h = vivos.get(it.clave)
    if (!h) {
      h = document.createElement(etiqueta)
      if (rv) h.className = 'rv'
      h.dataset.clave = it.clave
      h.innerHTML = it.html
      h._html = it.html
      if (!nueva) M.aparece(h)
    } else if (h._html !== it.html && escribiendoEn(h)) {
      cambiarSoloPie(h, it.html)
    } else if (h._html !== it.html) {
      const activo = document.activeElement
      const idFoco = h.contains(activo) ? (activo.id || '') : null
      h.innerHTML = it.html
      h._html = it.html
      if (idFoco !== null) {
        const mismo = idFoco ? h.querySelector(`#${CSS.escape(idFoco)}`) : null
        ;(mismo && !mismo.matches(':disabled') ? mismo : h.querySelector('a, button, input:enabled, [data-foco]'))?.focus({ preventScroll: true })
      }
    }
    const lugar = ancla ? ancla.nextElementSibling : caja.firstElementChild
    if (lugar !== h) caja.insertBefore(h, lugar)
    ancla = h
  }
  if (nueva && !caja.closest('[hidden]')) M.escalera(caja)
}

/** Un número chico y estable por clave, para el desfase de la respiración de cada Avi. */
const indiceDe = clave => [...String(clave)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 4

function pintarSesiones(pres, ahora) {
  const sec = el.sec.sesiones
  // El botón Ajustes lleva tu mascota (S9); se redibuja solo si la cambiás en la PC
  const mascotaAjustes = pres.config?.mascota ?? ''
  const botonAjustes = $('.btn-ajustes', sec)
  if (botonAjustes && botonAjustes.dataset.mascota !== mascotaAjustes) {
    botonAjustes.innerHTML = V.caraAjustes(mascotaAjustes || undefined)
    botonAjustes.dataset.mascota = mascotaAjustes
  }
  if (estadoComun(sec)) return
  // «Hola, Nico · al día · hace 4 s» con el nombre que pusiste en la PC (S9); sin nombre, la línea de siempre
  const hola = P.saludo(pres.config)
  $('.hola', sec).textContent = hola ? `${hola} ·` : ''
  const filas = P.filasSesiones(pres.mias, ahora)
  // La clave lleva la mascota: si la cambiás en la PC, el estado vacío se vuelve a dibujar
  const mascota = pres.config?.mascota
  if (!filas.length) { ponerEstado(sec, `vacio:${mascota ?? ''}`, V.ESTADOS.vacioSesiones(mascota)); return }
  const { caja, nueva } = cajaLista(sec, 'lista', '', 'ul')
  reconciliar(caja, filas.map(f => ({ clave: f.clave, html: V.filaSesion(f, { pestana: 'sesiones', indice: indiceDe(f.clave) }) })), 'li', nueva)
}

function pintarEquipo(pres, ahora) {
  const sec = el.sec.equipo
  if (estadoComun(sec)) return
  if (!pres.companeros.length) { ponerEstado(sec, 'vacio', V.ESTADOS.vacioEquipo()); return }
  const { caja, nueva } = cajaLista(sec, 'personas', V.notaPrivada)
  reconciliar(caja, pres.companeros.map(c => ({ clave: c.usuario, html: V.seccionPersona(c, ahora) })), 'div', nueva, { rv: false })
}

function pintarConsultas(lista) {
  const sec = el.sec.consultas
  if (estadoComun(sec)) return
  const linea = $('.tit-sub', sec)
  linea.hidden = !lista.length
  if (lista.length) {
    $('.estado-t', linea).textContent = P.lineaConsultas(lista)
    $('.pt', linea).style.setProperty('--c', 'var(--ambar)')
  }
  olvidarRespuestasIdas(lista)
  if (!lista.length) {
    const mascota = miMascota()
    ponerEstado(sec, `vacio:${mascota ?? ''}`, V.ESTADOS.vacioConsultas(mascota))
    return
  }
  const conToken = !!st.tokens.leer('horas')
  const ahora = Date.now()
  const { caja, nueva } = cajaLista(sec, 'cons-lista', '<p class="nota-final rv"></p>')
  $('.nota-final', sec).textContent = R.notaConsultas(lista, conToken)
  reconciliar(caja, lista.map((c, i) => {
    const vista = R.vistaRespuesta(c, st.respuestas[c.pregunta.id], { conToken, ahoraMs: ahora, sinTomarMs: st.sinTomar ?? undefined })
    return { clave: c.clave, html: V.tarjetaConsulta(c, i, vista) }
  }), 'div', nueva)
}

/** Las consultas de ahora, solo para redibujar Consultas (al elegir o escribir una respuesta). */
const consultasAhora = () => (hayDatos() ? P.consultas(presencia().mias, Date.now()) : [])
function pintarSoloConsultas() { pintarConsultas(consultasAhora()) }

/**
 * Una pregunta que ya no está en la presencia se respondió (desde acá o en Claude): se olvida lo
 * elegido. Si se había enviado desde acá, se avisa.
 */
function olvidarRespuestasIdas(lista) {
  const vivas = new Set(lista.map(c => c.pregunta.id))
  for (const id of Object.keys(st.respuestas)) {
    if (vivas.has(id)) continue
    if (st.respuestas[id].envio?.estado === 'enviada') anunciar('La pregunta ya se respondió.')
    delete st.respuestas[id]
  }
}

/** ¿Hay una respuesta enviada que la PC todavía no tomó (y no pasaron los 90 s)? Entonces se lee más seguido. */
const hayEnvioEsperando = () => Object.values(st.respuestas).some(l => R.estadoEnvio(l.envio, Date.now(), st.sinTomar ?? undefined) === 'esperando')
const hayEnvio = () => Object.values(st.respuestas).some(l => l.envio?.estado === 'enviada')

/** La región en vivo (#anuncio): se vacía primero, así el mismo texto se vuelve a leer. */
function anunciar(texto) {
  el.anuncio.textContent = ''
  el.anuncio.textContent = texto
}

function pintarHoras() {
  const conToken = !!st.tokens.leer('horas')
  if (st.horas === conToken) return
  st.horas = conToken
  el.sec.horas.innerHTML = V.pantallaHoras(conToken)
}

/** El botón redondo (10.4): la cara, el contador, el nombre y el golpe cuando llega una pregunta (11.5). */
function pintarBoton(pres, lista, ahora) {
  const b = P.boton({ hayDatos: hayDatos(), mias: pres.mias, ahoraMs: ahora })
  // La cara se redibuja si cambia la pose o la mascota que elegiste en la PC (S9)
  const cara = `${pres.config?.mascota ?? ''}:${b.animo}`
  if (cara !== st.botonAnimo) {
    el.cara.innerHTML = avi(claudeDe(pres.config?.mascota), b.animo, 52)
    st.botonAnimo = cara
  }
  el.boton.setAttribute('aria-label', b.nombre)
  if (b.cuenta !== st.botonCuenta) {
    el.badge.hidden = !b.cuenta
    if (b.cuenta) {
      el.badge.textContent = b.cuenta
      const antes = Number.parseInt(st.botonCuenta ?? '0', 10)
      if (!st.botonCuenta) M.contador(el.badge, 'aparece')
      else if (Number.parseInt(b.cuenta, 10) > antes) M.contador(el.badge, 'sube')
    }
    st.botonCuenta = b.cuenta
  }
  if (!hayDatos()) return
  const claves = new Set(lista.map(c => c.clave))
  if (st.consultasVistas) {
    const nuevas = P.nuevasConsultas(st.consultasVistas, lista)
    if (nuevas.length) {
      M.golpe(el.golpe)
      el.anuncio.textContent = P.anuncio(nuevas)
    }
  }
  st.consultasVistas = claves
}

/** «al día · hace N s» cada 5 s, sin movimiento (11.6); con una respuesta enviada, también su estado (a los 90 s). */
function tic() {
  if (!st.ultimaBuena) return
  if (hayEnvio()) pintarSoloConsultas()
  const l = L.lineaEstado({ ultimaBuena: st.ultimaBuena, conError: !!st.fallo }, Date.now())
  for (const p of ['sesiones', 'equipo']) {
    const linea = $('.tit-sub', el.sec[p])
    if (!linea || linea.hidden) continue
    $('.estado-t', linea).textContent = l.texto
    $('.pt', linea).style.setProperty('--c', l.color)
  }
}

function mostrarTarda() {
  for (const t of document.querySelectorAll('.tarda')) t.hidden = false
}

// ------------------------------------------------------------------ pestañas y barra

/** Marca la pestaña elegida en la barra y mueve la lente (Consultas la apaga). */
function marcarPestana(p, animado) {
  const antes = st.marcada
  st.marcada = p
  for (const t of el.pildora.querySelectorAll('.tab')) {
    if (t.dataset.pestana === p) t.setAttribute('aria-current', 'page')
    else t.removeAttribute('aria-current')
  }
  if (p === 'consultas') el.boton.setAttribute('aria-current', 'page')
  else el.boton.removeAttribute('aria-current')
  if (p === 'consultas') { lente.mostrar(false); return }
  colocarLente(animado && antes !== 'consultas' && antes !== null)
  if (antes === 'consultas' || antes === null) lente.mostrar(true)
}

function colocarLente(animado) {
  const tab = el.pildora.querySelector(`.tab[data-pestana="${st.marcada}"]`)
  if (!tab || el.barra.hidden) return
  M.moverLente(el.lente, tab, { animado, desde: st.lenteX })
  st.lenteX = tab.offsetLeft
}

/**
 * Muestra una pestaña: la primera vez con la escalera; después, donde quedó y solo con opacidad
 * (11.3). Cada pestaña recuerda su desplazamiento.
 */
function mostrarPestana(p, { base = 0 } = {}) {
  if (st.pestana && !el.sec[st.pestana].hidden) st.scroll[st.pestana] = el.app.scrollTop
  for (const q of PESTANAS) el.sec[q].hidden = q !== p
  st.pestana = p
  guardarPestana(p)
  marcarPestana(p, true)
  el.app.scrollTop = st.scroll[p] ?? 0
  if (!st.visitadas.has(p)) {
    st.visitadas.add(p)
    M.escalera(el.sec[p], { base })
  } else {
    M.fundir(el.sec[p])
  }
}

/** Tocar una pestaña (11.3): otra, cambia; la misma, sube arriba de todo o vuelve a su raíz. */
async function cambiarPestana(p) {
  if (st.encima) {
    history.replaceState(null, '', `#/${p}`)
    cerrarEncima({ animado: false, devolverFoco: false })
    if (p === st.pestana) { marcarPestana(p, false); return }
  }
  // La misma pestaña: solo si ya está a la vista y no hay otro cambio en curso (st.marcada es el destino)
  if (p === st.pestana && p === st.marcada) {
    el.app.scrollTo({ top: 0, behavior: hayMovimiento() ? 'smooth' : 'auto' })
    return
  }
  history.replaceState(null, '', `#/${p}`)
  const turno = ++st.turno
  marcarPestana(p, true)
  if (p === st.pestana) {
    // Volvió a la que se estaba yendo antes de que termine el fundido: se queda, y el cambio anterior se descarta
    M.fundir(el.sec[p])
    return
  }
  st.scroll[st.pestana] = el.app.scrollTop
  await M.sale(el.sec[st.pestana])
  if (turno !== st.turno) return
  mostrarPestana(p)
}

/** Ir a una pestaña sin tocar nada (entrada en Consultas, la fila «Preguntas»). */
function irAPestana(p) {
  if (st.encima) cerrarEncima({ animado: false, devolverFoco: false })
  history.replaceState(null, '', `#/${p}`)
  if (p !== st.pestana) mostrarPestana(p)
}

// ------------------------------------------------------------------ detalle y ajustes (pantallas empujadas)

/** Abre una pantalla empujada (11.4): entra desde la derecha; el historial lleva una entrada. */
function empujar(ruta, origen) {
  st.origenFoco = origen?.dataset.sesion ? `a.ses[data-sesion="${CSS.escape(origen.dataset.sesion)}"]` : origen?.classList.contains('btn-ajustes') ? '.btn-ajustes' : null
  const hash = ruta.pantalla === 'ajustes' ? '#/ajustes' : `#/${ruta.pestana}/${encodeURIComponent(ruta.detalle)}`
  history.pushState({ empujada: true }, '', hash)
  abrirEncima(ruta, { animado: true })
}

function abrirEncima(ruta, { animado }) {
  ++st.turno
  st.encima = { tipo: ruta.pantalla, id: ruta.detalle, pestana: ruta.pestana, ultimo: null }
  if (ruta.pestana !== st.pestana) mostrarPestana(ruta.pestana)
  else marcarPestana(ruta.pestana, false)
  el.encimaP.innerHTML = ''
  if (ruta.pantalla === 'ajustes') pintarAjustes()
  else pintarDetalle(presencia(), Date.now())
  el.encima.hidden = false
  el.encima.scrollTop = 0
  el.app.inert = true
  if (animado) M.escalera(el.encimaP, { clase: 'empuja' })
  const foco = st.editando ? $(`#tk-${st.editando}`, el.encimaP) : $('h1', el.encimaP)
  foco?.focus({ preventScroll: true })
}

function cerrarEncima({ animado, devolverFoco = true }) {
  if (!st.encima) return
  const turno = ++st.turno
  // Volver devuelve el foco a la fila de origen; cambiar de pestaña lo deja en la barra
  const foco = devolverFoco ? st.origenFoco : null
  Object.assign(st, { encima: null, editando: null, origenFoco: null, confirma: null })
  el.app.inert = false
  const fin = () => {
    if (turno !== st.turno) return
    el.encima.hidden = true
    el.encimaP.innerHTML = ''
    if (foco) $(foco)?.focus({ preventScroll: true })
  }
  if (animado) M.volver(el.encima).then(fin)
  else fin()
}

/** «‹ Volver»: si el detalle se abrió desde la app, vuelve en el historial; si no, a la raíz. */
function volverAtras() {
  if (history.state?.empujada) { history.back(); return }
  const p = st.encima?.pestana ?? st.pestana
  history.replaceState(null, '', `#/${p}`)
  cerrarEncima({ animado: true })
}

/** Atrás y adelante del navegador o del sistema: nunca se empuja nada acá. */
function alCambiarHistorial() {
  if (!el.conf.hidden) return
  const ruta = L.leerRuta(location.hash) ?? { pestana: st.pestana, pantalla: st.pestana, detalle: null }
  if (ruta.pantalla === 'configurar') return
  const empujada = ruta.pantalla === 'detalle' || ruta.pantalla === 'ajustes'
  if (!empujada) {
    if (st.encima) cerrarEncima({ animado: true })
    if (ruta.pestana !== st.pestana) mostrarPestana(ruta.pestana)
    else marcarPestana(ruta.pestana, false)
    return
  }
  abrirEncima(ruta, { animado: false })
}

/** El detalle de una sesión (7.1), propia o del compañero, con el aviso si se cerró. */
function pintarDetalle(pres, ahora) {
  const e = st.encima
  const propia = e.pestana === 'sesiones'
  const sesiones = propia ? pres.mias : pres.companeros.flatMap(c => c.sesiones)
  const s = sesiones.find(x => x.sesion === e.id)
  if (s) {
    const html = V.detalleSesion(s, { propia, pestana: e.pestana, ahoraMs: ahora })
    if (html !== e.ultimo) {
      const foco = document.activeElement && el.encimaP.contains(document.activeElement)
        ? (document.activeElement.matches('[data-volver]') ? '[data-volver]' : document.activeElement.matches('.fila-preg') ? '.fila-preg' : 'h1')
        : null
      el.encimaP.innerHTML = html
      e.ultimo = html
      if (foco) $(foco, el.encimaP)?.focus({ preventScroll: true })
    }
    return
  }
  const volver = `<a href="#/${e.pestana}" data-volver>‹ Volver</a>`
  if (!e.ultimo) {
    // Abierta por un enlace: todavía sin datos, o la sesión ya no está
    const cuerpo = hayDatos() ? `<p class="cerrada mono" role="status">Esta sesión se cerró. ${volver}</p>` : V.ESTADOS.cargando()
    el.encimaP.innerHTML = `<a class="atras" href="#/${e.pestana}" data-volver>${e.pestana === 'equipo' ? 'Equipo' : 'Tus sesiones'}</a>${cuerpo}`
    return
  }
  if (!hayDatos()) return
  const aviso = $('.cerrada', el.encimaP)
  if (aviso && aviso.hidden) {
    aviso.innerHTML = `Esta sesión se cerró. ${volver}`
    aviso.hidden = false
  }
}

function pintarAjustes() {
  const t = tipo => (st.tokens.leer(tipo) ? ultimos4(st.tokens.leer(tipo)) : null)
  el.encimaP.innerHTML = V.pantallaAjustes({ equipo: t('equipo'), horas: t('horas') }, st.editando)
  if (st.editando) actualizarGuardar(el.encimaP)
}

// ------------------------------------------------------------------ tokens: configurar y ajustes

function mostrarConfigurar() {
  clearTimeout(st.timer)
  el.app.hidden = true
  el.barra.hidden = true
  el.encima.hidden = true
  el.conf.hidden = false
  const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
  el.confP.innerHTML = V.pantallaConfigurar(instalada)
  history.replaceState(null, '', '#/configurar')
  el.conf.scrollTop = 0
  M.escalera(el.confP, { base: 100 })
  actualizarGuardar(el.confP)
}

const valorDe = (raiz, tipo) => $(`#tk-${tipo}`, raiz)?.value.trim() ?? ''

/** El botón de guardar queda deshabilitado mientras el campo del equipo esté vacío (7.2, punto 6). */
function actualizarGuardar(raiz) {
  const boton = $('.guardar, .cta-chica', raiz)
  if (!boton || st.probando) return
  const campo = $('#tk-equipo', raiz) ?? $('#tk-horas', raiz)
  boton.setAttribute('aria-disabled', String(!campo?.value.trim()))
}

function alEscribir(e) {
  const respuesta = e.target.closest?.('.resp-t')
  if (respuesta) { escribirRespuesta(respuesta); return }
  const input = e.target.closest?.('.campo input')
  if (!input) return
  actualizarGuardar(input.closest('#configurar, #encima'))
}

function mostrarError(raiz, tipo, texto) {
  const input = $(`#tk-${tipo}`, raiz)
  const error = $(`#tk-${tipo}-error`, raiz)
  if (!input || !error) return
  error.textContent = texto
  error.hidden = !texto
  if (texto) input.setAttribute('aria-invalid', 'true')
  else input.removeAttribute('aria-invalid')
}

/** Prueba el token del equipo contra GitHub: quién es y si ve los comentarios. */
async function probarEquipo(token) {
  const u = await st.fuente.leerYo(token)
  let r = L.clasificar(u.status, u.cabeceras, Date.now())
  if (r.tipo !== 'ok') return r
  const yo = u.datos?.login
  if (typeof yo !== 'string') return { tipo: 'error' }
  const c = await st.fuente.leerComentarios(token, null)
  r = L.clasificar(c.status, c.cabeceras, Date.now())
  if (r.tipo !== 'ok') return r
  return { tipo: 'ok', yo, comentarios: P.comentariosDeApi(c.datos), etag: c.etag }
}

/** El de horas, en esta entrega, solo se prueba como token válido (el repositorio de horas no existe todavía, H2). */
async function probarHoras(token) {
  const u = await st.fuente.leerYo(token)
  return L.clasificar(u.status, u.cabeceras, Date.now())
}

/** Un token del equipo probado y bueno pasa a ser el de la app, con su primera lectura. */
function adoptarEquipo(token, r) {
  st.tokens.guardar('equipo', token)
  Object.assign(st, { yo: r.yo, comentarios: r.comentarios, etag: r.etag, ultimaBuena: Date.now(), fallo: null, tokenInvalido: false, intentada: true, consultasVistas: null })
}

async function probarConBoton(boton, texto, prueba) {
  st.probando = true
  boton.textContent = 'Probando…'
  boton.setAttribute('aria-disabled', 'true')
  try { return await prueba() } finally {
    st.probando = false
    boton.textContent = texto
  }
}

async function guardarConfigurar() {
  const raiz = el.confP
  const boton = $('.guardar', raiz)
  if (st.probando || boton.getAttribute('aria-disabled') === 'true') return
  const equipo = valorDe(raiz, 'equipo')
  const horas = valorDe(raiz, 'horas')
  mostrarError(raiz, 'equipo', '')
  mostrarError(raiz, 'horas', '')
  // Antes de ir a GitHub: solo tokens fine-grained. Un clásico no se prueba ni se guarda (tokens.js)
  const malos = [['equipo', equipo], ['horas', horas]].filter(([, v]) => v && errorFormato(v))
  if (malos.length) {
    for (const [tipo, v] of malos) mostrarError(raiz, tipo, errorFormato(v))
    $(`#tk-${malos[0][0]}`, raiz)?.focus()
    return
  }
  const { r, rh } = await probarConBoton(boton, 'Guardar y ver', async () => {
    const r = await probarEquipo(equipo)
    const rh = r.tipo === 'ok' && horas ? await probarHoras(horas) : null
    return { r, rh }
  })
  actualizarGuardar(raiz)
  if (r.tipo !== 'ok') {
    mostrarError(raiz, 'equipo', L.errorToken(r, 'equipo'))
    $('#tk-equipo', raiz)?.focus()
    if (r.tipo === 'limite') setTimeout(() => { if (!el.conf.hidden) guardarConfigurar() }, L.proximaLectura(r, Date.now()))
    return
  }
  adoptarEquipo(equipo, r)
  // Si el de horas falló, se guarda el del equipo igual y Horas muestra que falta (7.2, punto 9)
  if (rh?.tipo === 'ok') st.tokens.guardar('horas', horas)
  abrirApp({ conDatos: true })
}

async function guardarEnAjustes(tipo, boton) {
  const raiz = el.encimaP
  if (st.probando || boton.getAttribute('aria-disabled') === 'true') return
  const token = valorDe(raiz, tipo)
  mostrarError(raiz, tipo, '')
  const formato = errorFormato(token)
  if (formato) {
    mostrarError(raiz, tipo, formato)
    $(`#tk-${tipo}`, raiz)?.focus()
    return
  }
  const r = await probarConBoton(boton, 'Guardar', () => (tipo === 'equipo' ? probarEquipo(token) : probarHoras(token)))
  if (r.tipo !== 'ok') {
    actualizarGuardar(raiz)
    mostrarError(raiz, tipo, L.errorToken(r, tipo))
    $(`#tk-${tipo}`, raiz)?.focus()
    return
  }
  if (tipo === 'equipo') adoptarEquipo(token, r)
  else st.tokens.guardar('horas', token)
  st.editando = null
  pintarAjustes()
  $(`[data-accion="editar-${tipo}"]`, raiz)?.focus({ preventScroll: true })
  pintar()
  if (tipo === 'equipo') programar({ tipo: 'ok' })
}

/** «Olvidar los dos tokens»: confirma en el mismo botón 3 s (7.4) y vuelve a Configurar. */
function olvidar(boton) {
  if (!st.confirma) {
    boton.textContent = '¿Olvidar? Sí'
    st.confirma = setTimeout(() => {
      st.confirma = null
      if (boton.isConnected) boton.textContent = 'Olvidar los dos tokens'
    }, CONFIRMA_MS)
    return
  }
  clearTimeout(st.confirma)
  st.tokens.olvidar()
  clearTimeout(st.timer)
  Object.assign(st, {
    yo: null, etag: null, comentarios: null, ultimaBuena: 0, fallo: null, tokenInvalido: false, intentada: false, tarda: false,
    encima: null, editando: null, confirma: null, consultasVistas: null, botonAnimo: null, botonCuenta: null, horas: null,
    visitadas: new Set(), scroll: {}, pestana: null, marcada: null, lenteX: null, respuestas: {}, personal: null,
  })
  el.app.inert = false
  for (const p of PESTANAS) armarSeccion(p)
  mostrarConfigurar()
}

// ------------------------------------------------------------------ responder (S8)
// Nada viene elegido, ningún tiempo elige y elegir o escribir nunca envían: solo «Enviar» (alClic).

/**
 * La consulta a la que apunta un control, tal como se dibujó (`data-pregunta`, `data-item`), si sigue
 * pendiente y su sesión toma respuestas del celular; si no, null.
 */
function consultaDe(control) {
  const item = Number(control.dataset.item)
  return consultasAhora().find(c => c.respondeCelular && c.pregunta.id === control.dataset.pregunta && c.indice === item) ?? null
}

/** Elegir una opción u «Otra respuesta» (radio o casilla). Redibuja la tarjeta desde lo elegido. */
function alElegir(e) {
  const input = e.target.closest?.('.resp-op input')
  if (!input) return
  const tarjeta = input.closest('[data-clave]')
  if (tarjeta) tarjeta._html = '' // se redibuja siempre: lo que se ve sale de lo elegido, no del clic
  const c = consultaDe(input)
  if (c) {
    const op = input.dataset.op
    const accion = op === 'otra' ? { tipo: 'otra' } : { tipo: 'opcion', k: Number(op) }
    st.respuestas[c.pregunta.id] = R.cambiarEleccion(st.respuestas[c.pregunta.id] ?? R.llamadaVacia(), c.pregunta, c.indice, accion)
  }
  pintarSoloConsultas()
  const nuevo = input.id ? document.getElementById(input.id) : null
  if (!nuevo?.checked) return
  M.marca(nuevo.closest('.resp-op'))
  // «Otra respuesta» lleva al campo para escribirla
  if (input.dataset.op === 'otra') nuevo.closest('.resp')?.querySelector('.resp-t')?.focus()
}

/** Escribir la otra respuesta: cambia lo elegido y el pie («Enviar»), sin reescribir el campo. */
function escribirRespuesta(campo) {
  const c = consultaDe(campo)
  if (!c) return
  st.respuestas[c.pregunta.id] = R.cambiarEleccion(st.respuestas[c.pregunta.id] ?? R.llamadaVacia(), c.pregunta, c.indice, { tipo: 'texto', texto: campo.value })
  pintarSoloConsultas()
}

/** Enter en la otra respuesta solo cierra el teclado: no envía (y no corta lo que el teclado compone). */
function alTecla(e) {
  if (e.key !== 'Enter' || e.isComposing || !e.target.matches?.('.resp-t')) return
  e.preventDefault()
  e.target.blur()
}

/** El login del dueño del token personal (de `/user`, una vez por token), o el error para mostrar. */
async function loginPersonal(token) {
  if (st.personal?.token === token) return { login: st.personal.login }
  const u = await st.fuente.leerYo(token)
  if (L.clasificar(u.status, u.cabeceras, Date.now()).tipo !== 'ok') return { error: R.resultadoEnvio(u.status, u.cabeceras, Date.now()) }
  const login = u.datos?.login
  if (!R.loginValido(login)) return { error: { ok: false, tipo: 'error', texto: 'No se pudo saber de quién es tu token personal. Probá de nuevo.' } }
  st.personal = { token, login }
  return { login }
}

/**
 * «Enviar» (el único que manda): con la llamada completa, deja un comentario en el buzón de
 * avis-privado y pasa a «Enviando…», «Enviada · esperando a tu PC» o al error.
 */
async function enviarRespuesta(boton) {
  const c = consultaDe(boton)
  const token = st.tokens.leer('horas')
  if (!c || !token) return
  const id = c.pregunta.id
  const llamada = st.respuestas[id] ?? R.llamadaVacia()
  if (R.bloqueada(llamada)) return
  const cuerpo = R.cuerpoListo(c.pregunta, llamada)
  if (!cuerpo) return
  const tocadoEn = new Date().toISOString()
  st.respuestas[id] = R.conEnvio(llamada, { estado: 'enviando', desde: Date.now() })
  anunciar('Enviando tu respuesta…')
  pintarSoloConsultas()
  const quien = await loginPersonal(token)
  let r = quien.error
  if (!r) {
    const datos = R.datosRespuesta({ sesion: c.sesion, pregunta: id, tocadoEn, ...cuerpo })
    const res = await st.fuente.responder(token, quien.login, R.cuerpoComentario(datos))
    r = R.resultadoEnvio(res.status, res.cabeceras, Date.now())
  }
  // La pregunta pudo irse mientras tanto (respondida en Claude): no queda nada que mostrar
  const actual = st.respuestas[id]
  if (!actual) return
  st.respuestas[id] = R.conEnvio(actual, r.ok ? { estado: 'enviada', desde: Date.now() } : { estado: 'error', desde: Date.now(), tipo: r.tipo, texto: r.texto })
  anunciar(r.ok ? 'Enviada. Esperando a tu PC.' : r.texto)
  pintarSoloConsultas()
  const pie = document.getElementById(boton.id)?.closest('.resp-pie') ?? $(`[data-clave="${CSS.escape(c.clave)}"] .resp-pie`, el.sec.consultas)
  if (r.ok) {
    const ok = pie?.querySelector('.resp-ok')
    if (ok) M.aparece(ok)
    programar({ tipo: 'ok' })
  }
}

// ------------------------------------------------------------------ eventos

const ACCIONES = {
  reintentar: () => leer(),
  'enviar-respuesta': b => enviarRespuesta(b),
  'cambiar-equipo': () => { st.editando = 'equipo'; empujar({ pantalla: 'ajustes', pestana: 'sesiones', detalle: null }, null) },
  'agregar-horas': () => { st.editando = 'horas'; empujar({ pantalla: 'ajustes', pestana: 'sesiones', detalle: null }, null) },
  'editar-equipo': () => editar('equipo'),
  'editar-horas': () => editar('horas'),
  cancelar: () => { const tipo = st.editando; st.editando = null; pintarAjustes(); $(`[data-accion="editar-${tipo}"]`, el.encimaP)?.focus() },
  'guardar-equipo': b => guardarEnAjustes('equipo', b),
  'guardar-horas': b => guardarEnAjustes('horas', b),
  olvidar: b => olvidar(b),
  mostrar: b => {
    const input = $(`#${b.getAttribute('aria-controls')}`)
    if (!input) return
    const ver = input.type === 'password'
    input.type = ver ? 'text' : 'password'
    b.textContent = ver ? 'Ocultar' : 'Mostrar'
  },
}

function editar(tipo) {
  st.editando = tipo
  pintarAjustes()
  $(`#tk-${tipo}`, el.encimaP)?.focus()
}

function alClic(e) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const a = e.target.closest('a[href^="#/"]')
  if (a) {
    e.preventDefault()
    if (a.matches('[data-volver]')) { volverAtras(); return }
    const ruta = L.leerRuta(a.getAttribute('href'))
    if (!ruta) return
    if (ruta.pantalla === 'detalle' || ruta.pantalla === 'ajustes') { empujar(ruta, a); return }
    if (a.classList.contains('fila-preg')) { irAPestana('consultas'); return }
    cambiarPestana(ruta.pestana)
    return
  }
  const b = e.target.closest('button[data-accion]')
  if (b) ACCIONES[b.dataset.accion]?.(b)
}

function alEnviar(e) {
  if (!e.target.closest('#configurar')) return
  e.preventDefault()
  guardarConfigurar()
}

iniciar()
