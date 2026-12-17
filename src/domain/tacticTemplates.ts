/**
 * Plantillas tácticas de ejemplo (contenido original). Son pizarras
 * completamente editables que sirven de punto de partida.
 */
import type { BoardDoc } from '../board/model';
import { DiagramBuilder } from './diagramBuilder';

export interface TacticTemplate {
  key: string;
  name: string;
  summary: string;
  points: string[];
  build: (teamId: string) => BoardDoc;
}

function tactic(teamId: string, name: string, view: 'full' | 'half' = 'full'): DiagramBuilder {
  const b = new DiagramBuilder(teamId, name, view);
  b.doc = { ...b.doc, kind: 'tactic' };
  // En estas plantillas cada flecha se escribe tras el movimiento que dibuja.
  b.arrowsAfterMove = true;
  return b;
}

export const TACTICS: TacticTemplate[] = [
  {
    key: 'salida-433',
    name: 'Salida de balón en 1-4-3-3',
    summary: 'El equipo construye desde el portero, atrae la presión por un lado y encuentra al interior entre líneas para lanzar al extremo.',
    points: [
      'Centrales abiertos a la altura del área; el pivote se ofrece a la espalda del primer presionador.',
      'El lateral recibe alto y perfilado: obliga al rival a elegir entre él y el interior.',
      'El interior recibe entre líneas orientado hacia delante y busca la ruptura del extremo.',
    ],
    build: (teamId) => {
      const b = tactic(teamId, 'Salida de balón en 1-4-3-3');
      b.gk('gk', 'A', 4, 34).p('ci', 'A', 15, 22, '4').p('cd', 'A', 15, 46, '5').p('li', 'A', 26, 6, '3').p('ld', 'A', 26, 62, '2');
      b.p('pv', 'A', 26, 34, '6').p('ii', 'A', 40, 24, '8').p('id', 'A', 40, 44, '10').p('ei', 'A', 56, 6, '11').p('ed', 'A', 56, 62, '7').p('dc', 'A', 60, 34, '9');
      b.p('r9', 'B', 30, 30, '9').p('r10', 'B', 32, 42, '10').p('r7', 'B', 42, 60, '7').p('r11', 'B', 42, 8, '11').p('r8', 'B', 46, 38, '8').p('r6', 'B', 48, 28, '6');
      b.p('r2', 'B', 66, 58, '2').p('r4', 'B', 70, 42, '4').p('r5', 'B', 70, 26, '5').p('r3', 'B', 66, 10, '3');
      b.ball('ball', 5.6, 34.6);
      b.next(1.1, 0.5).mv('ball', 14, 45.5).line('pass', [6, 35], 'cd').mv('r10', 21, 43).mv('pv', 24, 37);
      b.next(1.1, 0.5).mv('cd', 18, 46).mv('ball', 27, 60.5).mv('ld', 30, 60).line('pass', 'cd', 'ld').mv('r10', 26, 50).mv('r7', 36, 60).mv('id', 37, 50);
      b.next(1, 0.4).mv('ball', 37.5, 49.5).line('pass', 'ld', 'id').mv('ed', 62, 58).mv('r8', 42, 44);
      b.next(1.3, 0.8).mv('ball', 74, 60).mv('ed', 74, 61).mv('id', 46, 48).line('pass', 'id', [74, 60]).line('run', [62, 58.5], [74, 61], [69, 64]).mv('r2', 70, 56);
      return b.doc;
    },
  },
  {
    key: 'presion-tras-perdida',
    name: 'Presión tras pérdida',
    summary: 'Al perder el balón en campo rival, los tres jugadores más cercanos presionan de inmediato para recuperar o forzar un pase largo.',
    points: [
      'Reacción en menos de tres segundos: el más cercano presiona al poseedor.',
      'Los compañeros cierran las líneas de pase cortas hacia dentro.',
      'Si no se recupera en 5-6 segundos, repliegue ordenado.',
    ],
    build: (teamId) => {
      const b = tactic(teamId, 'Presión tras pérdida', 'half');
      b.p('a8', 'A', 74, 30, '8').p('a10', 'A', 78, 42, '10').p('a9', 'A', 86, 34, '9').p('a7', 'A', 84, 56, '7').p('a11', 'A', 82, 12, '11').p('a6', 'A', 64, 34, '6');
      b.p('b6', 'B', 80, 36, '6').p('b8', 'B', 86, 46, '8').p('b4', 'B', 92, 28, '4').p('b5', 'B', 92, 42, '5').p('b2', 'B', 90, 58, '2').p('b3', 'B', 90, 12, '3');
      b.ball('ball', 81, 36.8);
      b.text(70, 4, 'Pérdida');
      b.next(0.9, 0.4).mv('a10', 82.5, 38.5).mv('a8', 79, 31).mv('a9', 84.5, 40).mv('a6', 70, 36).line('press', 'a10', 'b6').line('defensive', 'a8', [80, 31.5]).line('defensive', 'a9', [85, 42.5]);
      b.next(0.9, 0.6).mv('b6', 79, 39).mv('ball', 80.4, 39.4).mv('a10', 80.6, 40.4).mv('a8', 78.5, 36.5).mv('a9', 82.5, 42);
      b.next(0.8, 0.8).mv('ball', 76, 42).mv('a10', 76.5, 41.5).text(76, 50, '¡Recuperación!');
      return b.doc;
    },
  },
  {
    key: 'contraataque-3c2',
    name: 'Contraataque 3 contra 2',
    summary: 'Tras recuperar en campo propio, pase vertical inmediato y ataque en superioridad ocupando tres carriles.',
    points: [
      'Primer pase hacia delante si el receptor está libre.',
      'Tres carriles ocupados: el poseedor por dentro, dos acompañantes por fuera.',
      'El poseedor fija a un defensor y juega con el compañero libre.',
    ],
    build: (teamId) => {
      const b = tactic(teamId, 'Contraataque 3 contra 2');
      b.p('a6', 'A', 30, 36, '6').p('a10', 'A', 44, 34, '10').p('a7', 'A', 42, 58, '7').p('a11', 'A', 40, 12, '11');
      b.p('b9', 'B', 32, 34, '9').p('b4', 'B', 76, 28, '4').p('b5', 'B', 76, 42, '5').p('b8', 'B', 48, 40, '8');
      b.gk('bgk', 'B', 101, 34).ball('ball', 31, 37);
      b.next(1, 0.3).mv('ball', 43, 35).line('pass', 'a6', 'a10').mv('a7', 52, 56).mv('a11', 52, 14);
      b.next(1.6, 0.3).mv('a10', 66, 34).mv('ball', 67, 34.6).mv('a7', 72, 52).mv('a11', 72, 16).mv('b8', 56, 40).line('dribble', [44, 34], [66, 34]).line('run', [52, 56], [72, 52]).line('run', [52, 14], [72, 16]);
      b.next(1, 0.3).mv('b4', 72, 30).mv('b5', 76, 44).mv('ball', 79, 17).line('pass', 'a10', [79, 17]).mv('a11', 79, 18);
      b.next(0.9, 0.8).mv('ball', 104, 36).line('shot', [79.5, 17.5], [104, 36]).mv('bgk', 102, 31);
      return b.doc;
    },
  },
  {
    key: 'basculacion-linea4',
    name: 'Basculación de la línea de cuatro',
    summary: 'La línea defensiva se desplaza junta hacia el lado del balón y cierra por dentro el lado contrario.',
    points: ['Distancias cortas entre defensores (8-10 m).', 'El lateral del lado débil cierra hacia el central.', 'Cuando el balón cambia de lado, la línea se mueve a la vez.'],
    build: (teamId) => {
      const b = tactic(teamId, 'Basculación de la línea de cuatro', 'half');
      b.gk('gk', 'B', 102, 34);
      b.p('d3', 'B', 90, 14, '3').p('d4', 'B', 92, 28, '4').p('d5', 'B', 92, 40, '5').p('d2', 'B', 90, 54, '2');
      b.p('m1', 'B', 80, 22, '8').p('m2', 'B', 80, 46, '6');
      b.p('a1', 'A', 72, 8, '11').p('a2', 'A', 68, 34, '10').p('a3', 'A', 72, 60, '7').p('a9', 'A', 84, 34, '9');
      b.ball('ball', 69.3, 34.5);
      b.next(1.2, 0.5).mv('ball', 72, 9).line('pass', [69, 34], 'a1').mv('d3', 85, 10).mv('d4', 89, 20).mv('d5', 91, 31).mv('d2', 90, 42).mv('m1', 78, 14).mv('m2', 80, 30);
      b.next(1.5, 0.5).mv('ball', 72, 59.5).line('pass', [72, 9.5], 'a3', [62, 34]).mv('d3', 90, 26).mv('d4', 91, 37).mv('d5', 89, 47).mv('d2', 85, 57).mv('m1', 80, 38).mv('m2', 78, 52);
      return b.doc;
    },
  },
  {
    key: 'sistema-442-vs-433',
    name: 'Sistema 1-4-4-2 frente a 1-4-3-3',
    summary: 'Disposición inicial de ambos equipos para analizar emparejamientos y superioridades por zonas.',
    points: [
      'En el centro, el 1-4-3-3 tiene superioridad (3 contra 2).',
      'En bandas, el 1-4-4-2 puede doblar con lateral y extremo.',
      'Los dos delanteros del 1-4-4-2 emparejan con los centrales rivales.',
    ],
    build: (teamId) => {
      const b = tactic(teamId, 'Sistema 1-4-4-2 frente a 1-4-3-3');
      b.gk('ag', 'A', 4, 34);
      [[18, 26, '4'], [18, 42, '5'], [22, 10, '3'], [22, 58, '2'], [36, 14, '11'], [36, 28, '8'], [36, 40, '6'], [36, 54, '7'], [48, 28, '9'], [48, 40, '10']].forEach(([x, y, l], i) => b.p('a' + i, 'A', x as number, y as number, l as string));
      b.gk('bg', 'B', 101, 34);
      [[87, 26, '4'], [87, 42, '5'], [83, 10, '3'], [83, 58, '2'], [74, 34, '6'], [66, 24, '8'], [66, 44, '10'], [58, 12, '11'], [58, 56, '7'], [56, 34, '9']].forEach(([x, y, l], i) => b.p('b' + i, 'B', x as number, y as number, l as string));
      b.zone(60, 20, 18, 28, '#facc15', 'Superioridad 3c2');
      b.ball('ball', 52.5, 34);
      return b.doc;
    },
  },
];
