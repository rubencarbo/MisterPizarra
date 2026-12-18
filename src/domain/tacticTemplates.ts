/**
 * Plantillas tácticas de ejemplo: tres situaciones de juego clásicas (salida
 * de balón, ataque por banda y basculación defensiva), animadas paso a paso.
 * Son pizarras completamente editables que sirven de punto de partida.
 *
 * El equipo rojo (A) es el propio y ataca hacia la derecha; el azul (B), el rival.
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
  return b;
}

export const TACTICS: TacticTemplate[] = [
  {
    key: 'salida-de-tres',
    name: 'Salida de balón con tres',
    summary:
      'Ante una presión con dos delanteros, el pivote baja entre los centrales para salir con tres. El central libre lleva el balón al lateral; cuando el medio rival salta a por él, el interior recibe a su espalda y lanza al extremo.',
    points: [
      'El pivote se incrusta entre los centrales: tres contra los dos delanteros rivales, siempre hay un central libre.',
      'Laterales altos y abiertos: estiran al rival y dan un pase seguro por fuera.',
      'Cuando el medio rival salta a por el lateral, el interior aparece a su espalda y el extremo ataca el espacio.',
    ],
    build: (teamId) => {
      const b = tactic(teamId, 'Salida de balón con tres');
      b.gk('gk', 'A', 4, 34);
      b.p('a4', 'A', 14, 24, '4').p('a5', 'A', 14, 44, '5').p('a3', 'A', 24, 8, '3').p('a2', 'A', 24, 60, '2');
      b.p('a6', 'A', 25, 34, '6').p('a8', 'A', 37, 22, '8').p('a10', 'A', 37, 47, '10');
      b.p('a11', 'A', 52, 6, '11').p('a7', 'A', 52, 62, '7').p('a9', 'A', 58, 34, '9');
      b.p('b9', 'B', 28, 27.5, '9').p('b10', 'B', 28, 41.5, '10');
      b.p('b11', 'B', 41, 12, '11').p('b8', 'B', 43, 28, '8').p('b6', 'B', 42, 41, '6').p('b7', 'B', 41, 56, '7');
      b.p('b2', 'B', 64, 13, '2').p('b4', 'B', 66, 27, '4').p('b5', 'B', 66, 41, '5').p('b3', 'B', 64, 53, '3');
      b.gk('bgk', 'B', 101, 34);
      b.ball('ball', 6, 34.8);
      // 1. El pivote baja entre los centrales, que se abren; los laterales suben.
      b.next(1.4, 0.5).mv('a6', 11, 34).mv('a4', 15, 15).mv('a5', 15, 53).mv('a3', 33, 5).mv('a2', 33, 63).mv('b9', 20, 23).mv('b10', 20, 36);
      b.line('run', [25, 34], [11, 34]).line('run', [14, 24], [15, 15]).line('run', [14, 44], [15, 53]).line('run', [24, 8], [33, 5]).line('run', [24, 60], [33, 63]);
      // 2. Tres contra dos: el central de la derecha queda libre y recibe del portero.
      b.next(1.1, 0.3).mv('ball', 16.6, 52.2).line('pass', 'gk', 'a5');
      // 3. El delantero sale a presionarlo; pase al lateral. El medio rival salta a por el lateral
      //    y el interior se mueve al hueco que deja a su espalda.
      b.next(1.1, 0.3).mv('ball', 33.8, 61.7).mv('b10', 19.5, 46.5).mv('b7', 39.5, 61).mv('a10', 43, 51);
      b.line('pass', 'a5', 'a2').line('press', [20, 36], [19.5, 46.5]).line('press', [41, 56], [39.5, 61]).line('run', [37, 47], [43, 51]);
      // 4. El interior recibe a la espalda del medio que ha saltado.
      b.next(0.9, 0.3).mv('ball', 44.4, 50.6).mv('b6', 45, 44.5).line('pass', 'a2', 'a10');
      // 5. Se gira y lanza al extremo, que ataca el espacio a la espalda del lateral rival.
      b.next(1.4, 0.8).mv('ball', 74.5, 61.2).mv('a7', 73.5, 62).mv('b3', 68, 56).mv('b5', 69, 47);
      b.line('pass', [44.4, 50.6], [74.5, 61.2]).line('run', [52, 62], [73.5, 62]);
      return b.doc;
    },
  },
  {
    key: 'desdoblamiento-centro',
    name: 'Ataque por banda: desdoblamiento y centro',
    summary:
      'El extremo recibe abierto y conduce hacia dentro para arrastrar a su marcador. El lateral desdobla por fuera, recibe a la espalda y centra con tres compañeros atacando el área.',
    points: [
      'El extremo conduce hacia dentro: fija al lateral rival y libera la banda.',
      'El lateral desdobla por fuera a toda velocidad y recibe el pase por delante, sin frenar.',
      'Tres llegadas al área: primer palo, segundo palo y punto de penalti.',
    ],
    build: (teamId) => {
      const b = tactic(teamId, 'Ataque por banda: desdoblamiento y centro', 'half');
      b.p('a6', 'A', 62, 34, '6').p('a8', 'A', 70, 42, '8').p('a10', 'A', 78, 28, '10');
      b.p('a2', 'A', 66, 62, '2').p('a7', 'A', 79, 62, '7').p('a9', 'A', 87, 34, '9').p('a11', 'A', 85, 12, '11');
      b.p('b6', 'B', 76, 35, '6').p('b8', 'B', 77, 47, '8');
      b.p('b3', 'B', 86, 57, '3').p('b4', 'B', 90, 42, '4').p('b5', 'B', 90, 29, '5').p('b2', 'B', 89, 17, '2');
      b.gk('bgk', 'B', 104, 34);
      b.ball('ball', 71.8, 42.6);
      // 1. Pase al extremo, abierto en la banda; su lateral sale a por él.
      b.next(1.1, 0.3).mv('ball', 78.4, 60.6).mv('b3', 84.5, 58.5).line('pass', 'a8', 'a7');
      // 2. El extremo conduce hacia dentro y el lateral rival lo sigue por dentro; el nuestro desdobla por fuera.
      b.next(1.3, 0.2).mv('a7', 82, 56.5).mv('ball', 83.3, 55.8).mv('b3', 87, 53.5).mv('b8', 79, 50).mv('a2', 86, 64.5);
      b.line('dribble', [79, 62], [82, 56.5]).line('run', [66, 62], [86, 64.5], [77, 66.5]);
      // 3. Pase al espacio, por fuera del lateral rival, para el nuestro, que llega lanzado.
      b.next(1, 0.2).mv('ball', 94, 63.5).mv('a2', 93, 64.5).mv('b3', 90, 57);
      b.line('pass', [83.3, 55.8], [94, 63.5]).line('run', [86, 64.5], [93, 64.5]);
      // 4. Centro raso al primer palo con tres llegadas al área.
      b.next(1.1, 0.2).mv('ball', 98.5, 38.3).mv('a9', 97.8, 37.4).mv('a11', 98, 27.5).mv('a10', 90.5, 35.5).mv('b4', 96, 42).mv('b5', 95, 32).mv('bgk', 103.6, 36.5);
      b.line('pass', [94.3, 63.2], [98.5, 38.3]).line('run', [87, 34], [97.8, 37.4]).line('run', [85, 12], [98, 27.5]).line('run', [78, 28], [90.5, 35.5]);
      // 5. Remate de primeras al palo contrario.
      b.next(0.6, 1).mv('ball', 105.5, 31.8).mv('bgk', 104, 35.2).line('shot', [98.5, 37.8], [105.2, 31.8]);
      return b.doc;
    },
  },
  {
    key: 'basculacion-442',
    name: 'Basculación defensiva en 1-4-4-2',
    summary:
      'Con el balón en una banda, todo el bloque se desplaza hacia ese lado y deja libre el lado contrario. Cuando el rival cambia el juego, el bloque se mueve mientras viaja el balón para llegar a tiempo.',
    points: [
      'El bloque se mueve junto: distancias cortas entre jugadores y entre líneas (8-10 m).',
      'Presiona el más cercano al balón; los demás cierran por dentro y el lado contrario queda libre.',
      'Si el rival cambia de banda, se bascula a la vez que viaja el balón, no después.',
    ],
    build: (teamId) => {
      const b = tactic(teamId, 'Basculación defensiva en 1-4-4-2');
      b.gk('gk', 'A', 4, 34);
      b.p('a3', 'A', 25, 13, '3').p('a4', 'A', 23, 28, '4').p('a5', 'A', 23, 40, '5').p('a2', 'A', 25, 55, '2');
      b.p('a11', 'A', 38, 13, '11').p('a8', 'A', 36, 28, '8').p('a6', 'A', 36, 40, '6').p('a7', 'A', 38, 55, '7');
      b.p('a9', 'A', 51, 29, '9').p('a10', 'A', 51, 40, '10');
      b.p('b5', 'B', 70, 24, '5').p('b4', 'B', 70, 44, '4').p('b2', 'B', 56, 7, '2').p('b3', 'B', 56, 61, '3');
      b.p('b6', 'B', 60, 34, '6').p('b8', 'B', 46, 21, '8').p('b10', 'B', 46, 47, '10').p('b9', 'B', 30, 34, '9');
      b.gk('bgk', 'B', 101, 34);
      b.ball('ball', 68.4, 24.6);
      // 1. El balón va a la banda de arriba: el bloque bascula hacia ese lado y el extremo presiona.
      b.next(1.4, 0.6).mv('ball', 54.6, 7.6).mv('a11', 49, 9).mv('a9', 57, 21).mv('a10', 52, 31).mv('a8', 40, 19).mv('a6', 36, 31).mv('a7', 37, 43);
      b.mv('a3', 28, 10).mv('a4', 24, 22).mv('a5', 23, 33).mv('a2', 24, 44).mv('b9', 29, 30);
      b.line('pass', 'b5', 'b2').line('press', [38, 13], [49, 9]);
      // 2. Sin salida por esa banda, el lateral rival juega atrás; el delantero aprieta al central.
      b.next(1.2, 0.3).mv('ball', 68.6, 23.2).mv('a9', 64, 28.5).mv('a10', 53, 32).line('pass', 'b2', 'b5').line('press', [57, 21], [64, 28.5]);
      // 3. Cambio de juego: el otro delantero sale a por el central y, mientras viaja el balón, el bloque vuelve al centro.
      b.next(1.3, 0.3).mv('ball', 68.4, 43.4).mv('a10', 64, 40.5).mv('a9', 54, 30).mv('a11', 40, 18).mv('a8', 37, 27).mv('a6', 36, 38).mv('a7', 39, 49);
      b.mv('a3', 26, 18).mv('a4', 24, 29).mv('a5', 23, 39).mv('a2', 25, 50).mv('b9', 30, 36);
      b.line('pass', 'b5', 'b4').line('press', [53, 32], [64, 40.5]);
      // 4. El balón llega a la otra banda: el bloque ya está allí y presiona el extremo de ese lado.
      b.next(1.4, 0.8).mv('ball', 54.6, 60.4).mv('a7', 49, 57.5).mv('a6', 39, 47).mv('a8', 37, 37).mv('a11', 38, 26).mv('a10', 63, 51).mv('a9', 54, 38);
      b.mv('a2', 28, 58).mv('a5', 24, 47).mv('a4', 23, 37).mv('a3', 25, 26).mv('b9', 29, 39);
      b.line('pass', 'b4', 'b3').line('press', [39, 49], [49, 57.5]);
      return b.doc;
    },
  },
];
