# Mister Pizarra

Aplicación web para entrenadores de fútbol: temporada y calendario, plantilla,
asistencia y convocatorias, sesiones de entrenamiento, biblioteca de ejercicios
y una **pizarra táctica animable** que exporta a imagen PNG y a vídeo.

La biblioteca inicial trae solo seis ejemplos, pocos pero bien hechos y
animados paso a paso: tres ejercicios clásicos (rondo 4 contra 1, pared y
finalización, 2 contra 1 con portero) y tres situaciones tácticas (salida de
balón con tres, ataque por banda con desdoblamiento y centro, basculación
defensiva en 1-4-4-2). Todos son editables.

Funciona en móvil, tableta y ordenador, también sin conexión. No requiere ningún
servicio de pago: con Firebase basta el plan gratuito (Spark), y sin Firebase la
app funciona en modo local (solo en ese dispositivo).

Toda la interfaz está en **castellano y catalán** (selector ES / CA en la
pantalla de entrada, en la configuración inicial y en Más → Idioma), incluido
el contenido de la biblioteca inicial de ejercicios y tácticas.

## La pizarra

- **Campo quieto**: un dedo nunca mueve el campo. Para moverlo o ampliarlo se
  usan dos dedos (arrastrar para mover, pellizcar para ampliar); con ratón,
  Ctrl + rueda para ampliar y botón derecho o central para mover.
- **Añadir con un toque**: al tocar una ficha de la barra inferior se añade en
  un sitio coherente de la parte visible del campo (rojos en su campo, azules
  en el contrario, balón al centro, conos en cuadrado, porterías en los
  extremos…) sin taparse con otras; también se puede arrastrar hasta su sitio.
  Para mover una ficha se pulsa sobre ella y se arrastra.
- **Un toque selecciona; dejarla pulsada abre sus opciones**: al mantener el
  dedo (o el ratón) medio segundo sobre una ficha, sin moverla, aparece encima
  una barra pequeña con lo único que se puede hacer con ella (dorsal, color,
  duplicar, borrar…); con ratón también sirve el clic derecho. Si después de
  mantenerla se arrastra, la barra se cierra y la ficha se mueve.
- **Girar el campo**: el botón de arriba a la izquierda lo gira de 90° en 90°
  (horizontal o vertical, hacia un lado o el otro); las fichas y los textos
  siguen de pie.
- **Vista 3D**: el selector «2D | 3D», debajo del campo junto a la
  reproducción (nunca encima de la pizarra), muestra el campo en
  perspectiva, en diagonal, con césped a franjas y gradas a lo lejos; las
  fichas son discos con relieve y sombra, el balón y los conos tienen volumen y
  las porterías, red. En 3D el botón de girar mueve la cámara alrededor del
  campo, también de 90° en 90° (siempre en diagonal). Es para ver, reproducir y exportar (imagen y
  vídeo): al pulsar «Editar» la pizarra pasa al plano (2D) y, con «Listo»,
  vuelve el 3D. La cámara se acerca a la zona de la acción (el balón y los
  jugadores que tiene cerca, en toda la jugada) y las fichas son algo más
  pequeñas que en el plano, para que no se amontonen; el botón de encuadre
  enseña el campo entero.
- **Porteros con otra forma**: el portero es un hexágono (en 3D, un prisma
  hexagonal) para distinguirlo de los jugadores de su equipo.
- **Pocos avisos**: no hay líneas de explicación fijas (ni junto a
  «Estática | Con movimiento» ni bajo los momentos). Solo cuando hace falta
  (una flecha que no sale de un jugador, el primer toque a una ficha, una
  herramienta de «Más») sale un aviso breve en una burbuja arriba del campo,
  que no se puede tocar ni tapa las fichas y se va solo.
- **Barra de fichas**: jugadores (rojo, azul, comodín amarillo y portero,
  juntos); balón, lápiz y «Flechas»; cono, portería y «Más». En el móvil va
  en dos filas de cinco, todo a la vista sin desplazar la barra.
- **Portero**: pone el del equipo rojo y, si ya está, el del azul (la ficha de
  la barra muestra cuál toca).
- **Colores de los equipos**: dejando pulsada la ficha roja, azul o de
  comodín (o con clic derecho) se despliegan diez colores lisos (el verde es
  flúor, para que no se confunda con el césped) y diez camisetas a rayas
  (azul y grana, blanco y azul, blanco y celeste, rojo y blanco, verde y
  blanco, blanco y negro, rojo y negro, amarillo y negro, azul y amarillo,
  morado y blanco), con las rayas también en 3D. El elegido cambia
  todo el equipo en la pizarra y queda como color por defecto en las pizarras
  nuevas del dispositivo. Si se elige el color del otro equipo, se
  intercambian. Con colores claros (blanco, amarillo, celeste) el dorsal se
  escribe en oscuro para que se lea.
- **Lápiz**: sigue activo después de cada trazo para dibujar varios seguidos
  (por ejemplo, una flecha hecha con varias líneas) hasta pulsar «Terminar»
  (la ficha del lápiz pasa a llamarse así) o volver a tocar «Lápiz». El trazo
  se arregla al soltar: sin temblor, una línea casi recta queda recta, un
  círculo o un óvalo quedan redondos y cerrados, y las curvas quedan suaves
  sin perder las esquinas que se han querido hacer.
- **Flechas, plegadas**: «Flechas» despliega encima de la barra Pase,
  Conducción, Carrera y Tiro, y un «?» que lo explica en tres pasos con un
  ejemplo animado de cada una. El resto de flechas, material, zonas y texto
  están en «Más».
- **Las flechas mueven las fichas** (pizarras con movimiento): se arrastra
  desde el jugador y la flecha deja hecho su movimiento en el momento
  siguiente, que se crea solo si hace falta. El pase lleva el balón a los pies
  de quien recibe; la conducción mueve al jugador y su balón; la carrera, solo
  al jugador; el tiro, el balón hasta donde se suelta. Las flechas que se
  dibujan en el mismo momento ocurren a la vez. Si la flecha sale de quien
  recibe el balón (o de quien ya se mueve), la jugada pasa sola al momento
  siguiente: pase, pase y pase se encadenan sin tocar la fila de momentos. Un
  pase a un compañero que corre va a donde llega (pase al hueco). Borrar la
  flecha (o deshacer) quita su movimiento; cambiar su tipo o sus extremos lo
  recalcula. Al pasar una pizarra estática a «Con movimiento», las flechas que
  ya tenía se convierten en jugada. Las fichas también se pueden seguir
  colocando a mano en cada momento.
- **Flechas de acción, solo en su momento**: un pase (o una conducción, una
  carrera, un tiro…) es algo puntual. Su flecha pertenece al momento en que se
  dibuja: se ve en ese momento y mientras se ejecuta el movimiento hacia el
  siguiente, se apaga al final y en el momento siguiente ya no está. Las líneas
  de referencia, las zonas y los dibujos a mano no cambian.
- **Pizarra en blanco**: se empieza con el campo vacío, se colocan jugadores y
  material y al final se elige **Estática** (una imagen) o **Con movimiento**
  (momentos que se animan uno tras otro).
- **Editar en el móvil**: al pulsar «Editar» la pizarra ocupa la pantalla y
  todo queda a mano: arriba deshacer, «Campo» y «Listo»; justo debajo del campo,
  «Estática | Con movimiento» y, con movimiento, la fila de momentos (con
  reproducir, «+ Momento», siempre visible, y borrar); abajo, las flechas (si
  están desplegadas) y la barra de fichas. El campo se encoge lo justo para
  que todo quepa.
- **Nombre editable**: el nombre de la jugada o del ejercicio se cambia
  tocándolo (Intro o tocar fuera lo guarda; Escape lo deja como estaba). El
  archivo exportado lleva ese nombre.
- **Campo**: qué parte se ve, aspecto y tamaño de las fichas.
- **Tamaño de las fichas, a mano**: al editar, la barra de arriba tiene un
  control rápido (ficha pequeña | % | ficha grande) que cambia a la vez el
  tamaño de jugadores, porteros y balón, del 60 % al 175 %; tocar el % vuelve
  al normal. Se guarda con la pizarra y se puede deshacer.
- **Zoom con dos dedos, fluido**: el pellizco sigue a los dedos sin saltos
  (también en 3D, que durante el gesto reutiliza la imagen del césped y de las
  fichas), aunque los dedos salgan del césped o el segundo dedo caiga fuera
  del campo; la página no se mueve ni se amplía mientras tanto. Al soltar, el
  zoom vuelve suavemente a los límites; alejar de más vuelve a ver todo el
  campo. En modo ver, dos toques acercan donde se toca y otros dos vuelven.
- **Velocidad**: 1×, 2×, 0,5× y 0,25× (cámara lenta para explicar una acción).
- **Portero**: el botón añade primero un portero de un equipo y el siguiente
  es el del rival, con su color.
- **Aspecto**: estudio oscuro de grafito con el amarillo de la marca; césped
  con franjas, grano fino y luz suave; fichas con sombra y dorsales de letra
  estrecha de marcador; botones flotantes iguales sobre el campo.
- **Exportar imagen o vídeo, en 2D o en 3D**: el botón «Exportar» pregunta
  primero qué se quiere (una pizarra estática sale como imagen PNG; una con
  movimiento, como vídeo MP4, o WebM si el navegador no admite MP4, o bien la
  imagen del momento que se ve) y después si se quiere en 2D (plano) o en 3D
  (perspectiva). Arriba se ve tal cual saldrá (el vídeo, en bucle) y el
  encuadre se elige ahí: empieza ajustado a todos los jugadores, pellizcando
  con dos dedos (o con la rueda, o con − y +) se acerca o se aleja, y
  arrastrando se mueve; «Jugadores» y «Todo el campo» lo devuelven a esos
  encuadres y dos toques vuelven al de los jugadores. El archivo se genera en
  el propio dispositivo con ese encuadre, se muestra y se descarga o se
  comparte. En la demo publicada como artefacto de Claude la descarga pide
  confirmación.
- **Fichas de ejercicio sin rellenar de más**: en un ejercicio o una táctica
  nuevos solo el nombre es obligatorio. El resto (objetivo, duración,
  organización, variantes…) es opcional y se muestra según el nivel de detalle
  elegido (básico, intermedio o avanzado). Lo que ya está dibujado no hace
  falta escribirlo: el botón «Rellenar con lo que hay en el diagrama» pone los
  participantes («4 vs 3 (con portero) + 1 comodín»), el espacio (el de la
  zona marcada, p. ej. «20 × 15 m») y el material («1 balón, 4 conos»).

### La demo (artefacto)

La demo enseña la pizarra con tres ejercicios y tres tácticas de ejemplo y
permite crear desde cero:

- **Guardar**: guarda lo que se ve como táctica o jugada (con sus flechas y
  momentos), como ejercicio o solo la formación (dónde está cada jugador, sin
  flechas, para empezar otras jugadas). Solo se pide el nombre; «Añadir
  detalles (opcional)» abre objetivo, duración (un toque: 10, 15, 20, 25 o
  30 min) y participantes, espacio y material ya rellenados a partir del
  dibujo. Lo guardado sale en la pestaña «Guardadas» (se abre, se cambia y se
  vuelve a guardar o se borra, con confirmación). En el artefacto de Claude se
  guarda en el espacio privado de cada persona; fuera de él, en el navegador.
- **Vaciar / Restablecer con confirmación**: si hay cambios sin guardar, antes
  se pregunta («Lo que no hayas guardado se perderá») y se ofrece «Guardar
  antes». Si lo que se ve ya está guardado, no se pregunta.
- **Explicaciones plegadas**: la explicación de cada ejercicio o táctica y
  «Cómo se usa la pizarra» empiezan recogidas.

## Planning semanal (para WhatsApp)

Más → **Planning semanal** prepara el cartel de la semana para jugadores y
familias y lo comparte como imagen (JPG) o lo descarga en JPG o en PDF (A4).

- **Formulario con todos los datos**: nombre del equipo y escudo (por defecto el
  de Ajustes del equipo; si no hay, se puede subir uno), la semana (flechas
  para cambiarla) y, día a día, descanso, entreno (inicio, fin, convocatoria,
  número de sesión, lugar y una nota) o partido (rival y su escudo, local o
  visitante, competición, jornada, hora, convocatoria, campo, desplazamiento y
  una nota). También una nota general para todos.
- **No se empieza de cero cada semana**: una semana nueva copia la última que
  se hizo. Copia horarios, convocatorias, lugares, colores y escudo. Las
  sesiones y la jornada siguen contando (43, 44, 45 → 46, 47, 48). El rival se
  deja en blanco. Si el calendario ya tiene el partido de esa semana, se toman
  de él el día, el rival y la hora, y la convocatoria se pone con la misma
  antelación. La primera vez se rellena con el calendario y los días de entreno
  de la temporada.
- **Escudos de los rivales**: el botón «Elegir escudo» abre una ventana con
  buscador:
  - **Tus escudos**: los que ha guardado el equipo (normalmente, los de su
    liga) y los que ya salieron en plannings anteriores. Se pueden subir varios
    a la vez; el nombre del archivo propone el nombre del equipo, que se
    revisa antes de guardar. Con «Editar» se cambia el nombre o se quita un
    escudo de la lista.
  - **Biblioteca compartida** (con Firebase): cada escudo que sube un
    entrenador queda guardado para todos los demás, de cualquier equipo. Sin
    buscar se ven los últimos añadidos; al escribir, los que coinciden con el
    nombre. Al elegir uno se copia a «Tus escudos».
  - Elegir un escudo pone también el nombre del rival si estaba vacío, y al
    escribir el nombre de un equipo guardado aparece solo su escudo. Los
    márgenes transparentes de la imagen se recortan, para que todos los
    escudos se vean del mismo tamaño en el cartel.
- Los lugares, rivales y desplazamientos ya usados se sugieren al escribir.
- **Dos diseños**: horizontal (siete columnas, el partido más ancho) y en lista
  (línea de tiempo). En la columna del partido solo sale el escudo del rival,
  sobre un fondo suave. Hay seis colores principales apagados y seis fondos
  suaves para el partido.
- **Idioma del cartel**: catalán o castellano, aunque la app esté en el otro
  idioma.
- **Guardado automático**: cada cambio se guarda solo. Cualquier miembro del
  cuerpo técnico puede verlo y compartirlo; cambiarlo requiere el permiso de
  editar el calendario.
- El plan de sesiones con ejercicios y diagramas para imprimir sigue en Más →
  **Sesiones de la semana**.

La especificación funcional está en [`docs/especificacion-funcional.md`](docs/especificacion-funcional.md)
y las decisiones técnicas en [`docs/decisiones-tecnicas.md`](docs/decisiones-tecnicas.md).

## Puesta en marcha rápida (modo local)

Requisitos: Node 22 o superior.

```bash
npm install
npm run dev          # http://localhost:5173
```

Sin variables de Firebase, los datos se guardan en el navegador (IndexedDB) y no
hay cuentas. Sirve para probar o para quien entrena solo con un dispositivo
(conviene descargar copias de seguridad desde **Más → Datos y copias de seguridad**).

## Firebase como backend

Con Firebase cada entrenador inicia sesión (Google o correo y contraseña), los
datos se sincronizan entre dispositivos y el cuerpo técnico comparte el equipo
mediante códigos de invitación, con permisos por función. Firestore guarda una
copia local, así que la app sigue funcionando sin cobertura y sincroniza al
volver la conexión.

### 1. Crear el proyecto (una vez)

1. Entra en <https://console.firebase.google.com> y crea un proyecto (plan
   **Spark**, gratuito; Google Analytics no hace falta).
2. **Authentication → Método de inicio de sesión**: activa *Google* y
   *Correo electrónico/contraseña*.
3. **Firestore Database → Crear base de datos**: modo *producción*, en una
   región europea (p. ej. `eur3` o `europe-southwest1`).
4. **Configuración del proyecto → Tus apps → Web (`</>`)**: registra una app web
   y copia los valores de `firebaseConfig`.

### 2. Configurar la app

```bash
cp .env.example .env.local
# rellena VITE_FIREBASE_API_KEY, _AUTH_DOMAIN, _PROJECT_ID, _APP_ID y _MESSAGING_SENDER_ID
```

Estos valores no son secretos: identifican el proyecto y acaban en el código que
descarga el navegador. Lo que protege los datos son las **reglas de seguridad**
de `firestore.rules`.

### 3. Publicar las reglas y la web

```bash
npx firebase login
npx firebase use --add          # elige tu proyecto
npx firebase deploy --only firestore   # reglas (imprescindible)
npm run deploy                  # compila y publica en Firebase Hosting + reglas
```

La web quedará en `https://<proyecto>.web.app`. Si la publicas en otro dominio,
añádelo en **Authentication → Configuración → Dominios autorizados** para que
funcione el inicio de sesión con Google.

### Emuladores (desarrollo sin tocar la nube)

Requiere Java 21 o superior.

```bash
npm run emulators       # Auth (9099) y Firestore (8080)
npm run dev:emulators   # la app contra los emuladores
npm run test:rules      # pruebas de las reglas de seguridad
```

## Scripts

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Comprobación de tipos y compilación a `dist/` |
| `npm test` | Pruebas unitarias (recurrencia, pizarra, datos, ejercicios) |
| `npm run test:rules` | Pruebas de las reglas de Firestore con el emulador |
| `npm run demo` / `build:demo` | Demo independiente del visor/editor de pizarra |
| `npm run deploy` | Compila y publica Hosting y reglas en Firebase |

## Estructura

```
src/
  domain/      tipos, fechas, recurrencia de entrenamientos, ejercicios predefinidos
  board/       motor de pizarra: modelo, geometría, animación, render Canvas/SVG,
               interacción (view.ts), operaciones, exportación PNG/vídeo
  board/editor editor de pizarra (React): BoardStudio se comparte entre la app
               y la demo; BoardEditor añade guardado y exportación
  i18n/        t() y diccionario catalán (ca.ts, ca-content.ts); la prueba
               tests/i18n.test.ts avisa si falta alguna traducción
  data/        capa de datos: interfaz DataStore con dos implementaciones
               (firebase.ts = Firestore, local.ts = IndexedDB), repo.ts con las
               operaciones de negocio, autenticación e invitaciones
  state/       equipo activo, temporada y permisos; consultas reactivas
  pages/       pantallas: Hoy, Calendario, Equipo, Preparación, Más
               (more/planning: cartel del planning semanal y su PDF)
  ui/          componentes comunes, iconos
firestore.rules  reglas de seguridad por equipo y por función, y de la
               biblioteca de escudos compartida
tests/         Vitest (+ emulador para las reglas)
demo/          demo de la pizarra publicada como artefacto
```

## Privacidad

Los datos de jugadores (muchos menores) se limitan a lo necesario para entrenar.
No hay valoraciones ni rankings. Solo los miembros del equipo pueden leer sus
datos, y los de jugadores solo quien tenga el permiso de verlos. Desde
**Más → Datos y copias de seguridad** se puede exportar todo, y desde
**Más → Ajustes del equipo** el propietario puede borrar el equipo por completo.
