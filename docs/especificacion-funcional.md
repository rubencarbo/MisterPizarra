# Especificación funcional y de producto

## Aplicación integral de gestión para entrenadores de fútbol

**Versión:** 1.0\
**Fecha:** 16 de diciembre de 2026\
**Estado:** Especificación funcional para iniciar diseño técnico y
desarrollo\
**Idioma de referencia:** Español\
**Ámbito:** Aplicación multidispositivo para entrenadores y cuerpos
técnicos de fútbol base y amateur

------------------------------------------------------------------------

## 0. Propósito del documento

Este documento reúne los requisitos, decisiones de producto, estructura,
pantallas, flujos de trabajo, herramientas, reglas y criterios de
aceptación definidos para la aplicación.

Su objetivo es servir como documento de referencia para:

-   Diseñar la experiencia de usuario y la interfaz.
-   Estimar el alcance y dividir el desarrollo en entregas.
-   Preparar la arquitectura técnica sin imponer prematuramente
    tecnologías.
-   Construir y validar los módulos funcionales.
-   Evitar que durante el desarrollo se pierdan decisiones importantes o
    se añadan complejidades innecesarias.

### 0.1 Cómo interpretar los requisitos

Se utilizan tres etiquetas:

-   **OBLIGATORIO:** requisito funcional acordado; debe cumplirse.
-   **RECOMENDADO:** propuesta de producto que debe respetarse salvo
    justificación técnica o de usabilidad.
-   **PENDIENTE DE INGENIERÍA:** decisión que debe tomar el equipo
    técnico después de evaluar alternativas.

No debe interpretarse este documento como una imposición de framework,
lenguaje, base de datos, backend, proveedor de alojamiento o motor
gráfico concreto. La ingeniería debe proponerlos y justificar la
elección.

### 0.2 Principio rector

La aplicación debe ayudar al entrenador a organizar y preparar mejor el
trabajo del equipo, sin convertirse en un sistema burocrático. Debe ser
rápida para quien solo necesita las funciones básicas y suficientemente
potente para quien quiera profundizar.

La pizarra táctica y el editor gráfico de ejercicios constituyen la
característica diferencial principal del producto. Deben recibir
especial atención en diseño, usabilidad, rendimiento y pruebas.

------------------------------------------------------------------------

# 1. Visión del producto

## 1.1 Qué es la aplicación

Una aplicación de gestión y preparación deportiva para entrenadores de
fútbol que centraliza:

-   Planificación de temporada y calendario.
-   Gestión de plantilla y cuerpo técnico.
-   Disponibilidad, convocatorias y asistencia.
-   Preparación de entrenamientos.
-   Biblioteca de ejercicios.
-   Pizarra táctica y diseño gráfico de ejercicios.
-   Animación de movimientos y exportación de clips.
-   Preparación táctica.
-   Registro e historial de partidos.
-   Estadísticas e informes.
-   Documentos y recursos del equipo.

La aplicación está pensada para el trabajo de preparación, organización
y seguimiento de una temporada. **No está concebida como una herramienta
para gestionar acciones en directo durante un partido.**

## 1.2 Usuarios principales

1.  **Entrenador principal:** configura el equipo, decide qué módulos
    utiliza, organiza la temporada y gestiona los permisos.
2.  **Segundo entrenador y cuerpo técnico:** colaboran en las tareas que
    el entrenador principal les permita.
3.  **Jugadores y familias:** en la primera versión no tendrán cuentas
    propias. Podrán consultar información concreta mediante enlaces
    compartidos por el cuerpo técnico.

## 1.3 Principios de producto

-   Sencillez por defecto; profundidad cuando se necesita.
-   El entrenador controla qué módulos y campos utiliza.
-   No imponer una metodología de entrenamiento.
-   No imponer puntuaciones, rankings ni valoraciones globales de
    jugadores.
-   No obligar a completar campos opcionales.
-   Evitar duplicar información.
-   Mantener la navegación coherente y predecible.
-   Diseñar primero los flujos reales de trabajo del entrenador.
-   No esconder funciones importantes en menús difíciles de encontrar.
-   No hacer desaparecer capacidades por utilizar un móvil: adaptar la
    interfaz al dispositivo.
-   Priorizar tecnologías y componentes de código abierto con licencias
    compatibles.
-   Evitar servicios obligatorios con cuotas recurrentes siempre que sea
    viable.

## 1.4 Fuera de alcance de la primera versión

-   Gestión de acciones y sustituciones en directo durante un partido.
-   Red social o mensajería interna completa.
-   Cuentas autónomas para jugadores y familiares.
-   Biblioteca común de ejercicios compartida automáticamente por todos
    los equipos de un club.
-   Integraciones comerciales que obliguen a pagar una suscripción para
    utilizar funciones esenciales.
-   Sistemas de puntuación automática o clasificación de jugadores.
-   Decisiones automáticas sobre elegibilidad federativa. La app puede
    ayudar a revisar información, pero no garantizar el cumplimiento de
    reglamentos.

------------------------------------------------------------------------

# 2. Organización general de la aplicación

## 2.1 Estructura principal de navegación

La navegación principal tendrá cinco áreas:

1.  **HOY**
2.  **CALENDARIO**
3.  **EQUIPO**
4.  **PREPARACIÓN**
5.  **MÁS**

La estructura debe ser consistente en móvil, tableta y ordenador. La
forma de presentar los controles puede variar según el tamaño de
pantalla.

## 2.2 Pantalla de inicio: HOY

**OBLIGATORIO:** al abrir la aplicación se mostrará siempre la pantalla
HOY. No se debe abrir automáticamente la última sección visitada.

La aplicación detectará la fecha local del dispositivo y mostrará la
información correspondiente a ese día.

### Contenido de HOY

-   Fecha y día de la semana.
-   Próxima actividad del equipo.
-   Entrenamiento o partido del día, si existe.
-   Acciones relevantes relacionadas con esa actividad.
-   Tareas pendientes que tengan sentido para el momento de la
    temporada.
-   Resumen de la agenda de los próximos días.
-   Accesos directos personalizables por el entrenador.

### Comportamiento contextual

La pantalla debe adaptar sus accesos según el calendario:

-   **Día de entrenamiento:** acceso destacado a preparar sesión,
    consultar ejercicios y pasar asistencia.
-   **Día de partido:** acceso a ficha del partido, convocatoria y
    disponibilidad.
-   **Día posterior al partido:** acceso a registrar resultado,
    observaciones y datos posteriores.
-   **Día sin actividad:** mostrar la próxima actividad y tareas
    realmente pendientes; no inventar tareas para llenar espacio.

### Personalización

El entrenador podrá:

-   Activar o desactivar módulos.
-   Elegir qué accesos directos aparecen en HOY.
-   Ajustar el nivel de detalle de determinados módulos.
-   Ocultar información que no utiliza.

La personalización no debe permitir una reorganización arbitraria que
rompa la navegación o genere rutas incoherentes.

## 2.3 CALENDARIO

El calendario será el centro de planificación temporal del equipo.

### Vistas

-   **Vista semanal predeterminada:** lunes a domingo.
-   **Vista mensual:** accesible mediante un botón o selector visible.
-   Botón **Hoy** para volver a la semana actual.
-   Navegación a semana o mes anterior y siguiente.

En la vista semanal deben aparecer también los días sin actividad. La
ausencia de eventos forma parte de la planificación.

### Tipos de evento

-   Entrenamiento.
-   Partido.
-   Torneo o competición.
-   Reunión.
-   Actividad especial.
-   Evento personalizado.

Los tipos podrán ampliarse o personalizarse si no compromete la
claridad.

### Interacción

Al seleccionar un día se mostrará su resumen. Al seleccionar un evento
se abrirá la ficha de esa actividad.

El calendario no debe convertirse en una pantalla donde se realice todo
el trabajo. Su función es organizar y acceder a las fichas; las tareas
se ejecutan dentro de cada actividad.

### Ficha de entrenamiento

Debe permitir:

-   Consultar fecha, hora e instalación.
-   Preparar o modificar la sesión.
-   Añadir, eliminar y ordenar ejercicios.
-   Consultar la duración total.
-   Asignar entrenadores.
-   Registrar asistencia.
-   Añadir observaciones.
-   Marcar ejercicios o sesión como realizados.
-   Consultar el histórico de sesiones.

### Ficha de partido

Debe permitir:

-   Consultar rival, competición, fecha, hora y ubicación.
-   Registrar si el partido está programado o confirmado.
-   Gestionar convocatoria.
-   Consultar disponibilidad de jugadores.
-   Preparar alineación o planteamiento.
-   Acceder a recursos tácticos.
-   Registrar resultado y observaciones después del partido.
-   Consultar el historial de cambios del evento cuando proceda.

La app no debe ofrecer un panel de control de partido en directo.

## 2.4 EQUIPO

Área de gestión de:

-   Jugadores.
-   Disponibilidad.
-   Asistencia.
-   Convocatorias.
-   Cuerpo técnico.
-   Información general del equipo.

La ficha de cada jugador será única a nivel de club cuando se implemente
la gestión de varios equipos del mismo club. No se deben crear fichas
duplicadas por cada participación en otro equipo.

## 2.5 PREPARACIÓN

Área principal para:

-   Preparar entrenamientos.
-   Consultar y crear ejercicios.
-   Gestionar biblioteca de ejercicios.
-   Diseñar tácticas.
-   Utilizar la pizarra.
-   Crear diagramas y animaciones.
-   Guardar y reutilizar recursos.

La pizarra táctica y el editor de ejercicios deben compartir un mismo
motor gráfico, aunque puedan presentar herramientas y plantillas
diferentes según el contexto.

## 2.6 MÁS

Agrupará funciones complementarias:

-   Estadísticas.
-   Historial de partidos.
-   Historial de temporadas.
-   Gestión de temporada.
-   Documentos e informes.
-   Importación y exportación.
-   Configuración.
-   Personalización de módulos.
-   Gestión de permisos y cuerpo técnico.

No debe convertirse en un cajón desordenado. Las funciones más
frecuentes deben permanecer accesibles desde HOY, CALENDARIO, EQUIPO o
PREPARACIÓN.

------------------------------------------------------------------------

# 3. Equipos, temporadas y configuración inicial

## 3.1 Organización por equipo

La unidad operativa principal es el equipo.

Cada equipo tendrá sus propios:

-   Calendario.
-   Plantilla.
-   Cuerpo técnico.
-   Biblioteca de ejercicios.
-   Sesiones de entrenamiento.
-   Recursos tácticos.
-   Historial de partidos.
-   Configuración y preferencias.

No habrá una biblioteca común del club en la primera versión.

## 3.2 Configuración inicial de un equipo

El asistente de configuración debe solicitar solo la información
necesaria para empezar:

-   Nombre del equipo.
-   Club, si procede.
-   Categoría deportiva.
-   Temporada.
-   Fecha de inicio y final de temporada.
-   Días habituales de entrenamiento.
-   Horarios e instalaciones.
-   Datos básicos del entrenador.

La configuración debe poder completarse parcialmente y modificarse
después.

## 3.3 Temporada

El entrenador podrá establecer:

-   Fecha de inicio.
-   Fecha de finalización.
-   Nombre o identificador de temporada.
-   Categoría.
-   Competición o competiciones.
-   Días y horarios habituales de entrenamiento.
-   Instalaciones habituales.

La aplicación debe conservar el histórico al pasar de una temporada a
otra. No se debe sobrescribir el pasado al iniciar una nueva temporada.

## 3.4 Generación automática de entrenamientos

A partir de los días habituales configurados, la app podrá generar los
eventos de entrenamiento de la temporada.

Al cambiar una pauta recurrente, el sistema preguntará qué alcance debe
tener el cambio:

1.  Solo este día.
2.  Desde esta fecha en adelante.
3.  Toda la temporada.

El cambio debe ser explícito y reversible cuando sea posible.

El entrenador podrá:

-   Cancelar un entrenamiento concreto.
-   Moverlo de fecha u hora.
-   Cambiar la instalación.
-   Añadir una sesión extraordinaria.
-   Modificar una pauta recurrente.

No se deben duplicar eventos por aplicar cambios sucesivos.

## 3.5 Partidos y calendario oficial

Los partidos podrán introducirse manualmente.

Se recomienda permitir importar calendarios desde formatos de archivo
habituales (por ejemplo, CSV, ICS u otros que se validen durante el
desarrollo) y, si es viable, desde fuentes oficiales mediante un proceso
de importación controlado.

La importación no será obligatoria para utilizar la app.

### Estado del partido

Diferenciar, como mínimo:

-   Programado: existe una fecha prevista, pero no está confirmada.
-   Confirmado: el entrenador ha validado los datos.
-   Modificado: se ha cambiado algún dato relevante.
-   Cancelado o suspendido.
-   Finalizado.

Una importación posterior no debe sobrescribir silenciosamente
modificaciones manuales. Debe mostrar los cambios detectados y permitir
decidir qué actualizar.

------------------------------------------------------------------------

# 4. Gestión de jugadores

## 4.1 Ficha de jugador

Campos iniciales:

-   Nombre.
-   Apellidos.
-   Fotografía.
-   Fecha de nacimiento.
-   Dorsal.
-   Pierna dominante: diestro, zurdo o ambidiestro.
-   Equipo habitual.
-   Categoría inicial de ficha.
-   Categoría deportiva actual.
-   Posiciones en las que puede jugar.
-   Roles descriptivos asociados a cada posición.
-   Observaciones deportivas opcionales.

Los campos no imprescindibles deben poder ocultarse o dejarse vacíos.

## 4.2 Categorías

Como referencias iniciales:

-   Benjamín.
-   Alevín.
-   Infantil.
-   Cadete.
-   Juvenil.
-   Amateur.

La categoría inicial de ficha debe conservarse como dato histórico. La
categoría deportiva actual podrá cambiar cuando el jugador avance de
etapa.

## 4.3 Posiciones y roles

La app ofrecerá posiciones predefinidas, organizadas de forma
comprensible sobre el campo. La lista deberá contemplar las posiciones
habituales del fútbol y permitir que el entrenador adapte nombres o
añada posiciones propias cuando sea necesario.

Un jugador podrá tener varias posiciones.

Cada posición podrá tener varios roles descriptivos. Ejemplo:

-   Posición: mediocentro.
    -   Organizador.
    -   Recuperador.
    -   Llegador.

El entrenador podrá añadir roles propios.

**Distinción importante:**

-   Posición: dónde puede jugar el jugador.
-   Rol: qué función puede desempeñar en esa posición.

No convertir los roles en puntuaciones ni en una clasificación de
calidad.

## 4.4 Ficha única y participación en otros equipos

La estructura de producto debe estar preparada para que un jugador tenga
una ficha única a nivel de club, aunque cambie de equipo, categoría,
dorsal o temporada.

Si participa puntualmente con otro equipo del club, se debe registrar:

-   Equipo habitual.
-   Equipo que lo convoca.
-   Partido o actividad.
-   Fecha.
-   Si finalmente participó.
-   Observaciones relevantes.

No se debe crear una segunda ficha para el mismo jugador.

La aplicación podrá ayudar a revisar datos de categoría, edad o
participación, pero no debe asegurar que un jugador es
reglamentariamente elegible sin una integración y validación normativa
fiable.

## 4.5 Privacidad y acceso

Los datos personales y cualquier observación sensible deben limitarse al
cuerpo técnico autorizado.

No mostrar a jugadores o familias información médica, personal o interna
que no necesiten conocer.

------------------------------------------------------------------------

# 5. Disponibilidad, convocatorias y asistencia

## 5.1 Disponibilidad

El cuerpo técnico podrá registrar la disponibilidad de cada jugador para
una actividad concreta.

Estados recomendados:

-   Disponible.
-   No disponible.
-   Pendiente de confirmar.
-   Duda.

La lista y sus nombres podrán adaptarse a la operativa del equipo.

No se debe inferir disponibilidad a partir de una ausencia antigua.

## 5.2 Convocatorias

La convocatoria de partido debe permitir:

-   Seleccionar jugadores de la plantilla.
-   Consultar su disponibilidad.
-   Añadir una observación interna.
-   Marcar convocado/no convocado.
-   Registrar cambios posteriores.
-   Consultar la convocatoria histórica.

Debe ser posible convocar a un jugador de otro equipo del club cuando la
gestión multi-equipo esté disponible, manteniendo su ficha única y
registrando el equipo que lo convoca.

## 5.3 Asistencia a entrenamientos

La asistencia será una función opcional, activable por el entrenador.

Cuando esté activada, permitirá registrar por jugador:

-   Asiste.
-   Falta.
-   Retraso.
-   Lesión o indisponibilidad física.
-   Justificada.
-   Pendiente de confirmar.

Para las faltas se podrán registrar motivos descriptivos:

-   Lesión.
-   Trabajo.
-   Estudios.
-   Motivos personales.
-   Enfermedad.
-   Desconocido.
-   Otro.

El entrenador podrá añadir motivos propios.

Registrar puntualidad, lesión o ausencia no debe convertirse
automáticamente en una valoración de compromiso ni generar rankings.

## 5.4 Consultas durante la temporada

La aplicación permitirá consultar la asistencia individual y colectiva
por periodos:

-   Por jugador.
-   Por mes.
-   Por trimestre o tramo de temporada.
-   Por temporada completa.
-   Por tipo de ausencia o motivo.

Los filtros deben ser claros y permitir distinguir ausencia, retraso,
lesión y falta justificada.

Los datos deben presentarse de forma descriptiva. No crear etiquetas
automáticas como "jugador comprometido" o "poco comprometido".

------------------------------------------------------------------------

# 6. Cuerpo técnico, usuarios y permisos

## 6.1 Acceso del cuerpo técnico

Los entrenadores y colaboradores podrán tener acceso personal a la
aplicación.

El entrenador principal será quien configure los permisos del equipo.

Roles orientativos:

-   Entrenador principal.
-   Segundo entrenador.
-   Preparador físico.
-   Entrenador de porteros.
-   Colaborador/observador.

Los nombres de rol no deben determinar permisos rígidos e
inmodificables. El entrenador debe poder asignar permisos por función.

## 6.2 Permisos configurables

Como mínimo, contemplar permisos separados para:

-   Consultar calendario.
-   Crear o modificar eventos.
-   Consultar jugadores.
-   Modificar fichas.
-   Gestionar asistencia.
-   Gestionar convocatorias.
-   Crear o modificar sesiones.
-   Crear o modificar ejercicios.
-   Consultar y editar tácticas.
-   Consultar estadísticas e informes.
-   Gestionar configuración y usuarios.

El entrenador principal debe conservar control administrativo del
equipo.

## 6.3 Jugadores y familias

En la primera versión no tendrán cuentas propias.

El cuerpo técnico podrá compartir enlaces de consulta para información
concreta, por ejemplo:

-   Planificación semanal.
-   Convocatoria.
-   Horario y ubicación.
-   Documento o informe seleccionado.

Los enlaces deben permitir controlar qué contenido se comparte y durante
cuánto tiempo, si la tecnología elegida lo permite.

No compartir automáticamente la ficha completa del jugador ni datos
internos del equipo.

------------------------------------------------------------------------

# 7. Biblioteca de ejercicios

## 7.1 Organización

Cada equipo tendrá su propia biblioteca de ejercicios.

No habrá biblioteca compartida del club en la primera versión.

La biblioteca deberá permitir:

-   Crear ejercicios.
-   Editar ejercicios propios.
-   Duplicar ejercicios.
-   Marcar favoritos.
-   Buscar por nombre o palabras clave.
-   Filtrar por categoría, número de jugadores, duración, espacio,
    material u otros campos disponibles.
-   Añadir categorías propias.
-   Asignar varias categorías a un ejercicio.
-   Reutilizar ejercicios en distintas sesiones.

## 7.2 Categorías iniciales

-   Calentamiento.
-   Activación.
-   Posesión.
-   Conservación.
-   Finalización.
-   Defensa.
-   Transiciones.
-   Estrategia.
-   Táctica.
-   Partidos reducidos.
-   Preparación física.
-   Varios.

Las categorías son orientativas y personalizables. Un ejercicio podrá
pertenecer a más de una categoría.

## 7.3 Ficha de ejercicio

Campos posibles:

-   Nombre.
-   Descripción breve.
-   Categorías.
-   Objetivos.
-   Número de jugadores.
-   Espacio y dimensiones.
-   Duración orientativa.
-   Material.
-   Organización inicial.
-   Desarrollo.
-   Reglas y condicionantes.
-   Puntos de intervención del entrenador.
-   Variantes de menor dificultad.
-   Variantes de mayor dificultad.
-   Observaciones.
-   Diagrama gráfico.
-   Animación.
-   Vídeo de referencia propio.

Todos los campos, salvo el nombre cuando sea necesario para identificar
el ejercicio, deben poder ser opcionales o configurables. No obligar al
entrenador a completar una ficha extensa para guardar un ejercicio
sencillo.

## 7.4 Niveles de complejidad

La aplicación debe ofrecer una experiencia progresiva:

-   **Básica:** nombre, categoría, duración y diagrama.
-   **Intermedia:** objetivos, participantes, espacio, material,
    organización y desarrollo.
-   **Avanzada:** reglas, puntos de intervención, variantes, notas y
    recursos adicionales.

El entrenador podrá cambiar el nivel o activar campos individualmente.

Cambiar de nivel nunca debe eliminar información ya introducida. Si un
campo se oculta, sus datos deben conservarse.

## 7.5 Ejercicios predefinidos

La aplicación debe incluir una biblioteca inicial de ejercicios
habituales, editables y utilizables como punto de partida. Los
ejercicios predefinidos no deben imponer una metodología ni presentarse
como la única forma correcta de entrenar.

### Calentamiento y activación

1.  Conducción libre por el espacio.
2.  Dominio del balón.
3.  Circuito de conducción entre conos.
4.  Activación dinámica con balón.
5.  Pases en movimiento por parejas.

### Técnica individual

1.  Conducción y cambios de dirección.
2.  Regate entre conos.
3.  Control orientado.
4.  Recepción y pase con ambas piernas.
5.  Protección del balón.
6.  Giros y cambios de sentido.

### Pases y combinaciones

1.  Pases por parejas.
2.  Triángulos de pase.
3.  Rombo de pases.
4.  Pase y sigue.
5.  Pared y continuación.
6.  Control orientado y pase a tercer jugador.

### Rondos y conservación

1.  Rondo 3 contra 1.
2.  Rondo 4 contra 1.
3.  Rondo 4 contra 2.
4.  Rondo 5 contra 2.
5.  Conservación 4 contra 4.
6.  Conservación 5 contra 5 con comodines.

### Regate y duelos

1.  1 contra 1 en pasillo.
2.  1 contra 1 con dos miniporterías.
3.  2 contra 1.
4.  2 contra 2.
5.  Protección y recuperación del balón.

### Finalización

1.  Tiro después de conducción.
2.  Tiro después de pase.
3.  Finalización tras pared.
4.  Centro y remate.
5.  Finalización tras rechace.
6.  Finalización en superioridad numérica.

### Defensa

1.  Defensa de 1 contra 1.
2.  Defensa de 2 contra 1.
3.  Defensa de 2 contra 2.
4.  Coberturas defensivas.
5.  Basculación.
6.  Defensa de centros laterales.

### Transiciones y juegos reducidos

1.  Transición 2 contra 1.
2.  3 contra 2 y retorno defensivo.
3.  3 contra 3 con miniporterías.
4.  4 contra 4 con comodines.
5.  5 contra 5 por zonas.
6.  Partido condicionado.

### Porteros y estrategia

1.  Blocaje y caída.
2.  Desplazamientos laterales.
3.  Distribución del portero.
4.  Saques de puerta.
5.  Córner ofensivo.
6.  Córner defensivo.
7.  Faltas.
8.  Saques de banda y organización.

### Ejercicios de mayor complejidad

1.  Rondo posicional 6 contra 3.
2.  Rondo de dos zonas.
3.  Juego de posición 5 contra 5 más 3 comodines.
4.  Salida de balón 7 contra 5.
5.  Presión tras pase atrás.
6.  Trampa de presión en banda.
7.  Basculación de línea defensiva.
8.  Transición de 3 contra 2 a 2 contra 3.
9.  Tercer hombre y finalización.
10. Superioridad 7 contra 6.
11. Defensa del área.
12. Partido condicionado por zonas o reglas.

### Datos orientativos de cada ejercicio

Cada ejercicio predefinido debe incluir, en la medida en que sea
aplicable:

-   Objetivo principal.
-   Número de participantes.
-   Espacio recomendado.
-   Material.
-   Duración orientativa.
-   Organización inicial.
-   Desarrollo explicado con lenguaje sencillo.
-   Reglas.
-   Aspectos a observar o corregir.
-   Variantes para simplificar.
-   Variantes para aumentar dificultad.
-   Diagrama gráfico.
-   Animación cuando aporte valor.

Los valores son orientativos, no universales. El entrenador debe poder
modificarlos.

El contenido debe ser original o estar correctamente licenciado. No
copiar descripciones, ilustraciones o vídeos protegidos de terceros. Se
pueden utilizar conceptos de entrenamiento comunes, redactados y
representados de forma propia.

------------------------------------------------------------------------

# 8. Preparación de sesiones de entrenamiento

## 8.1 Creación de una sesión

La sesión se creará preferentemente desde el evento de entrenamiento del
calendario.

Debe permitir:

-   Añadir ejercicios desde la biblioteca.
-   Crear un ejercicio nuevo sin abandonar el flujo de trabajo.
-   Duplicar un ejercicio para adaptarlo.
-   Ordenar y reordenar ejercicios.
-   Establecer duración de cada bloque.
-   Añadir notas.
-   Asignar responsables del cuerpo técnico.
-   Guardar como sesión reutilizable.
-   Duplicar una sesión anterior.
-   Consultar sesiones realizadas.

## 8.2 Duración y planificación

La duración total se calculará automáticamente sumando los bloques.

Si se modifica la duración de un ejercicio, la duración total debe
actualizarse inmediatamente.

Ejemplo de sesión de 90 minutos:

  Bloque                 Duración
  ------------------ ------------
  Calentamiento            15 min
  Rondo                    15 min
  Posesión                 20 min
  Trabajo táctico          25 min
  Partido reducido         15 min
  **Total**            **90 min**

El ejemplo no debe convertirse en una plantilla obligatoria.

## 8.3 Seguimiento posterior

El entrenador podrá marcar:

-   Sesión realizada.
-   Sesión realizada parcialmente.
-   Sesión cancelada.
-   Ejercicios realizados o no realizados.
-   Observaciones posteriores.

Se conservará el histórico de lo planificado y de lo realmente
realizado, sin sobrescribir silenciosamente la planificación original.

## 8.4 Relación con partidos

La sesión podrá vincularse a un partido próximo para que el entrenador
tenga presente el contexto de preparación.

Esta relación será opcional y no impondrá automáticamente contenidos de
entrenamiento.

------------------------------------------------------------------------

# 9. Pizarra táctica y editor gráfico

## 9.1 Importancia del módulo

Este es el módulo diferencial de la aplicación y uno de los requisitos
de mayor prioridad.

Debe ser un editor gráfico 2D potente, preciso y sencillo. No debe
parecer una herramienta de dibujo genérica adaptada de forma superficial
al fútbol.

La experiencia debe permitir crear un ejercicio o una jugada con
rapidez, controlar con precisión las posiciones y movimientos, y obtener
un resultado visual limpio.

## 9.2 Un único motor gráfico

**OBLIGATORIO:** la pizarra táctica y el diagrama/animación de
ejercicios deben utilizar un mismo motor gráfico o una base funcional
común.

Esto evita duplicar herramientas y permite que un diagrama creado en la
biblioteca pueda abrirse y editarse en la pizarra, y viceversa.

La interfaz podrá adaptar las herramientas visibles al contexto:

-   En un ejercicio: jugadores, conos, zonas, porterías, material y
    organización.
-   En una táctica: jugadores, balón, movimientos, líneas de pase,
    desmarques, presión, coberturas y trayectorias.

## 9.3 Área de trabajo

El campo debe ocupar la mayor superficie útil posible.

Debe ofrecer:

-   Campo completo.
-   Medio campo.
-   Cuartos de campo u otras vistas parciales cuando sean útiles.
-   Orientación horizontal y vertical.
-   Escala y zoom.
-   Desplazamiento del área de trabajo.
-   Referencias visuales y proporciones consistentes.
-   Posibilidad de ocultar elementos del campo si el entrenador necesita
    una vista limpia.

El diseño debe evitar que paneles permanentes resten demasiado espacio
al campo.

## 9.4 Herramientas principales

La barra de herramientas debe ser clara, con iconos reconocibles y
nombres o ayudas contextuales.

Herramientas mínimas:

1.  Seleccionar y mover.
2.  Añadir jugador de equipo A.
3.  Añadir jugador de equipo B.
4.  Añadir portero.
5.  Añadir balón.
6.  Añadir conos.
7.  Añadir picas.
8.  Añadir aros u otros elementos de material.
9.  Añadir porterías o miniporterías.
10. Dibujar líneas y trayectorias.
11. Dibujar zonas y áreas.
12. Añadir texto.
13. Dibujar a mano alzada.
14. Borrar elementos.

La lista de material debe poder ampliarse con elementos gráficos
adicionales.

## 9.5 Dibujo a mano alzada

**OBLIGATORIO:** incorporar una herramienta de dibujo libre sobre la
pizarra.

Debe permitir:

-   Dibujar con dedo, ratón o lápiz digital.
-   Elegir distintos colores.
-   Elegir distintos grosores de trazo.
-   Elegir estilos de línea cuando proceda.
-   Deshacer y rehacer trazos.
-   Borrar un trazo individual.
-   Borrar trazos seleccionados.
-   Mantener el dibujo como objeto independiente.
-   Seleccionar, mover o redimensionar el dibujo cuando sea técnicamente
    viable.

La herramienta debe ser suficientemente precisa para que un entrenador
pueda marcar recorridos, zonas, indicaciones y movimientos sin pelearse
con la interfaz.

## 9.6 Jugadores y objetos

Cada jugador debe poder:

-   Arrastrarse con precisión.
-   Cambiar de posición.
-   Cambiar de equipo o representación.
-   Mostrar dorsal o identificador.
-   Mostrar u ocultar etiqueta.
-   Duplicarse.
-   Eliminarse.
-   Bloquearse para evitar movimientos accidentales.

Los objetos deben poder seleccionarse y modificarse de forma contextual.

Cuando se selecciona un objeto, el inspector mostrará solo las
propiedades relevantes para ese objeto. No mostrar un panel enorme con
todas las opciones permanentemente.

## 9.7 Líneas, trayectorias y zonas

El editor debe ofrecer diferentes representaciones visuales, por
ejemplo:

-   Pase.
-   Desplazamiento de jugador.
-   Conducción.
-   Desmarque.
-   Presión.
-   Trayectoria defensiva.
-   Línea de referencia.
-   Zona de influencia o espacio delimitado.

Los estilos deben diferenciarse visualmente y poder personalizar color,
grosor y tipo de línea.

Las flechas y trayectorias deben poder conectarse visualmente con
jugadores u objetos y mantenerse editables.

## 9.8 Edición y precisión

Funciones mínimas recomendadas:

-   Deshacer y rehacer.
-   Copiar y pegar.
-   Duplicar.
-   Selección múltiple.
-   Agrupar y desagrupar.
-   Bloquear y desbloquear.
-   Ocultar y mostrar elementos.
-   Orden de capas.
-   Ajuste a cuadrícula opcional.
-   Alineación y distribución cuando sea útil.
-   Zoom y desplazamiento.
-   Guardado automático.
-   Recuperación ante cierre inesperado.
-   Confirmación antes de eliminar un trabajo importante.

El ajuste a cuadrícula debe poder desactivarse para colocar objetos
libremente.

## 9.9 Paneles y niveles de complejidad

El editor debe ofrecer una experiencia progresiva:

-   **Sencilla:** herramientas esenciales, campo, jugadores, balón,
    líneas, dibujo y texto.
-   **Intermedia:** objetos de material, zonas, variantes de trazos,
    selección múltiple y propiedades.
-   **Avanzada:** capas, agrupación, bloqueos, ajustes precisos,
    secuencias de animación y opciones de exportación.

No se deben eliminar capacidades por seleccionar el modo sencillo. Se
ocultan o agrupan herramientas avanzadas, que pueden activarse cuando se
necesiten.

## 9.10 Inspiración y evaluación de herramientas existentes

Se deben estudiar productos de pizarra táctica y preparación de
sesiones, incluyendo referencias como Once Sport Coach Board, para
aprender de sus flujos, controles de animación, herramientas y
exportación. La referencia sirve para analizar patrones de uso, no para
copiar su interfaz ni depender de sus servicios.

Se ha identificado Konva como candidato open-source a evaluar para la
capa gráfica, por su modelo de objetos, eventos, transformaciones y
capacidades de interacción. **No es una decisión técnica cerrada.**
Ingeniería debe comparar alternativas y comprobar rendimiento,
accesibilidad, exportación, compatibilidad y mantenimiento.

También se ha identificado DrawTactics como referencia de proyecto
abierto para estudiar, no como dependencia aprobada.

------------------------------------------------------------------------

# 10. Animación de ejercicios y jugadas

## 10.1 Objetivo

El entrenador debe poder transformar una pizarra estática en una
secuencia animada que explique movimientos y decisiones.

La animación debe ser una extensión natural del editor gráfico, no una
herramienta separada difícil de aprender.

## 10.2 Línea de tiempo

La interfaz debe incorporar una línea de tiempo o mecanismo equivalente
para definir la secuencia.

Funciones mínimas:

-   Crear varios momentos o fotogramas clave.
-   Definir posiciones de jugadores y balón en cada momento.
-   Crear trayectorias entre posiciones.
-   Ajustar duración de movimientos.
-   Reproducir.
-   Pausar.
-   Volver al inicio.
-   Avanzar y retroceder.
-   Cambiar la velocidad de reproducción.
-   Editar un momento concreto.
-   Añadir o eliminar momentos.
-   Previsualizar el resultado.

El entrenador debe poder entender fácilmente qué ocurre en cada fase.

## 10.3 Control de movimientos

Como mínimo:

-   Movimiento de jugador de un punto a otro.
-   Movimiento del balón.
-   Trayectoria de pase.
-   Conducción.
-   Movimiento simultáneo de varios jugadores.
-   Pausas o momentos de espera.
-   Secuencias encadenadas.

Los movimientos deben ser editables después de crearlos. Evitar que una
animación sea solo un vídeo plano imposible de modificar.

## 10.4 Reutilización

Una animación debe poder guardarse dentro de un ejercicio o recurso
táctico y reutilizarse en sesiones posteriores.

El entrenador debe poder duplicar una animación y modificar la copia sin
alterar el original.

------------------------------------------------------------------------

# 11. Exportación de imágenes y vídeo

## 11.1 Exportaciones

La pizarra y el editor deben permitir:

-   Exportar una imagen estática del diagrama.
-   Exportar una animación como vídeo.
-   Guardar el recurso editable dentro de la aplicación.
-   Compartir el resultado mediante descarga o enlace cuando exista esa
    capacidad.

## 11.2 Formatos

Objetivo preferente:

-   Imagen: PNG o formato equivalente de buena calidad.
-   Vídeo: MP4 cuando el dispositivo y los códecs disponibles lo
    permitan.
-   Formato alternativo: WebM cuando MP4 no sea viable.

La interfaz debe indicar claramente el formato generado. No prometer MP4
en todos los dispositivos si la compatibilidad depende del navegador o
del hardware.

## 11.3 Procesamiento local

**RECOMENDADO:** priorizar la generación local en el dispositivo cuando
sea viable, para evitar costes de servidor y reducir la transferencia de
datos.

La exportación no debe depender obligatoriamente de una suscripción
externa.

## 11.4 Tecnologías candidatas a evaluar

-   **Mediabunny + WebCodecs:** candidato preferente para evaluar
    exportación de vídeo local. Deben comprobarse compatibilidad real de
    navegador, dispositivo y códecs.
-   **MediaRecorder:** alternativa sencilla para grabación, teniendo en
    cuenta que el formato final depende del navegador y del sistema.
-   **FFmpeg.wasm:** alternativa potente para conversiones o
    compatibilidad adicional, pero puede tener un coste elevado de
    memoria, tamaño y rendimiento.
-   **Motion Canvas:** no se propone como motor principal de la pizarra;
    podría estudiarse para necesidades concretas de composición si
    aparecieran.

Referencias de repositorios:

-   Mediabunny: https://github.com/Vanilagy/mediabunny
-   FFmpeg.wasm: https://github.com/ffmpegwasm/ffmpeg.wasm
-   Konva: https://github.com/konvajs/konva
-   DrawTactics: https://github.com/Nimsalcade/mydrawtactics
-   Motion Canvas: https://github.com/motion-canvas/motion-canvas

Las licencias y obligaciones deben verificarse en la versión concreta
que se pretenda utilizar. No asumir que todos los componentes de una
herramienta tienen la misma licencia.

------------------------------------------------------------------------

# 12. Adaptación a móvil, tableta y ordenador

## 12.1 Principio

La aplicación debe ser multidispositivo y adaptable. No debe ser una
versión de escritorio reducida sin criterio ni una versión móvil que
elimine funciones importantes.

Las funciones permanecen disponibles, pero su presentación se adapta al
espacio y al tipo de interacción.

## 12.2 Smartphone

Prioridades:

-   Campo o contenido principal ocupando casi toda la pantalla.
-   Barra de herramientas compacta, preferentemente inferior o
    contextual.
-   Paneles desplegables.
-   Controles táctiles suficientemente grandes.
-   Línea de tiempo compacta.
-   Gestos de zoom y desplazamiento.
-   Herramientas avanzadas agrupadas.
-   Soporte vertical y horizontal.
-   Evitar paneles que tapen permanentemente el campo.

En pantallas pequeñas, la selección de herramientas debe ser rápida y
los controles no deben depender de gestos difíciles de descubrir.

## 12.3 Tableta

La tableta debe ofrecer la experiencia más equilibrada para trabajar
visualmente:

-   Campo amplio.
-   Barra lateral o contextual.
-   Inspector de propiedades visible cuando aporte valor.
-   Línea de tiempo accesible.
-   Soporte multitáctil.
-   Compatibilidad con lápiz digital cuando el dispositivo lo permita.

## 12.4 Ordenador

-   Área de trabajo grande.
-   Barra de herramientas superior o lateral.
-   Inspector de propiedades.
-   Línea de tiempo expandida.
-   Atajos de teclado.
-   Ratón y teclado.
-   Selección múltiple y operaciones de precisión.

## 12.5 Orientación y accesibilidad

-   Adaptación a orientación vertical y horizontal.
-   Reorganización de paneles según espacio disponible.
-   Contraste suficiente.
-   Iconos comprensibles.
-   Etiquetas o ayudas contextuales.
-   No depender exclusivamente del color para diferenciar equipos o
    movimientos.
-   Soportar ratón, teclado, dedo y lápiz digital cuando sea posible.

------------------------------------------------------------------------

# 13. Estadísticas, historial e informes

## 13.1 Enfoque

Las estadísticas deben ayudar al entrenador a consultar información, no
juzgar automáticamente a los jugadores.

La app no impondrá rankings ni puntuaciones globales.

## 13.2 Información posible

-   Asistencia y puntualidad.
-   Disponibilidad.
-   Convocatorias.
-   Participaciones registradas.
-   Resultados de partidos.
-   Historial de entrenamientos.
-   Ejercicios realizados.
-   Evolución de la planificación.
-   Datos agregados del equipo.

Los módulos estadísticos podrán activarse o desactivarse.

## 13.3 Filtros

-   Jugador.
-   Periodo.
-   Temporada.
-   Tipo de evento.
-   Motivo de ausencia.
-   Equipo, cuando exista gestión multi-equipo.

Los gráficos deben incluir contexto y definiciones. No presentar
porcentajes sin explicar su denominador o periodo.

## 13.4 Informes

La aplicación debe permitir generar documentos útiles y legibles,
preferentemente en PDF, cuando la funcionalidad esté disponible.

Ejemplos:

-   Resumen de asistencia.
-   Planificación semanal.
-   Historial de resultados.
-   Resumen de temporada.
-   Informe de sesiones.

------------------------------------------------------------------------

# 14. Planificación semanal y exportación PDF

## 14.1 Objetivo

El entrenador podrá generar una planificación semanal clara y visual
para compartir con jugadores, familias o cuerpo técnico.

## 14.2 Contenido

-   Escudo o imagen del equipo, si se ha añadido.
-   Colores del equipo.
-   Nombre del equipo.
-   Temporada.
-   Semana correspondiente.
-   Entrenamientos.
-   Partidos.
-   Horarios.
-   Campos o instalaciones.
-   Rivales.
-   Ubicaciones.
-   Observaciones y avisos.

## 14.3 Presentación

El documento debe tener un diseño cuidado, consistente y fácil de leer
en móvil e impreso.

No debe ser una tabla genérica sin jerarquía visual.

Debe permitir:

-   Descargar PDF.
-   Compartir el documento.
-   Compartir un enlace de consulta cuando la app lo soporte.
-   Generar una versión actualizada cuando cambie la planificación.

La versión compartida debe indicar cuándo se generó o actualizó, para
evitar confusiones con documentos antiguos.

------------------------------------------------------------------------

# 15. Importación, exportación y portabilidad

La app debe evitar que los datos del entrenador queden atrapados en un
formato propietario sin salida.

## 15.1 Requisitos

Diseñar mecanismos para:

-   Exportar datos relevantes del equipo.
-   Importar calendarios.
-   Exportar planificación.
-   Exportar ejercicios y recursos gráficos en formato reutilizable
    cuando sea viable.
-   Realizar copias de seguridad.
-   Recuperar datos tras un error o cambio de dispositivo.

## 15.2 Formatos y alcance

Ingeniería deberá proponer formatos adecuados para cada tipo de dato.
Debe priorizarse la portabilidad y la documentación de los formatos.

Una exportación PDF no sustituye una copia de seguridad editable.

## 15.3 Importación segura

Antes de aplicar una importación:

-   Mostrar qué registros se van a crear.
-   Detectar posibles duplicados.
-   Informar de conflictos.
-   Permitir cancelar.
-   No sobrescribir datos existentes sin confirmación.

------------------------------------------------------------------------

# 16. Configuración y personalización

## 16.1 Módulos

El entrenador podrá activar o desactivar módulos opcionales.

Ejemplos:

-   Asistencia.
-   Estadísticas.
-   Gestión de disponibilidad.
-   Informes.
-   Registro de observaciones.
-   Funciones avanzadas de la pizarra.

Los módulos desactivados no deben generar tareas ni ocupar espacio
innecesario en HOY.

## 16.2 Complejidad

El entrenador podrá elegir una experiencia básica, intermedia o avanzada
en los módulos que lo permitan.

La complejidad modifica la cantidad de opciones visibles, no la
integridad de los datos.

## 16.3 Preferencias

-   Accesos directos de HOY.
-   Campos visibles.
-   Categorías de ejercicios.
-   Roles y posiciones personalizadas.
-   Motivos de ausencia.
-   Preferencias visuales y de uso.

------------------------------------------------------------------------

# 17. Requisitos no funcionales

## 17.1 Rendimiento

-   La navegación habitual debe sentirse inmediata.
-   Las listas deben poder buscarse y filtrarse sin bloqueos
    perceptibles.
-   La pizarra debe mantener una interacción fluida con un número
    razonable de objetos.
-   La reproducción de animaciones no debe bloquear el resto de la
    interfaz.
-   La exportación de vídeo debe informar del progreso cuando tarde más
    de unos instantes.
-   La app debe gestionar memoria y recursos de forma responsable,
    especialmente en móviles.

Los objetivos cuantitativos de rendimiento deben fijarse durante el
diseño técnico y medirse en dispositivos representativos.

## 17.2 Fiabilidad

-   Guardado automático donde proceda.
-   Recuperación de trabajos no guardados tras cierre inesperado cuando
    sea técnicamente posible.
-   Confirmación antes de acciones destructivas.
-   Tratamiento claro de errores.
-   Evitar pérdida silenciosa de datos.
-   Copias de seguridad y restauración.

## 17.3 Privacidad y seguridad

-   Control de acceso por usuario y equipo.
-   Permisos configurables.
-   Separación de datos entre equipos.
-   Compartición mediante enlaces controlados.
-   Minimización de datos personales.
-   Protección de fotografías y datos de menores.
-   No mostrar datos internos en enlaces públicos.
-   Cifrado en tránsito y medidas adecuadas de protección en
    almacenamiento.
-   Procedimientos de exportación, eliminación y recuperación de datos.

La ingeniería deberá concretar las obligaciones legales aplicables,
especialmente por tratarse de datos de menores y potencialmente datos
personales sensibles. La app debe diseñarse con privacidad desde el
inicio.

## 17.4 Compatibilidad

La aplicación debe diseñarse para funcionar en:

-   Smartphone.
-   Tableta.
-   Ordenador.

Ingeniería debe definir navegadores, sistemas operativos y versiones
mínimas soportadas según la tecnología elegida.

No afirmar compatibilidad universal sin pruebas.

## 17.5 Accesibilidad y usabilidad

-   Contraste suficiente.
-   Texto legible.
-   Controles táctiles adecuados.
-   Etiquetas claras.
-   Estados visibles.
-   Navegación consistente.
-   Mensajes de error comprensibles.
-   Evitar depender solo del color.
-   Ayudas contextuales sin saturar la interfaz.

------------------------------------------------------------------------

# 18. Presupuesto cero y política de dependencias

## 18.1 Objetivo económico

La solución debe priorizar software libre, proyectos open-source y
servicios que permitan operar sin cuotas obligatorias.

La restricción de presupuesto cero se refiere a evitar licencias,
suscripciones y servicios recurrentes obligatorios para las funciones
esenciales.

No debe confundirse con coste total cero: el desarrollo, mantenimiento,
alojamiento, dominio, almacenamiento, copias de seguridad, distribución
y soporte pueden generar costes.

## 18.2 Reglas para elegir dependencias

Antes de incorporar una librería o servicio:

1.  Comprobar licencia y obligaciones.
2.  Comprobar mantenimiento y actividad del proyecto.
3.  Revisar vulnerabilidades conocidas.
4.  Comprobar compatibilidad con los dispositivos objetivo.
5.  Medir tamaño y rendimiento.
6.  Evaluar si existe una alternativa más sencilla.
7.  Evitar dependencia de un proveedor que pueda bloquear funciones
    esenciales.
8.  Documentar versiones y licencias.

## 18.3 Candidatos estudiados

  -----------------------------------------------------------------------
  Necesidad               Candidato               Situación
  ----------------------- ----------------------- -----------------------
  Editor gráfico 2D       Konva                   Candidato a evaluar; no
                                                  aprobado como decisión
                                                  final

  Referencia de pizarra   DrawTactics             Estudiar como
  open-source                                     referencia; no adoptar
                                                  sin revisión

  Exportación de vídeo    Mediabunny + WebCodecs  Primera opción a
                                                  evaluar

  Grabación alternativa   MediaRecorder           Alternativa dependiente
                                                  del navegador

  Conversión de vídeo     FFmpeg.wasm             Alternativa potente,
                                                  con coste de recursos

  Animación de gráficos   Motion Canvas           No propuesto como motor
                                                  principal de pizarra
  -----------------------------------------------------------------------

## 18.4 Licencias

Comprobar la licencia exacta de cada versión y de sus dependencias
transitivas.

Como referencias iniciales:

-   Konva se distribuye bajo licencia MIT.
-   Mediabunny utiliza MPL-2.0.
-   FFmpeg tiene un régimen de licencias que depende de la configuración
    y de los componentes compilados; revisar la documentación legal
    oficial.
-   No asumir que un repositorio o herramienta es libre para cualquier
    uso comercial sin revisar sus condiciones.

La decisión final de dependencias corresponde a ingeniería y debe quedar
documentada.

------------------------------------------------------------------------

# 19. Arquitectura: asuntos reservados a ingeniería

Este documento define el comportamiento esperado, no la implementación
técnica.

El equipo de ingeniería debe decidir y justificar:

-   Aplicación web, nativa o híbrida.
-   Framework de interfaz.
-   Lenguaje de programación.
-   Arquitectura frontend/backend.
-   Base de datos.
-   Sistema de autenticación.
-   Alojamiento.
-   Sincronización entre dispositivos.
-   Almacenamiento de imágenes y vídeos.
-   Motor gráfico final.
-   Modelo de datos.
-   Sistema de permisos.
-   Estrategia de copias de seguridad.
-   Sistema de exportación.
-   Distribución y actualizaciones.

## 19.1 Requisitos técnicos que sí deben respetarse

Aunque la arquitectura quede abierta, debe garantizar:

-   Un motor gráfico común para pizarra y ejercicios.
-   Datos editables y reutilizables.
-   Animaciones basadas en elementos, no solo vídeos planos.
-   Adaptación real a móvil, tableta y ordenador.
-   Guardado y recuperación.
-   Portabilidad de los datos.
-   Separación lógica entre equipos.
-   Preparación para gestionar varios equipos en el futuro.
-   Procesamiento local de gráficos y exportaciones cuando sea viable.
-   Ausencia de dependencias de pago obligatorias para funciones
    esenciales, salvo decisión explícita y justificada.

## 19.2 Preparación para futuro multi-equipo

No desarrollar ahora una gestión de club compleja, pero evitar
decisiones que impidan incorporarla.

A futuro podría permitir:

-   Un entrenador con varios equipos.
-   Cambio rápido entre equipos.
-   Ficha única de jugador dentro del club.
-   Participación temporal entre equipos.
-   Importación y exportación de recursos.
-   Compartición voluntaria de ejercicios o plantillas.

La biblioteca común del club no forma parte de la primera versión.

------------------------------------------------------------------------

# 20. Flujos de trabajo principales

## 20.1 Abrir la app y preparar el día

1.  El usuario abre la app.
2.  Se muestra HOY, con la fecha local.
3.  La app identifica la actividad del día.
4.  Presenta el acceso más relevante.
5.  El entrenador entra en la ficha de la actividad.
6.  Realiza la tarea correspondiente.

**Criterio:** el usuario no debe tener que navegar por varios menús para
encontrar el entrenamiento o partido de hoy.

## 20.2 Planificar la temporada

1.  Crear equipo.
2.  Definir temporada.
3.  Configurar días y horarios habituales.
4.  Definir instalaciones.
5.  Generar entrenamientos recurrentes.
6.  Añadir o importar partidos.
7.  Revisar el calendario semanal.
8.  Modificar eventos puntuales cuando sea necesario.

## 20.3 Preparar un entrenamiento

1.  Abrir el entrenamiento desde HOY o CALENDARIO.
2.  Crear una sesión o reutilizar una anterior.
3.  Añadir ejercicios desde la biblioteca.
4.  Crear o editar ejercicios si hace falta.
5.  Ordenar bloques.
6.  Ajustar duraciones.
7.  Comprobar el tiempo total.
8.  Añadir notas y responsables.
9.  Guardar.
10. Registrar asistencia y realización después de la sesión.

## 20.4 Crear un ejercicio desde cero

1.  Abrir PREPARACIÓN.
2.  Crear ejercicio.
3.  Introducir nombre y categoría.
4.  Abrir la pizarra.
5.  Añadir jugadores, balón y material.
6.  Dibujar zonas y movimientos.
7.  Crear animación si es necesaria.
8.  Completar detalles opcionales.
9.  Guardar en la biblioteca del equipo.
10. Reutilizarlo en una sesión.

## 20.5 Preparar una táctica

1.  Abrir pizarra táctica.
2.  Elegir campo completo o parcial.
3.  Colocar jugadores.
4.  Añadir balón y elementos necesarios.
5.  Dibujar movimientos, pases y zonas.
6.  Crear secuencia animada.
7.  Revisar reproducción.
8.  Guardar recurso.
9.  Exportar imagen o vídeo si se necesita.

## 20.6 Gestionar asistencia

1.  Abrir entrenamiento.
2.  Consultar plantilla.
3.  Marcar asistencia, retraso o ausencia.
4.  Añadir motivo si se conoce.
5.  Guardar.
6.  Consultar informes individuales o colectivos más adelante.

## 20.7 Gestionar un partido

1.  Abrir partido.
2.  Confirmar fecha, hora, rival y lugar.
3.  Revisar disponibilidad.
4.  Preparar convocatoria.
5.  Consultar recursos tácticos.
6.  Tras el partido, registrar resultado y observaciones.
7.  Consultar el historial.

------------------------------------------------------------------------

# 21. Criterios de aceptación funcional

Los siguientes criterios deben convertirse en pruebas verificables.

## 21.1 Navegación e inicio

-   Al abrir la app se muestra HOY.
-   La fecha corresponde a la fecha local del dispositivo.
-   HOY destaca la actividad relevante del día.
-   Los módulos desactivados no generan accesos o tareas innecesarias.
-   Los accesos directos pueden personalizarse.

## 21.2 Calendario

-   La vista inicial es semanal.
-   La semana comienza en lunes y termina en domingo.
-   Se muestran los días sin actividad.
-   Se puede cambiar a vista mensual.
-   Existe acceso directo a Hoy.
-   Se pueden avanzar y retroceder periodos.
-   Al seleccionar un evento se abre su ficha.
-   Cambiar una recurrencia permite elegir el alcance del cambio.
-   La importación no sobrescribe silenciosamente cambios manuales.

## 21.3 Jugadores

-   Se puede crear y editar una ficha.
-   Se pueden asignar varias posiciones.
-   Se pueden asignar varios roles por posición.
-   Se pueden crear roles personalizados.
-   No se requieren puntuaciones numéricas.
-   Se conserva el histórico de categoría inicial.
-   La estructura permite una ficha única por jugador a nivel de club.

## 21.4 Asistencia

-   La función puede activarse o desactivarse.
-   Se pueden registrar asistencia, falta y retraso.
-   Se pueden registrar motivos.
-   Se puede consultar el historial por jugador y periodo.
-   No se generan rankings automáticos.

## 21.5 Ejercicios y sesiones

-   Se pueden crear, editar, duplicar y buscar ejercicios.
-   Se pueden asignar varias categorías.
-   Los campos opcionales pueden ocultarse.
-   Ocultar campos no elimina datos.
-   Se pueden añadir ejercicios a una sesión.
-   Se pueden reordenar.
-   El tiempo total se recalcula.
-   Se puede duplicar y reutilizar una sesión.

## 21.6 Pizarra

-   Se pueden añadir y mover jugadores.
-   Se puede añadir balón y material.
-   Se pueden dibujar líneas, trayectorias y zonas.
-   Se puede dibujar a mano alzada.
-   Se pueden cambiar colores y grosores.
-   Se puede borrar un trazo individual.
-   Se puede deshacer y rehacer.
-   Se pueden copiar y duplicar objetos.
-   Se puede guardar y reabrir el trabajo editable.
-   La interfaz se adapta a móvil, tableta y ordenador.

## 21.7 Animación y exportación

-   Se pueden definir varios momentos de una secuencia.
-   Se pueden animar jugadores y balón.
-   Se puede reproducir, pausar y reiniciar.
-   Se puede ajustar la velocidad.
-   La secuencia sigue siendo editable.
-   Se puede exportar una imagen.
-   Se puede exportar vídeo en un formato compatible con el dispositivo.
-   La app informa del formato final y de errores de compatibilidad.

## 21.8 PDF semanal

-   Incluye nombre del equipo y temporada.
-   Incluye la semana correcta.
-   Incluye entrenamientos y partidos.
-   Incluye horarios, instalaciones y observaciones disponibles.
-   Tiene un diseño legible en móvil e impresión.
-   Indica fecha de generación o actualización.

## 21.9 Permisos y privacidad

-   Un usuario sin permiso no puede modificar un módulo restringido.
-   Los enlaces compartidos muestran solo la información autorizada.
-   Los datos internos no se exponen por defecto.
-   Los equipos mantienen sus datos separados.

------------------------------------------------------------------------

# 22. Propuesta de fases de desarrollo

La siguiente secuencia es una recomendación para reducir riesgos. No
obliga a una tecnología ni sustituye la estimación del equipo técnico.

## Fase 0 --- Diseño y validación

-   Mapa de navegación.
-   Prototipos de HOY, calendario, equipo y preparación.
-   Prototipo de pizarra.
-   Pruebas de interacción con entrenadores.
-   Validación de requisitos y prioridades.
-   Decisión técnica documentada.

**Puerta de salida:** los flujos principales se entienden y el prototipo
de pizarra demuestra que se puede trabajar con precisión.

## Fase 1 --- Base de producto

-   Creación de equipo.
-   Temporada.
-   Navegación.
-   HOY.
-   Calendario semanal y mensual.
-   Eventos manuales.
-   Fichas básicas de entrenamiento y partido.

## Fase 2 --- Equipo

-   Plantilla.
-   Fichas de jugadores.
-   Posiciones y roles.
-   Cuerpo técnico.
-   Permisos básicos.
-   Disponibilidad.
-   Convocatorias.
-   Asistencia.

## Fase 3 --- Preparación de entrenamientos

-   Biblioteca de ejercicios.
-   Ejercicios predefinidos.
-   Creación y edición de ejercicios.
-   Sesiones.
-   Reordenación y duración total.
-   Histórico.

## Fase 4 --- Pizarra gráfica

-   Campo.
-   Jugadores.
-   Balón.
-   Material.
-   Selección y movimiento.
-   Líneas y zonas.
-   Dibujo a mano alzada.
-   Deshacer/rehacer.
-   Guardado y recuperación.
-   Interfaz responsive.

**Esta fase requiere pruebas específicas de usabilidad y rendimiento.**

## Fase 5 --- Animación y exportación

-   Línea de tiempo.
-   Fotogramas clave.
-   Animación de jugadores y balón.
-   Reproducción.
-   Exportación de imagen.
-   Exportación de vídeo y formatos alternativos.

## Fase 6 --- Informes y compartición

-   PDF semanal.
-   Estadísticas.
-   Historial.
-   Enlaces de consulta.
-   Exportación e importación de datos.

## Fase 7 --- Consolidación

-   Pruebas de seguridad y privacidad.
-   Pruebas multidispositivo.
-   Rendimiento.
-   Accesibilidad.
-   Copias de seguridad y recuperación.
-   Documentación.
-   Corrección de errores.
-   Preparación de despliegue.

------------------------------------------------------------------------

# 23. Riesgos y decisiones que deben vigilarse

## 23.1 Sobrecargar la aplicación

**Riesgo:** convertir una herramienta práctica en un sistema de gestión
demasiado complejo.

**Respuesta:** módulos opcionales, campos configurables, niveles de
complejidad y HOY contextual.

## 23.2 Pizarra demasiado compleja

**Riesgo:** una pizarra potente pero difícil de utilizar puede arruinar
la característica diferencial.

**Respuesta:** probar primero las tareas esenciales; mostrar
herramientas contextualmente; mantener el campo como protagonista;
ofrecer niveles progresivos.

## 23.3 Animación difícil de editar

**Riesgo:** que la animación se convierta en una grabación plana y no en
un recurso reutilizable.

**Respuesta:** guardar objetos y secuencias editables; usar una línea de
tiempo comprensible.

## 23.4 Exportación de vídeo incompatible

**Riesgo:** MP4 no está disponible en todos los navegadores o
dispositivos con la misma configuración.

**Respuesta:** prueba temprana de WebCodecs y Mediabunny; alternativa
WebM; informar del formato; evaluar conversión adicional solo si aporta
valor.

## 23.5 Costes ocultos

**Riesgo:** que una solución aparentemente gratuita requiera
alojamiento, almacenamiento o APIs de pago para operar.

**Respuesta:** documentar costes operativos; procesar localmente cuando
sea viable; evitar servicios obligatorios; diseñar portabilidad.

## 23.6 Pérdida de datos

**Riesgo:** perder ejercicios, sesiones o pizarras por fallos o cambio
de dispositivo.

**Respuesta:** guardado automático, recuperación, exportación y copias
de seguridad probadas.

## 23.7 Datos de menores

**Riesgo:** exponer información personal o sensible.

**Respuesta:** minimización, permisos, enlaces restringidos, privacidad
desde el diseño y revisión legal antes de producción.

------------------------------------------------------------------------

# 24. Decisiones cerradas y asuntos pendientes

## 24.1 Decisiones de producto cerradas

-   La app es una herramienta integral de gestión y preparación para
    entrenadores.
-   No está destinada a gestionar acciones en directo durante el
    partido.
-   HOY es siempre la pantalla inicial.
-   CALENDARIO abre en vista semanal y permite vista mensual.
-   La navegación principal se organiza en HOY, CALENDARIO, EQUIPO,
    PREPARACIÓN y MÁS.
-   El entrenador decide qué módulos utiliza.
-   La complejidad se adapta al usuario sin eliminar funciones ni datos.
-   La app se organiza por equipo.
-   No hay biblioteca común del club en la primera versión.
-   Jugadores y familias no tienen cuentas propias inicialmente.
-   El cuerpo técnico sí dispone de acceso personal y permisos.
-   No se imponen puntuaciones ni rankings de jugadores.
-   Posiciones y roles son descriptivos y personalizables.
-   La asistencia puede ser opcional y consultarse históricamente.
-   La biblioteca de ejercicios es propia de cada equipo.
-   Los ejercicios se pueden crear, editar, duplicar y reutilizar.
-   Las sesiones permiten ordenar ejercicios y calcular duración total.
-   Pizarra táctica y editor de ejercicios comparten motor gráfico.
-   El editor incluye dibujo a mano alzada con colores y grosores
    distintos.
-   Se contempla animación editable y exportación de vídeo.
-   La interfaz se adapta a móvil, tableta y ordenador.
-   El presupuesto prioriza software abierto y ausencia de cuotas
    obligatorias.
-   La arquitectura técnica queda en manos de ingeniería, respetando los
    requisitos funcionales.

## 24.2 Recomendaciones que deben validarse durante diseño

-   Diseño de herramientas contextuales en la pizarra.
-   Niveles sencilla/intermedia/avanzada.
-   Konva como candidato a motor gráfico.
-   Mediabunny + WebCodecs como primera opción de exportación.
-   WebM como alternativa cuando MP4 no esté disponible.
-   Formatos de importación de calendario.
-   Diseño y composición de PDF semanal.
-   Estructura definitiva de estadísticas e informes.

## 24.3 Decisiones reservadas a ingeniería

-   Framework.
-   Lenguaje.
-   Arquitectura web/nativa/híbrida.
-   Backend.
-   Base de datos.
-   Autenticación.
-   Hosting.
-   Almacenamiento.
-   Sincronización.
-   Motor gráfico final.
-   Formatos internos de datos.
-   Estrategia de copias de seguridad.
-   Proveedores y servicios.
-   Estrategia de distribución y actualizaciones.

## 24.4 Aspectos que deben concretarse antes de producción

-   Política de privacidad y tratamiento de datos de menores.
-   Términos de uso.
-   Gestión de consentimiento cuando corresponda.
-   Política de retención y eliminación de datos.
-   Compatibilidad mínima de dispositivos y navegadores.
-   Límites de almacenamiento y tamaño de exportaciones.
-   Comportamiento sin conexión y sincronización.
-   Política de recuperación ante pérdida de dispositivo.
-   Licencias definitivas de dependencias y contenido predefinido.

------------------------------------------------------------------------

# 25. Instrucciones para el equipo de desarrollo

1.  Leer el documento completo antes de diseñar la arquitectura.
2.  No convertir recomendaciones técnicas en decisiones cerradas sin
    evaluación.
3.  No simplificar la pizarra hasta convertirla en un editor estático
    limitado.
4.  No añadir funciones de pago como requisito para exportar o utilizar
    las capacidades esenciales.
5.  No obligar al entrenador a utilizar todos los módulos.
6.  No eliminar datos al cambiar el nivel de complejidad.
7.  No crear fichas duplicadas de jugadores cuando se implemente la
    gestión de club.
8.  No generar rankings ni valoraciones automáticas.
9.  No permitir que una importación sobrescriba silenciosamente
    información manual.
10. Probar la experiencia real en smartphone, tableta y ordenador.
11. Probar desde el principio la interacción gráfica y la exportación de
    vídeo; son riesgos técnicos centrales.
12. Documentar las decisiones de ingeniería, costes operativos,
    licencias y limitaciones.
13. Mantener el documento actualizado cuando se aprueben cambios de
    alcance.

## Resultado esperado

Una aplicación clara y rápida para el entrenador que centralice la
organización del equipo y la temporada, y que destaque por una pizarra
táctica/editor de ejercicios visual, preciso, animable, reutilizable y
adaptable a cualquier dispositivo.

La aplicación debe permitir empezar con lo básico y crecer en
profundidad sin obligar al usuario a gestionar complejidad que no
necesita.
