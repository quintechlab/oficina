# Avis en el celular · barra de vidrio — dirección

> Opción 2 de la segunda ronda del boceto `docs/diseno/bocetos/avis-celular.html` (2026-12-02), elegida por Quintana con la card «Opción 2 (Recomendado)»: barra de vidrio **Sesiones · Equipo · Horas** y **Consultas** como botón redondo aparte, donde asoma Claude, con el contador.
> Feature: `odd/tasks/avis-celular.md` (S1 a S5, T1). Evoluciona `docs/diseno/estilo-avis-ux.md` (en adelante **EA**): todo lo que este documento no nombra sigue como está allí (paleta, tipografías, Avis, poses y bucles). No hay paleta nueva.
> El boceto es la referencia visual. Donde el boceto y este documento difieren, gana este documento (sección 17 lista las diferencias).

---

## 1. Brief

| | |
|---|---|
| **Qué** | Una app web instalable (PWA) para el iPhone que muestra lo mismo que Avis en la PC, **solo para ver**: tus sesiones de Claude Code, las del compañero, las preguntas pendientes y tus horas. |
| **Para quién** | Quintana, lejos de la PC, con el celular en la mano unos segundos. |
| **Acción principal** | Enterarse de que Claude espera una respuesta y abrir la app de Claude para darla (Remote Control). Cuando no hay pregunta, solo mirar. |
| **Lo que no hace** | No manda mensajes, no frena ni cierra sesiones. Desde el 02/12 sí responde las preguntas de tus sesiones, por el buzón privado `avis-privado` (S8; detalle en `docs/contexto/movil.md`): es el único canal hacia la PC. Fuera de esta versión: tareas, hábitos, charla, proyectos, muesca, configuración del widget. |
| **Regla de oro** | Una pantalla, una cosa (S5: «se ve demasiada informacion en pantalla»). Lo que una pantalla no necesita va a la pantalla de detalle. |
| **Vara** | `webs portfolio/brasa-noble`: dirección intencional, movimiento de autor, impecable a 375, accesible, 60 fps en un iPhone medio. |
| **Ancho** | Solo celular. Diseño a 375 × 812 (iPhone de referencia); de 320 a 430 de ancho sin cambios de estructura (sección 12). |

## 2. Concepto

**La oficina nocturna en el bolsillo, detrás de un vidrio.** El celular sigue siendo el recorte de noche de EA 2: negro, crema y una sola luz ámbar. Lo nuevo es el vidrio: una píldora flotante, translúcida, por la que pasa el contenido al desplazarse, y al lado una burbuja redonda del mismo vidrio donde **Claude asoma**, como asoma desde la muesca en la PC. Cuando te pregunta algo, salta adentro de su burbuja y el contador ámbar dice cuántas preguntas esperan.

- **Palabras clave:** calmo · de un vistazo · vidrio.
- **Elemento firma:** el botón redondo de Consultas con la cara de Claude adentro. Solo Avis lo puede tener: es el mismo personaje que golpea la muesca del escritorio, ahora del otro lado de un vidrio.
- **Idea de movimiento:** el vidrio se asienta al abrir (sube y rebota apenas), la lente de la pestaña elegida se desliza y se estira como una gota al cambiar de pestaña, y Claude golpea su burbuja cuando llega una pregunta.

## 3. Arquitectura de la información

```
Primera vez (sin token)          → Configurar (sin barra)
App
├── nav.barra (siempre visible, flota abajo)
│   ├── Sesiones   #/sesiones           (inicio)
│   │   ├── Detalle de una sesión  #/sesiones/<id de sesión>
│   │   └── Ajustes                #/ajustes   (desde el Avi del título)
│   ├── Equipo     #/equipo
│   │   └── Detalle de una sesión del compañero  #/equipo/<id de sesión>
│   ├── Horas      #/horas   (Hoy · Semana)
│   └── Consultas  #/consultas  ← botón redondo, aparte de la píldora
```

- **Entrada:** abrir la app lleva a la última pestaña usada, salvo que haya preguntas pendientes y la app venga de estar cerrada o en segundo plano más de 5 min: entonces abre en **Consultas**. Un enlace directo (`#/…`) abre esa pantalla.
- **Salida:** toda pantalla de detalle tiene «‹ Volver» arriba a la izquierda con el nombre de la pestaña de origen. La barra siempre está visible, así que ninguna pantalla deja sin salida.
- **Un `h1` por pantalla:** el título grande (o el nombre del proyecto en el detalle). Los grupos son `h2`.
- **Rutas:** las rutas con `#` de arriba son la propuesta de diseño para enlaces directos; el mecanismo lo decide el orquestador (ver 15).

## 4. Usabilidad

| Pantalla | Tareas principales | Pasos | Acción principal |
|---|---|---|---|
| Sesiones | 1. ¿Alguna sesión me espera? · 2. ¿En qué anda cada una? · 3. Ver el equipo de una sesión | 0 (se ve al abrir) · 0 · 1 (tocar la fila) | Tocar una fila para ver su detalle |
| Detalle | Ver rama, subagentes, procesos y último turno de una sesión | 1 desde Sesiones o Equipo | Volver |
| Consultas | Leer la pregunta y sus opciones; ir a responder | 1 (tocar el botón redondo) · 2 (tocar «Responder en Claude») | **Responder en Claude** |
| Equipo | ¿En qué anda el compañero? | 1 | Tocar su sesión |
| Horas | ¿Cuánto llevo hoy? ¿Y la semana? ¿En qué proyecto? | 1 · 2 (tocar «Semana») · 1 | Ninguna (se mira) |
| Configurar | Pegar el token del equipo (y el de horas, opcional) | 3 (pegar, pegar, guardar) | **Guardar y ver** |

Prevención de errores antes de mostrarlos:

- **Configurar:** el botón queda deshabilitado mientras el campo del equipo esté vacío; el token se prueba contra GitHub antes de guardarlo; un error nunca borra lo pegado; «Mostrar» deja revisar lo pegado.
- **Responder (reemplazado el 02/12, S8):** en las sesiones que publican `respondeCelular` las opciones son controles (nada viene elegido, «Otra respuesta» para texto libre) y solo «Enviar» manda; en las demás sigue siendo de solo lectura con «Responder en Claude».
- **Olvidar los tokens:** se confirma en el mismo botón («¿Olvidar? Sí», 3 s), como «Cerrar sesión» en la PC (`docs/diseno/cerrar-sesion-ux.md`).
- **Datos viejos:** si la lectura falla, se ven los últimos datos con la hora de la última lectura buena en rojo; nunca se borran ni se atenúan (EA 3.1: prohibido bajar la opacidad del texto).

Mientras espera: la primera lectura muestra el estado «Cargando» (8.1). Las lecturas siguientes no muestran nada que se mueva: solo se actualiza «al día · hace N s».

---

## 5. Pantallas de las pestañas

Todas comparten el **marco de pantalla** (sección 9.3): franja del sistema arriba, título grande, una línea mono de estado y el contenido, con 128 px de aire abajo para que lo último quede por encima de la barra.

### 5.1 Tus sesiones (`#/sesiones`)

```
[título grande] Tus sesiones                       [Avi base 40 = botón Ajustes]
[línea mono]    ● al día · hace 20 s
[lista]         fila · fila · fila …
```

- **Título:** «Tus sesiones» (`h1`).
- **Botón Ajustes:** el Avi base (copete, pose `esperando`) de 40 px, a la derecha del título, dentro de una zona de toque de 44 × 44. Nombre accesible «Ajustes». Lleva a 7.4.
- **Línea de estado** (mono, `--tm-mono`, `--tenue`): punto verde (`--verde`) y «al día · hace {t}», donde `{t}` es el tiempo desde la **última lectura buena** (no desde el `actualizado` del comentario): «hace 5 s», «hace 1 min». Con error, ver 8.4.
- **Lista:** una fila por sesión propia (sección 6.1), separación de 10.
- **Orden de las filas:** 1) con pregunta pendiente (`animoSesion` = `teEspera`), 2) trabajando (`animoSesion` en `ANIMOS_DE_TRABAJO`), 3) esperando tu mensaje, 4) dormidas o inactivas (`dormida()` o `animoSesion` = `inactiva`). Dentro de cada grupo, la de `actualizado` más reciente primero.
- **Vacío:** 8.2.

### 5.2 Consultas (`#/consultas`, el botón redondo)

```
[título grande] Consultas
[línea mono]    ● 2 pendientes · catalogo las espera juntas
[tarjeta]       una pregunta
[tarjeta]       otra pregunta
[nota mono]     Se abre la app de Claude. Avis solo muestra.
```

- **Qué entra:** solo las preguntas de **tus** sesiones (decisión abierta 16.1). Una tarjeta por **ítem** de pregunta (una llamada a AskUserQuestion puede traer varios ítems), igual que `preguntasPendientes` de `logica.js`.
- **Orden:** la que espera hace más tiempo primero (`desde` ascendente); los ítems de una misma llamada, en su orden.
- **Línea de estado:** punto ámbar y «{n} pendiente(s)». Si todas son de la misma sesión y son más de una, se suma « · {proyecto} las espera juntas». Si son de varias sesiones: « · en {k} sesiones».
- **Tarjeta de consulta** (6.2).
- **Nota final** (mono, centrada, `--tenue`): «Se abre la app de Claude. Avis solo muestra.»
- **Vacío:** 8.3.

### 5.3 Equipo (`#/equipo`)

```
[título grande] Equipo
[línea mono]    ● al día · hace 20 s
[persona]       (NC) Campos · 1 sesión abierta
[rótulo]        SUS SESIONES
[lista]         fila de sesión del compañero
[nota]          🔒 Las horas son privadas: acá no se ven las suyas.
```

- **Una sección por compañero** (hoy es uno; con más, una sección por persona, ordenadas por nombre como `companeros()` de `equipo.js`).
- **Persona:** círculo de 56 en `--s3` con anillo interior `#3A3A40` y las iniciales en Manrope 800 19 (decisión abierta 16.4); a la derecha el nombre (`nombre`) en 22 / 800 y una línea mono `--crema2`:
  - «{n} sesión abierta» / «{n} sesiones abiertas»,
  - «Sin sesiones abiertas» si no tiene ninguna,
  - «Fuera» si `ausente` es true (aunque tenga sesiones; sus sesiones se siguen listando).
- **Iniciales:** la primera letra de las dos primeras palabras de `nombre`, en mayúsculas («Nicolás Campos» → «NC», «Campos» → «C»).
- **Rótulo** «Sus sesiones» y la lista de filas (6.1) con el mismo orden de 5.1. Tocar una fila abre su detalle (7.1) con «‹ Equipo».
- **Nota de privacidad** (mono, `--tenue`, ícono de candado de 13): «Las horas son privadas: acá no se ven las suyas.»
- **Sin compañeros** en el comentario: 8.2 (variante Equipo).

### 5.4 Horas (`#/horas`)

```
[título grande] Horas                          [Hoy | Semana]
[cifra]         5h40
[línea mono]    trabajadas hoy · solo vos las ves
[semana]        L M X J V S D (barras)
[rótulo]        HOY POR PROYECTO  /  ESTA SEMANA POR PROYECTO
[grupo]         proyecto · total · barra · ramas
```

- **Selector** «Hoy · Semana» a la derecha del título: dos botones con `aria-pressed`, 44 de alto, en una cápsula `--s1` con borde `--linea`; el elegido va en `--s3` con anillo interior `#3A3A40`. Por defecto **Hoy**. No hay «Todo» (la PC lo tiene; el celular no: decisión de esta dirección, ver Decisiones y supuestos).
- **Cifra:** el total del período en `--tm-cifra` (72 / 0.9, 800). Formato: el de `duracionCorta()` de `horas.js` partido en número y unidad: «5h40» se dibuja «5» + «h» en 34 `--crema2` + «40»; «40m» se dibuja «40» + «min» en 34; «2h» se dibuja «2» + «h». Sin nada: «0» + «min».
- **Línea bajo la cifra** (mono `--tenue`): Hoy: «trabajadas hoy · solo vos las ves». Semana: «esta semana, desde el lunes · solo vos las ves».
- **Semana:** una tarjeta `--s1` (radio `--rm-grupo`) con 7 columnas lunes a domingo, siempre visible en los dos períodos. Cada columna: el valor arriba en mono 10.5 `--crema2` («7h05», con `duracionCorta`), la barra (ancho máx. 26, radio 6, alto proporcional al día más largo de la semana, máx. 64 px, mín. 4) y la letra abajo (L M X J V S D, mono 10.5 `--tenue`). Hoy: barra y letra en `--ambar`. Días futuros o sin nada: barra de 4 px en `--s2` y sin valor.
- **Por proyecto:** rótulo «Hoy por proyecto» o «Esta semana por proyecto» y un grupo (6.4) con una fila por proyecto (repo):
  - nombre del proyecto (16.5 / 800) y su total a la derecha (16.5 / 800, cifras tabulares, formato `duracion()` sin «min» final cuando hay horas: «2 h 20»),
  - barra de 4 px: ancho = total del proyecto ÷ el del proyecto más largo; `--ambar` si algún agente trabaja ahí ahora (`activa`), si no `--crema2`,
  - debajo, una línea mono `--tenue` con sus ramas: «feat/71-avis-celular 1 h 50 · feat/66-sesiones-fantasma 0 h 30». Fuera de un repo: «fuera de un repo».
  - Orden: el de actividad más reciente primero (como `resumenHoras`).
  - Las filas no son controles en esta versión.
- **Sin token de horas, sin datos o con error:** 8.5.

---

## 6. Componentes

### 6.1 Fila de sesión (`a.ses`)

Un enlace a la pantalla de detalle. Grilla `auto 1fr auto`, separación 12, alto mínimo 86, relleno 12 / 16 / 12 / 10, `--s1`, borde `--linea`, radio `--rm-fila` (22).

| Parte | Qué muestra | Medida |
|---|---|---|
| Avi de Claude | La pose de `poseAvi(animoSesion(s))` (EA 5.4) | 54 px, `aria-hidden` |
| Título | Nombre del proyecto (`nombreProyecto(repo)`); `repo` null → «fuera de un repo». Si dos filas de la misma lista comparten `repo`, el título suma « · #{tarea}» o, sin tarea, « · {rama}» | Manrope 18 / 1.15, 800, −0.025em; una línea, con elipsis |
| Línea | `textoActividad(s)` tal cual (por ejemplo «ahora · coordinando el equipo», «dormida · sin turnos hace 40 min»), con el punto y el color de EA 5.4 | Manrope 14 / 1.3, 700; una línea, con elipsis |
| Tiempo | `tiempoRelativo(s.inicio)` («1 h 50»); sin `inicio`, no se muestra | mono 11, `--crema2` |
| Chevron | `›` dibujado con bordes de 2 px `--tenue` | 8 × 8 |

- **Con pregunta pendiente:** borde ámbar al 45 %.
- **Estados:** al pasar el dedo o el mouse, borde `--linea-hover` (200 ms); `:active`, escala .985 (140 ms); foco visible, anillo de 2 px `--crema` a 3 px. Deshabilitado: no existe.
- **Nombre accesible:** «{proyecto}, {línea}, lleva {tiempo}». El Avi es `aria-hidden`.

### 6.2 Tarjeta de consulta (`article.cons`)

`--s1`, borde ámbar al 50 %, radio `--rm-consulta` (24), relleno 16, `--brillo-pregunta` (EA 3.5). Separación de 14 entre tarjetas. `aria-labelledby` apunta al texto de la pregunta.

1. **Cabecera:** el Avi de quien pregunta en `teEspera`, 44 px (Claude, o el subagente con su personaje si `agente` no es null: `personajeSubagente`, como mascotas-avi-ux.md 7.3). A la derecha:
   - «{proyecto} · #{tarea}» en 15 / 800 (sin tarea: «{proyecto} · {rama}»),
   - mono 11 `--ambar`: «{Quien} te pregunta · hace {t}» con una sola pregunta; «pregunta {i} de {n} · hace {t}» cuando la llamada trae varios ítems. `{t}` = `tiempoRelativo(desde)`. `{Quien}` = «Claude» o el nombre del subagente.
2. **Pregunta** (`item.pregunta`): Manrope 20 / 1.28, 800, −0.025em, `text-wrap: pretty`, 14 arriba y 10 abajo.
3. **Modo** (solo si `item.multiple`): mono 11 `--violeta`: «Se pueden elegir varias».
4. **Opciones:** `ol` de solo lectura. Cada opción en una fila de alto mínimo 40 con filete superior `--linea`: el número en mono 11 `--tenue` y la etiqueta (`etiquetaOpcion(etiqueta).texto`) en 14.5 / 600 `--crema2`. Si `recomendada`, a la derecha el rótulo «Recomendada» (mono 10.5 ámbar, borde ámbar al 45 %, píldora). **Las descripciones no se muestran** (menos información; se leen en Claude). Las opciones no tienen hover, foco ni presión: no son controles.
5. **Botón «Responder en Claude ↗»:** píldora ámbar de 52 de alto y ancho completo, Manrope 16 / 800, texto negro (11.51:1). Hover: fondo `#F7C553` (200 ms) y la flecha se corre 2 px arriba a la derecha (240 ms, `--ease`). `:active`: escala .97 (140 ms). Foco: anillo de 2 px `--crema` a 3 px. Abre la app de Claude (sección 15, hueco H1).

### 6.3 Persona (Equipo)

Ver 5.3. No es un control.

### 6.4 Grupo (lista agrupada, como Ajustes del iPhone)

`ul` en `--s1`, borde `--linea`, radio `--rm-grupo` (20), sin separación entre filas: cada fila (alto mínimo 52, relleno 8 / 16) lleva un filete superior `--linea` que arranca a 16 del borde izquierdo (la primera no). Clave a la izquierda en 14 / 600 `--crema2`; valor a la derecha en mono 11.5 `--crema`, alineado a la derecha. Rótulo del grupo encima: mono 11, 0.12em, mayúsculas, `--tenue`, 26 arriba y 10 abajo (es el `h2`).

### 6.5 Barra de vidrio y botón redondo

Sección 10.

---

## 7. Pantallas de detalle

### 7.1 Detalle de una sesión (`#/sesiones/<id>` y `#/equipo/<id>`)

```
‹ Tus sesiones            (o ‹ Equipo)
[Avi 92]  [#71]
          oficina                     ← h1
          ● ahora · coordinando el equipo
SESIÓN            Tarea #71 · Rama · Desde · Último turno · Hoy en esta rama
PREGUNTAS         (si hay) 2 preguntas esperan › → Consultas
EQUIPO · 3        una fila por subagente
EN SEGUNDO PLANO · 1   una fila por proceso
```

- **Volver:** «‹ Tus sesiones» o «‹ Equipo» (Manrope 16 / 700, `--ambar`, zona de 44), arriba a la izquierda. Vuelve con la salida de 9.2.
- **Cabecera:** Avi de Claude de 92 en su pose; a la derecha, el tag «#{tarea}» (negro sobre ámbar, mono 11, radio 6) o «sin tarea» (`--s3`, `--crema2`); el nombre del proyecto como `h1` (28 / 1.05, 800, −0.04em); la línea `textoActividad` (6.1).
- **Grupo «Sesión»** (6.4), en este orden; una fila sin dato no se dibuja:
  | Clave | Valor | Dato |
  |---|---|---|
  | Tarea | «#71» | `tarea` |
  | Rama | «feat/71-avis-celular» | `rama` |
  | Desde | «14:20 · lleva 1 h 50» (hora de Argentina) | `inicio` |
  | Último turno | «hace 1 min» | `ultimoTurno` |
  | Hoy en esta rama | «1 h 50» | horas (`resumenHoras` 'hoy', la feature `repo`+`rama`); **solo en tus sesiones y solo con el token de horas** (hueco H3) |
- **Fila «Preguntas»** (solo si la sesión tiene preguntas; grupo propio sin rótulo): punto ámbar, «{n} pregunta(s) espera(n)» en 14 / 700 `--ambar` y chevron. Lleva a Consultas. No existe en las sesiones del compañero (16.1).
- **Grupo «Equipo · {n}»:** una fila por subagente de `agentes`, en el orden en que se lanzaron (EA 4.4): Avi de 38 en `poseAvi(animoSubagente(a))` con su personaje; nombre en 14.5 / 800 con el color del personaje; debajo la `tarea` en 13 `--crema2` (una línea, elipsis); a la derecha el estado en mono 11 con el color del estado: «escribe · {t}», «lee · {t}», «listo · hace {t}», «falló · hace {t}» (`tiempoSubagente`). Sin subagentes, el grupo no se dibuja. Los `pasos` y la `actividad` del subagente no se muestran en esta versión.
- **Grupo «En segundo plano · {n}»:** una fila por `procesos[]`: anillo celeste que gira (14 px, borde 2 `#2A2A31` con el tramo superior `--celeste`, 1,1 s lineal), la `descripcion` en mono 12 `--celeste` (una línea, elipsis) y «hace {t}» (`tiempoRelativo(desde)`) a la derecha.
- **No se muestran** en esta versión: `conversa`, `archivos`, `nota`, `enCola`, `enTurno` como texto propio.
- **Si la sesión se cierra mientras se mira:** la pantalla queda con los últimos datos y arriba aparece el aviso (mono 11, `--crema2`, `role="status"`): «Esta sesión se cerró. ‹ Volver». La barra sigue igual.

### 7.2 Configurar (primera vez, `#/configurar`)

Sin barra. Una sola columna:

1. Avi base de 64 (`role="img"`, «Avis»), 22 de aire.
2. `h1` «Conectá Avis» (24 / 800).
3. Texto (14.5 `--crema2`): «Avis lee la presencia del equipo en GitHub. Pegá un token de solo lectura: queda guardado en este celular.»
4. **Campo «Token del equipo»** (rótulo mono 11 mayúsculas `--crema2`): `input type="password"`, alto 48, radio 12, fondo `--negro`, borde `--linea` → `--ambar` con el foco, mono 13, `autocomplete="off"`, `autocapitalize="off"`, `spellcheck="false"`, placeholder «github_pat_…». A la derecha, adentro, el botón «Mostrar» / «Ocultar» (44 × 44, Manrope 13 / 700 `--crema2`). Ayuda debajo (mono 11 `--tenue`): «Fine-grained · solo oficina-datos · Issues: lectura».
5. **Campo «Token de tus horas · opcional»**: igual. Ayuda: «Tu repositorio privado de horas · Contenido: lectura» (hueco H2: el repositorio y su permiso todavía no existen).
6. **Botón «Guardar y ver»** (píldora ámbar, 52, ancho completo, 26 arriba). Deshabilitado mientras el campo del equipo esté vacío: `--s3` con texto `--tenue` y `aria-disabled="true"` (nunca opacidad sobre texto).
7. **Mientras prueba:** el botón dice «Probando…» y no se puede tocar; los campos quedan como están.
8. **Errores** (debajo del campo que corresponde, mono 11 `--rojo`, `aria-describedby`, `aria-invalid="true"`), solo después de tocar «Guardar y ver»; lo pegado se conserva:
   - 401: «Este token no es válido o venció.»
   - 403 o 404 del repositorio: «Este token no ve oficina-datos. Dale acceso de lectura a sus Issues.» (para horas: «Este token no ve tu repositorio de horas.»)
   - Sin red: «No hay conexión. Probá de nuevo.»
   - Si el token no empieza con `github_pat_`: aviso **antes** de probar, en `--crema2` (no es error): «Parece un token clásico. Usá uno fine-grained de solo lectura.» Se puede guardar igual.
9. **Salió bien:** pasa a Tus sesiones con la entrada de pantalla (9.1). Si el de horas falló pero el del equipo no, se guarda el del equipo y Horas muestra 8.5.
10. **Agregar a inicio** (solo si la app no corre instalada, `display-mode: standalone` falso): una tarjeta `--s1` arriba de todo con el ícono de compartir del iPhone dibujado en 16 px y «Para tenerla como app: Compartir › Agregar a inicio.» (13.5 `--crema2`). No se puede cerrar; desaparece sola al abrirla instalada.

### 7.3 Token vencido o inválido durante el uso

Cuando una lectura devuelve 401 con el token del equipo:

- Sesiones, Equipo y Consultas reemplazan su contenido por una tarjeta centrada: Avi de Claude de 96 en `fallo`, «El token del equipo venció o ya no es válido.» (18 / 800), «Creá uno nuevo en GitHub y pegalo acá.» (14.5 `--crema2`) y el botón ámbar «Cambiar el token» que abre Ajustes (7.4) con el foco en ese campo.
- La barra sigue visible. El contador del botón redondo desaparece (no se sabe cuántas hay).
- Con 401 en el token de horas, lo mismo pero solo en Horas: «El token de tus horas venció o ya no es válido.»

### 7.4 Ajustes (`#/ajustes`, desde el Avi del título de Tus sesiones)

Pantalla empujada, con «‹ Tus sesiones». Barra visible, Sesiones elegida.

- `h1` «Ajustes».
- Grupo «Tokens» (6.4): «Equipo» → «guardado · termina en {últimos 4}» y el botón «Cambiar» (44, `--ambar`); «Horas» → lo mismo, o «sin token» y «Agregar». «Cambiar» o «Agregar» abre el campo en el lugar (el de 7.2, con «Guardar» y «Cancelar»).
- Botón secundario «Olvidar los dos tokens» (`--s3`, 44, `--rojo`): primer toque cambia a «¿Olvidar? Sí» por 3 s; el segundo borra los dos y lleva a Configurar.
- Pie (mono 11 `--tenue`): «Avis solo lee. Para responder o escribirle a una sesión, usá Remote Control en la app de Claude.»

---

## 8. Estados de carga, vacío y error

### 8.1 Cargando (primera lectura después de abrir)

En la pestaña que corresponda, debajo del título: el Avi de Claude de 96 en `esperando`, centrado, y «Buscando sesiones…» (14.5 `--crema2`). Sin spinner y sin esqueleto (EA 4.6). El botón redondo muestra la cara en `esperando` y sin contador. En Horas: «Leyendo tus horas…». Si tarda más de 8 s, debajo aparece (mono 11 `--tenue`): «GitHub tarda en contestar.»

### 8.2 Vacío

| Pantalla | Avi | Texto principal (18 / 800) | Texto secundario (14.5 `--crema2`) |
|---|---|---|---|
| Tus sesiones | Claude 120, `durmiendo` | No hay sesiones de Claude Code abiertas. | Cuando abras una en la PC, aparece acá. |
| Equipo, sin compañeros | Avi base 96, `esperando` | Todavía no hay nadie más en la presencia. | Cuando un compañero abra una sesión, aparece acá. |
| Equipo, compañero sin sesiones | (sin Avi) | La sección de la persona muestra «Sin sesiones abiertas» y no dibuja lista. | — |

### 8.3 Consultas vacío (0 preguntas)

Claude de 96 en `esperando`, «Nada pendiente.» (18 / 800) y «Cuando Claude te pregunte algo, aparece acá y en el botón.» El botón redondo sigue visible y se puede tocar (decisión, ver Decisiones y supuestos): sin contador y con la cara de Claude en `esperando` (o `durmiendo` si no hay sesiones propias o todas están dormidas).

### 8.4 Sin conexión o error de lectura

- **Con datos anteriores:** todo se sigue viendo igual, sin atenuar. La línea de estado cambia a punto `--rojo` y «sin conexión · datos de hace {t}» (`{t}` = desde la última lectura buena). Arriba de la lista, una tarjeta `--s1` con borde rojo al 35 %, radio 12, mono 11 `--rojo`, `role="status"`: «Sin conexión. Se ven los últimos datos; vuelvo a probar solo.» Se reintenta al volver la red (`online`), al volver a la app y cada 30 s.
- **Límite de GitHub** (403 o 429 con límite agotado): la misma tarjeta con «GitHub pide esperar. Vuelvo a probar a las {HH:MM}.» (hora del reinicio que da la respuesta, en hora de Argentina).
- **Sin datos anteriores:** Claude de 96 en `fallo`, «No se pudo leer la presencia.» (18 / 800), «Revisá la conexión.» y el botón secundario «Probar de nuevo» (44, `--s3`).

### 8.5 Horas sin token, sin datos o con error

| Caso | Qué se ve |
|---|---|
| Sin token de horas | Avi base 96, «Tus horas viven en tu repositorio privado.» y «Sumá su token para verlas acá.»; botón ámbar «Agregar el token» → Ajustes. |
| Nada hoy | La cifra «0 min», la semana como siempre y, en lugar del grupo, «Nada trabajado hoy.» (14.5 `--crema2`). |
| Nada esta semana | Cifra «0 min», las 7 barras de 4 px y «Nada esta semana todavía.» |
| Error de lectura | Como 8.4, con «Sin conexión. Se ven las últimas horas leídas.» |

---

## 9. Sistema visual

### 9.1 Paleta

Sin cambios: los tokens de EA 3.1, con sus contrastes medidos. Roles en el celular:

- `--negro`: fondo de la app y de la franja del sistema (`theme-color` `#000000`).
- `--s1`: filas, tarjetas, grupos, selector. `--s2`: barras vacías. `--s3`: botón secundario, opción elegida del selector, círculo de iniciales.
- `--ambar`: lo que te espera (pregunta, contador, botón principal), lo que trabaja (líneas y barras activas), la pestaña elegida y el enlace «Volver». Nada más.
- `--rojo`: errores y la línea «sin conexión».
- Los colores de personaje (rosa, celeste, verde, violeta) solo en los nombres y Avis de los subagentes, como en la PC.

### 9.2 Tipografía (escala del celular)

Manrope y Martian Mono (EA 3.2), empaquetadas con la app (`widget/src/fuentes/`). La escala sube uno o dos escalones respecto del escritorio: en un celular a la distancia del brazo, 12.5 se lee chico. Piso: 10.5 (mono) y 11 (Manrope).

| Token | Fuente | Tamaño / interlínea | Peso | Tracking | Uso |
|---|---|---|---|---|---|
| `--tm-titulo` | Manrope | 34 / 1 | 800 | −0.045em | Título grande de cada pestaña (`h1`). Decisión abierta 16.5 |
| `--tm-h1` | Manrope | 28 / 1.05 | 800 | −0.04em | Proyecto en el detalle |
| `--tm-cifra` | Manrope | 72 / 0.9 | 800 | −0.06em | Cifra de Horas (unidad en 34, −0.02em, `--crema2`) |
| `--tm-preg` | Manrope | 20 / 1.28 | 800 | −0.025em | Texto de la pregunta |
| `--tm-fila` | Manrope | 18 / 1.15 | 800 | −0.025em | Proyecto en la fila |
| `--tm-cta` | Manrope | 16 / 1 | 800 | −0.01em | «Responder en Claude», «Guardar y ver» |
| `--tm-cuerpo` | Manrope | 15 / 1.5 | 500 | 0 | Textos de vacío y configuración (14.5 en secundarios) |
| `--tm-linea` | Manrope | 14 / 1.3 | 700 | 0 | Línea de estado de la sesión |
| `--tm-op` | Manrope | 14.5 / 1.3 | 600 | 0 | Opción de una pregunta, clave de grupo (14) |
| `--tm-tab` | Manrope | 11 / 1 | 700 | 0 | Rótulo de pestaña |
| `--tm-mono` | Martian Mono 75 | 11 / 1.4 | 500 | 0 | Tiempos, ramas, estados, notas |
| `--tm-rotulo` | Martian Mono 75 | 11 / 1 | 500 | 0.12em, mayúsculas | Rótulos de grupo (`h2`) |
| `--tm-mono-s` | Martian Mono 75 | 10.5 / 1 | 500 | 0 | Valores y letras de la semana, «Recomendada» |

### 9.3 Espaciado y marco de pantalla

- **Márgenes laterales:** `max(16px, env(safe-area-inset-left))` y lo mismo a la derecha.
- **Franja del sistema:** `position: sticky; top: 0`, alto `env(safe-area-inset-top)` + 8, degradé de `--negro` al 70 % a transparente, para que el contenido no se lea detrás de la hora.
- **Título grande:** 6 arriba, 4 abajo; línea de estado 8 arriba y 18 abajo.
- **Entre filas:** 10. **Entre tarjetas de consulta:** 14. **Antes de un rótulo de grupo:** 26; después: 10.
- **Aire abajo de toda pantalla con barra:** `calc(66px + var(--barra-abajo) + 40px)` (≈ 130 en un iPhone con indicador de inicio).
- Base 2 de EA 3.3 para todo lo demás.

### 9.4 Radios

EA 3.4 más tres del celular: `--rm-fila: 22px` (fila de sesión), `--rm-consulta: 24px` (tarjeta de consulta), `--rm-grupo: 20px` (grupo, tarjeta de la semana). Píldoras: `--r-pildora`. Campos: 12.

### 9.5 Profundidad

Escalón de superficies (EA 3.5). Sombras solo en: la tarjeta de consulta (`--brillo-pregunta`), la barra y el botón redondo (10). Sin texturas.

### 9.6 Íconos de la barra

Trazo de 1.8, puntas redondas, en una caja de 24 × 24, `currentColor`, sin relleno. Están dibujados en el boceto (`<symbol id="i-sesiones">`, `i-equipo`, `i-horas`) y se copian tal cual:

- **Sesiones:** un huevo con antena (la silueta de Claude).
- **Equipo:** dos huevos superpuestos.
- **Horas:** un reloj.

### 9.7 Ícono de la app

El Avi base (copete ámbar, pose `esperando`, sin luz de piso) centrado al 62 % sobre `#000000`, sin texto. Tamaños 180 (`apple-touch-icon`), 192 y 512 (manifiesto), y 512 `maskable` con el Avi al 50 %. Nombre en el inicio: «Avis».

---

## 10. La barra de vidrio y el botón redondo

### 10.1 Medidas y lugar

| | Píldora (`nav.barra`) | Botón redondo (`a.lente-btn`) |
|---|---|---|
| Posición | `position: fixed` | `position: fixed` |
| Abajo | `--barra-abajo: max(14px, calc(env(safe-area-inset-bottom) - 10px))` (24 en un iPhone con indicador de inicio de 34) | igual |
| Izquierda | `max(14px, env(safe-area-inset-left) + 8px)` | — |
| Derecha | `calc(max(14px, env(safe-area-inset-right) + 8px) + 66px + 10px)` | `max(14px, env(safe-area-inset-right) + 8px)` |
| Tamaño | alto 66, ancho el que queda (≈ 271 a 375) | 66 × 66 |
| Radio | 999 | 50 % |
| Relleno | 5 | — |
| Contenido | 3 pestañas, grilla de 3 columnas iguales, separación 2 | la cara de Claude y el contador |

El `meta viewport` lleva `viewport-fit=cover`. La barra queda por encima de todo (`z-index` propio) y **no se achica ni se esconde al desplazar** (decisión abierta 16.6): el contenido pasa por debajo.

### 10.2 El vidrio

```css
--vidrio: rgba(30, 30, 35, .6);
--vidrio-solido: #1D1D21;          /* = --s3 */
background:
  linear-gradient(180deg, rgba(255,255,255,.10), rgba(255,255,255,.02) 55%, rgba(255,255,255,.05)),
  var(--vidrio);
backdrop-filter: blur(20px) saturate(190%);
-webkit-backdrop-filter: blur(20px) saturate(190%);
box-shadow:
  inset 0 1px 0 rgba(255,255,255,.28),     /* filo de luz arriba */
  inset 0 -1px 0 rgba(255,255,255,.07),
  inset 0 0 0 1px rgba(255,255,255,.09),   /* borde del vidrio */
  0 14px 34px -10px rgba(0,0,0,.85),
  0 2px 6px rgba(0,0,0,.4);
```

- **Brillo especular:** un `::before` que cubre la pieza con `radial-gradient(90% 70% at 18% -10%, rgba(255,255,255,.22), transparent 55%)` y `radial-gradient(60% 60% at 95% 120%, rgba(255,255,255,.08), transparent 60%)`, sin eventos.
- Es una aproximación con CSS: no hay refracción ni deformación como en iOS 26 (decisión abierta 16.7).

### 10.3 Pestaña

- `a.tab` con `aria-current="page"` en la elegida. Alto mínimo 56, radio 999, columna con ícono de 24 y rótulo `--tm-tab`, separación 3.
- **Color:** `--crema` con `text-shadow: 0 1px 3px rgba(0,0,0,.55)` y el ícono con `drop-shadow(0 1px 2px rgba(0,0,0,.5))`, para leerse sobre lo que pasa por debajo.
- **Elegida:** ícono y rótulo `--ambar`, sobre la **lente**: `linear-gradient(180deg, rgba(255,255,255,.16), rgba(255,255,255,.05)), rgba(10,10,12,.55)`, con `inset 0 1px 0 rgba(255,255,255,.3)`, `inset 0 0 0 1px rgba(255,255,255,.08)` y `0 4px 12px -4px rgba(0,0,0,.5)` (decisión abierta 16.3). La lente es **una sola pieza** que se mueve entre pestañas (11.3).
- **Hover** (con mouse): rótulo `#FFFFFF`, y la lente aparece al 45 % en esa pestaña. **`:active`:** la lente se achica a .94 (140 ms). **Foco visible:** anillo de 2 px `--crema` a 3 px.
- **Colores forzados** (`forced-colors: active`): la pestaña elegida lleva `outline: 2px solid CanvasText`, porque la lente es un fondo y ese modo lo quita.

### 10.4 Botón redondo de Consultas

- Mismo vidrio que la píldora (10.2), con su brillo especular.
- **Cara de Claude:** un Avi de 52 recortado en el círculo (contenedor con `overflow: hidden` y radio 50 %), corrido 7 a la derecha y 10 abajo, de modo que se vean la antena, los ojos y el pico y el cuerpo quede cortado por el borde: Claude **asoma**. Sin luz de piso ni sombra de contacto (símbolo `c-asoma` del boceto).
- **Pose:**
  - con preguntas: `teEspera` (salta, EA 5.3) y el contador;
  - sin preguntas: `esperando` (respira y parpadea);
  - sin sesiones propias o todas dormidas: `durmiendo`;
  - token vencido o sin datos: `esperando`, sin contador.
- **Contador:** cuántos ítems de pregunta esperan en tus sesiones (los mismos de 5.2). Píldora ámbar de 18 de alto, ancho mínimo 20, relleno 0 / 5, radio 9, Manrope 11 / 800 negra (11.51:1), con una colita abajo a la izquierda (como la burbuja «!» de los Avis). Va arriba a la derecha del botón (−4 / −2). De 10 en adelante: «9+».
- **En Consultas:** `aria-current="page"` y el anillo `inset 0 0 0 1.5px rgba(242,182,50,.7)` más un halo `0 0 22px -6px rgba(242,182,50,.55)`.
- **`:active`:** escala .94 (140 ms). **Foco:** anillo de 2 px `--crema` a 3 px.
- **Nombre accesible:** «Consultas, {n} pendiente(s)» o «Consultas, nada pendiente».

### 10.5 Sin transparencia

- `@media (prefers-reduced-transparency: reduce)` y `@supports not (backdrop-filter)` (con y sin prefijo): fondo `--vidrio-solido` (`#1D1D21`), sin `backdrop-filter`, sin brillo especular, mismo borde `inset 0 0 0 1px #36363C`. La lente elegida pasa a `--linea-hover` (`#36363C`).
- Contraste en el sólido (EA 3.1): `--crema` sobre `--s3` 14.15; `--ambar` sobre `#36363C` ≈ 6.6 (calculado).

### 10.6 Contraste de los rótulos sobre el vidrio

El fondo real del vidrio depende de lo que pasa por debajo. Calculado (no medido en un iPhone) con el vidrio al 60 % sobre los dos casos extremos del contenido, sin contar la sombra del texto:

| Rótulo | Sobre negro | Sobre el botón ámbar pasando por debajo |
|---|---|---|
| `--crema` (pestaña) | ≈ 13:1 | ≈ 4.9:1 |
| `--ambar` sobre la lente (elegida) | ≈ 8:1 | ≈ 5.2:1 |

Los dos superan 4.5:1. Por eso la lente lleva negro al 55 % y no es una lente blanca como en iOS: con una lente clara, el ámbar sobre ámbar bajaba a ≈ 4:1. La revisión de diseño lo mide en el navegador (sección 18).

---

## 11. Navegación y movimiento

### 11.1 Vocabulario (tokens)

De EA 3.6: `--ease` `cubic-bezier(.16,1,.3,1)`, `--rebote` `cubic-bezier(.34,1.56,.64,1)`, `--d-presion` 140 ms, `--d-color` 200 ms, `--d-golpe` 1100 ms. Nuevos, solo de movimiento:

| Token | Valor | Uso |
|---|---|---|
| `--d-pantalla` | 520ms | Entrada de una pantalla de pestaña (sube 12 px y aparece) |
| `--d-escalon-m` | 50ms | Retraso entre bloques de la entrada; **tope de 8 escalones** (lo que sigue entra con el octavo) |
| `--d-empuja` | 420ms | Pantalla de detalle que entra desde la derecha (28 px) |
| `--d-vuelve` | 240ms | Pantalla de detalle que sale hacia la derecha al volver |
| `--d-lente` | 380ms | La lente que se mueve entre pestañas |
| `--d-vidrio` | 600ms | La barra y el botón que se asientan al abrir la app |
| `--d-pop` | 400ms | El contador que aparece o cambia |

Las salidas son más rápidas que las entradas. Solo se animan `transform` y `opacity`. Una lista larga nunca hace esperar: el tope de 8 escalones deja todo visible antes de 1 s.

### 11.2 Abrir la app (presupuesto: todo legible antes de 1 s)

| ms | Qué pasa |
|---|---|
| 0 | Primer cuadro: fondo negro y franja del sistema. El contenido ya está en su lugar en CSS, en su estado final. |
| 100 | El título entra (`--d-pantalla`, `--ease`); después cada bloque cada 50 ms, hasta 8. |
| 300 | La barra y el botón redondo se asientan: desde 20 px abajo, escala .94 y opacidad 0, en `--d-vidrio` con `--rebote`. |
| 620 | La lente de la pestaña elegida aparece como una gota: de escala .5 a 1 en 450 ms con `--rebote`. |
| 800 | El contador aparece (escala 0 → 1, `--d-pop`, `--rebote`). Claude ya salta dentro de su burbuja si hay preguntas. |
| ≈ 970 | Termina el último escalón. |

Al volver a la app desde segundo plano no se repite nada: solo se actualizan los datos.

### 11.3 Cambiar de pestaña

1. Toque en una pestaña distinta: la lente se desliza hasta ella en `--d-lente` con `--ease` y se estira a mitad de camino (`scaleX` 1 → 1.12 → 1). Es una sola pieza que se mueve con `transform` (ver `anchor-positioning-tab-underline` en 19 para la técnica, con `transform` en lugar de `inset`).
2. El contenido cambia sin deslizar: la pantalla nueva entra con `--d-pantalla` y la escalera de 8; la anterior se va en 140 ms con opacidad.
3. Cada pestaña recuerda su posición de desplazamiento. Volver a una pestaña la muestra donde quedó, **sin** escalera (solo opacidad, 140 ms).
4. Tocar la pestaña en la que ya estás la lleva arriba de todo (desplazamiento suave; instantáneo con movimiento reducido). Si estás en un detalle, vuelve a la raíz de esa pestaña.
5. El botón redondo se comporta como una pestaña más: lleva a Consultas (también con 0 preguntas, 8.3); tocarlo estando en Consultas sube arriba de todo. Cuando Consultas está elegida, la lente de la píldora se apaga (sale con opacidad en 140 ms) y el botón muestra su anillo ámbar.

### 11.4 Entrar y volver de un detalle

- **Entrar** (tocar una fila): el detalle entra desde la derecha 28 px con opacidad en `--d-empuja` (`--ease`); sus bloques siguen la escalera. La lista se queda en su lugar debajo. La pestaña sigue elegida.
- **Volver** («‹ Volver», el botón atrás de Android o del navegador): el detalle sale hacia la derecha 28 px con opacidad en `--d-vuelve`; la lista aparece donde estaba, sin escalera. El historial del navegador lleva una entrada por detalle (`stack-drill-down`, 19).
- En el iPhone, una app instalada no tiene el gesto de volver deslizando desde el borde: el enlace «‹ Volver» es la salida. No se agrega un gesto propio en esta versión (ver Decisiones y supuestos).

### 11.5 Llega una pregunta nueva

Con la app abierta y en cualquier pantalla:

1. El contador cambia con `--d-pop` (si aparece, desde escala 0; si sube, un pulso 1 → 1.25 → 1).
2. El botón **golpea una vez**: un anillo ámbar de 2 px sale del borde y se apaga (escala 1 → 1.18, opacidad .8 → 0, `--d-golpe`, `--ease`).
3. Claude pasa a `teEspera` y salta (EA 5.3, bucle de 2 s).
4. Una región `aria-live="polite"` oculta anuncia: «Claude te hace una pregunta en {proyecto}.» (o «{Subagente} te hace una pregunta…»).
5. Sin sonido ni vibración. No se cambia de pantalla sola.

Con la app cerrada no hay aviso (las notificaciones quedan fuera de esta versión).

### 11.6 Cambios de datos

- Cada lectura nueva reemplaza el contenido **sin** entrada: cambia el texto en el lugar. Una fila que aparece entra con opacidad y 8 px (300 ms); una que se va sale con opacidad (140 ms). No se reordena con animación.
- La línea «al día · hace N s» se actualiza cada 5 s sin movimiento.

### 11.7 Movimiento reducido

Con `prefers-reduced-motion: reduce`: todo aparece en su estado final; la lente salta a la pestaña sin deslizarse; el detalle aparece y desaparece sin desplazarse; el contador no hace pop; el golpe no existe; los Avis quedan quietos en su pose (EA 6.5) con su dibujo entero (la burbuja «!» de Claude se sigue viendo en el detalle y las tarjetas). Un cambio del ajuste con la app abierta se respeta sin repetir ninguna entrada.

---

## 12. Responsive

- **Mobile first, una sola columna.** De 320 a 430 de ancho la estructura no cambia: las filas, tarjetas y la barra se estiran. A 320 la píldora mide ≈ 216 (cada pestaña ≈ 70 de ancho, sobre el mínimo de 44).
- **Apaisado:** los márgenes laterales suman los `safe-area-inset` (9.3, 10.1); la barra no cambia de alto.
- **Texto grande del sistema:** los tamaños en `rem`; con texto grande, los títulos y las filas crecen y el título de la fila corta con elipsis. Los rótulos de la barra **no** crecen más de 1.3 veces (siguen en una línea).
- **Más ancho que 600** (tableta o escritorio): la columna queda centrada con ancho máximo de 520 y la barra se centra con el mismo ancho. No hay diseño propio para escritorio (la PC ya tiene el widget).
- Nada se esconde en el celular: no hay versión más grande con más cosas.

## 13. Accesibilidad

- **Toques de 44 × 44 o más:** filas (86 de alto), pestañas (≈ 90 × 56), botón redondo (66), «Volver», «Mostrar», el botón Ajustes, los botones del selector y todos los botones de texto.
- **Nombres accesibles:** la barra es un `nav` con `aria-label="Secciones"` que contiene las 3 pestañas y el botón redondo (en ese orden: Sesiones, Equipo, Horas, Consultas, que es también el orden visual). Pestaña elegida con `aria-current="page"`, que además se marca con la lente, no solo con el color. Botón redondo: 10.4. Ajustes: «Ajustes». Filas: 6.1.
- **Foco visible** en todos los controles: anillo de 2 px `--crema` con 3 px de separación. Al entrar a un detalle, el foco va a su `h1` (con `tabindex="-1"`); al volver, a la fila de la que salió. Las pantallas que no se ven quedan `inert`.
- **Un `h1` por pantalla y sin saltos:** título grande (`h1`), rótulos de grupo (`h2`).
- **Contraste:** todos los pares de texto vienen de EA 3.1 (medidos). Nuevos: rótulos sobre el vidrio (10.6, calculados); «Recomendada» ámbar sobre `--s1` 10.71; `--rojo` sobre `--s1` 7.68. `--tenue` nunca sobre una superficie más clara que `--s3`.
- **El color nunca es lo único:** cada estado tiene su texto (`textoActividad`); la pestaña elegida tiene la lente; los días con horas tienen su valor escrito; los gráficos de la semana llevan `role="img"` con el resumen en `aria-label`: «Semana: lunes 7 h 5 min, martes 8 h 10 min, hoy miércoles 5 h 40 min».
- **Avis:** `aria-hidden` donde el texto de al lado ya dice quién es y qué hace (filas, tarjetas, detalle, botón redondo); `role="img"` con nombre solo donde están solos (vacíos, configuración), como EA 5.6.
- **Errores de formulario:** se muestran solo después de intentar guardar, con `aria-invalid` y `aria-describedby`.

---

## 14. Datos: de dónde sale cada cosa

### 14.1 Presencia (comentario del Issue #1 de `quintechlab/oficina-datos`, `ComentarioPresencia` v2 con `sesiones: Presencia[]`)

Lo propio y lo del compañero se separan por `usuario`: «yo» es el dueño del token del equipo (la respuesta de `GET /user` con ese token). Los comentarios se interpretan igual que `extraerComentario()` y `companeros()` de `widget/src/equipo.js`.

| Elemento | Campo | Función existente |
|---|---|---|
| Lista de tus sesiones | `sesiones[]` de tu comentario | `extraerComentario` |
| Pose del Avi de Claude | `preguntas`, `agentes`, `procesos`, `actividad`, `ultimoTurno`, `enTurno`, `actualizado` | `animoSesion` → `poseAvi` |
| Título de la fila y del detalle | `repo` | `nombreProyecto` |
| Línea de estado | los mismos | `textoActividad` |
| Tiempo de la fila, «Desde» | `inicio` | `tiempoRelativo` |
| Tag «#71» | `tarea` | — |
| Rama | `rama` | — |
| Último turno | `ultimoTurno` (mod v0.12 o más) | `tiempoRelativo` |
| Dormida | `ultimoTurno`, `enTurno`, `preguntas`, `agentes`, `procesos` | `dormida` |
| Subagentes | `agentes[]`: `nombre`, `tarea`, `estado`, `desde`, `hasta` | `animoSubagente`, `tiempoSubagente`, `personajeSubagente` |
| Procesos | `procesos[]`: `descripcion`, `desde` | `tiempoRelativo` |
| Preguntas y contador | `preguntas[]`: `id`, `agente`, `desde`, `items[].pregunta`, `.multiple`, `.opciones[].etiqueta` | `preguntasPendientes`, `etiquetaOpcion` |
| Equipo: nombre, fuera, sesiones | `nombre`, `ausente`, `sesiones` del comentario del compañero | `companeros` |
| «al día · hace N s» | la hora de la última lectura buena (del celular) | — |

`cwd` y `trabajado` **no** están en el comentario (van solo en el archivo local, `sinLoLocal`): el celular no los usa.

### 14.2 Horas

Hoy las horas existen **solo en la PC**: el mod escribe `~/.claude/oficina/horas/<id>.json` (`ArchivoHoras`: `tramos[{ desde, hasta, repo, rama }]`) y el widget los lee con `leer_horas` (`horas.rs`) y los cuenta con `horas.js`.

| Elemento | Función de `horas.js` |
|---|---|
| Cifra de Hoy / Semana | `resumenHoras(archivos, ahora, 'hoy' \| 'semana').total` y `duracionCorta` |
| Proyectos y sus ramas | `resumenHoras(...).features` (`repo`, `rama`, `ms`, `activa`, `ultimo`), agrupadas por `repo` (hueco H5) |
| Valor de cada día de la semana | por día (hueco H4) |
| «Hoy en esta rama» del detalle | la feature de `repo` + `rama` de la sesión en `resumenHoras(..., 'hoy')` |

**Cómo suma hoy «hoy» cuando dos sesiones se superponen** (leído en `widget/src/horas.js`, `resumenHoras` y `pedazos`): suma los tramos de **cada sesión** por separado. Dentro de una sesión, varios agentes a la vez cuentan como tiempo de reloj (lo mide el mod, `docs/contexto/horas.md`), pero **entre sesiones no se unen los intervalos**: dos sesiones que trabajan a la vez de 15:10 a 16:10 suman 2 h. El celular, si reusa `horas.js`, muestra lo mismo que la PC. Ver decisión abierta 16.8.

### 14.3 Huecos (lo que los datos no dan hoy)

| # | Hueco | Qué hace la pantalla mientras tanto |
|---|---|---|
| H1 | **Enlace a la sesión exacta en la app de Claude.** No está verificado que exista una dirección que abra la app de Claude en una sesión de Remote Control. | Si no hay enlace verificado, el botón abre la app de Claude en su inicio. Si ni eso se puede, el botón se reemplaza por la nota «Abrí la app de Claude: la sesión te espera ahí.» (14.5 `--crema2`) y la tarjeta queda sin botón. |
| H2 | **Las horas no salen de la PC.** No hay repositorio privado, ni quien publique, ni formato acordado. | Horas muestra 8.5 «Sin token de horas». Para reusar `horas.js` sin cambios, el celular necesita los `tramos` crudos de al menos los últimos 7 días, no un resumen. |
| H3 | «Hoy en esta rama» del detalle depende de H2. | La fila no se dibuja. |
| H4 | No hay función que dé el total **por día** de la semana (`pedazos` es interna de `horas.js`). | Hace falta una función pura nueva, con tests, que reparta `pedazos(…, 'semana')` por `dia`. |
| H5 | No hay función que agrupe las features **por proyecto** (`repo`). | Función pura nueva, con tests: suma de `ms`, `activa` si alguna lo es, `ultimo` el mayor, ramas en el orden de `resumenHoras`. |
| H6 | **Título de la tarea.** La presencia trae el número (`tarea`) y la rama, no el título del Issue; la PC tampoco lo muestra. | Se muestran «#71» y la rama. Nunca un título inventado ni sacado del nombre de la rama. |
| H7 | **Cada cuánto publica el mod el comentario de GitHub.** No está medido: la frescura real del celular depende de eso, no solo de cada cuánto lee el celular. | «al día · hace N s» habla de la lectura del celular. Si se mide un retraso grande, se revisa el texto. |
| H8 | **Nombre del repositorio de horas** y el permiso exacto del token (Contenido o Issues), que depende de H2. | El texto de ayuda dice «Tu repositorio privado de horas». |

---

## 15. Para el orquestador (fuera de esta dirección)

No son decisiones visuales; se nombran para que nadie las invente en la implementación:

- Dónde y cómo se guardan los tokens en el celular, y su revisión de seguridad (credenciales: toca el punto de seguridad del perfil; la revisa Zoric).
- Cada cuánto lee el celular (esta dirección supone **30 s** con la app a la vista, al volver a ella y al volver la red; nada en segundo plano).
- El mecanismo de rutas (`#/…` o History API) y el service worker de la PWA.
- H1, H2 y H7.

---

## 16. Decisiones abiertas para el usuario

Se mantienen como están hasta que Quintana diga otra cosa. Para mostrarle de a una:

1. **Consultas muestra solo las preguntas de tus sesiones.** Las del compañero no aparecen (no se pueden responder desde tu Claude). Alternativa: mostrarlas también, en un grupo aparte y sin botón.
2. **La barra se ve también en las pantallas de detalle**, con «‹ Volver» arriba. Alternativa: esconder la barra en los detalles (como algunas apps del iPhone).
3. **La pestaña elegida va en ámbar sobre una lente oscura.** Alternativa: la lente clara de iOS con el rótulo crema (se lee peor sobre el botón ámbar: ≈ 4:1).
4. **Equipo muestra las iniciales en un círculo** («NC»), porque los Avis son Claude y sus subagentes, no personas. Alternativa: un Avi propio para cada persona.
5. **Títulos grandes de 34 px**, como las apps del iPhone (la PC usa 21). Alternativa: 28.
6. **La barra no se achica al desplazar.** iOS 26 la achica al bajar; acá queda fija para que el botón de Consultas esté siempre a mano. Alternativa: achicarla al bajar y agrandarla al subir.
7. **El vidrio es una aproximación con CSS**, sin la refracción de iOS 26. Alternativa: no hay otra en la web sin un costo grande de rendimiento.
8. **Cómo suma «hoy» cuando dos sesiones trabajan a la vez:** hoy la PC suma cada sesión por separado (dos sesiones a la vez durante 1 h = 2 h), y el celular haría lo mismo. Alternativa: tiempo de reloj (esa hora cuenta una vez), que cambia también el módulo Horas de la PC.

---

## 17. Diferencias con el boceto

- La línea de la fila es `textoActividad` tal cual («ahora · coordinando el equipo»), no textos del boceto como «coordinando a 3 Avis» o «te hace 2 preguntas», que la lógica no produce.
- El detalle muestra «Tarea #71» y la rama, sin un título inventado («Avis celular» del boceto no existe en los datos, H6).
- La fila del proyecto en Horas lista las **ramas** (que es lo que da `horas.js`), no «#71 Avis celular».
- El tiempo de la fila es siempre «lleva» (`inicio`), no una mezcla de «hace 2 min» y «lleva».
- La lente elegida es más oscura (negro al 55 % en lugar de 42 %) por el contraste de 10.6.
- Se suman pantallas que el boceto no dibujó: Ajustes, token vencido, errores de configuración, cargando y los vacíos de cada pestaña.

## 18. Revisión

Antes de cerrar, la revisión de diseño (Playwright a 375, 768 y 1440, con la emulación de iPhone donde se pueda) mide: los tokens contra esta dirección, el contraste real de los rótulos sobre el vidrio con el botón ámbar pasando por debajo, los toques de 44, el orden del foco, la secuencia de apertura contra 11.2, el cambio de pestaña, entrar y volver de un detalle, la llegada de una pregunta, y el movimiento reducido. Lo que no se pueda observar en el navegador (refracción, `prefers-reduced-transparency`, gesto de inicio del iPhone) se informa como no verificado y lo prueba Quintana en su teléfono.

## 19. Modern Web Guidance

Leer con `node ~/.claude/skills/modern-web-guidance/mwg.mjs retrieve <id>`:

| Componente | Guías | Qué deciden |
|---|---|---|
| Barra y botón redondo | `form-factor-adaptation` | Los `safe-area-inset` con `viewport-fit=cover` para que la barra no choque con el indicador de inicio, y los toques de 44 en pantallas táctiles. |
| Barra y botón redondo | `navbar` | `aria-current="page"` en la pestaña elegida y que no se marque solo con color (la lente cumple). Su menú desplegable no aplica: no hay menú. |
| Lente que se mueve | `anchor-positioning-tab-underline` | Un solo indicador que viaja entre pestañas. **Aplicado en parte:** se toma el indicador único y la regla de colores forzados; se mueve con `transform` y no con `inset` animado, porque este proyecto anima solo `transform` y `opacity`. |
| Entrar y volver de un detalle | `stack-drill-down` | El historial sincronizado (una entrada por detalle, nunca `pushState` dentro de `popstate`) y las vistas que no se ven en `inert`. **No aplicado:** su gesto de volver deslizando con scroll-snap, que queda fuera de esta versión. |
| Entrar y volver de un detalle | `directional-navigation-transitions` | Entrada desde la derecha al avanzar y salida hacia la derecha al volver, con `transform`. |
| Toda la app | `motion` | Movimiento en el compositor y `prefers-reduced-motion`. |
| Configurar | `forms`, `validate-input-after-interaction` | Rótulos, `autocomplete="off"` y errores solo después de intentar guardar. |
| Tokens | `security` | Para el orquestador y Zoric: dónde guardar los tokens y la política de contenido de la PWA. |
| Instalar | `install-web-app` | **No aplicado:** el iPhone no tiene un pedido de instalación desde la página; se instala a mano con «Agregar a inicio» (7.2, punto 10). |

No hay guía para `backdrop-filter` ni para `prefers-reduced-transparency`: el vidrio y su versión sólida siguen esta dirección (10.2 y 10.5).

## 20. Handoff

### 20.1 Tokens nuevos (además de EA 3)

```css
:root {
  /* vidrio */
  --vidrio: rgba(30, 30, 35, .6);
  --vidrio-lente: rgba(10, 10, 12, .55);
  --vidrio-solido: #1D1D21;
  --barra-alto: 66px;
  --barra-abajo: max(14px, calc(env(safe-area-inset-bottom) - 10px));
  /* radios */
  --rm-fila: 22px; --rm-consulta: 24px; --rm-grupo: 20px;
  /* tipografía: tabla 9.2 (--tm-*) */
  /* movimiento */
  --d-pantalla: 520ms; --d-escalon-m: 50ms; --d-empuja: 420ms; --d-vuelve: 240ms;
  --d-lente: 380ms; --d-vidrio: 600ms; --d-pop: 400ms;
}
```

### 20.2 Orden de construcción

1. Marco: tokens, fuentes, `viewport-fit=cover`, franja del sistema, título grande, márgenes con `safe-area`.
2. Barra de vidrio y botón redondo (10), con el sólido y los colores forzados.
3. Fila de sesión (6.1) y Tus sesiones con cargando, vacío y error (5.1, 8).
4. Detalle de sesión (7.1) con entrar y volver (11.4).
5. Consultas (5.2, 6.2, 8.3) y la llegada de una pregunta (11.5).
6. Equipo (5.3).
7. Configurar, Ajustes y token vencido (7.2 a 7.4).
8. Horas (5.4, 8.5), después de resolver H2, H4 y H5.
9. La secuencia de apertura y el cambio de pestaña (11.2, 11.3), y el movimiento reducido (11.7).

### 20.3 Lo que no se improvisa

- Ningún texto fuera de los de este documento. Ningún título de tarea sacado de la rama.
- Ningún control en las opciones de una pregunta.
- Ninguna opacidad sobre texto; ningún color de paleta nuevo.
- Los Avis son los de EA 5 (geometría, poses y bucles), copiados de `avis.js`/`avis.css`, no redibujados.
- La lógica de estados, textos y horas se reusa de `logica.js`, `equipo.js` y `horas.js`; no se reescribe en el celular (sin lógica duplicada).
