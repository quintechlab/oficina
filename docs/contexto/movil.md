# Avis en el celular (`movil/`)

Detalle de implementación que el código no dice. Lo indexa `CLAUDE.md` (sección "Contexto por área"); leerlo antes de tocar esta área. Dirección: `docs/diseno/avis-celular-ux.md` (opción 2, barra de vidrio); boceto: `docs/diseno/bocetos/avis-celular.html`; plan: `odd/tasks/avis-celular.md`.

## Entrega T2: solo lectura (S1, S2, S5, S7)

- **Qué es:** una app web (PWA) en HTML/CSS/JS con módulos ES, sin framework ni build. Solo muestra: no hay canal hacia la PC (S2). Lee el Issue #1 de `quintechlab/oficina-datos` con el token del equipo guardado en el celular.
- **Rutas relativas al widget:** importa `../widget/src/…` (equipo.js, logica.js, tablero.js, pregunta.js, avis.js, avis.css, fechas.js, horas.js, tableroMotion.js, `vendor/animejs`, `fuentes/`). Para publicarla hay que servir la raíz del repo (o copiar `widget/src` al lado); servir solo `movil/` la rompe.
- **Módulos:**
  - `presencia.js` (puro, con tests): `leerPresencia` usa `companeros(comentarios, null, ahora)` de equipo.js y separa lo tuyo por `login` (sin distinguir mayúsculas). `filasSesiones` (6.1) devuelve `titulo` y además `proyecto` + `sufijo` (« · #tarea» o « · rama» si dos filas comparten repo): la vista corta con elipsis solo el proyecto. `consultas` toma `preguntasPendientes` solo de tus sesiones (S7). `enlaceResponder` arma `https://claude.ai/code/<remoto>` solo si `remoto` cumple `/^session_[A-Za-z0-9]+$/`; si no, `https://claude.ai/code` con la nota de respaldo. El enlace nunca aparece en sesiones de compañeros.
  - `lectura.js` (puro): `clasificar` (200, 304, 401, 404/403 sin acceso, 403/429 con `x-ratelimit-reset` o `retry-after`, mínimo 60 s; `null` es sin red), textos de estado y de error, `leerRuta` y `abrirEnConsultas`.
  - `tokens.js`: `crearTokens(almacen)` con `leer`, `guardar` y `olvidar`. Claves `avis.movil.token.equipo` y `avis.movil.token.horas` en localStorage; todo acceso va en try/catch. `guardar('…', '')` borra la clave.
  - `github.js`: el único que hace `fetch`, con rutas fijas (`/user` y `/repos/quintechlab/oficina-datos/issues/1/comments?per_page=100`, como `equipo.rs`), `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, `cache: 'no-store'` e `If-None-Match`. El token va solo en `Authorization` y nunca a otro host. La CSP de `index.html` limita `connect-src` a `https://api.github.com`.
  - `vistas.js`: el HTML de cada pantalla, como cadenas con `escapar` de logica.js.
  - `movimiento.js`: la escalera y el empuje son clases CSS (`.entra`, `.empuja`, `.asienta`, `.aparece` en `estilos.css`, dentro de `prefers-reduced-motion: no-preference`). La lente, el contador, el golpe y las salidas usan anime.js v4. Con movimiento reducido todo queda en su estado final (`hayMovimiento` de tableroMotion.js).
  - `app.js`: el arranque, las lecturas y el dibujo. Cada 30 s solo con la página visible; más de 5 min oculta cuenta como «de lejos», y si hay preguntas abre en Consultas (dirección 3). Las listas se reconcilian por clave, así una lectura nueva no repite entradas ni pierde el foco. Navegación por `#/…`:
    - cambiar de pestaña hace `replaceState`;
    - el detalle y Ajustes hacen `pushState({ empujada: true })`;
    - «‹ Volver» hace `history.back()` solo si la entrada fue empujada;
    - `popstate` nunca empuja.
- **Clases que no se pueden usar:** el SVG de cada Avi trae sus propias clases (`cuerpo`, `giro`, `globo`, `luz`, `halo`, `p`, `z`…). Un `$('.cuerpo')` o una regla `.giro {}` global las pisa. Por eso el contenedor de cada pestaña es `.contenido` y el indicador de un proceso es `.girando`.
- **Horas:** en T2 solo el estado sin datos (con o sin token). El token de horas se prueba solo contra `/user`; el repositorio de horas llega con T3 a T5.
- **Demo:** `movil/?demo` carga `dev/demo.js`: datos falsos, tokens en memoria (nunca localStorage) y `window.__avis.leer()`. Sin `?demo` no hay datos falsos ni `__avis`. Variantes: `?demo=vacio|solo|cargando|error|sinred|limite|token|llega|configurar`, `&horas` y `&cada=ms`; la cabecera de demo.js las explica.
- **Íconos:** `iconos/icono-{180,192,512}.png` y `icono-512-maskable.png` salen de `dev/icono.html?t=<px>&escala=<0.62|0.5>`, capturado con Playwright. La escala se mide sobre la figura visible del Avi (del copete a las patas), no sobre la caja del SVG, que deja aire para la burbuja y el piso.
- **Tests:** `node --test "movil/test/*.test.js"` (presencia, lectura, tokens y vistas).
- **Verificación visual:** servir la raíz del repo con `python -m http.server <puerto> --bind 127.0.0.1` y abrir `/movil/?demo` a 375, 768 y 1440.
- **Sin cubrir todavía:** service worker (decisión 15 de la dirección), un título de documento por vista, y Enter para guardar en la edición en el lugar de Ajustes (no hay `<form>`).
