/**
 * Modelo del motor gráfico común (pizarra táctica + diagramas de ejercicios).
 *
 * - Las posiciones se expresan en METROS sobre un sistema de coordenadas
 *   horizontal canónico: x = 0 en la línea de fondo izquierda, x = 105 en la
 *   derecha; y = 0 en la banda superior, y = 68 en la inferior.
 * - La orientación vertical y las vistas parciales solo cambian la cámara,
 *   nunca los datos: un objeto conserva su posición al cambiar de vista.
 * - Los tamaños visuales (radio de las fichas, grosor de trazos, texto) se
 *   expresan en "unidades de vista" (u = 1/100 del lado mayor de la vista),
 *   para que se lean bien en cualquier vista y dispositivo.
 * - La animación se guarda como momentos (fotogramas clave): cada objeto
 *   tiene una posición base (momento 1) y, opcionalmente, posiciones propias
 *   en momentos posteriores. Si no tiene, mantiene la anterior.
 */

import type { ID } from '../domain/types';

export interface Pt {
  x: number;
  y: number;
}

export type PitchViewKind = 'full' | 'half' | 'third' | 'box' | 'free';
export type Orientation = 'horizontal' | 'vertical';

export interface PitchSettings {
  view: PitchViewKind;
  orientation: Orientation;
  /**
   * Giro del campo en pantalla (grados, múltiplos de 45; −90 = vertical con la
   * portería derecha arriba). Si falta, se deduce de `orientation`.
   */
  angle?: number;
  /** Mostrar líneas del campo. */
  markings: boolean;
  /** Franjas de césped. */
  stripes: boolean;
  /** Tamaño del espacio libre (vista "free"), en metros. */
  freeSize: { w: number; h: number };
  grid: boolean;
  snap: boolean;
  /** Paso de la cuadrícula en metros. */
  gridStep: number;
  /** Escala de las fichas (1 = normal). */
  tokenScale: number;
  theme: 'grass' | 'light' | 'dark';
}

export interface Frame {
  id: ID;
  /** Segundos que dura la transición desde el momento anterior. */
  duration: number;
  /** Segundos de espera tras llegar a este momento. */
  hold: number;
  note?: string;
}

export type TeamSide = 'A' | 'B' | 'C';

export type EquipmentKind =
  | 'cone'
  | 'pole'
  | 'hoop'
  | 'goal'
  | 'minigoal'
  | 'flag'
  | 'ladder'
  | 'mannequin'
  | 'hurdle';

export type LineKind =
  | 'pass'
  | 'run'
  | 'dribble'
  | 'unmark'
  | 'press'
  | 'defensive'
  | 'reference'
  | 'shot';

interface BaseObject {
  id: ID;
  locked?: boolean;
  hidden?: boolean;
  groupId?: ID;
  /** Si existe, el objeto solo se ve en estos momentos. */
  frames?: ID[];
  name?: string;
}

/** Objetos con posición (animables). */
interface Placed extends BaseObject {
  x: number;
  y: number;
  rotation?: number; // grados
  /** Posiciones en momentos posteriores al primero. */
  kf?: Record<ID, Pt>;
}

export interface PlayerObj extends Placed {
  type: 'player';
  team: TeamSide;
  goalkeeper?: boolean;
  label: string;
  showLabel: boolean;
  /** Nombre visible bajo la ficha (opcional). */
  caption?: string;
  fill?: string;
  /** Dirección de orientación del jugador (flecha de mirada), opcional. */
  facing?: number;
}

export interface BallObj extends Placed {
  type: 'ball';
}

export interface EquipmentObj extends Placed {
  type: 'equipment';
  kind: EquipmentKind;
  color: string;
  scale?: number;
}

export interface TextObj extends Placed {
  type: 'text';
  text: string;
  size: number; // en u
  color: string;
  background?: string;
  bold?: boolean;
}

/** Extremo de línea: punto libre o anclado a un objeto. */
export interface Anchor {
  x: number;
  y: number;
  objectId?: ID;
}

export interface LineObj extends BaseObject {
  type: 'line';
  kind: LineKind;
  from: Anchor;
  to: Anchor;
  /** Punto de control para curvar la línea (cuadrática). */
  control?: Pt;
  color: string;
  width: number; // en u
  dash?: 'solid' | 'dashed' | 'dotted';
  arrowEnd: boolean;
  arrowStart?: boolean;
  /**
   * Flecha de movimiento (pizarras con movimiento): fichas que esta flecha
   * lleva a su sitio en el momento siguiente (el pase mueve el balón, la
   * carrera al jugador…). Si falta, la flecha solo se dibuja.
   */
  drives?: ID[];
}

export interface ZoneObj extends BaseObject {
  type: 'zone';
  shape: 'rect' | 'ellipse';
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  opacity: number;
  stroke: string;
  dashed: boolean;
  label?: string;
}

export interface FreehandObj extends BaseObject {
  type: 'freehand';
  /** Puntos aplanados [x0, y0, x1, y1, …] en metros. */
  points: number[];
  color: string;
  width: number; // en u
  dash?: 'solid' | 'dashed' | 'dotted';
  arrowEnd?: boolean;
}

export type PlacedObject = PlayerObj | BallObj | EquipmentObj | TextObj;
export type BoardObject = PlacedObject | LineObj | ZoneObj | FreehandObj;
export type BoardObjectType = BoardObject['type'];

export interface BoardDoc {
  id: ID;
  teamId: ID;
  name: string;
  kind: 'tactic' | 'exercise';
  exerciseId?: ID;
  description?: string;
  pitch: PitchSettings;
  /** El orden del array es el orden de capas (el último, encima). */
  objects: BoardObject[];
  frames: Frame[];
  teamColors: Record<TeamSide, string>;
  thumbnail?: string; // SVG serializado para listados
  createdAt: number;
  updatedAt: number;
}

export const isPlaced = (o: BoardObject): o is PlacedObject =>
  o.type === 'player' || o.type === 'ball' || o.type === 'equipment' || o.type === 'text';
