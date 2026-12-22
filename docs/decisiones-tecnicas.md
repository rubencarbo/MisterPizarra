# Decisiones técnicas

Resumen de las decisiones de ingeniería que la especificación deja abiertas, con
el motivo de cada una. Criterio general: presupuesto cero, código abierto y que
funcione bien en un móvil en la banda del campo, sin cobertura.

## Interfaz: React + TypeScript + Vite, sin librería de componentes

- React 19 y TypeScript estricto; Vite para desarrollo y compilación.
- `HashRouter`: la app se puede servir como archivos estáticos en cualquier
  sitio (Firebase Hosting, GitHub Pages, un USB) sin configurar el servidor.
- Estilos propios en un único `styles.css` con variables CSS (tema claro y
  oscuro). Una librería de componentes añadiría peso y costaría adaptarla a
  pantallas táctiles de 44 px mínimo.

## Backend: Firebase (Auth + Firestore), con modo local de respaldo

- **Firebase Auth** (Google y correo) y **Cloud Firestore** caben en el plan
  gratuito Spark para el volumen de un equipo o un club pequeño.
- Firestore con **caché persistente en IndexedDB y varias pestañas**: lectura y
  escritura sin conexión, sincronización automática al recuperarla. Las
  escrituras no esperan al servidor (la interfaz responde al instante). Si el
  servidor rechaza una escritura más tarde, se avisa con un mensaje.
- **Modelo de datos por equipo**: `teams/{id}` con los miembros y sus permisos,
  y subcolecciones (`events`, `players`, `boards`…). Así las reglas de seguridad
  solo tienen que leer un documento para decidir.
- **Solo consultas de igualdad** (`==`, `in`, `array-contains`): no hace falta
  crear índices compuestos y el despliegue queda en un comando.
- **Reglas de seguridad** (`firestore.rules`) con permisos por función: ver
  jugadores, editar calendario, gestionar el equipo… Al unirse con un código de
  invitación solo se puede escribir exactamente lo que dice la invitación. Están
  cubiertas por pruebas con el emulador (`npm run test:rules`).
- Si una escucha se abre justo después de crear un equipo o unirse a él, el
  servidor puede rechazarla porque aún no tiene la escritura de la que dependen
  las reglas. La escucha se reintenta con espera creciente antes de dar error.
- **Una sola interfaz `DataStore`** con dos implementaciones: Firestore y
  IndexedDB (Dexie). Sin variables de Firebase la app funciona entera en modo
  local, útil para probar, para entrenadores sin cuenta y para las pruebas
  automáticas. Firebase se descarga bajo demanda, así que el modo local no lo
  paga.
- Copias de seguridad en JSON con versión de formato. Al importarlas se crea un
  equipo nuevo, sin sobrescribir el existente.

## Pizarra: motor propio en vez de Konva/Fabric

- Modelo en **metros** sobre un campo de 105 × 68. Es independiente de la
  pantalla, del giro (el motor admite cualquier ángulo; el botón gira de 90° en 90°) y de
  la vista (campo completo, medio campo, área…). La cámara gira el campo y las
  fichas y textos se contrarrotan para quedar siempre de pie.
- Tubería **modelo → primitivas de escena → renderizador**. Hay dos
  renderizadores: Canvas 2D (editor y exportación) y SVG (miniaturas e
  impresión). Lo que se ve, lo que se exporta y lo que se imprime es idéntico.
- Animación por **momentos (keyframes)**: cada objeto guarda solo las
  propiedades que cambian en cada momento, con duración y pausa por momento.
  Las flechas de acción (pase, conducción, carrera, tiro…) pertenecen a un solo
  momento: se ven en él y durante el paso al siguiente, y se apagan al final de
  ese paso. Así una pizarra antigua en la que la flecha se copiaba a los
  momentos siguientes se ve bien sin migrar datos.
- **Flechas que mueven** (`src/board/actions.ts`): en una pizarra con
  movimiento, una flecha de acción dibujada en el momento i deja hecho su
  movimiento en el i+1 (posiciones clave normales, así que reproducir,
  exportar e imprimir no cambian) y guarda en `drives` qué fichas mueve. Con
  eso, borrarla deshace su movimiento y cambiarla lo recalcula. El momento se
  elige solo: si la flecha sale de quien recibe el balón en ese momento o de
  alguien que ya se mueve en él, la jugada sigue en el siguiente; si no,
  ocurre a la vez que las demás. Así se crea una jugada sin pensar en
  momentos, y quien prefiera colocar las fichas a mano en cada momento puede
  seguir haciéndolo. Las flechas de las pizarras estáticas no llevan `drives`:
  solo se dibujan.
- **Lápiz «bonito»** (`beautifyStroke` en `src/board/geometry.ts`): al soltar,
  el trazo se remuestrea a una distancia fija en pantalla y se decide qué
  quería ser. Una recta (extremos casi a la distancia del recorrido, sin
  contar el temblor, y poca desviación) queda en dos puntos; un trazo cerrado
  que se ajusta a una elipse por componentes principales queda como elipse o
  círculo cerrado; el resto se suaviza (media móvil), se simplifica
  (Ramer–Douglas–Peucker) y se redibuja con splines Catmull-Rom centrípetas,
  partiendo en las esquinas de más de 55° para no redondearlas. Todo es
  geometría local, sin librerías.
- **Menú de la ficha al dejarla pulsada** (480 ms sin moverse más de 8 px con
  el dedo o 3 px con ratón; clic derecho con ratón). El doble toque se
  descartó: en el móvil se confunde con el zoom del navegador y con dos toques
  rápidos para seleccionar. Si tras mantenerla se arrastra, se cierra el menú y
  se mueve la ficha.
- **Camisetas a rayas**: el color de un equipo puede ser `"#base|#raya"`. La
  escena genera la ficha lisa con el color base y encima dos franjas recortadas
  a la forma (círculo, cuadrado o hexágono del portero); en 3D, las franjas se
  giran para verse verticales en pantalla. Las pizarras guardadas con un color
  liso siguen igual.
- **Cámara 3D cerca de la acción** (`src/board/focus.ts`): se calcula el
  rectángulo que ocupan el balón y los jugadores que tiene cerca en todos los
  momentos (todos los jugadores si no hay balón), se proyecta con la
  perspectiva y se amplía hasta 3× para que llene la pantalla. Las fichas en
  3D son un 10–20 % más pequeñas que en el plano.
- Konva o Fabric habrían resuelto el dibujo, pero no la animación por momentos,
  las dos salidas (Canvas y SVG) ni la exportación de vídeo fotograma a
  fotograma, y habrían añadido una dependencia grande.
- Interacción con Pointer Events (ratón, dedo y lápiz), deshacer y rehacer,
  copiar y pegar, grupos, bloqueo, capas, alineación y ajuste a la cuadrícula.
  Hay borrador local ante cierres inesperados y guardado automático con espera
  de ~1 s.

### Rendimiento del zoom y aspecto del campo

- El pellizco cambia solo la cámara (escala y desplazamiento). En 2D cada
  redibujo cuesta unos 3 ms incluso con la CPU frenada ×4. En 3D el suelo con
  gradas y grano costaba ~18 ms: durante el gesto se reutiliza la última
  imagen del suelo escalada (la cámara es afín entre dos zooms) y las fichas
  se toman de la imagen guardada de tamaño más próximo; al soltar se redibuja
  nítido. Pasó de ~77 ms a ~17 ms por fotograma con la CPU ×4.
- Los dedos se siguen con escuchas a nivel de documento (no pasivas) que solo
  bloquean el desplazamiento de la página mientras hay gesto en la pizarra:
  con un dedo, en modo ver, la página se sigue desplazando.
- El césped lleva grano (un mosaico de ruido de 96 px pegado al campo) y una
  luz radial suave en pantalla; las fichas, una sombra de dos capas marcada
  como decoración (`deco`): no cuenta para tocar ni para el recuadro de
  selección. Los dorsales usan Barlow Condensed si la página la tiene
  cargada (la demo); si no, la letra del sistema. Al cargar la letra se
  vacían las imágenes guardadas del 3D y se redibuja.

## Exportación de vídeo: Mediabunny + WebCodecs

- **Mediabunny** (código abierto) codifica con WebCodecs fotograma a fotograma,
  más rápido que el tiempo real y sin perder fotogramas: H.264 en MP4 si el
  navegador lo admite, VP9/VP8 en WebM si no.
- Si WebCodecs no está disponible, se graba el lienzo en tiempo real con
  `MediaRecorder` como alternativa.
- Se carga bajo demanda solo al exportar.
- **Encuadre**: la cámara del archivo no es la vista de la pantalla. Se calcula
  la caja en pantalla de todas las fichas, flechas y trazos a lo largo de toda
  la jugada (muestreando cada 0,2 s; en 3D, con su altura), con un 7 % de
  margen, y de ahí salen la proporción del archivo (entre 4:5 y 16:9) y una
  cámara que la llena (hasta 3 aumentos). Sobre ella va el encuadre que elige
  el usuario en la vista previa, `{k, dx, dy}`: un aumento y un desplazamiento
  relativos al automático, en fracciones del ancho y el alto. Como la
  proyección es afín en la escala y la traslación, el mismo encuadre vale para
  la vista previa y para el archivo a 1920 px, y lo exportado sale igual que lo
  que se ve. Durante el gesto la vista previa dibuja en modo rápido (como el
  zoom de la pizarra) y al soltar se redibuja nítida.

## Planning semanal: cartel dibujado en canvas

- El cartel se dibuja a mano con Canvas 2D (`pages/more/planning/poster.ts`).
  No se captura el HTML: así la vista previa, el JPG y el PDF son la misma
  imagen en cualquier móvil, sin librerías de captura y sin depender de cómo
  cada navegador pinta el HTML. Los textos se miden para que quepan: un nombre
  largo reduce la letra o pasa a dos líneas, y las etiquetas saltan de línea.
- **Tipografías propias**: Inter (variable) y Barlow Condensed, con licencia
  OFL, desde los paquetes `@fontsource`. Solo el juego latino (castellano y
  catalán, con la ela geminada). Se cargan con `FontFace` al abrir el planning,
  no con el resto de la app.
- **Tamaño**: proporción A4 (1131 × 800 en horizontal, 800 × 1131 en lista). El
  JPG sale a 2 × (2262 × 1600) y calidad 0,92, unos 300 kB: se ve bien en
  WhatsApp y se imprime bien.
- **PDF sin dependencias**: un PDF 1.4 de una página A4 con el JPEG incrustado
  tal cual (filtro DCTDecode). Son unas 40 líneas (`planning/pdf.ts`).
- **Compartir**: Web Share API con el archivo (`navigator.share({ files })`), que
  en el móvil abre el menú del sistema con WhatsApp. Si el navegador no lo
  admite, se descarga la imagen.
- **Datos**: colección `plans`, un documento por semana con el lunes como id
  (`2027-01-18`). Los escudos son dataURL reducidos a 240 px. Las reglas
  dejan leerlo a cualquier miembro y escribirlo con el permiso `editEvents`.
  Cada cambio se guarda medio segundo después de escribir. La copia de la
  semana anterior (`domain/weeklyPlan.ts`) es una función pura con sus
  pruebas.

## Escudos: los del equipo y una biblioteca compartida

- **Por qué no se leen de la web de la federación**: fcf.cat tiene una
  protección contra programas automáticos (un reto de AWS WAF que solo supera
  un navegador de verdad), así que una función en un servidor recibiría una
  página vacía. Saltarse esa protección no es aceptable y además se rompería
  cada vez que la cambien. Los escudos los sube el entrenador, una vez por
  temporada, y se comparten entre todos.
- **Escudos del equipo**: colección `crests` del equipo (también en modo local),
  con el nombre y la imagen. Se guardan con el permiso `editEvents`, como el
  planning, y los ve todo el cuerpo técnico.
- **Biblioteca compartida** (solo con Firebase): `crestLibrary/{id}` con el
  nombre, las palabras para buscar y una miniatura JPEG de 128 px (unos
  6 kB), y la imagen de 240 px aparte, en `crestLibrary/{id}/files/full`. Buscar
  solo descarga miniaturas; la imagen grande se descarga una vez, al elegir.
- **Sin duplicados**: el id es la huella SHA-256 de la imagen. Si dos
  entrenadores suben el mismo archivo, es el mismo documento (el primero que
  lo subió pone el nombre).
- **Búsqueda sin servicios externos**: Firestore no busca texto, así que cada
  escudo guarda los prefijos de las palabras del nombre (`keywords`). Se
  consulta con `array-contains` por la palabra más larga de la búsqueda y el
  resto se filtra en el cliente («ue roc» encuentra «UE Rocamar»). No hace
  falta ningún índice compuesto.
- **Reglas**: cualquier cuenta con sesión lee la biblioteca y añade escudos a
  su nombre (con tamaño máximo y solo PNG o JPEG en dataURL). Solo quien subió
  un escudo puede cambiarle el nombre o borrarlo; nadie puede cambiar la
  imagen. No hay moderación: si hiciera falta, se añadiría un campo de
  «oculto» que solo pueda tocar un administrador.
- **Coste**: todo cabe en el plan gratuito Spark (no hacen falta funciones ni
  Cloud Storage, que exigen el plan Blaze). Las escrituras en la biblioteca se
  hacen por detrás y, sin conexión, se envían al volver la red.

## Pruebas

- **Vitest** para el dominio (recurrencia y cambios de pauta), el motor de
  pizarra (también las flechas que mueven fichas: pase, conducción, carrera,
  encadenados, pase al hueco, borrar y recalcular; el lápiz, la zona de la
  acción en 3D, las camisetas a rayas y los datos que se sacan del dibujo), los ejercicios
  predefinidos y la capa de datos (sobre IndexedDB simulado).
- Reglas de Firestore con `@firebase/rules-unit-testing` contra el emulador.
- Recorridos de extremo a extremo con Playwright durante el desarrollo, en modo
  local y con dos usuarios contra los emuladores de Auth y Firestore.

## Idiomas (castellano y catalán)

- Los textos se escriben en castellano en el código y se marcan con `t('…')`
  (`tn()` para singular/plural, `msg()` para constantes que se traducen al
  usarlas). El catalán está en `src/i18n/ca.ts`, con el texto castellano como
  clave; si faltara una traducción se vería el castellano.
- El contenido largo de la biblioteca inicial (3 ejercicios y 3 tácticas) va
  aparte, por clave de ejercicio, en `src/i18n/ca-content.ts`.
- La app vuelve a cargarse al cambiar de idioma, así que las constantes de
  módulo y los formatos de fecha (date-fns con locale `ca`, con «d’abril»)
  se resuelven al cargar. La demo cambia de idioma en caliente.
- Los datos que crea la app (categorías, posiciones, funciones, títulos por
  defecto) se guardan en el idioma de quien los crea. Las funciones del cuerpo
  técnico se comparan en los dos idiomas para calcular permisos, y los títulos
  y funciones por defecto se muestran en el idioma activo (`tData`).
- `tests/i18n.test.ts` extrae todos los textos marcados del código y falla si
  alguno no tiene traducción o si una traducción pierde una variable `{…}`.

## Biblioteca inicial: pocos ejemplos, bien hechos

- La primera biblioteca tenía 66 ejercicios y 5 tácticas; muchos diagramas no
  reflejaban bien la acción. Se sustituyó por seis ejemplos clásicos de los que
  se usan en cualquier escuela de fútbol, con el desarrollo animado paso a paso
  (cada momento es una acción: un pase, una conducción, un desmarque, un tiro).
- Reglas al dibujarlos: el balón cambia en todos los momentos; ningún pase
  atraviesa a un rival; las fichas no se tapan (en campo completo, unos 7 m
  entre jugadores cercanos); cada flecha se escribe con el movimiento que
  dibuja y se ve en el momento anterior, mientras se ejecuta. Una prueba
  comprueba que el balón cambia en todos los momentos y que cada flecha vive
  en uno solo; el resto se revisó momento a momento sobre las imágenes.
- Los equipos ya creados conservan sus copias de los ejercicios antiguos (son
  datos del usuario); se pueden borrar desde la biblioteca.
