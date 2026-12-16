/**
 * Biblioteca inicial de ejercicios (spec 7.5). Contenido original, redactado
 * para este proyecto a partir de conceptos de entrenamiento comunes. Todos los
 * valores son orientativos y editables por el entrenador.
 */
import { DiagramBuilder } from './diagramBuilder';

type D = (b: DiagramBuilder) => void;

export interface PredefinedExercise {
  key: string;
  name: string;
  categories: string[];
  duration: number;
  description: string;
  objectives: string;
  players: string;
  minPlayers?: number;
  maxPlayers?: number;
  space: string;
  material: string;
  organization: string;
  development: string;
  rules?: string;
  coachingPoints: string;
  easier: string;
  harder: string;
  view?: 'free' | 'half' | 'full' | 'box' | 'third';
  free?: { w: number; h: number };
  diagram?: D;
}

const ring = (n: number, cx: number, cy: number, r: number, offset = -90): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((offset + (360 * i) / n) * Math.PI) / 180;
    return [Math.round((cx + r * Math.cos(a)) * 10) / 10, Math.round((cy + r * Math.sin(a)) * 10) / 10];
  });

const CAL = ['Calentamiento', 'Activación'];
const TEC = ['Técnica individual'];
const PAS = ['Pases y combinaciones'];
const RON = ['Posesión', 'Conservación'];
const DUE = ['Regate y duelos'];
const FIN = ['Finalización'];
const DEF = ['Defensa'];
const TRA = ['Transiciones', 'Partidos reducidos'];
const POR = ['Porteros'];
const EST = ['Estrategia'];

export const PREDEFINED: PredefinedExercise[] = [
  // -------------------------------------------------------------------------
  // Calentamiento y activación
  // -------------------------------------------------------------------------
  {
    key: 'cal-conduccion-libre',
    name: 'Conducción libre por el espacio',
    categories: CAL,
    duration: 8,
    description: 'Cada jugador conduce su balón libremente por un espacio delimitado, atendiendo a consignas del entrenador.',
    objectives: 'Activar al grupo, tomar contacto con el balón y mejorar la percepción del entorno.',
    players: 'Todo el grupo, un balón por jugador',
    minPlayers: 4,
    maxPlayers: 24,
    space: '20 × 20 m (adaptar al número de jugadores)',
    material: 'Un balón por jugador, 4 conos',
    organization: 'Todos los jugadores dentro del cuadrado, cada uno con un balón.',
    development: 'Conducir sin chocar. A la señal: cambiar de dirección, de ritmo, conducir con la pierna menos hábil, pisar el balón, salir del cuadrado y volver, etc.',
    rules: 'Prohibido detenerse; el balón siempre cerca del pie.',
    coachingPoints: 'Cabeza levantada, toques cortos, uso de las dos piernas, superficies de contacto variadas.',
    easier: 'Más espacio y consignas más lentas.',
    harder: 'Reducir el espacio, añadir un "cazador" sin balón que intenta tocar balones.',
    free: { w: 22, h: 22 },
    diagram: (b) => {
      b.square(1, 1, 20, 20);
      const pts: [number, number][] = [[5, 5], [14, 4], [9, 10], [17, 12], [4, 15], [12, 17]];
      pts.forEach(([x, y], i) => b.p('p' + i, 'A', x, y).ball('b' + i, x + 1.3, y + 0.6));
      b.line('dribble', 'p0', [9, 6.5], [7, 3]).line('dribble', 'p3', [15, 17], [19, 15]).line('dribble', 'p4', [7, 19], [4, 19]);
    },
  },
  {
    key: 'cal-dominio',
    name: 'Dominio del balón',
    categories: CAL,
    duration: 8,
    description: 'Toques con distintas superficies para mejorar la sensibilidad y la coordinación con el balón.',
    objectives: 'Familiarización con el balón, coordinación y concentración.',
    players: 'Individual o por parejas',
    space: 'Libre, 2 × 2 m por jugador',
    material: 'Un balón por jugador',
    organization: 'Jugadores repartidos con su balón, separados entre sí.',
    development: 'Series de 45 segundos: toques con empeine, muslo, cabeza, alternando piernas. Entre series, descanso activo con conducción suave.',
    coachingPoints: 'Tobillo firme, golpeo suave y por debajo del balón, mirar el balón en el contacto.',
    easier: 'Permitir un bote entre toques o empezar desde las manos.',
    harder: 'Secuencias fijas (pie-muslo-cabeza), por parejas devolviendo al compañero sin que caiga.',
    free: { w: 20, h: 14 },
    diagram: (b) => {
      ring(6, 10, 7, 5).forEach(([x, y], i) => b.p('p' + i, 'A', x, y).ball('b' + i, x + 1.2, y - 1));
    },
  },
  {
    key: 'cal-circuito-conos',
    name: 'Circuito de conducción entre conos',
    categories: CAL,
    duration: 10,
    description: 'Circuito con slalom, cambios de dirección y aceleración final.',
    objectives: 'Conducción en espacios reducidos, cambios de ritmo y coordinación.',
    players: '2-4 filas de 3-5 jugadores',
    space: '25 × 10 m por circuito',
    material: '8-10 conos, 2 picas, balones',
    organization: 'Fila en la salida. Slalom de conos separados 1,5 m y dos picas al final para el cambio de dirección.',
    development: 'Conducir haciendo slalom, rodear la pica, acelerar hasta la línea final y regresar conduciendo por fuera.',
    rules: 'Salida cuando el compañero llega a la mitad del slalom.',
    coachingPoints: 'Toques con interior y exterior, cuerpo bajo en los giros, aceleración tras el último cono.',
    easier: 'Conos más separados, sin limitación de pierna.',
    harder: 'Solo pierna menos hábil, competición entre filas, añadir pase final a una miniportería.',
    free: { w: 28, h: 10 },
    diagram: (b) => {
      b.p('a', 'A', 2, 5).ball('ball', 3.3, 5.5).p('a2', 'A', 0.5, 3.5).p('a3', 'A', 0.5, 6.5);
      b.cones([[6, 5], [8, 5], [10, 5], [12, 5], [14, 5], [16, 5]]);
      b.eq('pole', 21, 3).eq('pole', 24, 7).eq('flag', 27, 5);
      b.line('dribble', 'a', [21, 4.5], [11, 8]);
      b.line('run', [21.5, 3.5], [27, 5], [25, 2]);
    },
  },
  {
    key: 'cal-activacion-dinamica',
    name: 'Activación dinámica con balón',
    categories: CAL,
    duration: 10,
    description: 'Movilidad articular y desplazamientos de activación combinados con pases cortos.',
    objectives: 'Preparar músculos y articulaciones con tareas que incluyan balón.',
    players: 'Parejas',
    space: '15 m de largo por pareja',
    material: 'Un balón por pareja, conos',
    organization: 'Parejas enfrentadas a 10 m. Línea de conos entre ellos.',
    development: 'Mientras un jugador realiza un desplazamiento (skipping, talones, laterales, apertura de cadera), recibe y devuelve pases de su pareja. Cambio de rol cada serie.',
    coachingPoints: 'Calidad del movimiento antes que velocidad; pase tenso y raso.',
    easier: 'Pase con la mano o sin balón en los desplazamientos.',
    harder: 'Pases al primer toque y aumento de intensidad progresivo.',
    free: { w: 16, h: 12 },
    diagram: (b) => {
      b.p('a', 'A', 2, 4).p('b', 'B', 13, 4).ball('ball', 3.2, 4.6).p('c', 'A', 2, 9).p('d', 'B', 13, 9);
      b.cones([[6, 4], [8, 4], [10, 4], [6, 9], [8, 9], [10, 9]]);
      b.line('run', 'a', [11, 2.5], [7, 1.5]).line('pass', 'b', 'a', [8, 5.8]);
    },
  },
  {
    key: 'cal-pases-movimiento',
    name: 'Pases en movimiento por parejas',
    categories: CAL,
    duration: 8,
    description: 'Las parejas se desplazan por el espacio pasándose el balón sin detenerse.',
    objectives: 'Pase y recepción en movimiento, comunicación y orientación.',
    players: 'Parejas',
    space: '25 × 20 m',
    material: 'Un balón por pareja, 4 conos',
    organization: 'Todas las parejas dentro del espacio, un balón por pareja.',
    development: 'Moverse y pasar evitando a otras parejas. Variantes: limitar toques, pase con la pierna no dominante, pase tras conducción.',
    coachingPoints: 'Ofrecer línea de pase, pasar al pie o al espacio según la carrera del compañero, comunicación.',
    easier: 'Libre de toques y más espacio.',
    harder: 'Dos toques máximo, reducir espacio, dos balones por trío.',
    free: { w: 26, h: 20 },
    diagram: (b) => {
      b.square(1, 1, 24, 18);
      b.p('a', 'A', 6, 6).p('b', 'A', 12, 4).ball('ball', 7.2, 6.5).line('pass', 'a', [15, 8]).line('run', 'b', [15, 8], [15, 4]);
      b.p('c', 'B', 17, 13).p('d', 'B', 9, 15).line('pass', 'c', 'd').line('run', 'c', [20, 9], [21, 13]);
    },
  },

  // -------------------------------------------------------------------------
  // Técnica individual
  // -------------------------------------------------------------------------
  {
    key: 'tec-cambios-direccion',
    name: 'Conducción y cambios de dirección',
    categories: TEC,
    duration: 10,
    description: 'Conducción hacia conos de colores con cambio de dirección a la señal.',
    objectives: 'Dominio del balón en conducción, cambios de dirección con distintas superficies.',
    players: '6-16 jugadores',
    space: '20 × 20 m',
    material: 'Balón por jugador, conos de 4 colores',
    organization: 'Conos de colores repartidos. Cada jugador con balón en el centro.',
    development: 'El entrenador nombra un color: conducir hasta un cono de ese color, girar con la superficie indicada y volver al centro.',
    coachingPoints: 'Frenar el balón antes del giro, proteger con el cuerpo, salida rápida tras el cambio.',
    easier: 'Giros libres y sin presión de tiempo.',
    harder: 'Indicar la superficie (planta, exterior, interior) y añadir competición por puntos.',
    free: { w: 20, h: 20 },
    diagram: (b) => {
      b.cones([[2, 2], [18, 2], [2, 18], [18, 18]], '#ef4444').cones([[10, 2], [10, 18]], '#3b82f6').cones([[2, 10], [18, 10]], '#22c55e');
      b.p('a', 'A', 10, 10).ball('ball', 11, 10.6).line('dribble', 'a', [17, 3]).line('dribble', [17, 3.5], [11, 9.5], [13, 4.5]);
      b.p('b', 'A', 7, 12).line('dribble', 'b', [3, 17]);
    },
  },
  {
    key: 'tec-regate-conos',
    name: 'Regate entre conos',
    categories: TEC,
    duration: 10,
    description: 'Puertas de conos que simulan un defensor; el jugador ejecuta un regate en cada una.',
    objectives: 'Practicar fintas y regates sin oposición activa.',
    players: '2-3 filas',
    space: '25 × 8 m por fila',
    material: 'Conos o maniquíes, balones',
    organization: 'En cada fila, tres conos o maniquíes separados 5 m.',
    development: 'Conducir hacia el obstáculo, realizar la finta indicada (bicicleta, recorte, amago de pase) y acelerar hacia el siguiente.',
    coachingPoints: 'Engañar con el cuerpo, ejecutar el regate a la distancia adecuada (ni muy cerca ni muy lejos), cambio de ritmo tras el regate.',
    easier: 'Elegir la finta preferida y mayor distancia entre obstáculos.',
    harder: 'Defensor pasivo que se convierte en semiactivo.',
    free: { w: 26, h: 10 },
    diagram: (b) => {
      b.p('a', 'A', 2, 5).ball('ball', 3.2, 5.4);
      b.eq('mannequin', 8, 5).eq('mannequin', 14, 5).eq('mannequin', 20, 5);
      b.line('dribble', 'a', [6.5, 5]).line('dribble', [6.5, 5.5], [11, 5.4], [8, 8]).line('dribble', [11, 5], [17, 5], [14, 2]);
      b.eq('minigoal', 25, 5, 0);
    },
  },
  {
    key: 'tec-control-orientado',
    name: 'Control orientado',
    categories: TEC,
    duration: 12,
    description: 'Recepción orientada hacia una puerta de conos para salir conduciendo.',
    objectives: 'Orientar el primer control hacia el espacio libre para ganar tiempo.',
    players: 'Tríos',
    space: '15 × 15 m',
    material: 'Balones, conos para puertas',
    organization: 'Pasador frente al receptor, dos puertas de conos a los lados del receptor.',
    development: 'El pasador juega al receptor, que controla orientado hacia la puerta indicada (o la libre) y la atraviesa conduciendo. Rotación de roles.',
    coachingPoints: 'Perfil abierto antes de recibir, control con el pie más alejado, primer toque hacia el espacio.',
    easier: 'Indicar la puerta antes del pase.',
    harder: 'Un defensor tapa una puerta en el último momento.',
    free: { w: 16, h: 14 },
    diagram: (b) => {
      b.p('pas', 'B', 3, 7).ball('ball', 4.3, 7).p('rec', 'A', 9, 7);
      b.cones([[13, 2], [15, 2], [13, 12], [15, 12]]);
      b.line('pass', 'ball', 'rec').line('dribble', 'rec', [14, 2.5], [12, 6]);
    },
  },
  {
    key: 'tec-ambas-piernas',
    name: 'Recepción y pase con ambas piernas',
    categories: TEC,
    duration: 10,
    description: 'Pases en línea alternando la pierna de recepción y de golpeo.',
    objectives: 'Mejorar la pierna menos hábil y el juego a dos toques.',
    players: 'Parejas o tríos',
    space: '12 × 5 m',
    material: 'Balón y dos conos por grupo',
    organization: 'Jugadores enfrentados a 10 m.',
    development: 'Controlar con una pierna y pasar con la otra. Series cambiando el orden (derecha-izquierda, izquierda-derecha) y la superficie.',
    coachingPoints: 'Pie de apoyo apuntando al objetivo, control hacia el pie de golpeo, pase tenso.',
    easier: 'Libre de toques.',
    harder: 'Un toque alternando piernas; aumentar la distancia.',
    free: { w: 14, h: 8 },
    diagram: (b) => {
      b.p('a', 'A', 2, 4).p('b', 'A', 12, 4).ball('ball', 3.2, 4.3).cones([[6, 3], [6, 5], [8, 3], [8, 5]]);
      b.line('pass', 'ball', 'b', [7, 2.2]).line('pass', 'b', 'a', [7, 6]);
    },
  },
  {
    key: 'tec-proteccion',
    name: 'Protección del balón',
    categories: TEC,
    duration: 8,
    description: 'Duelo en círculo: un jugador protege su balón y otro intenta sacarlo.',
    objectives: 'Uso del cuerpo para proteger, orientación y equilibrio.',
    players: 'Parejas',
    space: 'Círculo de 5 m de diámetro',
    material: 'Un balón por pareja, conos',
    organization: 'Parejas dentro de su círculo, un balón.',
    development: 'Series de 20-30 segundos: el poseedor protege sin salir del círculo; el otro intenta tocarlo o sacarlo. Cambio de rol.',
    rules: 'Sin empujones con las manos.',
    coachingPoints: 'Cuerpo entre rival y balón, brazos para sentir al rival sin empujar, balón en el pie lejano.',
    easier: 'Defensor con menor intensidad.',
    harder: 'El poseedor debe además conducir hasta una puerta.',
    free: { w: 14, h: 10 },
    diagram: (b) => {
      b.zone(2, 2, 6, 6, '#ffffff', undefined, 'ellipse').p('a', 'A', 5, 5).ball('ball', 4, 5.5).p('d', 'B', 6.5, 4).line('press', 'd', 'ball');
      b.zone(8, 2, 6, 6, '#ffffff', undefined, 'ellipse').p('c', 'A', 11, 5).ball('ball2', 12, 5.6).p('e', 'B', 9.5, 4.3);
    },
  },
  {
    key: 'tec-giros',
    name: 'Giros y cambios de sentido',
    categories: TEC,
    duration: 10,
    description: 'Recepción de espaldas con giro para encarar la dirección contraria.',
    objectives: 'Aprender a girarse con balón usando diferentes superficies.',
    players: 'Tríos',
    space: '20 × 6 m',
    material: 'Balones, conos',
    organization: 'Dos pasadores en los extremos y un jugador en el centro.',
    development: 'El central recibe de un extremo, gira y juega con el otro extremo. Variantes de giro: interior, exterior, planta, con dejada.',
    coachingPoints: 'Mirar antes de recibir, cuerpo perfilado, giro en el primer toque cuando no hay presión.',
    easier: 'Permitir dos toques antes del giro.',
    harder: 'Defensor pasivo a la espalda del central.',
    free: { w: 22, h: 8 },
    diagram: (b) => {
      b.p('a', 'B', 2, 4).p('c', 'A', 11, 4).p('d', 'B', 20, 4).ball('ball', 3.3, 4.4);
      b.line('pass', 'ball', 'c').line('dribble', 'c', [14, 5.5], [12, 7]).line('pass', [14, 5.5], 'd');
    },
  },

  // -------------------------------------------------------------------------
  // Pases y combinaciones
  // -------------------------------------------------------------------------
  {
    key: 'pas-parejas',
    name: 'Pases por parejas',
    categories: PAS,
    duration: 8,
    description: 'Pase y control entre dos jugadores con distintas superficies y distancias.',
    objectives: 'Precisión y tensión en el pase; control fiable.',
    players: 'Parejas',
    space: '10-20 m entre jugadores',
    material: 'Un balón y dos conos por pareja',
    organization: 'Parejas enfrentadas detrás de su cono.',
    development: 'Series de pase interior, exterior, empeine. Ir aumentando distancia o pasar a un toque.',
    coachingPoints: 'Pie de apoyo al lado del balón, golpeo en el centro, acompañar el golpeo.',
    easier: 'Distancia corta y control libre.',
    harder: 'Pase por una puerta de conos estrecha entre ambos.',
    free: { w: 16, h: 6 },
    diagram: (b) => {
      b.p('a', 'A', 2, 3).p('b', 'A', 14, 3).ball('ball', 3.2, 3.3).cones([[7.5, 2], [7.5, 4]]);
      b.line('pass', 'ball', 'b');
    },
  },
  {
    key: 'pas-triangulos',
    name: 'Triángulos de pase',
    categories: PAS,
    duration: 12,
    description: 'Circulación en triángulo con desplazamiento tras el pase.',
    objectives: 'Pase y desmarque, ocupación de vértices y ritmo de circulación.',
    players: '4-6 jugadores por triángulo',
    space: 'Triángulo de 10-12 m de lado',
    material: 'Tres conos, un balón',
    organization: 'Un jugador en cada vértice; el vértice de salida con dos jugadores.',
    development: 'Pasar al siguiente vértice y seguir el balón. Cambiar el sentido de circulación cada minuto.',
    coachingPoints: 'Control hacia el siguiente pase, pasar al pie bueno del compañero, comunicación.',
    easier: 'Dos toques libres.',
    harder: 'Un toque, dos balones a la vez.',
    free: { w: 16, h: 14 },
    diagram: (b) => {
      b.cones([[3, 11], [13, 11], [8, 2.5]]);
      b.p('a', 'A', 3, 11).p('a2', 'A', 1.8, 12.4).p('b', 'A', 13, 11).p('c', 'A', 8, 2.5).ball('ball', 4.2, 11);
      b.line('pass', 'ball', 'b');
      b.next(1).mv('ball', 12, 11).mv('a', 11.8, 12.3).line('pass', 'b', 'c');
      b.next(1).mv('ball', 8.6, 3.5);
    },
  },
  {
    key: 'pas-rombo',
    name: 'Rombo de pases',
    categories: PAS,
    duration: 12,
    description: 'Circulación en rombo con combinaciones (pared, apoyo y tercer hombre).',
    objectives: 'Combinaciones a uno o dos toques y movimientos de apoyo.',
    players: '5-8 jugadores',
    space: 'Rombo de 12-15 m',
    material: '4 conos, 1-2 balones',
    organization: 'Un jugador por cono y fila en el de salida.',
    development: 'Secuencia: pase al vértice derecho, apoyo de cara, pase al vértice superior y continuación. Cada jugador sigue su pase.',
    coachingPoints: 'Movimiento de apoyo antes de recibir, pase al pie lejano, perfil corporal abierto.',
    easier: 'Secuencia simple sin pared.',
    harder: 'Un toque y circulación con dos balones en sentidos opuestos.',
    free: { w: 18, h: 18 },
    diagram: (b) => {
      b.cones([[9, 16], [16, 9], [9, 2], [2, 9]]);
      b.p('a', 'A', 9, 16).p('b', 'A', 16, 9).p('c', 'A', 9, 2).p('d', 'A', 2, 9).ball('ball', 9.8, 15);
      b.line('pass', 'ball', 'b').line('run', 'a', [15, 11], [13, 15]).line('pass', 'b', 'c');
    },
  },
  {
    key: 'pas-pase-y-sigue',
    name: 'Pase y sigue',
    categories: PAS,
    duration: 10,
    description: 'Dos filas enfrentadas: el jugador pasa y se incorpora a la fila contraria.',
    objectives: 'Pase tenso, control y desplazamiento tras el pase.',
    players: '6-10 jugadores',
    space: '15 m entre filas',
    material: 'Conos y 1-2 balones',
    organization: 'Dos filas enfrentadas detrás de conos.',
    development: 'El primero pasa al primero de la fila contraria y sigue su pase hasta colocarse al final de esa fila.',
    coachingPoints: 'Pasar y moverse inmediatamente, control orientado hacia delante.',
    easier: 'Mayor distancia y dos toques.',
    harder: 'Un toque, cono intermedio que obliga a pared.',
    free: { w: 20, h: 8 },
    diagram: (b) => {
      b.p('a', 'A', 3, 4).p('a2', 'A', 1.5, 4).p('b', 'B', 17, 4).p('b2', 'B', 18.5, 4).ball('ball', 4.3, 4.4).cones([[3, 6], [17, 6]]);
      b.line('pass', 'ball', 'b');
      b.next(1.2).mv('ball', 15.9, 4.4).mv('a', 19.5, 2.6).mv('a2', 3, 4);
    },
  },
  {
    key: 'pas-pared',
    name: 'Pared y continuación',
    categories: PAS,
    duration: 12,
    description: 'Combinación de pared con un apoyo para superar un obstáculo y continuar.',
    objectives: 'Timing de la pared, pase al espacio y aceleración.',
    players: 'Grupos de 4-6',
    space: '20 × 12 m',
    material: 'Maniquí o cono grande, conos, balones',
    organization: 'Fila de salida, jugador de apoyo lateral y maniquí en el centro.',
    development: 'El jugador conduce, juega con el apoyo, supera el maniquí por el otro lado y recibe la devolución para terminar en una puerta.',
    coachingPoints: 'Fijar el obstáculo antes de pasar, devolución al espacio, aceleración tras el pase.',
    easier: 'Apoyo estático y pase al pie.',
    harder: 'Defensor semiactivo en lugar del maniquí.',
    free: { w: 22, h: 12 },
    diagram: (b) => {
      b.p('a', 'A', 3, 7).ball('ball', 4.2, 7.3).p('ap', 'B', 10, 3).eq('mannequin', 11, 7).cones([[20, 5], [20, 9]]);
      b.line('pass', 'ball', 'ap');
      b.next(1).mv('ball', 9.5, 3.8).mv('a', 9, 8.5).line('pass', 'ap', [14, 7]).line('run', 'a', [14, 7.5], [12, 10]);
      b.next(1).mv('ball', 14, 7).mv('a', 13.5, 7.8);
      b.next(1).mv('ball', 20.5, 7).mv('a', 19, 7.5);
    },
  },
  {
    key: 'pas-tercer-jugador',
    name: 'Control orientado y pase a tercer jugador',
    categories: PAS,
    duration: 12,
    description: 'Circulación en tres alturas buscando el pase al tercer jugador tras un control orientado.',
    objectives: 'Encontrar al hombre libre y jugar con ventaja.',
    players: 'Grupos de 4-6',
    space: '25 × 12 m',
    material: 'Conos y balones',
    organization: 'Tres posiciones en línea escalonada y un jugador en rotación.',
    development: 'A juega a B, que controla orientado y busca a C; C devuelve a B que finaliza la secuencia con conducción.',
    coachingPoints: 'Primer control hacia el pase siguiente, mirar antes de recibir, pase al pie lejano.',
    easier: 'Sin limitación de toques.',
    harder: 'Un comodín defensor pasivo que tapa líneas.',
    free: { w: 26, h: 12 },
    diagram: (b) => {
      b.p('a', 'A', 3, 6).p('b', 'A', 12, 9).p('c', 'A', 22, 4).ball('ball', 4.2, 6.4);
      b.line('pass', 'ball', 'b').line('pass', 'b', 'c').line('run', 'a', [12, 4], [7, 3]);
    },
  },

  // -------------------------------------------------------------------------
  // Rondos y conservación
  // -------------------------------------------------------------------------
  {
    key: 'ron-3c1',
    name: 'Rondo 3 contra 1',
    categories: RON,
    duration: 10,
    description: 'Tres jugadores mantienen la posesión en un espacio pequeño contra un defensor.',
    objectives: 'Pase, apoyo y orientación corporal en superioridad.',
    players: '4 jugadores por rondo',
    space: '8 × 8 m',
    material: '4 conos, balones',
    organization: 'Tres atacantes en los lados del cuadrado, un defensor dentro.',
    development: 'Mantener la posesión; si el defensor toca el balón, cambia con quien perdió el balón.',
    rules: 'Libre de toques al principio; después, máximo dos.',
    coachingPoints: 'Apoyos a ambos lados del poseedor, pase por el lado contrario al defensor, perfil abierto.',
    easier: 'Espacio más grande.',
    harder: 'Un toque, reducir espacio, contar pases seguidos.',
    free: { w: 10, h: 10 },
    diagram: (b) => {
      b.square(1, 1, 8, 8);
      b.p('a', 'A', 5, 1.5).p('b', 'A', 8.5, 6).p('c', 'A', 1.5, 6).p('d', 'B', 5.5, 5).ball('ball', 5.8, 2.4);
      b.line('pass', 'ball', 'b').line('run', 'c', [2, 2.5]);
    },
  },
  {
    key: 'ron-4c1',
    name: 'Rondo 4 contra 1',
    categories: RON,
    duration: 10,
    description: 'Rondo clásico de cuatro atacantes en los lados y un defensor en el centro.',
    objectives: 'Circulación rápida, pase entre líneas y lectura de la presión.',
    players: '5 jugadores por rondo',
    space: '10 × 10 m',
    material: '4 conos, balones',
    organization: 'Un atacante en cada lado, un defensor en el centro.',
    development: 'Posesión; quien pierde el balón pasa a defender. Puntos por pase que divide al defensor.',
    coachingPoints: 'Pase tenso, cuerpo orientado para jugar a ambos lados, movilidad sobre la línea.',
    easier: 'Dos toques y espacio mayor.',
    harder: 'Un toque, prohibido devolver al mismo jugador.',
    free: { w: 12, h: 12 },
    diagram: (b) => {
      b.square(1, 1, 10, 10);
      b.p('a', 'A', 6, 1.5).p('b', 'A', 10.5, 6).p('c', 'A', 6, 10.5).p('d', 'A', 1.5, 6).p('x', 'B', 6.5, 5.5).ball('ball', 6, 2.6);
      b.line('pass', 'ball', 'c', [8.5, 7]).line('press', 'x', [6.2, 3]);
    },
  },
  {
    key: 'ron-4c2',
    name: 'Rondo 4 contra 2',
    categories: RON,
    duration: 12,
    description: 'Rondo con dos defensores que obliga a jugar con más precisión y movilidad.',
    objectives: 'Encontrar el pase que supera a los dos defensores, movilidad para dar líneas.',
    players: '6 jugadores por rondo',
    space: '12 × 12 m',
    material: '4 conos, balones',
    organization: 'Cuatro atacantes en los lados, dos defensores dentro.',
    development: 'Posesión. Si los defensores recuperan, entran los dos atacantes responsables.',
    coachingPoints: 'Pase entre los dos defensores, apoyos cercanos, mirar antes de recibir.',
    easier: 'Libre de toques.',
    harder: 'Dos toques y obligación de dividir para puntuar.',
    free: { w: 14, h: 14 },
    diagram: (b) => {
      b.square(1, 1, 12, 12);
      b.p('a', 'A', 7, 1.5).p('b', 'A', 12.5, 7).p('c', 'A', 7, 12.5).p('d', 'A', 1.5, 7).p('x', 'B', 6, 6).p('y', 'B', 8.5, 7.5).ball('ball', 12, 8.2);
      b.line('pass', 'ball', 'd', [7, 8]);
    },
  },
  {
    key: 'ron-5c2',
    name: 'Rondo 5 contra 2',
    categories: RON,
    duration: 12,
    description: 'Rondo con un jugador interior que ofrece una línea de pase central.',
    objectives: 'Jugar con el hombre libre interior y circular con criterio.',
    players: '7 jugadores',
    space: '14 × 14 m',
    material: '4 conos, balones',
    organization: 'Cuatro atacantes en los lados, uno dentro y dos defensores.',
    development: 'Posesión con puntos extra cuando se juega con el interior y este gira.',
    coachingPoints: 'El interior se mueve a la espalda de los defensores; perfil para girar.',
    easier: 'Defensores alternos (uno activo, otro pasivo).',
    harder: 'Dos toques para los exteriores, uno para el interior.',
    free: { w: 16, h: 16 },
    diagram: (b) => {
      b.square(1, 1, 14, 14);
      b.p('a', 'A', 8, 1.5).p('b', 'A', 14.5, 8).p('c', 'A', 8, 14.5).p('d', 'A', 1.5, 8).p('i', 'A', 9, 9.5).p('x', 'B', 6.5, 6).p('y', 'B', 10, 6.5).ball('ball', 2.6, 8.3);
      b.line('pass', 'ball', 'i').line('pass', 'i', 'b');
    },
  },
  {
    key: 'ron-cons-4c4',
    name: 'Conservación 4 contra 4',
    categories: RON,
    duration: 12,
    description: 'Juego de posesión en igualdad numérica.',
    objectives: 'Desmarque de apoyo y ruptura, presión tras pérdida.',
    players: '8 jugadores',
    space: '20 × 20 m',
    material: 'Petos, conos, balones',
    organization: 'Dos equipos de cuatro dentro del cuadrado.',
    development: 'Mantener la posesión; punto cada 6 pases seguidos.',
    rules: 'Máximo tres toques.',
    coachingPoints: 'Amplitud y profundidad, triángulos alrededor del balón, reacción inmediata tras pérdida.',
    easier: 'Añadir un comodín.',
    harder: 'Dos toques, reducir espacio.',
    free: { w: 22, h: 22 },
    diagram: (b) => {
      b.square(1, 1, 20, 20);
      [[5, 5], [16, 6], [6, 16], [15, 15]].forEach(([x, y], i) => b.p('a' + i, 'A', x, y));
      [[10, 8], [13, 11], [8, 12], [17, 10]].forEach(([x, y], i) => b.p('b' + i, 'B', x, y));
      b.ball('ball', 6.2, 5.5).line('pass', 'ball', 'a1').line('run', 'a2', [3, 11], [3, 15]);
    },
  },
  {
    key: 'ron-cons-5c5-comodines',
    name: 'Conservación 5 contra 5 con comodines',
    categories: RON,
    duration: 15,
    description: 'Posesión con dos comodines que juegan siempre con el equipo en posesión.',
    objectives: 'Aprovechar la superioridad, circular hacia el lado débil y presionar tras pérdida.',
    players: '12 jugadores',
    space: '30 × 25 m',
    material: 'Petos de tres colores, conos, balones',
    organization: 'Dos equipos de cinco y dos comodines (en los lados o dentro).',
    development: 'Mantener la posesión; punto por 8 pases o por cambio de orientación de comodín a comodín.',
    coachingPoints: 'Buscar al comodín libre, crear superioridades, juntarse para presionar.',
    easier: 'Comodines con toques libres.',
    harder: 'Comodines a un toque, equipos a dos toques.',
    free: { w: 32, h: 27 },
    diagram: (b) => {
      b.square(1, 1, 30, 25);
      b.p('c1', 'C', 1, 13.5, 'C').p('c2', 'C', 31, 13.5, 'C');
      [[7, 6], [14, 4], [21, 8], [10, 18], [24, 20]].forEach(([x, y], i) => b.p('a' + i, 'A', x, y));
      [[12, 10], [18, 13], [8, 13], [20, 22], [26, 12]].forEach(([x, y], i) => b.p('b' + i, 'B', x, y));
      b.ball('ball', 2.2, 14).line('pass', 'ball', 'a0').line('pass', 'a0', 'c2', [18, 2]);
    },
  },

  // -------------------------------------------------------------------------
  // Regate y duelos
  // -------------------------------------------------------------------------
  {
    key: 'due-1c1-pasillo',
    name: '1 contra 1 en pasillo',
    categories: DUE,
    duration: 12,
    description: 'Duelo en un pasillo estrecho para superar al rival y cruzar una línea.',
    objectives: 'Encarar, fintar y acelerar; defender orientando.',
    players: 'Parejas en fila',
    space: 'Pasillo de 15 × 6 m',
    material: 'Conos, balones',
    organization: 'Atacante y defensor en extremos opuestos.',
    development: 'El defensor pasa al atacante y sale a defender. El atacante puntúa cruzando la línea conduciendo.',
    coachingPoints: 'Atacar el pie adelantado del defensor, cambio de ritmo tras el regate.',
    easier: 'Pasillo más ancho.',
    harder: 'Tiempo límite de 6 segundos.',
    free: { w: 18, h: 8 },
    diagram: (b) => {
      b.cones([[1, 1], [16, 1], [1, 7], [16, 7]]).p('a', 'A', 2, 4).ball('ball', 3.2, 4.3).p('d', 'B', 15, 4);
      b.line('press', 'd', [9, 4]).line('dribble', 'a', [15.5, 2], [10, 6.5]);
    },
  },
  {
    key: 'due-1c1-miniporterias',
    name: '1 contra 1 con dos miniporterías',
    categories: DUE,
    duration: 12,
    description: 'Duelo con dos porterías pequeñas a defender y atacar.',
    objectives: 'Toma de decisión en el 1c1 y finalización rápida.',
    players: 'Parejas',
    space: '15 × 12 m',
    material: '2 miniporterías por pareja',
    organization: 'Dos miniporterías en el lado de ataque; el defensor protege ambas.',
    development: 'El atacante elige portería según la posición del defensor.',
    coachingPoints: 'Fijar al defensor hacia una portería y cambiar a la otra.',
    easier: 'Porterías más anchas.',
    harder: 'Portería de contraataque para el defensor.',
    free: { w: 16, h: 14 },
    diagram: (b) => {
      b.eq('minigoal', 15, 3, 0).eq('minigoal', 15, 11, 0).p('a', 'A', 2, 7).ball('ball', 3.2, 7.4).p('d', 'B', 10, 7);
      b.line('dribble', 'a', [8, 9.5], [5, 10]).line('shot', [9, 10], [14.6, 11]);
    },
  },
  {
    key: 'due-2c1',
    name: '2 contra 1',
    categories: DUE,
    duration: 12,
    description: 'Dos atacantes superan a un defensor para finalizar en portería.',
    objectives: 'Fijar y pasar; decisión entre regate y pase.',
    players: 'Grupos de 3 + portero',
    space: '25 × 20 m',
    material: 'Portería, balones, conos',
    organization: 'Dos atacantes en salida, un defensor a media distancia y portero.',
    development: 'Los atacantes conducen e intentan finalizar. El defensor recupera y contraataca en una miniportería.',
    coachingPoints: 'El poseedor conduce hacia el defensor para fijarlo; el compañero da amplitud.',
    easier: 'Defensor sale con retraso.',
    harder: 'Límite de 8 segundos.',
    view: 'half',
    diagram: (b) => {
      b.gk('gk', 'B', 103, 34).eq('goal', 105, 34, 0).p('a', 'A', 70, 30).p('b', 'A', 72, 44).ball('ball', 71.2, 30.6).p('d', 'B', 86, 36);
      b.line('dribble', 'a', [82, 33]);
      b.next(1.2).mv('a', 82, 33).mv('ball', 83, 33.5).mv('d', 84.5, 34.5).mv('b', 86, 44);
      b.line('pass', 'a', 'b');
      b.next(0.9).mv('ball', 86, 43).line('shot', 'b', [104, 36]);
      b.next(0.8).mv('ball', 104.5, 36);
    },
  },
  {
    key: 'due-2c2',
    name: '2 contra 2',
    categories: DUE,
    duration: 12,
    description: 'Juego reducido en igualdad que combina duelos y apoyos.',
    objectives: 'Cooperación en ataque (paredes, cruces) y en defensa (presión y cobertura).',
    players: 'Grupos de 4',
    space: '20 × 15 m',
    material: '2 miniporterías o puertas de conos',
    organization: 'Dos parejas enfrentadas, cada una defiende una portería.',
    development: 'Partido de 90 segundos con descanso; reinicio rápido desde la línea de fondo.',
    coachingPoints: 'Ataque: amplitud y apoyo. Defensa: un jugador presiona, el otro cubre.',
    easier: 'Comodín neutro.',
    harder: 'Gol solo tras pared o cruce.',
    free: { w: 22, h: 16 },
    diagram: (b) => {
      b.eq('minigoal', 1, 8, 180).eq('minigoal', 21, 8, 0);
      b.p('a', 'A', 7, 5).p('a2', 'A', 7, 11).p('b', 'B', 14, 6).p('b2', 'B', 16, 10).ball('ball', 8.2, 5.4);
      b.line('pass', 'ball', 'a2').line('press', 'b', [9, 6]).line('defensive', 'b2', [15, 8]);
    },
  },
  {
    key: 'due-proteccion-recuperacion',
    name: 'Protección y recuperación del balón',
    categories: DUE,
    duration: 10,
    description: 'Duelo por un balón dividido: quien lo gana protege, quien lo pierde intenta recuperar.',
    objectives: 'Agresividad en el duelo, protección y reacción tras pérdida.',
    players: 'Parejas',
    space: '12 × 12 m',
    material: 'Balones, conos',
    organization: 'Dos jugadores a 6 m del balón, que lanza el entrenador.',
    development: 'Ambos disputan el balón. Quien lo gana debe conducir hasta cualquier lado del cuadrado; el otro intenta recuperar.',
    coachingPoints: 'Llegar primero y proteger con el cuerpo; tras perder, presionar de inmediato.',
    easier: 'Balón más cerca de uno de los jugadores.',
    harder: 'Solo puntúa por un lado concreto.',
    free: { w: 14, h: 14 },
    diagram: (b) => {
      b.square(1, 1, 12, 12).p('a', 'A', 3, 7).p('d', 'B', 11, 7).ball('ball', 7, 4);
      b.line('run', 'a', [6.5, 4.6]).line('run', 'd', [7.5, 4.6]);
    },
  },

  // -------------------------------------------------------------------------
  // Finalización
  // -------------------------------------------------------------------------
  {
    key: 'fin-tras-conduccion',
    name: 'Tiro después de conducción',
    categories: FIN,
    duration: 12,
    description: 'Conducción a máxima velocidad y tiro antes de una línea.',
    objectives: 'Golpeo en carrera con precisión y potencia.',
    players: '2 filas + portero',
    space: 'Medio campo',
    material: 'Portería, conos, balones',
    organization: 'Dos filas a 30 m de portería, en los carriles interiores.',
    development: 'Conducir, superar el cono de referencia y tirar antes del área. Alternar filas.',
    coachingPoints: 'Último toque para preparar el golpeo, pie de apoyo junto al balón, mirar la portería.',
    easier: 'Tiro desde parado.',
    harder: 'Defensor que sale desde atrás.',
    view: 'half',
    diagram: (b) => {
      b.gk('gk', 'B', 103.5, 34).eq('goal', 105, 34, 0).p('a', 'A', 70, 28).p('b', 'A', 70, 40).ball('ball', 71.3, 28.5).cones([[80, 28], [80, 40]]);
      b.line('dribble', 'a', [84, 30]).line('shot', [84, 30], [104, 31.5]);
    },
  },
  {
    key: 'fin-tras-pase',
    name: 'Tiro después de pase',
    categories: FIN,
    duration: 12,
    description: 'Un apoyo da el pase y el rematador finaliza con uno o dos toques.',
    objectives: 'Control y tiro rápidos, remate a primer toque.',
    players: '2 filas + portero',
    space: 'Medio campo',
    material: 'Portería, balones',
    organization: 'Fila de pasadores en la frontal y fila de rematadores lateral.',
    development: 'El pasador juega en profundidad o al pie; el rematador finaliza. Rotación entre filas.',
    coachingPoints: 'Desmarque antes de recibir, control orientado hacia portería, elegir palo.',
    easier: 'Dos toques.',
    harder: 'Remate a un toque y defensor pasivo.',
    view: 'half',
    diagram: (b) => {
      b.gk('gk', 'B', 103.5, 34).eq('goal', 105, 34, 0).p('pas', 'B', 78, 34).ball('ball', 79.3, 34.4).p('rem', 'A', 76, 20);
      b.line('run', 'rem', [90, 28], [84, 21]).line('pass', 'ball', [90, 28.5]).line('shot', [90.5, 28.5], [104, 36]);
    },
  },
  {
    key: 'fin-tras-pared',
    name: 'Finalización tras pared',
    categories: FIN,
    duration: 12,
    description: 'Pared con un apoyo en la frontal y remate.',
    objectives: 'Combinación rápida en zona de finalización.',
    players: 'Filas + apoyo + portero',
    space: 'Medio campo',
    material: 'Portería, balones',
    organization: 'Apoyo de espaldas en la frontal; fila de atacantes a 25 m.',
    development: 'El atacante conduce, juega con el apoyo, recibe la devolución y finaliza.',
    coachingPoints: 'Pase firme al apoyo, desmarque inmediato, devolución al espacio.',
    easier: 'Sin defensor.',
    harder: 'Defensor que persigue al atacante.',
    view: 'half',
    diagram: (b) => {
      b.gk('gk', 'B', 103.5, 34).eq('goal', 105, 34, 0).p('a', 'A', 74, 36).ball('ball', 75.3, 36.4).p('ap', 'A', 85, 32);
      b.line('pass', 'ball', 'ap');
      b.next(1).mv('ball', 84, 32.5).mv('a', 82, 38).line('pass', 'ap', [91, 36]).line('run', 'a', [91, 37], [87, 40]);
      b.next(1).mv('ball', 91, 36).mv('a', 90.5, 37.2).line('shot', [91.5, 36], [104, 32]);
      b.next(0.7).mv('ball', 104.5, 32);
    },
  },
  {
    key: 'fin-centro-remate',
    name: 'Centro y remate',
    categories: FIN,
    duration: 15,
    description: 'Centros desde banda con llegada de rematadores al primer y segundo palo.',
    objectives: 'Calidad del centro y ataque a los espacios en el área.',
    players: 'Extremos, rematadores y portero',
    space: 'Medio campo',
    material: 'Portería, balones, conos',
    organization: 'Extremo en banda con balón; dos rematadores en la frontal.',
    development: 'El extremo conduce y centra; un rematador ataca el primer palo y otro el segundo. Alternar bandas.',
    coachingPoints: 'Cruzar las carreras, llegar en el momento del centro, remate hacia abajo.',
    easier: 'Centro con la mano o desde parado.',
    harder: 'Defensores en el área.',
    view: 'half',
    diagram: (b) => {
      b.gk('gk', 'B', 103, 34).eq('goal', 105, 34, 0).p('ext', 'A', 84, 6).ball('ball', 85.3, 6.4).p('r1', 'A', 84, 28).p('r2', 'A', 82, 38);
      b.line('dribble', 'ext', [97, 8], [91, 4]);
      b.next(1.2).mv('ext', 97, 8).mv('ball', 98, 8.6).mv('r1', 90, 30).mv('r2', 88, 38);
      b.line('pass', 'ball', [100, 30], [101, 18]).line('run', 'r1', [99, 30], [95, 27]).line('run', 'r2', [97, 39], [93, 41]);
      b.next(1).mv('ball', 99.5, 30).mv('r1', 99, 30.5).mv('r2', 97, 39);
      b.next(0.6).mv('ball', 104.5, 33);
    },
  },
  {
    key: 'fin-rechace',
    name: 'Finalización tras rechace',
    categories: FIN,
    duration: 10,
    description: 'Tiro lejano y llegada de un segundo jugador para aprovechar el rechace.',
    objectives: 'Anticipación y atención a la segunda jugada.',
    players: 'Parejas + portero',
    space: 'Medio campo',
    material: 'Portería, balones',
    organization: 'Tirador en la frontal y acompañante a su lado.',
    development: 'Tras el tiro, el acompañante entra al área buscando el rechace del portero.',
    coachingPoints: 'Seguir siempre el tiro, llegar equilibrado, remate rápido.',
    easier: 'El entrenador lanza el rechace con la mano.',
    harder: 'Defensor que también ataca el rechace.',
    view: 'half',
    diagram: (b) => {
      b.gk('gk', 'B', 103, 34).eq('goal', 105, 34, 0).p('t', 'A', 82, 32).ball('ball', 83.3, 32.4).p('s', 'A', 82, 40);
      b.line('shot', 'ball', [102.5, 33]).line('run', 's', [97, 36], [90, 41]);
    },
  },
  {
    key: 'fin-superioridad',
    name: 'Finalización en superioridad numérica',
    categories: FIN,
    duration: 15,
    description: 'Ataque 3 contra 2 con finalización en portería.',
    objectives: 'Aprovechar la superioridad con amplitud y pase al jugador libre.',
    players: '5 jugadores + portero',
    space: 'Medio campo',
    material: 'Portería, balones',
    organization: 'Tres atacantes desde medio campo y dos defensores en la frontal.',
    development: 'Los atacantes buscan finalizar en menos de 10 segundos. Si los defensores recuperan, contraatacan a miniporterías.',
    coachingPoints: 'Ocupar carriles, fijar defensores, pase al hombre libre en el momento justo.',
    easier: 'Defensores pasivos.',
    harder: 'Un tercer defensor que entra con retraso.',
    view: 'half',
    diagram: (b) => {
      b.gk('gk', 'B', 103, 34).eq('goal', 105, 34, 0).p('a', 'A', 68, 34).p('b', 'A', 70, 18).p('c', 'A', 70, 50).ball('ball', 69.3, 34.5).p('d1', 'B', 86, 28).p('d2', 'B', 86, 40);
      b.line('dribble', 'a', [80, 34]).line('run', 'b', [92, 22], [82, 15]).line('run', 'c', [92, 46], [82, 53]);
    },
  },

  // -------------------------------------------------------------------------
  // Defensa
  // -------------------------------------------------------------------------
  {
    key: 'def-1c1',
    name: 'Defensa de 1 contra 1',
    categories: DEF,
    duration: 12,
    description: 'El defensor trabaja la aproximación, la orientación y el momento de entrada.',
    objectives: 'Temporizar, orientar al atacante hacia fuera y robar con seguridad.',
    players: 'Parejas',
    space: '15 × 10 m',
    material: 'Conos, balones',
    organization: 'Atacante con balón frente al defensor; dos puertas para el atacante.',
    development: 'El defensor sale al atacante y debe impedir que cruce por las puertas. Si roba, conduce a la línea contraria.',
    coachingPoints: 'Aproximación rápida y frenada final, perfil a media vuelta, no lanzarse.',
    easier: 'Atacante con menor velocidad.',
    harder: 'Atacante con dos opciones de finalización.',
    free: { w: 16, h: 12 },
    diagram: (b) => {
      b.cones([[15, 1], [15, 4], [15, 8], [15, 11]]).p('a', 'A', 3, 6).ball('ball', 4.2, 6.3).p('d', 'B', 12, 6);
      b.line('press', 'd', [6.5, 6.2], [9, 4.5]);
    },
  },
  {
    key: 'def-2c1',
    name: 'Defensa de 2 contra 1',
    categories: DEF,
    duration: 12,
    description: 'Un defensor en inferioridad aprende a temporizar hasta recibir ayuda.',
    objectives: 'Temporizar, cerrar la línea de pase y elegir el momento de presionar.',
    players: 'Tríos + portero',
    space: '25 × 20 m',
    material: 'Portería, balones',
    organization: 'Dos atacantes y un defensor; un segundo defensor entra a los 4 segundos.',
    development: 'El defensor retrasa al poseedor colocándose entre ambos atacantes hasta que llegue la ayuda.',
    coachingPoints: 'Posición intermedia, no comprometerse, invitar al pase más difícil.',
    easier: 'Ayuda inmediata.',
    harder: 'Sin ayuda: defender solo hasta el tiro.',
    view: 'half',
    diagram: (b) => {
      b.gk('gk', 'B', 103, 34).eq('goal', 105, 34, 0).p('a', 'A', 74, 30).p('b', 'A', 76, 42).ball('ball', 75.2, 30.5).p('d', 'B', 88, 35).p('d2', 'B', 72, 50);
      b.line('defensive', 'd', [84, 35]).line('run', 'd2', [84, 43], [78, 50]);
    },
  },
  {
    key: 'def-2c2',
    name: 'Defensa de 2 contra 2',
    categories: DEF,
    duration: 12,
    description: 'Coordinación entre dos defensores: presión y cobertura.',
    objectives: 'Distancias y comunicación entre defensores.',
    players: 'Grupos de 4 + portero',
    space: '25 × 25 m',
    material: 'Portería, balones',
    organization: 'Dos atacantes contra dos defensores.',
    development: 'Al pase, el defensor del poseedor presiona y el compañero cubre. Cambios de rol según circulación.',
    coachingPoints: 'Presionar al poseedor, cubrir en diagonal, comunicar ("¡salgo!", "¡cubro!").',
    easier: 'Atacantes limitados a dos toques.',
    harder: 'Atacante comodín en banda.',
    view: 'half',
    diagram: (b) => {
      b.gk('gk', 'B', 103, 34).eq('goal', 105, 34, 0).p('a', 'A', 78, 28).p('b', 'A', 78, 42).ball('ball', 79.3, 28.4).p('d1', 'B', 86, 29).p('d2', 'B', 90, 36);
      b.line('press', 'd1', [81, 28.5]).line('defensive', 'd2', [88, 32]);
    },
  },
  {
    key: 'def-coberturas',
    name: 'Coberturas defensivas',
    categories: DEF,
    duration: 15,
    description: 'Línea de tres o cuatro defensores ajusta coberturas ante la circulación rival.',
    objectives: 'Ayudas y permutas, distancias entre defensores.',
    players: '4 defensores + 5-6 atacantes',
    space: 'Medio campo',
    material: 'Portería, balones, petos',
    organization: 'Línea defensiva frente a atacantes que circulan.',
    development: 'Al pase, el defensor más cercano sale y los demás cubren. Si un defensor es superado, permuta inmediata.',
    coachingPoints: 'Cobertura en diagonal a 5-8 m, perfil hacia el balón, comunicación constante.',
    easier: 'Circulación lenta del entrenador.',
    harder: 'Atacantes buscan el 1c1 en banda para provocar permutas.',
    view: 'half',
    diagram: (b) => {
      b.gk('gk', 'B', 103, 34).eq('goal', 105, 34, 0);
      [[90, 14], [92, 28], [92, 40], [90, 54]].forEach(([x, y], i) => b.p('d' + i, 'B', x, y));
      [[78, 12], [78, 26], [76, 40], [80, 56]].forEach(([x, y], i) => b.p('a' + i, 'A', x, y));
      b.ball('ball', 79.3, 12.4).line('press', 'd0', [81, 12.5]).line('defensive', 'd1', [88, 20]).line('defensive', 'd2', [91, 31]);
    },
  },
  {
    key: 'def-basculacion',
    name: 'Basculación',
    categories: DEF,
    duration: 15,
    description: 'El bloque defensivo se desplaza hacia el lado del balón manteniendo distancias.',
    objectives: 'Desplazamiento colectivo, compactación y cierre del lado fuerte.',
    players: '4-8 defensores + atacantes',
    space: 'Ancho completo, 30 m de profundidad',
    material: 'Petos, conos, balones',
    organization: 'Línea defensiva frente a atacantes repartidos a lo ancho.',
    development: 'Los atacantes circulan de lado a lado; la línea bascula según la posición del balón.',
    coachingPoints: 'Moverse juntos, distancias cortas, el lado contrario se cierra hacia dentro.',
    easier: 'Circulación lenta y avisada.',
    harder: 'Cambios de orientación rápidos y ataques al espacio.',
    view: 'half',
    diagram: (b) => {
      b.gk('gk', 'B', 103, 34).eq('goal', 105, 34, 0);
      const d: [number, number][] = [[90, 16], [91, 28], [91, 40], [90, 52]];
      d.forEach(([x, y], i) => b.p('d' + i, 'B', x, y));
      b.p('a0', 'A', 74, 8).p('a1', 'A', 72, 34).p('a2', 'A', 74, 60).ball('ball', 73.3, 34.4);
      b.line('pass', 'ball', 'a0', [70, 20]);
      b.next(1.4).mv('ball', 74, 9).mv('d0', 85, 10).mv('d1', 89, 20).mv('d2', 91, 30).mv('d3', 91, 40);
      b.next(1.4).mv('ball', 74, 59.5).mv('d0', 91, 28).mv('d1', 91, 38).mv('d2', 89, 48).mv('d3', 85, 58);
    },
  },
  {
    key: 'def-centros',
    name: 'Defensa de centros laterales',
    categories: DEF,
    duration: 15,
    description: 'Defensa del área ante centros: marcas, ocupación de zonas y despeje.',
    objectives: 'Orientación corporal, ataque al balón y despejes orientados.',
    players: '3-4 defensores, 3-4 atacantes, centradores, portero',
    space: 'Área y alrededores',
    material: 'Portería, balones',
    organization: 'Centradores en ambas bandas; atacantes y defensores en el área.',
    development: 'Centros alternos; los defensores ganan la posición y despejan hacia fuera.',
    coachingPoints: 'Ver balón y rival, atacar el balón en el punto más alto, despejar lejos y hacia banda.',
    easier: 'Centros sin oposición.',
    harder: 'Centros rápidos y segunda jugada.',
    view: 'box',
    diagram: (b) => {
      b.gk('gk', 'B', 103, 34).eq('goal', 105, 34, 0).p('c', 'A', 96, 12).ball('ball', 96.8, 12.8);
      b.p('d1', 'B', 99, 29).p('d2', 'B', 98, 37).p('d3', 'B', 94, 33).p('a1', 'A', 96, 28).p('a2', 'A', 95, 39);
      b.line('pass', 'ball', [99, 31], [104, 18]).line('pass', [99, 31.5], [88, 45]);
    },
  },

  // -------------------------------------------------------------------------
  // Transiciones y juegos reducidos
  // -------------------------------------------------------------------------
  {
    key: 'tra-2c1',
    name: 'Transición 2 contra 1',
    categories: TRA,
    duration: 12,
    description: 'Tras una recuperación, dos atacantes aprovechan la superioridad antes de que llegue la ayuda defensiva.',
    objectives: 'Velocidad de transición ofensiva y decisión rápida.',
    players: 'Grupos de 4 + portero',
    space: '30 × 25 m',
    material: 'Portería, miniporterías, balones',
    organization: 'Dos atacantes reciben del entrenador en medio campo; un defensor espera y otro sale desde atrás.',
    development: 'Atacar rápido 2c1 antes de que llegue el segundo defensor.',
    coachingPoints: 'Primer pase hacia delante, conducir hacia el defensor, finalizar en menos de 6 segundos.',
    easier: 'Sin defensor de retorno.',
    harder: 'Defensor de retorno sale antes.',
    view: 'half',
    diagram: (b) => {
      b.gk('gk', 'B', 103, 34).eq('goal', 105, 34, 0).p('a', 'A', 66, 30).p('b', 'A', 66, 42).ball('ball', 67.2, 30.5).p('d', 'B', 84, 36).p('r', 'B', 60, 36);
      b.line('dribble', 'a', [80, 30]).line('run', 'b', [88, 44]).line('run', 'r', [78, 37], [70, 40]);
    },
  },
  {
    key: 'tra-3c2-retorno',
    name: '3 contra 2 y retorno defensivo',
    categories: TRA,
    duration: 15,
    description: 'Oleadas de 3c2; al terminar, los atacantes se convierten en defensores de la siguiente.',
    objectives: 'Ataque en superioridad y reacción inmediata tras finalizar.',
    players: '9-12 jugadores + 2 porteros',
    space: '40 × 30 m con dos porterías',
    material: '2 porterías, balones, petos',
    organization: 'Grupos de tres en cada fondo; dos defensores esperan en cada campo.',
    development: 'Tres atacan contra dos. Tras finalizar, dos de los atacantes defienden la oleada contraria.',
    coachingPoints: 'Ataque con amplitud; transición defensiva inmediata y repliegue por dentro.',
    easier: 'Más tiempo entre oleadas.',
    harder: 'Límite de tiempo y puntos dobles por gol tras recuperación.',
    free: { w: 42, h: 30 },
    diagram: (b) => {
      b.eq('goal', 1, 15, 180).eq('goal', 41, 15, 0).gk('g1', 'A', 2, 15).gk('g2', 'B', 40, 15);
      b.p('a1', 'A', 14, 15).p('a2', 'A', 16, 6).p('a3', 'A', 16, 24).ball('ball', 15.3, 15.5).p('d1', 'B', 30, 12).p('d2', 'B', 30, 19);
      b.line('dribble', 'a1', [24, 15]).line('run', 'a2', [32, 7]).line('run', 'a3', [32, 23]);
    },
  },
  {
    key: 'tra-3c3-miniporterias',
    name: '3 contra 3 con miniporterías',
    categories: TRA,
    duration: 15,
    description: 'Juego reducido con dos miniporterías por equipo para atacar y defender a lo ancho.',
    objectives: 'Cambios de orientación, transiciones y presión tras pérdida.',
    players: '6 jugadores',
    space: '25 × 20 m',
    material: '4 miniporterías, balones',
    organization: 'Dos miniporterías en cada línea de fondo.',
    development: 'Partidos de 2-3 minutos con descanso. Reposición rápida de balones.',
    coachingPoints: 'Atacar la portería menos protegida, defender cerrando el centro.',
    easier: 'Comodín ofensivo.',
    harder: 'Gol válido solo tras recuperación en campo rival.',
    free: { w: 26, h: 22 },
    diagram: (b) => {
      b.eq('minigoal', 1, 5, 180).eq('minigoal', 1, 17, 180).eq('minigoal', 25, 5, 0).eq('minigoal', 25, 17, 0);
      [[8, 6], [11, 14], [6, 17]].forEach(([x, y], i) => b.p('a' + i, 'A', x, y));
      [[17, 8], [15, 14], [20, 16]].forEach(([x, y], i) => b.p('b' + i, 'B', x, y));
      b.ball('ball', 12.2, 14.5).line('pass', 'ball', 'a0').line('dribble', 'a0', [22, 4]);
    },
  },
  {
    key: 'tra-4c4-comodines',
    name: '4 contra 4 con comodines',
    categories: TRA,
    duration: 15,
    description: 'Partido reducido con comodines en las bandas para generar superioridad.',
    objectives: 'Uso de la superioridad por fuera y finalización rápida.',
    players: '8 + 2 comodines + porteros',
    space: '35 × 25 m',
    material: '2 porterías, petos, balones',
    organization: 'Dos equipos de cuatro, un comodín en cada banda.',
    development: 'Los comodines juegan con el equipo en posesión y solo pueden actuar por su banda.',
    coachingPoints: 'Abrir el campo con el comodín, atacar el área tras el centro.',
    easier: 'Comodines con toques libres.',
    harder: 'Comodines a un toque, gol de cabeza vale doble.',
    free: { w: 37, h: 27 },
    diagram: (b) => {
      b.eq('goal', 1, 13.5, 180).eq('goal', 36, 13.5, 0).gk('g1', 'A', 2, 13.5).gk('g2', 'B', 35, 13.5);
      b.p('c1', 'C', 18, 1, 'C').p('c2', 'C', 18, 26, 'C');
      [[10, 9], [12, 18], [20, 10], [22, 17]].forEach(([x, y], i) => b.p('a' + i, 'A', x, y));
      [[14, 13], [25, 8], [27, 18], [17, 21]].forEach(([x, y], i) => b.p('b' + i, 'B', x, y));
      b.ball('ball', 21.2, 10.5).line('pass', 'ball', 'c1').line('pass', 'c1', [32, 11], [30, 3]);
    },
  },
  {
    key: 'tra-5c5-zonas',
    name: '5 contra 5 por zonas',
    categories: TRA,
    duration: 18,
    description: 'Partido con el campo dividido en tres zonas y limitaciones por zona.',
    objectives: 'Progresar por zonas, ocupar alturas y presionar por zonas.',
    players: '10 + porteros',
    space: '40 × 30 m',
    material: '2 porterías, conos para zonas',
    organization: 'Tres franjas: defensiva, media y ofensiva.',
    development: 'En la zona defensiva, máximo dos toques; en la media, libre; en la ofensiva, finalización en tres segundos.',
    coachingPoints: 'Escalonamiento, apoyos por dentro, atacar el espacio entre líneas.',
    easier: 'Sin limitaciones de toques.',
    harder: 'Obligación de que todos crucen medio campo para que el gol sea válido.',
    free: { w: 42, h: 30 },
    diagram: (b) => {
      b.eq('goal', 1, 15, 180).eq('goal', 41, 15, 0).zone(1, 0, 13, 30, '#38bdf8', 'Zona 1').zone(14, 0, 14, 30, '#facc15', 'Zona 2').zone(28, 0, 13, 30, '#f87171', 'Zona 3');
      b.gk('g1', 'A', 2, 15).gk('g2', 'B', 40, 15);
      [[8, 8], [8, 22], [20, 12], [22, 20], [32, 15]].forEach(([x, y], i) => b.p('a' + i, 'A', x, y));
      [[33, 8], [33, 22], [24, 9], [18, 18], [12, 15]].forEach(([x, y], i) => b.p('b' + i, 'B', x, y));
      b.ball('ball', 9, 8.5);
    },
  },
  {
    key: 'tra-partido-condicionado',
    name: 'Partido condicionado',
    categories: TRA,
    duration: 20,
    description: 'Partido con una regla que refuerza el contenido de la sesión.',
    objectives: 'Transferir el trabajo de la sesión al juego real.',
    players: 'Todo el grupo',
    space: 'Según número de jugadores',
    material: 'Porterías, petos, balones',
    organization: 'Dos equipos en partido normal.',
    development: 'Ejemplos de condición: gol tras centro vale doble, máximo tres toques, gol solo si todos han pasado medio campo.',
    coachingPoints: 'Recordar el objetivo de la sesión y valorar su aplicación.',
    easier: 'Condición solo para un equipo.',
    harder: 'Combinar dos condiciones.',
    free: { w: 50, h: 32 },
    diagram: (b) => {
      b.eq('goal', 1, 16, 180).eq('goal', 49, 16, 0).gk('g1', 'A', 2, 16).gk('g2', 'B', 48, 16);
      [[10, 8], [10, 24], [20, 16], [28, 8], [30, 24], [38, 16]].forEach(([x, y], i) => b.p('a' + i, 'A', x, y));
      [[40, 9], [40, 23], [32, 16], [22, 9], [20, 25], [13, 16]].forEach(([x, y], i) => b.p('b' + i, 'B', x, y));
      b.ball('ball', 21, 16.6).text(25, 2, 'Gol tras centro = 2');
    },
  },

  // -------------------------------------------------------------------------
  // Porteros y estrategia
  // -------------------------------------------------------------------------
  {
    key: 'por-blocaje',
    name: 'Blocaje y caída',
    categories: POR,
    duration: 12,
    description: 'Blocajes a distintas alturas y caídas laterales controladas.',
    objectives: 'Técnica de blocaje, caída segura y recuperación de posición.',
    players: 'Porteros + lanzador',
    space: 'Portería y área pequeña',
    material: 'Portería, balones, colchoneta opcional',
    organization: 'Portero en el centro; lanzador a 8-10 m.',
    development: 'Series de balones rasos, a media altura y altos; después, caídas laterales a ambos lados.',
    coachingPoints: 'Manos en "W" o en cuchara según altura, caer sobre el costado, balón protegido.',
    easier: 'Desde rodillas.',
    harder: 'Encadenar caída y levantarse a un segundo balón.',
    view: 'box',
    diagram: (b) => {
      b.eq('goal', 105, 34, 0).gk('gk', 'A', 103, 34).p('l', 'B', 94, 34).ball('ball', 95.2, 34.4);
      b.line('shot', 'ball', [103, 31.5]).line('run', 'gk', [103.2, 30], [102, 32]);
    },
  },
  {
    key: 'por-laterales',
    name: 'Desplazamientos laterales',
    categories: POR,
    duration: 10,
    description: 'Desplazamientos cortos entre picas y respuesta a un tiro.',
    objectives: 'Colocación, desplazamiento sin cruzar piernas y posición de espera.',
    players: 'Porteros + lanzador',
    space: 'Portería',
    material: 'Picas, balones',
    organization: 'Dos picas dentro de la portería, separadas 3 m.',
    development: 'El portero toca una pica, se desplaza a la otra y responde al tiro del lanzador.',
    coachingPoints: 'Pasos cortos, peso en la parte delantera de los pies, estar quieto en el golpeo.',
    easier: 'Sin tiro final.',
    harder: 'Lanzador cambia el momento del tiro.',
    view: 'box',
    diagram: (b) => {
      b.eq('goal', 105, 34, 0).eq('pole', 103, 31.5).eq('pole', 103, 36.5).gk('gk', 'A', 102.5, 31.5).p('l', 'B', 93, 34).ball('ball', 94.2, 34.4);
      b.line('run', 'gk', [102.5, 36.3]).line('shot', 'ball', [104, 37]);
    },
  },
  {
    key: 'por-distribucion',
    name: 'Distribución del portero',
    categories: POR,
    duration: 12,
    description: 'Saque con la mano y con el pie hacia receptores en distintas alturas.',
    objectives: 'Precisión en el juego con pie y mano; elegir el destino adecuado.',
    players: 'Porteros + 3-4 receptores',
    space: 'Medio campo',
    material: 'Balones, conos para zonas',
    organization: 'Portero en área; receptores en zonas marcadas a 15, 25 y 40 m.',
    development: 'El entrenador nombra una zona y el portero distribuye con el gesto adecuado.',
    coachingPoints: 'Mirar antes de sacar, tensión adecuada, apoyo del cuerpo en el golpeo.',
    easier: 'Distancias cortas.',
    harder: 'Receptores con un defensor que intenta interceptar.',
    view: 'half',
    diagram: (b) => {
      b.eq('goal', 105, 34, 0).gk('gk', 'A', 100, 34).ball('ball', 99, 34.5);
      b.zone(82, 4, 10, 12, '#38bdf8').zone(72, 26, 10, 16, '#facc15').zone(58, 50, 12, 12, '#f87171');
      b.p('r1', 'A', 87, 10).p('r2', 'A', 77, 34).p('r3', 'A', 64, 56);
      b.line('pass', 'ball', 'r1').line('pass', 'ball', 'r3', [80, 58]);
    },
  },
  {
    key: 'est-saque-puerta',
    name: 'Saques de puerta',
    categories: [...POR, ...EST],
    duration: 15,
    description: 'Salida desde saque de puerta con estructura definida y opciones de pase.',
    objectives: 'Iniciar el juego con seguridad y superar la primera presión.',
    players: 'Portero + 5-7 jugadores + presionadores',
    space: 'Medio campo propio',
    material: 'Balones, conos',
    organization: 'Centrales abiertos en el área, laterales altos y pivote de apoyo.',
    development: 'El portero saca en corto; el equipo circula hasta superar una línea marcada. Variante: saque en largo si la presión es alta.',
    coachingPoints: 'Abrirse y perfilarse, pivote a la espalda del delantero rival, decisiones rápidas.',
    easier: 'Presión pasiva.',
    harder: 'Presión alta en igualdad numérica.',
    view: 'half',
    diagram: (b) => {
      b.vertical().eq('goal', 105, 34, 0).gk('gk', 'A', 102, 34).ball('ball', 100, 34);
      b.p('c1', 'A', 98, 22).p('c2', 'A', 98, 46).p('l1', 'A', 86, 8).p('l2', 'A', 86, 60).p('pv', 'A', 88, 34);
      b.p('x1', 'B', 92, 30).p('x2', 'B', 84, 40);
      b.line('pass', 'ball', 'c1').line('pass', 'c1', 'l1').line('run', 'pv', [86, 28], [90, 26]);
    },
  },
  {
    key: 'est-corner-ofensivo',
    name: 'Córner ofensivo',
    categories: EST,
    duration: 15,
    description: 'Jugada ensayada de córner con bloqueo y ataque al primer palo.',
    objectives: 'Sincronizar movimientos y llegar al remate con ventaja.',
    players: 'Equipo completo + defensores',
    space: 'Área',
    material: 'Portería, balones',
    organization: 'Lanzador en el córner; cuatro rematadores agrupados en el punto de penalti.',
    development: 'A la señal, dos jugadores bloquean, uno ataca el primer palo y otro el segundo. El lanzador busca el primer palo.',
    coachingPoints: 'Señal clara, salida simultánea, remate hacia abajo.',
    easier: 'Sin defensores.',
    harder: 'Defensores con marcaje individual.',
    view: 'box',
    diagram: (b) => {
      b.eq('goal', 105, 34, 0).gk('gk', 'B', 103.5, 34).p('l', 'A', 105, 0.5).ball('ball', 104.4, 1.2);
      b.p('r1', 'A', 93, 31).p('r2', 'A', 93, 35).p('r3', 'A', 92, 38).p('r4', 'A', 91, 33);
      b.p('d1', 'B', 96, 30).p('d2', 'B', 96, 36).p('d3', 'B', 99, 33);
      b.next(1.2).mv('r1', 100, 29).mv('r2', 99, 37).mv('r3', 95, 36.5).mv('r4', 96, 32);
      b.line('pass', 'ball', [100, 29.5], [100, 12]);
      b.next(1).mv('ball', 100, 29.3);
      b.next(0.6).mv('ball', 104.4, 35);
    },
  },
  {
    key: 'est-corner-defensivo',
    name: 'Córner defensivo',
    categories: EST,
    duration: 12,
    description: 'Organización defensiva mixta (zona + marcas) ante córner.',
    objectives: 'Ocupar zonas clave y neutralizar a los mejores rematadores.',
    players: 'Equipo completo + atacantes',
    space: 'Área',
    material: 'Portería, balones',
    organization: 'Tres jugadores en zona (primer palo, centro, segundo palo) y marcas individuales.',
    development: 'Repetición de córners con distintos lanzamientos. Despeje y salida rápida.',
    coachingPoints: 'Ver balón y rival, atacar el balón, salir tras el despeje.',
    easier: 'Lanzamientos sin oposición.',
    harder: 'Segunda jugada tras el despeje.',
    view: 'box',
    diagram: (b) => {
      b.eq('goal', 105, 34, 0).gk('gk', 'B', 103.5, 34).p('l', 'A', 105, 0.5);
      b.zone(98, 26, 5, 16, '#93c5fd', 'Zona');
      b.p('z1', 'B', 101, 29).p('z2', 'B', 100, 34).p('z3', 'B', 101, 39).p('m1', 'B', 95, 31).p('m2', 'B', 95, 36);
      b.p('a1', 'A', 94, 30).p('a2', 'A', 94, 37);
    },
  },
  {
    key: 'est-faltas',
    name: 'Faltas',
    categories: EST,
    duration: 15,
    description: 'Lanzamiento de faltas frontales y laterales con barrera.',
    objectives: 'Golpeo a balón parado y movimientos coordinados en faltas laterales.',
    players: 'Lanzadores, rematadores, barrera, portero',
    space: 'Medio campo',
    material: 'Portería, maniquíes o barrera, balones',
    organization: 'Barrera de maniquíes a 9 m; lanzadores alternos.',
    development: 'Faltas directas desde la frontal y faltas laterales con desmarques al área.',
    coachingPoints: 'Rutina previa constante, superficie de golpeo, coordinación del desmarque con el golpeo.',
    easier: 'Sin barrera.',
    harder: 'Portero y defensores activos.',
    view: 'half',
    diagram: (b) => {
      b.eq('goal', 105, 34, 0).gk('gk', 'B', 103.5, 35).ball('ball', 82, 30).p('l', 'A', 80.5, 29);
      b.eq('mannequin', 90.5, 31).eq('mannequin', 90.5, 32.3).eq('mannequin', 90.5, 33.6).eq('mannequin', 90.5, 34.9);
      b.line('shot', 'ball', [104.3, 37.5], [94, 40]);
    },
  },
  {
    key: 'est-saque-banda',
    name: 'Saques de banda y organización',
    categories: EST,
    duration: 12,
    description: 'Movimientos de desmarque para recibir un saque de banda con ventaja.',
    objectives: 'Dar continuidad al juego tras el saque y no perder la posesión.',
    players: '4-6 jugadores + defensores',
    space: 'Banda, 25 × 20 m',
    material: 'Balones, conos',
    organization: 'Sacador y tres receptores; dos defensores.',
    development: 'Combinaciones: uno viene y otro va, apoyo y devolución al sacador.',
    coachingPoints: 'Cruzar movimientos, saque rápido, devolución al sacador libre.',
    easier: 'Defensores pasivos.',
    harder: 'Igualdad numérica.',
    view: 'half',
    diagram: (b) => {
      b.p('s', 'A', 75, -0.8).ball('ball', 75, 0.2).p('r1', 'A', 72, 8).p('r2', 'A', 80, 10).p('r3', 'A', 76, 16).p('d1', 'B', 74, 9).p('d2', 'B', 80, 13);
      b.line('run', 'r1', [70, 3], [69, 6]).line('run', 'r2', [86, 6], [84, 10]).line('pass', 'ball', [70, 3.4]);
    },
  },

  // -------------------------------------------------------------------------
  // Ejercicios de mayor complejidad
  // -------------------------------------------------------------------------
  {
    key: 'com-rondo-6c3',
    name: 'Rondo posicional 6 contra 3',
    categories: ['Posesión', 'Táctica'],
    duration: 15,
    description: 'Rondo con posiciones fijas (exteriores e interiores) contra tres defensores.',
    objectives: 'Juego posicional, atracción y superación de líneas de presión.',
    players: '9 jugadores',
    space: '18 × 18 m',
    material: 'Conos, petos, balones',
    organization: 'Cuatro exteriores, dos interiores y tres defensores dentro.',
    development: 'Posesión; punto al dar pase a un interior que gira y juega al lado opuesto.',
    coachingPoints: 'Exteriores amplios, interiores entre líneas, pase tenso por dentro.',
    easier: 'Defensores rotan cada 60 segundos sin cambios por pérdida.',
    harder: 'Exteriores a un toque.',
    free: { w: 20, h: 20 },
    diagram: (b) => {
      b.square(1, 1, 18, 18);
      b.p('e1', 'A', 10, 1.5).p('e2', 'A', 18.5, 10).p('e3', 'A', 10, 18.5).p('e4', 'A', 1.5, 10).p('i1', 'A', 7, 8).p('i2', 'A', 13, 12);
      b.p('x1', 'B', 10, 6).p('x2', 'B', 9, 13).p('x3', 'B', 14, 8).ball('ball', 2.6, 10.4);
      b.line('pass', 'ball', 'i1').line('pass', 'i1', 'e2', [13, 6.5]);
    },
  },
  {
    key: 'com-rondo-dos-zonas',
    name: 'Rondo de dos zonas',
    categories: ['Posesión', 'Transiciones'],
    duration: 15,
    description: 'Dos rondos contiguos; tras recuperar, el balón cambia de zona y los defensores se transfieren.',
    objectives: 'Cambio de orientación, transición y presión tras pérdida.',
    players: '12-14 jugadores',
    space: 'Dos cuadrados de 12 × 12 m',
    material: 'Conos, petos, balones',
    organization: 'Rondo 4c2 en una zona; en la otra esperan cuatro atacantes.',
    development: 'Si los defensores recuperan, pasan a la otra zona y dos compañeros cruzan para presionar.',
    coachingPoints: 'Pase de cambio tenso, presión inmediata de los que pierden.',
    easier: 'Más espacio y libre de toques.',
    harder: 'Dos toques y tiempo máximo para el cambio.',
    free: { w: 28, h: 14 },
    diagram: (b) => {
      b.square(1, 1, 12, 12).square(15, 1, 12, 12);
      b.p('a1', 'A', 7, 1.5).p('a2', 'A', 12.5, 7).p('a3', 'A', 7, 12.5).p('a4', 'A', 1.5, 7).p('x1', 'B', 6, 6).p('x2', 'B', 8.5, 8);
      b.p('b1', 'A', 21, 1.5).p('b2', 'A', 26.5, 7).p('b3', 'A', 21, 12.5).p('b4', 'A', 15.5, 7).ball('ball', 12, 7.8);
      b.line('pass', 'ball', 'b4').line('run', 'x1', [19, 5], [13, 3]);
    },
  },
  {
    key: 'com-juego-posicion',
    name: 'Juego de posición 5 contra 5 más 3 comodines',
    categories: ['Posesión', 'Táctica'],
    duration: 18,
    description: 'Posesión con estructura posicional y tres comodines (dos exteriores y uno interior).',
    objectives: 'Ocupación racional del espacio y progresión con superioridad.',
    players: '13 jugadores',
    space: '35 × 30 m',
    material: 'Conos, petos de tres colores, balones',
    organization: 'Dos equipos de cinco en estructura; comodines en los extremos y en el centro.',
    development: 'Punto al conectar de comodín exterior a comodín exterior pasando por un jugador interior.',
    coachingPoints: 'No coincidir en la misma línea, generar líneas de pase interiores, tercer hombre.',
    easier: 'Libre de toques para comodines.',
    harder: 'Equipo en posesión a dos toques.',
    free: { w: 36, h: 31 },
    diagram: (b) => {
      b.square(1, 1, 34, 29).p('c1', 'C', 1, 15.5, 'C').p('c2', 'C', 35, 15.5, 'C').p('c3', 'C', 18, 15.5, 'C');
      [[8, 7], [8, 24], [14, 11], [22, 20], [28, 9]].forEach(([x, y], i) => b.p('a' + i, 'A', x, y));
      [[13, 18], [20, 9], [25, 15], [29, 23], [10, 15]].forEach(([x, y], i) => b.p('b' + i, 'B', x, y));
      b.ball('ball', 2.2, 16).line('pass', 'ball', 'a2').line('pass', 'a2', 'c3').line('pass', 'c3', 'c2');
    },
  },
  {
    key: 'com-salida-7c5',
    name: 'Salida de balón 7 contra 5',
    categories: ['Táctica', 'Posesión'],
    duration: 20,
    description: 'El equipo construye desde el portero contra una presión organizada.',
    objectives: 'Superar la primera y segunda línea de presión con estructura y movilidad.',
    players: 'Portero + 6 contra 5',
    space: 'Medio campo propio',
    material: 'Portería, miniporterías o línea de llegada, balones',
    organization: 'Portero, dos centrales, dos laterales, dos mediocentros contra 5 presionadores.',
    development: 'El equipo en salida puntúa al conducir más allá de la línea de medio campo; los presionadores atacan la portería si recuperan.',
    coachingPoints: 'Amplitud de centrales, pivote perfilado, atraer para soltar al libre.',
    easier: 'Presión con 3-4 jugadores.',
    harder: 'Presión en igualdad numérica.',
    view: 'half',
    diagram: (b) => {
      b.eq('goal', 105, 34, 0).gk('gk', 'A', 102, 34).ball('ball', 100.5, 34.4);
      b.p('c1', 'A', 96, 22).p('c2', 'A', 96, 46).p('l1', 'A', 82, 6).p('l2', 'A', 82, 62).p('m1', 'A', 86, 30).p('m2', 'A', 80, 40);
      b.p('x1', 'B', 90, 28).p('x2', 'B', 90, 40).p('x3', 'B', 80, 22).p('x4', 'B', 80, 50).p('x5', 'B', 76, 34);
      b.line('pass', 'ball', 'c1').line('pass', 'c1', 'm1').line('run', 'l1', [72, 10], [76, 4]);
      b.zone(52.5, 0, 6, 68, '#22c55e', 'Línea objetivo');
    },
  },
  {
    key: 'com-presion-pase-atras',
    name: 'Presión tras pase atrás',
    categories: ['Táctica', 'Defensa'],
    duration: 15,
    description: 'El pase hacia atrás del rival es la señal para adelantar la presión de forma coordinada.',
    objectives: 'Reconocer señales de presión y avanzar como bloque.',
    players: '8-11 jugadores',
    space: 'Medio campo',
    material: 'Petos, balones',
    organization: 'Equipo presionante en bloque medio frente a la salida rival.',
    development: 'Cuando el rival juega atrás, el bloque avanza a la vez: el delantero presiona al receptor y el resto ajusta.',
    coachingPoints: 'Salir todos a la vez, orientar la presión hacia banda, cerrar el pase interior.',
    easier: 'Señal anunciada por el entrenador.',
    harder: 'Rival con salida en largo como alternativa.',
    view: 'half',
    diagram: (b) => {
      b.eq('goal', 105, 34, 0).gk('gk', 'B', 102, 34).p('c1', 'B', 96, 22).p('c2', 'B', 96, 46).p('m', 'B', 84, 34).ball('ball', 84, 35.2);
      b.p('f1', 'A', 80, 26).p('f2', 'A', 78, 44).p('mm', 'A', 72, 34);
      b.line('pass', 'ball', 'c1');
      b.next(1.3).mv('ball', 95, 22.6).mv('f1', 92, 22).mv('f2', 88, 36).mv('mm', 82, 31);
      b.line('press', 'f1', 'c1');
    },
  },
  {
    key: 'com-trampa-banda',
    name: 'Trampa de presión en banda',
    categories: ['Táctica', 'Defensa'],
    duration: 15,
    description: 'Se permite que el rival progrese por banda para cerrar la salida y robar con superioridad.',
    objectives: 'Presión colectiva usando la línea de banda como "defensor".',
    players: '8-11 jugadores',
    space: 'Medio campo',
    material: 'Petos, balones',
    organization: 'Bloque medio; rival con poseedor en banda.',
    development: 'Al pase hacia el lateral, tres jugadores cierran: uno presiona, otro cierra el pase interior y otro la vuelta.',
    coachingPoints: 'Presión orientada hacia fuera, cerrar líneas de pase interior, agresividad en el robo.',
    easier: 'Rival limitado a dos toques.',
    harder: 'Rival con apoyo del portero.',
    view: 'half',
    diagram: (b) => {
      b.zone(70, 0, 25, 16, '#f87171', 'Trampa');
      b.p('lat', 'B', 82, 4).ball('ball', 82.8, 5).p('int', 'B', 84, 20).p('c', 'B', 92, 14);
      b.p('p1', 'A', 78, 9).p('p2', 'A', 80, 16).p('p3', 'A', 88, 8);
      b.line('press', 'p1', 'lat').line('defensive', 'p2', [83, 17]).line('defensive', 'p3', [87, 6]);
    },
  },
  {
    key: 'com-basculacion-linea',
    name: 'Basculación de línea defensiva',
    categories: ['Táctica', 'Defensa'],
    duration: 15,
    description: 'Línea de cuatro que bascula, sube y protege su espalda según el balón.',
    objectives: 'Coordinar la línea: basculación, salto, cobertura y fuera de juego.',
    players: '4 defensores + atacantes',
    space: 'Medio campo',
    material: 'Petos, conos, balones',
    organization: 'Línea de cuatro frente a atacantes y pasadores.',
    development: 'Balón cubierto: la línea sube; balón descubierto: retrocede y protege la espalda.',
    coachingPoints: 'Mirar al balón y al central de referencia, mantener distancias, salir juntos.',
    easier: 'Sin desmarques de ruptura.',
    harder: 'Atacantes con desmarques de ruptura constantes.',
    view: 'half',
    diagram: (b) => {
      b.gk('gk', 'B', 103, 34).eq('goal', 105, 34, 0);
      const d: [number, number][] = [[88, 12], [90, 26], [90, 42], [88, 56]];
      d.forEach(([x, y], i) => b.p('d' + i, 'B', x, y));
      b.p('m', 'A', 70, 34).ball('ball', 71.3, 34.4).p('a1', 'A', 84, 26).p('a2', 'A', 84, 42);
      b.next(1.3).mv('d0', 82, 14).mv('d1', 84, 27).mv('d2', 84, 41).mv('d3', 82, 54).mv('a1', 80, 26).mv('a2', 80, 42);
      b.text(78, 4, 'Balón cubierto: subir');
    },
  },
  {
    key: 'com-3c2-a-2c3',
    name: 'Transición de 3 contra 2 a 2 contra 3',
    categories: ['Transiciones', 'Táctica'],
    duration: 18,
    description: 'Tras atacar 3c2, dos atacantes se quedan y defienden en inferioridad la siguiente oleada.',
    objectives: 'Transición defensiva en inferioridad: temporizar y proteger la portería.',
    players: '10-12 + porteros',
    space: '40 × 30 m',
    material: '2 porterías, balones, petos',
    organization: 'Oleadas alternas desde cada fondo.',
    development: 'Al terminar el ataque, uno de los tres sale del campo y los otros dos defienden a tres rivales.',
    coachingPoints: 'Retroceder por dentro, temporizar, forzar el tiro lejano.',
    easier: 'Retraso del ataque rival.',
    harder: 'Ataque rival inmediato tras finalizar.',
    free: { w: 42, h: 30 },
    diagram: (b) => {
      b.eq('goal', 1, 15, 180).eq('goal', 41, 15, 0).gk('g1', 'A', 2, 15).gk('g2', 'B', 40, 15);
      b.p('a1', 'A', 32, 12).p('a2', 'A', 33, 20).p('b1', 'B', 22, 15).p('b2', 'B', 24, 6).p('b3', 'B', 24, 24).ball('ball', 23.2, 15.4);
      b.line('run', 'a1', [24, 13], [29, 9]).line('run', 'a2', [26, 19]).line('dribble', 'b1', [14, 15]);
    },
  },
  {
    key: 'com-tercer-hombre',
    name: 'Tercer hombre y finalización',
    categories: ['Pases y combinaciones', 'Finalización'],
    duration: 15,
    description: 'Combinación de tercer hombre para que un jugador llegue de cara y finalice.',
    objectives: 'Entender y ejecutar el concepto de tercer hombre con ritmo.',
    players: 'Grupos de 3 + portero',
    space: 'Medio campo',
    material: 'Portería, balones',
    organization: 'Mediocentro, delantero de espaldas e interior que llega.',
    development: 'El mediocentro juega al delantero, que descarga de cara al interior; este conduce o finaliza.',
    coachingPoints: 'Delantero perfilado para la descarga, interior inicia la carrera en el momento del primer pase.',
    easier: 'Sin oposición.',
    harder: 'Defensor que sigue al delantero.',
    view: 'half',
    diagram: (b) => {
      b.gk('gk', 'B', 103, 34).eq('goal', 105, 34, 0).p('mc', 'A', 72, 34).ball('ball', 73.3, 34.4).p('dc', 'A', 86, 34).p('in', 'A', 74, 22).p('def', 'B', 88, 34.5);
      b.line('pass', 'ball', 'dc');
      b.next(1).mv('ball', 85, 34.4).mv('in', 80, 27).line('pass', 'dc', [84, 29.5]);
      b.next(0.8).mv('ball', 84, 29.5).mv('in', 83.5, 29.2).line('shot', [84.5, 29.5], [104, 37]);
      b.next(0.7).mv('ball', 104.5, 37);
    },
  },
  {
    key: 'com-superioridad-7c6',
    name: 'Superioridad 7 contra 6',
    categories: ['Táctica', 'Posesión'],
    duration: 20,
    description: 'Ataque organizado en superioridad numérica contra una defensa replegada.',
    objectives: 'Paciencia, circulación y aprovechamiento del jugador libre.',
    players: '13 + portero',
    space: 'Tres cuartos de campo',
    material: 'Portería, miniporterías de contraataque',
    organization: 'Siete atacantes contra seis defensores con portero.',
    development: 'El equipo atacante busca finalizar; si los defensores recuperan, contraatacan a dos miniporterías.',
    coachingPoints: 'Identificar al libre, cambios de orientación, atacar el área con varios jugadores.',
    easier: 'Defensores sin contraataque.',
    harder: 'Límite de 25 segundos por ataque.',
    view: 'half',
    diagram: (b) => {
      b.gk('gk', 'B', 103, 34).eq('goal', 105, 34, 0).eq('minigoal', 54, 14, 180).eq('minigoal', 54, 54, 180);
      [[90, 16], [92, 28], [92, 40], [90, 52], [82, 28], [82, 42]].forEach(([x, y], i) => b.p('d' + i, 'B', x, y));
      [[72, 6], [70, 24], [70, 44], [72, 62], [78, 34], [86, 20], [86, 48]].forEach(([x, y], i) => b.p('a' + i, 'A', x, y));
      b.ball('ball', 71.2, 24.6);
    },
  },
  {
    key: 'com-defensa-area',
    name: 'Defensa del área',
    categories: ['Defensa', 'Táctica'],
    duration: 15,
    description: 'Protección del área ante centros, pases atrás y tiros desde la frontal.',
    objectives: 'Ocupar zonas de remate, vigilar la frontal y despejar con criterio.',
    players: '6-8 defensores + atacantes',
    space: 'Área y frontal',
    material: 'Portería, balones',
    organization: 'Defensores en el área; atacantes y centradores alrededor.',
    development: 'Ataques variados (centro, pase atrás, tiro); los defensores ajustan y despejan.',
    coachingPoints: 'Proteger primer palo, punto de penalti y segundo palo; un jugador vigila la frontal.',
    easier: 'Ataques anunciados.',
    harder: 'Ataques rápidos encadenados.',
    view: 'box',
    diagram: (b) => {
      b.gk('gk', 'B', 103, 34).eq('goal', 105, 34, 0);
      [[100, 29], [99, 34], [100, 39], [95, 31], [95, 37], [89, 34]].forEach(([x, y], i) => b.p('d' + i, 'B', x, y));
      b.p('a1', 'A', 96, 12).p('a2', 'A', 93, 28).p('a3', 'A', 92, 40).p('a4', 'A', 85, 34).ball('ball', 96.8, 12.8);
      b.zone(98, 26, 6, 16, '#93c5fd', undefined).zone(84, 26, 6, 16, '#facc15', 'Frontal');
    },
  },
  {
    key: 'com-partido-zonas-reglas',
    name: 'Partido condicionado por zonas o reglas',
    categories: ['Táctica', 'Partidos reducidos'],
    duration: 25,
    description: 'Partido en el que zonas y reglas obligan a reproducir comportamientos tácticos concretos.',
    objectives: 'Aplicar en juego real los principios trabajados.',
    players: 'Todo el grupo',
    space: 'Campo de 7 o medio campo de 11',
    material: 'Porterías, conos, petos',
    organization: 'Campo dividido en carriles o zonas con normas propias.',
    development: 'Ejemplos: gol solo si el balón pasa por un carril exterior; en zona de finalización, máximo dos toques; robo en campo rival vale doble.',
    coachingPoints: 'Explicar la intención de cada regla y retirarlas progresivamente.',
    easier: 'Una sola regla.',
    harder: 'Reglas que cambian durante el partido.',
    free: { w: 60, h: 40 },
    diagram: (b) => {
      b.eq('goal', 1, 20, 180).eq('goal', 59, 20, 0).gk('g1', 'A', 2, 20).gk('g2', 'B', 58, 20);
      b.zone(1, 0, 58, 8, '#38bdf8', 'Carril exterior').zone(1, 32, 58, 8, '#38bdf8', 'Carril exterior');
      [[12, 14], [12, 26], [24, 20], [30, 5], [30, 35], [42, 20]].forEach(([x, y], i) => b.p('a' + i, 'A', x, y));
      [[48, 14], [48, 26], [36, 20], [26, 12], [26, 28], [18, 20]].forEach(([x, y], i) => b.p('b' + i, 'B', x, y));
      b.ball('ball', 31.2, 5.5);
    },
  },
];
