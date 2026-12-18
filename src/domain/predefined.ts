/**
 * Biblioteca inicial de ejercicios: tres ejemplos clásicos, de los que se
 * usan en cualquier escuela de fútbol (rondo, pared y finalización, 2 contra 1).
 * Cada uno trae su diagrama animado paso a paso; todo es editable.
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

export const PREDEFINED: PredefinedExercise[] = [
  {
    key: 'rondo-4c1',
    name: 'Rondo 4 contra 1',
    categories: ['Posesión', 'Calentamiento'],
    duration: 12,
    description: 'Cuatro jugadores, uno en cada lado de un cuadrado, se pasan el balón mientras un defensor en el centro intenta interceptarlo.',
    objectives: 'Pase y control a uno o dos toques, perfil para recibir y lectura de la línea de pase libre. El defensor trabaja la presión al poseedor.',
    players: '5 por rondo (4 + 1); se pueden montar varios a la vez',
    minPlayers: 5,
    maxPlayers: 20,
    space: 'Cuadrado de 10 × 10 m',
    material: '4 conos y un balón por rondo (y balones de repuesto)',
    organization: 'Cuadrado marcado con cuatro conos. Un atacante en cada lado, que puede moverse por su lado pero no entrar. El defensor empieza en el centro.',
    development:
      'Los atacantes se pasan el balón como máximo a dos toques. El defensor presiona al poseedor y, con su carrera, tapa un pase: el balón tiene que ir al compañero del otro lado. Si el defensor toca el balón o este sale del cuadrado, cambia el papel con quien lo ha perdido. Series de 2-3 minutos.',
    rules: 'Máximo dos toques. Los atacantes no entran en el cuadrado. Balón fuera o tocado por el defensor: cambio.',
    coachingPoints:
      'Moverse por el lado para que el poseedor tenga siempre una línea de pase libre (no quedarse detrás del defensor). Recibir perfilado, con el pie más alejado del defensor, para jugar al otro lado. Pase raso y tenso al pie bueno del compañero. El defensor presiona cerrando una línea de pase, no va directo al balón.',
    easier: 'Cuadrado de 12 × 12 m, toques libres o un objetivo de 10 pases seguidos.',
    harder: 'Un solo toque, cuadrado de 8 × 8 m o pasar a 5 contra 2.',
    view: 'free',
    free: { w: 12, h: 12 },
    diagram: (b) => {
      b.square(1, 1, 10, 10);
      // Atacantes en el centro de cada lado; el defensor, en medio.
      b.p('t', 'A', 6, 1).p('r', 'A', 11, 6).p('s', 'A', 6, 11).p('l', 'A', 1, 6);
      b.p('d', 'B', 6, 6);
      b.ball('ball', 1.5, 6.1);
      // 1. El defensor sale a por el poseedor tapando el pase hacia abajo: el balón va arriba.
      b.next(1.1, 0.3).mv('d', 2.8, 7.7).mv('ball', 6.1, 1.5).line('pass', 'l', 't').line('press', [6, 6], [2.8, 7.7]);
      // 2. Ahora tapa el pase de vuelta a la izquierda: el balón va a la derecha.
      b.next(1.1, 0.3).mv('d', 4.6, 2.6).mv('ball', 10.5, 6.1).line('pass', 't', 'r').line('press', [2.8, 7.7], [4.6, 2.6]);
      // 3. Tapa el pase hacia arriba: el balón va abajo.
      b.next(1.1, 0.3).mv('d', 9.4, 4.4).mv('ball', 5.9, 10.5).line('pass', 'r', 's').line('press', [4.6, 2.6], [9.4, 4.4]);
      // 4. Tapa el pase a la derecha: el balón vuelve a la izquierda.
      b.next(1.1, 0.8).mv('d', 7.6, 9.4).mv('ball', 1.5, 5.9).line('pass', 's', 'l').line('press', [9.4, 4.4], [7.6, 9.4]);
    },
  },
  {
    key: 'pared-finalizacion',
    name: 'Pared y finalización',
    categories: ['Finalización', 'Pases y combinaciones'],
    duration: 15,
    description: 'El jugador conduce, combina con un compañero situado en la frontal (pared), recibe la devolución a la espalda del maniquí y tira a portería.',
    objectives: 'Combinación de pared (1-2), desmarque de ruptura después de pasar y finalización a la primera.',
    players: '6-12 jugadores y un portero',
    minPlayers: 4,
    maxPlayers: 14,
    space: 'Último tercio del campo, desde unos 30 m hasta la portería',
    material: 'Portería, balones, 1 maniquí (o una pica) y conos para la salida',
    organization: 'Fila de atacantes con balón a unos 30 m de la portería. Un jugador hace de pared en la frontal del área, un maniquí hace de defensor y un portero defiende la portería.',
    development:
      'El primero de la fila conduce unos metros y pasa a la pared. Sin pararse, ataca el espacio por detrás del maniquí. La pared devuelve de primeras al espacio y el atacante tira al primer toque. Rotación: quien tira pasa a hacer de pared y la pared vuelve a la fila. Cambiar la pared de lado a mitad del ejercicio.',
    rules: 'La pared juega a un toque. El tiro, antes de llegar al área pequeña.',
    coachingPoints:
      'Pase tenso al pie de la pared y salida inmediata (pasar y moverse). Cambio de ritmo en el desmarque, por la espalda del defensor. La devolución, por delante del atacante, para que no tenga que frenar. Tiro colocado, mejor al palo largo, con el cuerpo encima del balón.',
    easier: 'Permitir un control antes del tiro o quitar el maniquí.',
    harder: 'Un defensor activo en lugar del maniquí, límite de tiempo desde la salida o tiro con la pierna menos hábil.',
    view: 'third',
    diagram: (b) => {
      b.vertical();
      b.p('a', 'A', 74, 44).p('a2', 'A', 71, 48.5).p('a3', 'A', 71, 52.5);
      b.p('w', 'A', 86.5, 30);
      b.eq('mannequin', 83.5, 37.5);
      b.gk('gk', 'B', 104, 34);
      b.ball('ball', 75.4, 43.6);
      // 1. Conducción hacia la frontal.
      b.next(1, 0.2).mv('a', 78.5, 42).mv('ball', 79.9, 41.5).line('dribble', [74, 44], [78.5, 42]);
      // 2. Pase a la pared y empieza el desmarque.
      b.next(0.8, 0.1).mv('ball', 85.1, 30.8).mv('a', 80.5, 42.6).line('pass', [79.9, 41.5], 'w');
      // 3. La pared devuelve de primeras al espacio; el atacante llega por detrás del maniquí.
      b.next(1.1, 0.1).mv('ball', 93.5, 38.4).mv('a', 92.2, 39.3).mv('gk', 103, 35.4);
      b.line('pass', 'w', [93.5, 38.4]).line('run', [80.5, 42.6], [92.2, 39.3], [86.5, 44.8]);
      // 4. Tiro al palo largo. El siguiente de la fila se prepara.
      b.next(0.7, 1).mv('ball', 105.5, 31.3).mv('gk', 103.6, 33.4).mv('a2', 74, 44).mv('a3', 71, 48.5);
      b.line('shot', [93.8, 38.2], [105.2, 31.3]);
    },
  },
  {
    key: '2c1-portero',
    name: '2 contra 1 con portero',
    categories: ['Regate y duelos', 'Finalización'],
    duration: 15,
    description: 'Dos atacantes contra un defensor y el portero. El poseedor fija al defensor y decide: pase al compañero libre o seguir y tirar.',
    objectives: 'Aprovechar la superioridad: conducir hacia el defensor para fijarlo, pasar en el momento justo y finalizar. El defensor aprende a temporizar.',
    players: '6-12 jugadores, un defensor y un portero',
    minPlayers: 4,
    maxPlayers: 14,
    space: 'Último tercio del campo, unos 35 × 40 m',
    material: 'Portería, balones y conos para las dos filas',
    organization: 'Dos filas de atacantes a unos 30 m de la portería, separadas 15-18 m. El primero de una fila tiene el balón. El defensor espera en la frontal y el portero, en la portería.',
    development:
      'El atacante con balón conduce hacia el defensor mientras su compañero avanza por su carril. Si el defensor sale a por el poseedor, pase al compañero libre, que tira. Si el defensor se queda con el compañero, el poseedor sigue y tira. Quien no tira va siempre al rechace. Sale la pareja siguiente; el defensor cambia cada 4-5 ataques.',
    rules: 'Máximo 8 segundos por ataque. Si el defensor recupera el balón, termina la jugada.',
    coachingPoints:
      'Conducir hacia el defensor, no hacia la banda: si no se le fija, el 2 contra 1 se pierde. Pasar cuando el defensor se compromete, ni antes ni después. El compañero, abierto y a la altura del balón, para recibir de cara. Pase al espacio, por delante del receptor. Ir siempre al rechace.',
    easier: 'Defensor pasivo o que sale desde más lejos; sin límite de tiempo.',
    harder: 'Un segundo defensor que sale con retraso desde la línea de salida (2 contra 1 + 1), menos espacio o 6 segundos por ataque.',
    view: 'third',
    diagram: (b) => {
      b.vertical();
      b.p('a', 'A', 73, 29).p('b', 'A', 73, 47).p('a2', 'A', 70.5, 25.5).p('b2', 'A', 70.5, 50.5);
      b.p('d', 'B', 87, 36);
      b.gk('gk', 'B', 104, 34);
      b.ball('ball', 74.4, 29.6);
      // 1. El poseedor conduce hacia el defensor; el compañero avanza por su carril.
      b.next(1.3, 0.2).mv('a', 80.5, 33).mv('ball', 81.9, 33.4).mv('b', 81.5, 46).mv('d', 85, 33.4);
      b.line('dribble', [73, 29], [80.5, 33]).line('run', [73, 47], [81.5, 46]);
      // 2. El defensor se compromete: pase al espacio para el compañero libre. El portero cierra su palo.
      b.next(1, 0.2).mv('ball', 89.6, 44.4).mv('b', 88.6, 45.2).mv('d', 85.6, 37.5).mv('a', 88.5, 32.5).mv('gk', 103.6, 36.3);
      b.line('pass', [81.9, 33.4], [89.6, 44.4]).line('run', [81.5, 46], [88.6, 45.2]).line('run', [80.5, 33], [88.5, 32.5]);
      // 3. Tiro al palo largo; el otro atacante va al rechace.
      b.next(0.7, 1).mv('ball', 105.5, 31.4).mv('gk', 103.9, 34.2).mv('a', 96, 32.6).mv('d', 90, 41);
      b.line('shot', [90, 44.2], [105.2, 31.5]).line('run', [88.5, 32.5], [96, 32.6]);
    },
  },
];
