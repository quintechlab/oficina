# Contexto para el agente

Mod de Claude Code "oficina": panel de presencia del equipo Quintech Studio. Leer `README.md` primero; este archivo guarda lo que el código no dice.

## Qué es y dónde vive

- Código: este repositorio, público, `quintechlab/oficina`. Marketplace en `.claude-plugin/marketplace.json`; se instala con `/plugin install oficina --marketplace quintechlab/oficina`.
- Datos: Issue #1 "Presencia" del repositorio **privado** `quintechlab/oficina-datos`. Cada integrante tiene un comentario propio con un JSON (`<!-- oficina:presencia -->`), formato v2: `{ v: 2, usuario, nombre, ausente, actualizado, sesiones: Presencia[] }`, una entrada por sesión de Claude Code abierta, identificada por `$.session.id()`. El mod lo edita, nunca crea comentarios nuevos. No editar a mano. El formato v1 (un solo estado, versiones 0.1 y 0.2) se sigue leyendo como una sola sesión.
- Estado local en vivo para el widget de escritorio: cada sesión escribe `%USERPROFILE%/.claude/oficina/sesiones/<id de sesión>.json` (la misma `Presencia`, más `cerrada`). Al cerrarse la sesión queda `{ sesion, cerrada: true }`. Desde la v0.5.2 la sesión renueva la hora del archivo cada 30 s (`latirLocal`, sin git ni GitHub) y el widget descarta lo que no late hace 2 min: así se va sola una sesión cortada sin `session.end` (ventana de VS Code recargada, proceso muerto).
- Widget de escritorio: `widget/` (Tauri 2). `src-tauri/src/sesiones.rs` lee y filtra esos archivos (comando `leer_sesiones`); el frontend es HTML/CSS/JS sin framework en `widget/src` (`logica.js` puro con tests en `widget/test`, `avis.js` y `avis.css` con los Avis, `tablero.js` y `pregunta.js` con el tablero y la tarjeta de pregunta, `main.js` la ventana; `widget/dev/vista.html` lo muestra en un navegador con datos falsos). `equipo.rs` corre `gh` sin consola y `equipo.js` interpreta los comentarios igual que `extraerComentario` del mod; `bandeja.js` dibuja el ícono de la bandeja en RGBA. La CSP es estricta: `style-src` lleva `unsafe-inline` (los SVG traen su `<style>` y `style=`) y `dangerousDisableAssetCspModification: ["style-src"]`, porque si Tauri agrega un nonce a `style-src` el navegador ignora `unsafe-inline` y las mascotas quedan sin animación.
- Regla del usuario para responder: el widget nunca decide por él. Solo un clic envía; sin opción por defecto, sin tiempo que elija. Hay tests que lo fijan en `hooks/oficina.test.tsx` y `widget/test/responder.test.js`.
- Modelo de amenaza aceptado: cualquier proceso que corra con el mismo usuario de Windows puede responder una pregunta pendiente escribiendo un archivo válido en `respuestas/` (la misma confianza que la propia máquina). Desde la v0.10 también puede mandarle un mensaje a una sesión o frenarla con un archivo en `ordenes/`; un mensaje es más fuerte que una opción (en una sesión con permisos amplios puede llevar a correr comandos), y se acepta con la misma confianza. Desde la v0.11 también puede cerrar una sesión de terminal con una orden `cerrar` (la sesión sale sola; el widget no termina procesos), con la misma confianza. Desde la v0.12 el widget sí termina el proceso de una sesión dormida, solo con el segundo clic de «Terminar» (no hay archivo que lo pida) y después de que Rust compruebe que el PID es el que registró Claude Code para esa sesión.
- `$.tool.call` con `answers` lo rechaza el motor ("that is $.ui.ask"): no usarlo para responder.
- Integrantes: Quintana = `nicoequintana`, Campos = `NCsolucionesdigitales` (ambos owners de la organización `quintechlab`).
- Archivos: `hooks/register.tsx` (hooks y panel), `hooks/logica.ts` (funciones puras), `hooks/oficina.test.tsx` (tests), `types/index.d.ts` (contrato de datos y estado).

## Contexto por área

El detalle de cada área vive en `docs/contexto/`. Antes de tocar un área, leer su archivo entero.

- `docs/contexto/mod-presencia.md`: campos opcionales de la presencia por versión del mod (v0.4 `actividad`/`agentes`/`preguntas`, v0.6 `procesos`, v0.8 `conversa` y la marca `[avis:…]` de SendMessage, v0.9 pasos de subagentes, v0.14 `maquina`/`registrada`, la poda de sesiones fantasma, `limpieza.rs` y la store sin trabas, v0.15 `remoto` (id de Remote Control) y los campos que se conservan al volver a publicar, v0.17 `config`: la mascota y los nombres del widget, vía `config.json`) y la línea de Claude (`animoSesion`/`textoActividad`).
- `docs/contexto/control-sesiones.md`: responder preguntas (`respuestas/`, `carreraConDialogo`), mandar mensajes y frenar (v0.10, `ordenes/`, `control.js`), cerrar y «Qué hizo» (v0.11, `transcripcion.rs`, `historial.js`), sesiones dormidas y «Terminar» (v0.12, `terminar.rs`, `dormida`).
- `docs/contexto/horas.md`: mod v0.13 y widget 0.17: tramos en `~/.claude/oficina/horas/`, qué frena el reloj, `horas.rs`/`horas.js`, módulo «Horas».
- `docs/contexto/widget-ventana.md`: instalador y `target` fuera de OneDrive, ventana única y formas (acoplada, flotante, tira), tamaño sin zoom (#47), primeros pasos (#10), mod automático (#17), búsqueda de `claude.exe`/`gh`, `gh auth login --web`.
- `docs/contexto/widget-tablero.md`: muesca acoplada (#21) y «Asoma», ícono de la bandeja, estilo Avis (tablero), columna principal con escenarios, marca «Escenario» (`marca.js`, `marcaMotion.js`).
- `docs/contexto/configuracion.md`: hoja `#cfg` y sus pestañas: Panel, Mascota, Instalación y modelo local, claves de API (`claves.rs`, Administrador de credenciales), charla e historial; nombres de la mascota y del usuario.
- `docs/contexto/chat.md`: E0 a E7: `chat.rs` y `argumentos_chat`, la hoja `#hoja`, `chatMotion.js`, historial y Engram (`historial.rs`, `engram.rs`), adjuntos, motor local (`chat_local.rs`), carpeta de la sesión; modelo por charla; cómo diagnosticar el chat.
- `docs/contexto/chat-herramientas.md`: C1 servidor MCP `mcp_avis.rs` (token, `--restricted`, herramientas exactas de tareas), C2 recibos (`recibos.js`, deshacer, reintentar), C3 hábitos (`habitos_ver`, `habito_marcar`, dos escritores).
- `docs/contexto/tareas.md`: entregas 1 a 3: `tareas.rs`, `tareas.js`, la tarea abierta, mover entre listas (`mudanzasTareas`), aviso diario.
- `docs/contexto/modulos.md`: M1 menú de módulos (`irModulo`, `st.modulo`, `#aviso-p`), M2 tira de repos en dos renglones (`tiraRepos`, `repartirTira`, «+n»), tira mini.
- `docs/contexto/habitos.md`: H1 módulo y datos (`habitos.rs`, `habitos.js`), H2 cola de globos (`globos.js`) y recordatorio, H3 resumen semanal con frase del modelo local.
- `docs/contexto/proyectos.md`: P1 módulo y carpetas (`proyectos.rs`, la ventana nunca manda rutas), P2 charla del proyecto (instrucciones por archivo, `--resume`), P3 soltar archivos (copia, nunca pisa).
- `docs/contexto/mascotas.md`: entregas 1 a 6: `especies.js`, evolución (`evolucion.js`), especies nuevas, variantes de subagente, voz y juegos de la marca, Nimbo.
- `docs/contexto/movil.md`: Avis en el celular (`movil/`, PWA de solo lectura): módulos, rutas `../widget/src`, tokens y `github.js`, navegación por `#/…`, clases que chocan con el SVG del Avi, demo `?demo=…`, íconos, T17 el Avi de la PC en cada sesión.

## Decisiones tomadas con el usuario

- **Nombre "Avis"** (21/11/2026, antes "Oficina"): solo lo visible (ventana, bandeja, instalador y menú Inicio, marca del panel, título del panel del mod, `/avis`). Por dentro quedan el repo, el mod `oficina` (`/oficina` es alias), `~/.claude/oficina`, `oficina-datos` y el identificador `studio.quintech.oficina`. El MSI fija `upgradeCode` = el de la Oficina para reemplazarla (el código por defecto de Tauri depende de `productName`).
- **IA local "¿En qué anda Claude?"** (#11, 21/11/2026): el Avi de la marca resume las sesiones con un modelo local (Qwen3-4B Q4_K_M de unsloth, URL fijada a un commit y SHA-256; llama.cpp b12606: CUDA 12.4 + cudart si hay NVIDIA, si no CPU). Código en `widget/src-tauri/src/modelo.rs` (descarga a `.part` con Range y hash, `llama-server` en 127.0.0.1 con el directorio de trabajo en su carpeta, Job Object, apagado a los 10 min, calentamiento durante "preparando") (el globo del resumen se retiró con el chat, #22). Dirección: `docs/diseno/resumen-ia-ux.md` (sección 17: contrato). Reglas: la única salida a la red es la descarga con un clic; el modelo solo resume, nunca responde; se borra desde la pestaña Modelos de la configuración (`borrar_modelo`, `%LOCALAPPDATA%\avis-ia`, confirmando en el mismo botón). Vulkan queda para otra fase (se colgó al medir).
- **Cerrar y "Qué hizo"** (#25, 23/11/2026; decididas por el orquestador, el usuario pidió no ser interrumpido): cerrar con "Cerrar sesión" que confirma en el mismo botón ("¿Cerrar? Sí", 3 s), nunca solo; lo hace el mod con /exit (`$.command.run`), no el widget matando el proceso (el 26/11 Quintana sumó una excepción: «Terminar» en las sesiones dormidas, v0.12, cualquier entrada); solo en sesiones de terminal (en la app de escritorio o VS Code el botón no aparece). "Qué hizo" es un botón en la cabecera (no el título, que no es un control) con los últimos 6 turnos leídos de la transcripción, sin boceto: el sistema de diseño de siempre (`.ctl-*`, `.det-sub`). La transcripción la lee `transcripcion.rs` (comando `leer_historial`); `historial.rs` es el historial del chat (#22).

- Diseño de la ficha: **opción A**, cabecera en SVG (avatar con iniciales, nombre, estado, desde cuándo) y secciones de texto con marcador `▍` (Proyecto, Tarea, PR, Último commit), separadas por líneas en blanco. Se eligió sobre una ficha entera en SVG para que el texto largo se parta y se pueda copiar.
- **No mostrar tiempo restante** calculado desde el talle. El talle (S: hasta medio día, M: hasta 2 días) es un tope del acuerdo de trabajo, no una estimación; restarlo daba números engañosos. `restante()` sigue en `logica.ts` por si algún día el tablero tiene un campo "Estimado".
- Los datos van en un repositorio privado aparte para que el repositorio público no exponga nombres de proyectos de clientes.
- **Una entrada por sesión** (v0.3.0). Con un solo estado por persona, cada sesión abierta pisaba a las otras: la del playbook (fuera de un repositorio) borraba la del CRM. Ahora cada sesión reemplaza solo su entrada, al cerrarse saca solo la suya, y el panel elige la principal con `elegirPrincipal` (activa, en repo, con tarea, más reciente). `/oficina fuera` es de la persona (`ausente`), no de una sesión.
- `$.store` es de la máquina y lo comparten todas las sesiones: lo propio de cada sesión (hora de inicio, tarea fijada) se guarda indexado por id de sesión.
- La cabecera SVG lleva solo lo que casi no cambia (avatar, nombre, estado). El tiempo ("desde, lleva") va en una línea de texto: si va adentro, el SVG se recarga cada minuto y mientras carga la superficie muestra el `alt`.
- El aviso de choque cuenta también archivos sin commitear (`git status --porcelain`).
- Tipografías: las de marca (Manrope, Barlow, Source Serif) no se instalan en las máquinas; el SVG usa Segoe UI con fallback.

## Lo que aprendimos de las superficies (no repetir errores)

- La superficie `vscode` **ignora** `margin`, `padding`, `gap`, `size` y `weight` de Box/Text y no respeta `flexDirection="row"`: apila. El aire se hace con líneas ` `, sangría con ` ` y un SVG que dibuja su propio fondo.
- En `terminal` la tabla de elementos expone `Svg` pero lo dibuja vacío: decidir por `e.surface !== 'terminal'`, nunca por `'Svg' in tabla`.
- La sesión que abre la app de escritorio llega al motor como SDK (`isInteractive: false`): no condicionar nada a `isInteractive`.
- `desktop` no tiene `Image`: los avatares son SVG con iniciales.
- Para probar un render en tests: responder `clock.now` con `on('clock.now', () => ({ value }))`, y en `desktop` buscar la cabecera por `ui.find({ type: 'Svg' })?.props.alt`.

## Cómo publicar un cambio

1. Editar, luego `claude plugin validate .` y `claude plugin test .` (11 tests). Tipos: `tsc` con el `tsconfig` que indica el encabezado de `.claude-plugin/types/claude-code/index.d.ts`, fuera de la carpeta.
2. Subir `version` en `.claude-plugin/plugin.json` (sin eso `claude plugin update` no ve el cambio).
3. Commit convencional en español, sin atribución de IA, y `git push origin main`.
4. En cada máquina: `claude plugin marketplace update quintech`, `claude plugin update oficina`, y `/reload-plugins` en la sesión.

## Pendientes

- Probar desde un repositorio con rama `feat/N-slug` para ver tarea y talle reales.
- Campo "Estimado" en el tablero si se quiere un "cuánto falta" de verdad.
- Sin verificar: qué hace el diálogo de Claude cuando el widget responde primero (no se intenta cerrarlo).

## Reglas

- Español en código, comentarios, commits y documentación; identificadores sin tildes ni ñ.
- Nunca guardar credenciales en texto plano: las claves de API van al Administrador de credenciales de Windows (#23); el mod usa el `gh` autenticado de cada máquina.
- Sin `Co-Authored-By` ni atribución de IA en commits.
- Este archivo se carga entero en cada sesión: no crece con cada entrega. El detalle de una feature va a `docs/contexto/<área>.md` (uno nuevo si el área no existe); acá solo cambia la línea del área en "Contexto por área". Tope: unos 20 KB.
