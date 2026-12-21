/**
 * BoardView: lienzo interactivo del motor gráfico común.
 *
 * Es independiente del framework de interfaz: lo usan el editor de la app
 * (React) y la demostración. Se encarga de dibujar, de la cámara (zoom y
 * desplazamiento, también con gestos), de las herramientas de edición, del
 * historial (deshacer/rehacer) y de la reproducción de animaciones.
 */
import type { Anchor, BoardDoc, BoardObject, EquipmentKind, LineKind, LineObj, PitchSettings, PlacedObject, Pt, TeamSide, ZoneObj } from './model';
import { isPlaced } from './model';
import { t } from '../i18n';
import { angleOrientation, fitCamera, normAngle, pitchAngle, project, screenDeltaToWorld, toScreen, toWorld, zoomAround, snapPt, smoothStroke, beautifyStroke, dist, normRect, type Camera, type Rect, type View3D, tokenRadius, viewRect, viewUnit, PITCH_L, PITCH_W } from './geometry';
import { buildScene, docFor3D, tokenScale3D, type SceneItem } from './scene';
import { drawScene } from './render-canvas';
import { drawScene3D, itemHeight3D } from './render-3d';
import { hitTest, itemsInRect, orientedBounds } from './hit';
import { frameState, frameTime, isAction, playStateAt, timeline, totalDuration, type PlayState } from './animation';
import { makeBall, makeEquipment, makeFreehand, makeLine, makePlayer, makeText, makeZone } from './factory';
import { animateArrows, applyAction, reapplyAction, syncPasses } from './actions';
import { actionBox } from './focus';
import {
  addObjects,
  cloneObjects,
  deleteObjects,
  duplicateObjects,
  expandGroups,
  getObj,
  insertFrame,
  keepOnlyFrame,
  moveFrom,
  removeFrame,
  updateObject,
  updateObjects,
} from './ops';

export type Tool =
  | 'select'
  | 'pan'
  | 'erase'
  | 'draw'
  | 'text'
  | 'ball'
  | `player:${TeamSide}`
  | `gk:${TeamSide}`
  | `eq:${EquipmentKind}`
  | `line:${LineKind}`
  | 'zone:rect'
  | 'zone:ellipse';

/** Objetos que la paleta coloca de un toque o arrastrándolos al campo. */
export type PlaceKind = 'ball' | 'text' | `player:${TeamSide}` | `gk:${TeamSide}` | `eq:${EquipmentKind}` | 'zone:rect' | 'zone:ellipse';

export interface ScreenRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DrawStyle {
  color: string;
  width: number;
  dash: 'solid' | 'dashed' | 'dotted';
  arrow: boolean;
}

type HandleKind = 'from' | 'to' | 'mid' | 'nw' | 'ne' | 'sw' | 'se';
interface Handle {
  id: string;
  kind: HandleKind;
  at: Pt; // mundo
}

type Op =
  | { k: 'move'; base: BoardDoc; start: Pt; ids: string[]; primaryStart?: Pt; moved: boolean; tap?: string; fresh?: boolean; held?: boolean; startScreen: Pt }
  | { k: 'pan'; startScreen: Pt; startPan: Pt; moved: boolean; tapId?: string | null }
  | { k: 'marquee'; start: Pt; cur: Pt; baseSel: string[] }
  | { k: 'line'; kind: LineKind; from: Anchor; cur: Pt }
  | { k: 'zone'; shape: 'rect' | 'ellipse'; start: Pt; cur: Pt }
  | { k: 'draw'; pts: number[] }
  | { k: 'handle'; base: BoardDoc; h: Handle; startScreen: Pt; moved: boolean; held?: boolean }
  | { k: 'erase'; base: BoardDoc }
  | { k: 'pinch'; d0: number; mid0: Pt; zoom0: number; pan0: Pt };

/** Lo que ha hecho una flecha de movimiento recién dibujada. */
export interface ActionInfo {
  kind: LineKind;
  /** Momento (índice) en que ha quedado la flecha. */
  frame: number;
  /** La jugada ha seguido en el momento siguiente. */
  advanced: boolean;
  /** Pase o conducción sin balón junto a quien lo hace. */
  noBall: boolean;
  /** Cuántas fichas se mueven. */
  moved: number;
}

export interface BoardViewOptions {
  editable?: boolean;
  /** Se llama tras cada cambio confirmado (para guardar). */
  onCommit?: (doc: BoardDoc) => void;
  /** Pide escribir el texto de un objeto recién creado (texto). */
  onEditRequest?: (id: string) => void;
  /**
   * Toque sobre un objeto sin arrastrarlo: queda seleccionado. `menu` indica
   * si su menú está abierto (se abre dejándolo pulsado).
   */
  onObjectTap?: (id: string, menu: boolean) => void;
  /** Se ha dibujado una flecha que mueve fichas (pizarra con movimiento). */
  onAction?: (info: ActionInfo) => void;
  loop?: boolean;
  /**
   * Herramientas que no se desactivan solas. Por defecto, tras dibujar una
   * flecha o una zona se vuelve a «mover»; el lápiz siempre sigue activo
   * hasta que se termina (se suelen hacer varios trazos seguidos).
   */
  stickyTools?: boolean;
  /**
   * Con un dedo, en modo ver, se desplaza la página (la pizarra no se mueve).
   * Útil cuando la pizarra está dentro de una página con scroll.
   */
  touchScroll?: boolean;
}

/**
 * Sitios «coherentes» para lo que se añade con un toque, en fracciones de la
 * zona de juego visible (u: a lo largo, desde la portería propia; v: a lo ancho).
 * El equipo A (rojo) ocupa su campo, el B (azul) el contrario, en espejo; el
 * balón va al centro y el material forma figuras habituales de los ejercicios.
 */
type Slot = readonly [number, number];
const TEAM_SLOTS: Slot[] = [
  [0.3, 0.5], [0.3, 0.25], [0.3, 0.75], [0.42, 0.37], [0.42, 0.63], [0.18, 0.37],
  [0.18, 0.63], [0.42, 0.12], [0.42, 0.88], [0.18, 0.12], [0.18, 0.88],
];
const mirror = (sl: Slot[]): Slot[] => sl.map(([u, v]) => [1 - u, v] as const);
const ROW_SLOTS: Slot[] = [0.1, 0.9].flatMap((v) => [0.3, 0.4, 0.5, 0.6, 0.7].map((u): Slot => [u, v]));
function placeSlots(kind: PlaceKind): Slot[] {
  if (kind === 'player:A') return TEAM_SLOTS;
  if (kind === 'player:B') return mirror(TEAM_SLOTS);
  if (kind === 'player:C') return [[0.5, 0.3], [0.5, 0.7], [0.5, 0.12], [0.5, 0.88], [0.6, 0.5], [0.4, 0.5]];
  if (kind === 'gk:A') return [[0.04, 0.5]];
  if (kind === 'gk:B') return [[0.96, 0.5]];
  if (kind === 'ball') return [[0.5, 0.5], [0.45, 0.42], [0.55, 0.58]];
  if (kind === 'text') return [[0.5, 0.08]];
  // Los conos marcan el espacio: esquinas y mitades de los lados.
  if (kind === 'eq:cone') return [[0.12, 0.12], [0.88, 0.12], [0.88, 0.88], [0.12, 0.88], [0.5, 0.12], [0.5, 0.88], [0.12, 0.5], [0.88, 0.5]];
  if (kind === 'eq:goal') return [[0, 0.5], [1, 0.5]];
  if (kind === 'eq:minigoal') return [[0.02, 0.5], [0.98, 0.5], [0.02, 0.2], [0.98, 0.2], [0.02, 0.8], [0.98, 0.8]];
  if (kind === 'eq:flag') return [[0, 0], [1, 0], [1, 1], [0, 1]];
  return ROW_SLOTS;
}

/** Radio mínimo de una ficha en pantalla (px CSS) para que se vea y se pueda tocar. */
const MIN_TOKEN_PX = { coarse: 13, fine: 10 };
/** Lo que hay que dejar pulsada una ficha para abrir su menú (ms). */
export const HOLD_MS = 480;
/** Tamaños de ficha que se recorren con los botones rápidos. */
export const TOKEN_SIZES = [0.6, 0.7, 0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.75];
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 8;
const clampZoom = (z: number) => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
/** Lo que puede moverse el dedo sin que cuente como arrastre (px). */
const SLOP = { touch: 8, mouse: 3 };
const coarsePointer = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const MAX_HISTORY = 200;
let clipboard: BoardObject[] = [];

export class BoardView {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private ro: ResizeObserver;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private raf = 0;
  private listeners = new Set<() => void>();
  private pointers = new Map<number, Pt>();
  private op: Op | null = null;
  private opBase: BoardDoc | null = null;
  private holdTimer = 0;
  private menuKey = '';
  private selBefore: string[] = [];
  private scene: SceneItem[] = [];
  private cam!: Camera;
  private playStart = 0;
  private playFrom = 0;

  doc: BoardDoc;
  editable: boolean;
  tool: Tool = 'select';
  style: DrawStyle = { color: '#facc15', width: 0.35, dash: 'solid', arrow: false };
  selection: string[] = [];
  /**
   * Menú (barra de opciones) de la selección: un toque solo selecciona;
   * dejarlo pulsado (o clic derecho) lo abre. Se cierra cuando cambia la selección.
   */
  menuOpen = false;
  /**
   * Zonas de la pantalla (px del lienzo) tapadas por botones encima del campo:
   * lo que se añade con un toque no se pone debajo.
   */
  reserved: () => { x: number; y: number; w: number; h: number }[] = () => [];
  /** Giro solo de la vista (grados, sin tocar el documento), para quien no edita. */
  viewAngle: number | null = null;
  /** Vista en 3D (perspectiva) o null para la vista plana. Solo afecta a cómo se ve. */
  view3d: View3D | null = null;
  /** Último giro de la cámara 3D (para exportar en 3D desde la vista plana). */
  lastYaw = -45;
  frameIndex = 0;
  zoom = 1;
  pan: Pt = { x: 0, y: 0 };
  /** Hasta cuándo (performance.now) se dibuja en modo rápido: hay un gesto de zoom en curso. */
  private gestureUntil = 0;
  private sharpTimer: number | undefined;
  private zoomAnim = 0;
  private emitTimer: number | undefined;
  /** Toques en modo ver (doble toque = acercar / ver todo). */
  private viewTap: { sp: Pt; t: number } | null = null;
  private lastViewTap: { sp: Pt; t: number } | null = null;
  playing = false;
  time = 0;
  speed = 1;
  trails = true;
  ghosts = true;
  loop: boolean;
  past: BoardDoc[] = [];
  future: BoardDoc[] = [];

  constructor(
    private container: HTMLElement,
    doc: BoardDoc,
    private opts: BoardViewOptions = {},
  ) {
    this.doc = doc;
    this.editable = !!opts.editable;
    this.loop = !!opts.loop;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'board-canvas';
    this.canvas.style.cssText = 'display:block;width:100%;height:100%;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;outline:none';
    this.updateTouchAction();
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', t('Pizarra: {name}', { name: doc.name }));
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointermove', this.onMove);
    this.canvas.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointercancel', this.onCancel);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.resize();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.zoomAnim);
    window.clearTimeout(this.holdTimer);
    window.clearTimeout(this.sharpTimer);
    window.clearTimeout(this.emitTimer);
    this.ro.disconnect();
    this.canvas.remove();
    this.listeners.clear();
  }

  // ------------------------------------------------------------------ estado

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    if (this.menuOpen && this.selection.join(',') !== this.menuKey) this.menuOpen = false;
    for (const l of this.listeners) l();
  }

  /** Abre (o cierra) el menú de lo seleccionado. */
  openMenu(open = true) {
    this.menuOpen = open && this.selection.length > 0;
    this.menuKey = this.selection.join(',');
    this.emit();
  }

  /** Giro (grados) con el que se ve el campo plano ahora mismo. */
  get angle(): number {
    return this.viewAngle ?? pitchAngle(this.doc.pitch);
  }

  /** Gira solo la vista (no cambia el documento). `null` vuelve a la del documento. */
  setViewAngle(a: number | null) {
    this.viewAngle = a === null ? null : normAngle(a);
    this.zoom = 1;
    this.pan = { x: 0, y: 0 };
    this.invalidate();
    this.emit();
  }

  /** Activa o desactiva la vista 3D (no cambia el documento). Solo para ver: al editar, siempre en plano. */
  set3D(on: boolean, yaw = this.view3d?.yaw ?? this.lastYaw) {
    if (on && this.editable) return;
    this.view3d = on ? { yaw } : null;
    if (on) this.lastYaw = yaw;
    this.zoom = 1;
    this.pan = { x: 0, y: 0 };
    this.frame3D();
    this.invalidate();
    this.emit();
  }

  /**
   * En 3D, la cámara se acerca a la zona de la acción (el balón y quien está
   * cerca, en toda la jugada) en lugar de enseñar el campo entero.
   */
  private frame3D() {
    if (!this.view3d || !this.width || !this.height) return;
    const box = actionBox(this.doc);
    if (!box) return;
    const W = this.width;
    const H = this.height;
    const cam = fitCamera(this.camPitch, W, H, 1, { x: 0, y: 0 }, this.view3d);
    const xs: number[] = [];
    const ys: number[] = [];
    for (const [x, y] of [
      [box.x, box.y],
      [box.x + box.w, box.y],
      [box.x, box.y + box.h],
      [box.x + box.w, box.y + box.h],
    ])
      for (const z of [0, 2]) {
        const p = project(cam, x, y, z);
        xs.push(p.x);
        ys.push(p.y);
      }
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const y0 = Math.min(...ys);
    const y1 = Math.max(...ys);
    const z = Math.min(3, (W * 0.92) / (x1 - x0), (H * 0.86) / (y1 - y0));
    if (!(z > 1.08)) return;
    this.zoom = z;
    // El centro de la zona, en el centro de la pantalla.
    this.pan = { x: -z * ((x0 + x1) / 2 - W / 2), y: -z * ((y0 + y1) / 2 - H / 2) };
  }

  /** En 3D, gira la cámara alrededor del campo (por defecto, 90°). */
  orbit3D(step = -90) {
    if (!this.view3d) return;
    this.set3D(true, normAngle(this.view3d.yaw + step));
  }

  /**
   * Gira el campo `step` grados (el botón lo hace de 90 en 90; el motor admite
   * cualquier ángulo). En 3D da la vuelta la cámara; en plano, con `persist` se
   * guarda en la pizarra y si no, solo gira la vista.
   */
  rotateBy(step = -90, persist = this.editable) {
    if (this.view3d) return this.orbit3D(step);
    const a = normAngle(this.angle + step);
    if (persist) {
      this.viewAngle = null;
      this.mutate((d) => ({ ...d, pitch: { ...d.pitch, angle: a, orientation: angleOrientation(a) } }));
      this.fit();
    } else this.setViewAngle(a);
  }

  /** Ajustes del campo tal como se ven (con el giro solo de la vista). */
  private get camPitch(): PitchSettings {
    const a = this.viewAngle;
    return a !== null && a !== pitchAngle(this.doc.pitch) ? { ...this.doc.pitch, angle: a } : this.doc.pitch;
  }

  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
  get duration() {
    return totalDuration(this.doc.frames);
  }
  get state(): PlayState {
    return this.playing ? playStateAt(this.doc.frames, this.time) : frameState(this.frameIndex);
  }
  get selected(): BoardObject[] {
    return this.doc.objects.filter((o) => this.selection.includes(o.id));
  }

  /** Sustituye el documento (p. ej. al abrir otro). */
  setDoc(doc: BoardDoc, resetHistory = true) {
    this.pause();
    this.doc = doc;
    if (resetHistory) {
      this.past = [];
      this.future = [];
      this.zoom = 1;
      this.pan = { x: 0, y: 0 };
      this.viewAngle = null;
      this.frame3D();
    }
    this.frameIndex = Math.min(this.frameIndex, doc.frames.length - 1);
    if (resetHistory) this.frameIndex = 0;
    this.time = frameTime(doc.frames, this.frameIndex);
    this.selection = this.selection.filter((id) => doc.objects.some((o) => o.id === id));
    this.canvas.setAttribute('aria-label', t('Pizarra: {name}', { name: doc.name }));
    this.invalidate();
    this.emit();
  }

  setEditable(v: boolean) {
    this.editable = v;
    // Se edita siempre en plano (2D).
    if (v && this.view3d) {
      this.view3d = null;
      this.zoom = 1;
      this.pan = { x: 0, y: 0 };
    }
    if (!v) {
      this.selection = [];
      this.tool = 'select';
    }
    this.updateTouchAction();
    this.invalidate();
    this.emit();
  }

  setTool(t: Tool) {
    this.tool = t;
    if (t !== 'select') this.selection = [];
    this.updateCursor();
    this.invalidate();
    this.emit();
  }

  setStyle(patch: Partial<DrawStyle>) {
    this.style = { ...this.style, ...patch };
    this.emit();
  }

  select(ids: string[]) {
    this.selection = expandGroups(this.doc, ids);
    this.invalidate();
    this.emit();
  }

  /** Aplica un cambio confirmado (entra en el historial). */
  mutate(fn: (d: BoardDoc) => BoardDoc) {
    const before = this.doc;
    const next = fn(before);
    if (next === before) return;
    this.pushHistory(before);
    this.doc = next;
    this.afterChange();
  }

  private pushHistory(before: BoardDoc) {
    this.past.push(before);
    if (this.past.length > MAX_HISTORY) this.past.shift();
    this.future = [];
  }

  private afterChange() {
    this.frameIndex = Math.min(this.frameIndex, this.doc.frames.length - 1);
    this.selection = this.selection.filter((id) => this.doc.objects.some((o) => o.id === id));
    this.opts.onCommit?.(this.doc);
    this.invalidate();
    this.emit();
  }

  undo() {
    const prev = this.past.pop();
    if (!prev) return;
    this.future.push(this.doc);
    this.doc = prev;
    this.afterChange();
  }

  redo() {
    const next = this.future.pop();
    if (!next) return;
    this.past.push(this.doc);
    this.doc = next;
    this.afterChange();
  }

  // ------------------------------------------------------------------ acciones

  deleteSelection() {
    if (!this.selection.length) return;
    const ids = this.selection;
    this.selection = [];
    this.mutate((d) => deleteObjects(d, ids));
  }

  duplicateSelection() {
    if (!this.selection.length) return;
    const menu = this.menuOpen;
    const r = duplicateObjects(this.doc, this.selection, { x: 2, y: 2 });
    this.mutate(() => r.doc);
    this.select(r.ids);
    if (menu) this.openMenu();
  }

  copy() {
    clipboard = structuredClone(this.selected);
  }

  paste() {
    if (!clipboard.length) return;
    const { objects, newIds } = cloneObjects(clipboard, { x: 2, y: 2 });
    clipboard = structuredClone(objects);
    this.mutate((d) => addObjects(d, objects));
    this.select(newIds);
  }

  updateSelected(fn: (o: BoardObject) => BoardObject) {
    if (!this.selection.length) return;
    this.mutate((d) => updateObjects(d, this.selection, fn));
  }

  update<T extends BoardObject>(id: string, patch: Partial<T>) {
    this.mutate((d) => updateObject<T>(d, id, patch));
  }

  nudge(dx: number, dy: number) {
    const ids = this.selection;
    if (!ids.length) return;
    this.mutate((d) => moveFrom(d, ids, { x: dx, y: dy }, this.frameIndex));
  }

  addFrame() {
    const r = insertFrame(this.doc, this.frameIndex);
    this.mutate(() => r.doc);
    this.setFrame(r.index);
  }

  /**
   * Pasa una pizarra estática a «con movimiento»: las flechas que ya había se
   * convierten en movimiento y, si no hay ninguna, se añade el momento 2. Se
   * queda en el momento 1, listo para dibujar flechas. Devuelve cuántas
   * flechas se han convertido.
   */
  makeAnimated(): number {
    if (this.doc.frames.length > 1) return 0;
    const res = animateArrows(this.doc, this.shownTokenRadius());
    const next = res.doc.frames.length > 1 ? res.doc : insertFrame(res.doc, 0).doc;
    this.mutate(() => next);
    this.setFrame(0);
    return res.count;
  }

  /** Cambia el tipo de una flecha (y, si es de movimiento, lo que mueve). */
  setLineKind(id: string, kind: LineKind, style: Partial<LineObj>) {
    this.mutate((d) => reapplyAction(updateObject<LineObj>(d, id, { ...style, kind }), id, this.shownTokenRadius()));
  }

  /** Deja una sola imagen (la del momento actual) y quita la animación. */
  makeStatic() {
    if (this.doc.frames.length <= 1) return;
    const index = this.frameIndex;
    this.mutate((d) => keepOnlyFrame(d, index));
    this.setFrame(0);
  }

  deleteFrame(index = this.frameIndex) {
    if (this.doc.frames.length <= 1) return;
    this.mutate((d) => removeFrame(d, index));
    this.setFrame(Math.max(0, index - 1));
  }

  // ------------------------------------------------------------------ animación

  setFrame(i: number) {
    this.pause();
    this.frameIndex = Math.max(0, Math.min(i, this.doc.frames.length - 1));
    this.time = frameTime(this.doc.frames, this.frameIndex);
    this.invalidate();
    this.emit();
  }

  play() {
    if (this.doc.frames.length < 2) return;
    if (this.time >= this.duration - 0.001) this.time = 0;
    this.playing = true;
    this.selection = [];
    this.playStart = performance.now();
    this.playFrom = this.time;
    this.tick();
    this.emit();
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    const st = playStateAt(this.doc.frames, this.time);
    this.frameIndex = st.alpha > 0.5 ? st.to : st.from;
    this.invalidate();
    this.emit();
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  restart() {
    this.pause();
    this.setFrame(0);
  }

  step(delta: number) {
    this.setFrame(this.frameIndex + delta);
  }

  setSpeed(s: number) {
    if (this.playing) {
      this.playFrom = this.time;
      this.playStart = performance.now();
    }
    this.speed = s;
    this.emit();
  }

  private tick = () => {
    if (!this.playing) return;
    const total = this.duration;
    this.time = this.playFrom + ((performance.now() - this.playStart) / 1000) * this.speed;
    if (this.time >= total) {
      if (this.loop) {
        this.time = 0;
        this.playFrom = 0;
        this.playStart = performance.now();
      } else {
        this.time = total;
        this.playing = false;
        this.frameIndex = this.doc.frames.length - 1;
        this.emit();
      }
    }
    // Momento "actual" para la interfaz.
    const tl = timeline(this.doc.frames);
    let idx = 0;
    for (let i = 0; i < tl.length; i++) if (this.time >= tl[i].start) idx = i;
    if (idx !== this.frameIndex) {
      this.frameIndex = idx;
      this.emit();
    }
    this.draw();
    if (this.playing) this.raf = requestAnimationFrame(this.tick);
  };

  // ------------------------------------------------------------------ cámara

  /**
   * Amplía (f > 1) o aleja alrededor de un punto de la pantalla. Con
   * `animate`, el cambio es una transición corta y suave (botones, doble toque).
   */
  zoomBy(f: number, focus?: Pt, animate = false) {
    const nz = clampZoom(this.zoom * f);
    const c = focus ?? { x: this.width / 2, y: this.height / 2 };
    if (animate) return this.animateView(nz, null, c);
    cancelAnimationFrame(this.zoomAnim);
    this.pan = this.clampPan(nz, zoomAround(this.camPitch, this.width, this.height, this.zoom, this.pan, nz, c, this.view3d));
    this.zoom = nz;
    this.invalidate();
    this.emit();
  }

  /** Vuelve a ver todo (con una transición suave si se pide). */
  fit(animate = false) {
    if (animate) return this.animateView(1, { x: 0, y: 0 });
    cancelAnimationFrame(this.zoomAnim);
    this.zoom = 1;
    this.pan = { x: 0, y: 0 };
    this.invalidate();
    this.emit();
  }

  /**
   * Transición de la cámara hasta un zoom y un desplazamiento (o, con `focus`,
   * manteniendo quieto ese punto de la pantalla). ~240 ms con frenada suave.
   */
  private animateView(z: number, pan: Pt | null, focus?: Pt) {
    cancelAnimationFrame(this.zoomAnim);
    const z0 = this.zoom;
    const p0 = { ...this.pan };
    const target = pan ?? this.clampPan(z, zoomAround(this.camPitch, this.width, this.height, z0, p0, z, focus!, this.view3d));
    const t0 = performance.now();
    const ms = 240;
    const step = (now: number) => {
      const u = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - u, 3);
      const zi = z0 * Math.pow(z / z0, e);
      if (focus && !pan) {
        // El punto bajo el dedo (o el centro) no se mueve durante la transición.
        const base = zoomAround(this.camPitch, this.width, this.height, z0, p0, zi, focus, this.view3d);
        const end = zoomAround(this.camPitch, this.width, this.height, z0, p0, z, focus, this.view3d);
        this.pan = { x: base.x + (target.x - end.x) * e, y: base.y + (target.y - end.y) * e };
      } else this.pan = { x: p0.x + (target.x - p0.x) * e, y: p0.y + (target.y - p0.y) * e };
      this.zoom = zi;
      if (u < 1) {
        this.markGesture(80);
        if (!this.playing) this.draw();
        this.zoomAnim = requestAnimationFrame(step);
      } else {
        this.zoom = z;
        this.pan = target;
        this.gestureUntil = 0;
        this.invalidate();
        this.emit();
      }
    };
    this.zoomAnim = requestAnimationFrame(step);
  }

  /**
   * Mientras dura un gesto de zoom la vista 3D se dibuja en modo rápido
   * (reutiliza lo ya pintado); al parar ~150 ms se repinta nítida.
   */
  private markGesture(ms = 150) {
    this.gestureUntil = performance.now() + ms;
    window.clearTimeout(this.sharpTimer);
    this.sharpTimer = window.setTimeout(() => this.invalidate(), ms + 30);
  }

  /** El campo nunca se pierde de vista: su centro visible queda dentro de lo que se ve. */
  private clampPan(z: number, pan: Pt): Pt {
    if (z <= 1) return z === 1 ? { x: 0, y: 0 } : pan;
    // A zoom z, el contenido ocupa z veces la pantalla: no se deja un hueco
    // mayor que media pantalla por ningún lado.
    const mx = (this.width * (z - 1)) / 2 + this.width * 0.35;
    const my = (this.height * (z - 1)) / 2 + this.height * 0.35;
    return { x: Math.max(-mx, Math.min(mx, pan.x)), y: Math.max(-my, Math.min(my, pan.y)) };
  }

  /** Doble toque en modo ver: acerca ahí; si ya está cerca, vuelve a ver todo. */
  private toggleZoomAt(sp: Pt) {
    if (this.zoom > 1.4) this.fit(true);
    else this.zoomBy(2.2 / this.zoom, sp, true);
  }

  /** Hay un gesto u operación en curso (arrastre, dibujo, pellizco…). */
  get busy(): boolean {
    return this.op !== null;
  }

  /** Una ficha se está dejando pulsada (su menú ya se ve, aún sin soltar). */
  get holding(): boolean {
    const op = this.op;
    return !!op && (op.k === 'move' || op.k === 'handle') && !!op.held && !op.moved;
  }

  /** Punto del mundo bajo unas coordenadas de pantalla, o null si caen fuera de la pizarra. */
  clientToWorld(clientX: number, clientY: number): Pt | null {
    const r = this.canvas.getBoundingClientRect();
    const x = clientX - r.left;
    const y = clientY - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) return null;
    return this.world({ x, y });
  }

  /** Rectángulo en pantalla (px CSS, relativo a la pizarra) que ocupa la selección. */
  selectionRect(): ScreenRect | null {
    if (!this.selection.length) return null;
    this.ensureScene();
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const id of this.selection) {
      const it = this.scene.find((s) => s.id === id);
      if (!it) continue;
      const b = this.itemScreenBox(it);
      if (!b) continue;
      x0 = Math.min(x0, b.x);
      y0 = Math.min(y0, b.y);
      x1 = Math.max(x1, b.x + b.w);
      y1 = Math.max(y1, b.y + b.h);
    }
    if (!isFinite(x0)) return null;
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  /** Recuadro en pantalla de un elemento (en 3D, con su altura). */
  private itemScreenBox(it: SceneItem): ScreenRect | null {
    const b = orientedBounds(it, this.cam.rot);
    if (!b) return null;
    const corners = [
      [b.x, b.y],
      [b.x + b.w, b.y],
      [b.x, b.y + b.h],
      [b.x + b.w, b.y + b.h],
    ];
    const zs = this.cam.p3 ? [0, itemHeight3D(it)] : [0];
    const pts = corners.flatMap(([x, y]) => zs.map((z) => project(this.cam, x, y, z)));
    const x0 = Math.min(...pts.map((p) => p.x));
    const y0 = Math.min(...pts.map((p) => p.y));
    return { x: x0, y: y0, w: Math.max(...pts.map((p) => p.x)) - x0, h: Math.max(...pts.map((p) => p.y)) - y0 };
  }

  /** En 3D, lo que queda dentro del recuadro dibujado en pantalla. */
  private itemsInScreenRect(r: Rect): string[] {
    const inside = (x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    const out: string[] = [];
    for (const it of this.scene) {
      if (it.type === 'pitch' || it.type === 'fx') continue;
      if (it.anchor && it.type !== 'zone') {
        const p = toScreen(this.cam, it.anchor);
        if (inside(p.x, p.y)) out.push(it.id);
        continue;
      }
      const b = this.itemScreenBox(it);
      if (b && inside(b.x, b.y) && inside(b.x + b.w, b.y + b.h)) out.push(it.id);
    }
    return out;
  }

  /** Centro de la parte visible del campo. */
  visibleCenter(): Pt {
    const c = this.world({ x: this.width / 2, y: this.height / 2 });
    const r = viewRect(this.doc.pitch);
    return { x: Math.min(r.x + r.w - 2, Math.max(r.x + 2, c.x)), y: Math.min(r.y + r.h - 2, Math.max(r.y + 2, c.y)) };
  }

  /**
   * Añade un objeto de la paleta en un punto o, sin punto, en un sitio
   * coherente de la parte visible del campo (sin taparse con otro), y lo deja
   * seleccionado. Devuelve su id.
   */
  addAt(kind: PlaceKind, at?: Pt): string {
    this.pause();
    const area = at ? null : this.playArea();
    let p = this.snap(at ?? this.smartSpot(kind, area!));
    let obj: BoardObject;
    if (kind === 'ball') obj = makeBall(p);
    else if (kind === 'text') obj = makeText(p);
    else if (kind.startsWith('player:')) obj = makePlayer(this.doc, p, kind.slice(7) as TeamSide);
    else if (kind.startsWith('gk:')) obj = makePlayer(this.doc, p, kind.slice(3) as TeamSide, true);
    else if (kind.startsWith('eq:')) {
      const eq = makeEquipment(kind.slice(3) as EquipmentKind, p);
      // Las porterías miran hacia dentro de la zona de juego.
      if (area && (eq.kind === 'goal' || eq.kind === 'minigoal')) eq.rotation = p.x < area.x + area.w / 2 ? 180 : 0;
      obj = eq;
    } else {
      const u = viewUnit(this.doc.pitch);
      const half = { x: 9 * u, y: 6.5 * u };
      p = at ?? this.visibleCenter();
      obj = makeZone(kind === 'zone:rect' ? 'rect' : 'ellipse', { x: p.x - half.x, y: p.y - half.y }, { x: p.x + half.x, y: p.y + half.y }, this.style.color);
    }
    if (this.frameIndex > 0) obj = { ...obj, frames: this.doc.frames.slice(this.frameIndex).map((f) => f.id) };
    const o = obj;
    this.mutate((d) => addObjects(d, [o]));
    this.tool = 'select';
    this.select([o.id]);
    if (o.type === 'text') this.opts.onEditRequest?.(o.id);
    return o.id;
  }

  /** Parte del campo (o del espacio libre) que se ve ahora en pantalla. */
  private playArea(): Rect {
    this.ensureScene();
    const pitch = this.doc.pitch;
    const field: Rect = pitch.view === 'free' ? { x: 0, y: 0, w: pitch.freeSize.w, h: pitch.freeSize.h } : { x: 0, y: 0, w: PITCH_L, h: PITCH_W };
    const cut = (a: Rect, b: Rect): Rect | null => {
      const x = Math.max(a.x, b.x);
      const y = Math.max(a.y, b.y);
      const w = Math.min(a.x + a.w, b.x + b.w) - x;
      const h = Math.min(a.y + a.h, b.y + b.h) - y;
      return w > 2 && h > 2 ? { x, y, w, h } : null;
    };
    const shown = cut(viewRect(pitch), field) ?? field;
    const cs = [this.world({ x: 0, y: 0 }), this.world({ x: this.width, y: 0 }), this.world({ x: 0, y: this.height }), this.world({ x: this.width, y: this.height })];
    const xs = cs.map((c) => c.x);
    const ys = cs.map((c) => c.y);
    const onScreen = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    return cut(shown, onScreen) ?? shown;
  }

  /** Sitio coherente para un objeto nuevo (ver `placeSlots`). */
  private smartSpot(kind: PlaceKind, area: Rect): Pt {
    const r = this.shownTokenRadius() * 2.3;
    const slots = placeSlots(kind).map(([u, v]) => ({ x: area.x + area.w * u, y: area.y + area.h * v }));
    // Portero y portería pueden estar juntos: no se estorban al buscar sitio.
    const isGoal = (o: BoardObject) => o.type === 'equipment' && (o.kind === 'goal' || o.kind === 'minigoal');
    const isKeeper = (o: BoardObject) => o.type === 'player' && !!o.goalkeeper;
    const ignore = kind.startsWith('gk:') ? isGoal : kind === 'eq:goal' || kind === 'eq:minigoal' ? isKeeper : undefined;
    const m = this.tokenPx();
    const rs = this.reserved();
    const hidden = (p: Pt) => {
      const sp = toScreen(this.cam, p);
      // Con el campo girado (45°…) el rectángulo visible no es el de la pantalla.
      if (sp.x < 0 || sp.y < 0 || sp.x > this.width || sp.y > this.height) return true;
      return rs.some((b) => sp.x > b.x - m && sp.x < b.x + b.w + m && sp.y > b.y - m && sp.y < b.y + b.h + m);
    };
    for (const p of slots) if (!this.taken(p, r, ignore) && !hidden(p)) return p;
    return this.freeSpot(slots.find((p) => !hidden(p)) ?? this.visibleCenter());
  }

  private taken(p: Pt, r: number, ignore?: (o: BoardObject) => boolean): boolean {
    const st = this.state;
    return this.doc.objects.some((o) => {
      if (!isPlaced(o) || ignore?.(o)) return false;
      const at = this.placedPos(o, st);
      return Math.hypot(at.x - p.x, at.y - p.y) < r;
    });
  }

  /** Busca un hueco libre cerca de un punto para no apilar objetos nuevos. */
  private freeSpot(c: Pt): Pt {
    const r = this.shownTokenRadius() * 2.3;
    const taken = (p: Pt) => this.taken(p, r);
    if (!taken(c)) return c;
    for (let ring = 1; ring < 6; ring++) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const p = { x: c.x + Math.cos(a) * r * ring, y: c.y + Math.sin(a) * r * ring };
        if (!taken(p)) return p;
      }
    }
    return c;
  }

  private updateTouchAction() {
    // Un dedo nunca desplaza la pizarra. En modo ver, si se pide, el dedo
    // desplaza la página que la contiene (scroll vertical normal).
    this.canvas.style.touchAction = !this.editable && this.opts.touchScroll ? 'pan-y' : 'none';
  }

  private resize() {
    const r = this.container.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    const changed = Math.abs(w - this.width) > 1 || Math.abs(h - this.height) > 1;
    this.width = w;
    this.height = h;
    // En 3D, con otro tamaño, la cámara vuelve a encuadrar la acción.
    if (changed && this.view3d && !this.op) {
      this.zoom = 1;
      this.pan = { x: 0, y: 0 };
      this.frame3D();
    }
    this.dpr = Math.min(3, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.draw();
  }

  invalidate() {
    if (this.playing) return;
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => this.draw());
  }

  // ------------------------------------------------------------------ dibujo

  private draftObject(): BoardObject | null {
    const op = this.op;
    if (!op) return null;
    if (op.k === 'line') return makeLine(op.kind, op.from, this.anchorAt(op.cur, op.from.objectId));
    if (op.k === 'zone') return makeZone(op.shape, op.start, op.cur, this.style.color);
    if (op.k === 'draw' && op.pts.length >= 4) {
      // Mientras se dibuja ya se ve suavizado (sin el temblor del dedo).
      const f = makeFreehand(smoothStroke(op.pts, 2 / this.cam.s), this.style.color, this.style.width, this.style.dash);
      f.arrowEnd = this.style.arrow;
      return f;
    }
    return null;
  }

  private sceneKey: unknown[] = [];

  /**
   * Garantiza que la escena (y la cámara) corresponden al estado actual, sin
   * esperar al siguiente fotograma: lo necesitan las consultas de posición.
   */
  private ensureScene() {
    const key = [this.doc, this.frameIndex, this.time, this.playing, this.zoom, this.pan.x, this.pan.y, this.width, this.height, this.editable, this.op, this.viewAngle, this.view3d];
    if (key.length === this.sceneKey.length && key.every((k, i) => k === this.sceneKey[i])) return;
    this.buildScene();
  }

  private buildScene() {
    this.cam = fitCamera(this.camPitch, this.width, this.height, this.zoom, this.pan, this.view3d);
    const draft = this.draftObject();
    let doc = draft ? { ...this.doc, objects: [...this.doc.objects, draft] } : this.doc;
    // En pantallas pequeñas las fichas no bajan de un tamaño legible y fácil
    // de tocar (solo en pantalla: la exportación usa el tamaño real).
    // El tamaño elegido (fichas más pequeñas o más grandes) se aplica sobre ese mínimo.
    const r1 = tokenRadius({ ...doc.pitch, tokenScale: 1 });
    const shown = this.radiusOnScreen(doc.pitch);
    if (r1 > 0 && Math.abs(shown / r1 - (doc.pitch.tokenScale || 1)) > 1e-6) doc = { ...doc, pitch: { ...doc.pitch, tokenScale: shown / r1 } };
    // En 3D, además, fichas más grandes y flechas más gruesas.
    if (this.view3d) doc = docFor3D(doc);
    this.scene = buildScene(doc, {
      state: this.state,
      grid: this.editable && this.doc.pitch.grid,
      trails: this.trails,
      ghosts: this.editable && this.ghosts && !this.playing,
    });
    this.sceneKey = [this.doc, this.frameIndex, this.time, this.playing, this.zoom, this.pan.x, this.pan.y, this.width, this.height, this.editable, this.op, this.viewAngle, this.view3d];
  }

  draw() {
    this.buildScene();
    if (this.cam.p3) drawScene3D(this.ctx, this.scene, this.cam, this.width, this.height, this.dpr, performance.now() < this.gestureUntil);
    else drawScene(this.ctx, this.scene, this.cam, this.width, this.height, this.dpr);
    if (this.editable && !this.playing) this.drawOverlay();
  }

  private drawOverlay() {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const accent = '#ffd23f';
    for (const id of this.selection) {
      const it = this.scene.find((s) => s.id === id);
      const o = getObj(this.doc, id);
      if (!it || !o) continue;
      const b = this.itemScreenBox(it);
      if (!b) continue;
      const x = b.x - 4;
      const y = b.y - 4;
      const w = b.w + 8;
      const h = b.h + 8;
      // Marco redondeado con un halo oscuro: se ve sobre el césped y sobre cualquier color.
      const rr = Math.min(12, w / 2, h / 2);
      ctx.setLineDash(o.locked ? [5, 4] : []);
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, rr);
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(6,12,8,0.35)';
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = o.locked ? '#94a3b8' : accent;
      ctx.stroke();
      if (o.locked) {
        ctx.setLineDash([]);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.fillText(t('bloqueado'), x, y - 4);
      }
    }
    ctx.setLineDash([]);
    for (const h of this.handles()) {
      const p = toScreen(this.cam, h.at);
      ctx.beginPath();
      if (h.kind === 'mid') ctx.rect(p.x - 6, p.y - 6, 12, 12);
      else ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = accent;
      ctx.stroke();
    }
    if (this.op?.k === 'marquee') {
      const r = normRect(toScreen(this.cam, this.op.start), toScreen(this.cam, this.op.cur));
      ctx.fillStyle = 'rgba(255,210,63,0.12)';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
    }
    ctx.restore();
  }

  private handles(): Handle[] {
    if (this.selection.length !== 1 || this.tool !== 'select') return [];
    const o = getObj(this.doc, this.selection[0]);
    if (!o || o.locked) return [];
    if (o.type === 'line') {
      const st = this.state;
      const from = this.resolve(o.from, st);
      const to = this.resolve(o.to, st);
      const mid = o.control
        ? { x: 0.25 * from.x + 0.5 * o.control.x + 0.25 * to.x, y: 0.25 * from.y + 0.5 * o.control.y + 0.25 * to.y }
        : { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
      return [
        { id: o.id, kind: 'from', at: from },
        { id: o.id, kind: 'to', at: to },
        { id: o.id, kind: 'mid', at: mid },
      ];
    }
    if (o.type === 'zone') {
      return [
        { id: o.id, kind: 'nw', at: { x: o.x, y: o.y } },
        { id: o.id, kind: 'ne', at: { x: o.x + o.w, y: o.y } },
        { id: o.id, kind: 'sw', at: { x: o.x, y: o.y + o.h } },
        { id: o.id, kind: 'se', at: { x: o.x + o.w, y: o.y + o.h } },
      ];
    }
    return [];
  }

  private resolve(a: Anchor, st: PlayState): Pt {
    if (a.objectId) {
      const o = getObj(this.doc, a.objectId);
      if (o && isPlaced(o)) {
        const p = this.placedPos(o, st);
        return p;
      }
    }
    return { x: a.x, y: a.y };
  }

  private placedPos(o: PlacedObject, st: PlayState): Pt {
    const it = this.scene.find((s) => s.id === o.id);
    if (it?.anchor) return it.anchor;
    void st;
    return { x: o.x, y: o.y };
  }

  // ------------------------------------------------------------------ entrada

  private local(e: PointerEvent | WheelEvent): Pt {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private world(sp: Pt): Pt {
    return toWorld(this.cam, sp);
  }

  private tol(e: PointerEvent): number {
    return (e.pointerType === 'touch' ? 16 : 7) / this.cam.s;
  }

  private snap(p: Pt): Pt {
    return this.doc.pitch.snap ? snapPt(p, this.doc.pitch.gridStep || 1) : p;
  }

  private hitObject(p: Pt, e: PointerEvent, filter?: (it: SceneItem) => boolean): string | null {
    if (this.cam.p3) {
      // En 3D las fichas sobresalen del suelo: primero se mira a media altura.
      const h = this.shownTokenRadius() * 0.25;
      const up = toWorld(this.cam, toScreen(this.cam, p), h);
      const tall = hitTest(this.scene, up, this.tol(e), 0, (it) => (it.type === 'player' || it.type === 'ball' || it.type === 'equipment') && (!filter || filter(it)));
      if (tall) return tall;
    }
    return hitTest(this.scene, p, this.tol(e), this.cam.rot, filter);
  }

  private anchorAt(p: Pt, exclude?: string): Anchor {
    const id = hitTest(this.scene, p, 0.6, this.cam.rot, (it) => it.id !== exclude && (it.type === 'player' || it.type === 'ball' || it.type === 'equipment'));
    if (id) {
      const it = this.scene.find((s) => s.id === id)!;
      return { x: it.anchor!.x, y: it.anchor!.y, objectId: id };
    }
    return { x: p.x, y: p.y };
  }

  private hitHandle(sp: Pt, e: PointerEvent): Handle | null {
    const r = e.pointerType === 'touch' ? 22 : 12;
    for (const h of this.handles()) {
      const p = toScreen(this.cam, h.at);
      if (Math.hypot(p.x - sp.x, p.y - sp.y) <= r) return h;
    }
    return null;
  }

  private onDown = (e: PointerEvent) => {
    this.canvas.focus({ preventScroll: true });
    const sp = this.local(e);
    if (this.pointers.size === 0) this.selBefore = this.selection;
    this.pointers.set(e.pointerId, sp);
    this.canvas.setPointerCapture(e.pointerId);

    // Segundo dedo: desplazar y ampliar (cancela lo que hiciera el primero).
    if (this.pointers.size === 2) {
      window.clearTimeout(this.holdTimer);
      if (this.opBase) this.doc = this.opBase;
      this.selection = this.selBefore;
      const [a, b] = [...this.pointers.values()];
      cancelAnimationFrame(this.zoomAnim);
      this.viewTap = null;
      this.op = { k: 'pinch', d0: Math.max(10, dist(a, b)), mid0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, zoom0: this.zoom, pan0: { ...this.pan } };
      this.opBase = null;
      this.invalidate();
      return;
    }
    if (this.pointers.size > 2) return;

    const wp = this.world(sp);
    // Un dedo nunca mueve el campo: se desplaza y amplía con dos dedos. Con
    // ratón: botón central o derecho, o arrastrar en modo ver si hay zoom.
    const mouse = e.pointerType === 'mouse';
    // Clic derecho sobre una ficha: su menú (como dejarla pulsada).
    if (mouse && e.button === 2 && this.editable && !this.playing && this.tool === 'select') {
      const id = this.hitObject(wp, e);
      if (id) {
        if (!this.selection.includes(id)) this.selection = expandGroups(this.doc, [id]);
        this.openMenu();
        this.opts.onObjectTap?.(id, true);
        return;
      }
    }
    const panGesture =
      (mouse && (e.button === 1 || e.button === 2)) ||
      this.tool === 'pan' ||
      (mouse && (!this.editable || this.playing) && this.zoom > 1.01);
    if (panGesture) {
      this.op = { k: 'pan', startScreen: sp, startPan: { ...this.pan }, moved: false, tapId: undefined };
      return;
    }
    if (!this.editable) {
      if (this.pointers.size === 1) this.viewTap = { sp, t: performance.now() };
      return;
    }
    if (this.playing) return;

    const t = this.tool;
    this.opBase = this.doc;
    if (t === 'select') {
      const h = this.hitHandle(sp, e);
      if (h) {
        const op: Op = { k: 'handle', base: this.doc, h, startScreen: sp, moved: false };
        this.op = op;
        this.startHold(op, h.id);
        return;
      }
      const id = this.hitObject(wp, e);
      if (id) {
        let sel = this.selection;
        if (e.shiftKey || e.metaKey || e.ctrlKey) {
          sel = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id];
        } else if (!sel.includes(id)) sel = [id];
        this.selection = expandGroups(this.doc, sel);
        const movable = this.selection.filter((x) => !getObj(this.doc, x)?.locked);
        const o = getObj(this.doc, id);
        const primaryStart = o && isPlaced(o) ? this.scene.find((s) => s.id === id)?.anchor : undefined;
        // Pulsar y arrastrar mueve; un toque selecciona y dejarlo pulsado abre su menú.
        const op: Op = { k: 'move', base: this.doc, start: wp, ids: movable, primaryStart, moved: false, tap: id, startScreen: sp };
        this.op = op;
        this.startHold(op, id);
        this.emit();
        this.invalidate();
        return;
      }
      // Arrastrar sobre el campo vacío selecciona por área; un toque deselecciona.
      this.op = { k: 'marquee', start: wp, cur: wp, baseSel: e.shiftKey ? this.selection : [] };
      if (!e.shiftKey) this.selection = [];
      this.emit();
      return;
    }
    if (t === 'erase') {
      this.op = { k: 'erase', base: this.doc };
      this.eraseAt(wp, e);
      return;
    }
    if (t === 'draw') {
      this.op = { k: 'draw', pts: [wp.x, wp.y] };
      return;
    }
    if (t.startsWith('line:')) {
      this.op = { k: 'line', kind: t.slice(5) as LineKind, from: this.anchorAt(wp), cur: wp };
      return;
    }
    if (t === 'zone:rect' || t === 'zone:ellipse') {
      const p = this.snap(wp);
      this.op = { k: 'zone', shape: t === 'zone:rect' ? 'rect' : 'ellipse', start: p, cur: p };
      return;
    }
    // Herramientas de colocación: se pone donde se toca y, sin soltar, se
    // puede ajustar arrastrando.
    const at = this.snap(wp);
    let obj: BoardObject | null = null;
    if (t === 'ball') obj = makeBall(at);
    else if (t === 'text') obj = makeText(at);
    else if (t.startsWith('player:')) obj = makePlayer(this.doc, at, t.slice(7) as TeamSide);
    else if (t.startsWith('gk:')) obj = makePlayer(this.doc, at, t.slice(3) as TeamSide, true);
    else if (t.startsWith('eq:')) obj = makeEquipment(t.slice(3) as EquipmentKind, at);
    if (obj) {
      if (this.frameIndex > 0) obj = { ...obj, frames: this.doc.frames.slice(this.frameIndex).map((f) => f.id) };
      const o = obj;
      this.opBase = null;
      this.mutate((d) => addObjects(d, [o]));
      this.selection = [o.id];
      if (!this.opts.stickyTools) {
        this.tool = 'select';
        this.updateCursor();
      }
      if (o.type === 'text') this.opts.onEditRequest?.(o.id);
      else {
        this.opBase = this.doc;
        this.op = { k: 'move', base: this.doc, start: wp, ids: [o.id], primaryStart: at, moved: false, fresh: true, startScreen: sp };
      }
      this.emit();
      this.invalidate();
    }
  };

  private onMove = (e: PointerEvent) => {
    const sp = this.local(e);
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, sp);
    const op = this.op;
    if (!op) {
      if (e.pointerType === 'mouse' && this.editable && this.tool === 'select') {
        const id = this.hitHandle(sp, e) ? 'h' : this.hitObject(this.world(sp), e);
        this.canvas.style.cursor = id ? 'move' : 'default';
      }
      return;
    }
    if (op.k === 'pinch') {
      if (this.pointers.size < 2) return;
      const [a, b] = [...this.pointers.values()];
      const d = dist(a, b);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      // Más allá de los límites cuesta más (como al estirar una goma).
      const raw = (op.zoom0 * d) / op.d0;
      const nz = raw < ZOOM_MIN ? ZOOM_MIN * Math.pow(raw / ZOOM_MIN, 0.35) : raw > ZOOM_MAX ? ZOOM_MAX * Math.pow(raw / ZOOM_MAX, 0.35) : raw;
      const base = zoomAround(this.camPitch, this.width, this.height, op.zoom0, op.pan0, nz, op.mid0, this.view3d);
      this.zoom = nz;
      this.pan = { x: base.x + (mid.x - op.mid0.x), y: base.y + (mid.y - op.mid0.y) };
      this.markGesture();
      this.invalidate();
      return;
    }
    if (op.k === 'pan') {
      const dx = sp.x - op.startScreen.x;
      const dy = sp.y - op.startScreen.y;
      if (Math.hypot(dx, dy) > 4) op.moved = true;
      if (op.moved) {
        this.pan = { x: op.startPan.x + dx, y: op.startPan.y + dy };
        this.invalidate();
      }
      return;
    }
    const wp = this.world(sp);
    switch (op.k) {
      case 'move': {
        let d = { x: wp.x - op.start.x, y: wp.y - op.start.y };
        if (!op.moved && dist(sp, op.startScreen) < (e.pointerType === 'mouse' ? SLOP.mouse : SLOP.touch)) return;
        if (!op.moved) this.beginDrag(op.held);
        op.moved = true;
        if (op.primaryStart && this.doc.pitch.snap) {
          const target = this.snap({ x: op.primaryStart.x + d.x, y: op.primaryStart.y + d.y });
          d = { x: target.x - op.primaryStart.x, y: target.y - op.primaryStart.y };
        }
        this.doc = moveFrom(op.base, op.ids, d, this.frameIndex);
        break;
      }
      case 'marquee': {
        op.cur = wp;
        const ids = this.cam.p3 ? this.itemsInScreenRect(normRect(toScreen(this.cam, op.start), toScreen(this.cam, op.cur))) : itemsInRect(this.scene, normRect(op.start, op.cur), this.cam.rot);
        this.selection = expandGroups(this.doc, [...new Set([...op.baseSel, ...ids])]);
        this.emit();
        break;
      }
      case 'line':
        op.cur = wp;
        break;
      case 'zone':
        op.cur = this.snap(wp);
        break;
      case 'draw': {
        const n = op.pts.length;
        if (Math.hypot(wp.x - op.pts[n - 2], wp.y - op.pts[n - 1]) * this.cam.s >= 1.5) op.pts.push(wp.x, wp.y);
        break;
      }
      case 'handle':
        // Un toque sobre un tirador (sin arrastrar) no cambia nada: cuenta como toque.
        if (!op.moved && dist(sp, op.startScreen) < (e.pointerType === 'mouse' ? SLOP.mouse : SLOP.touch)) return;
        if (!op.moved) this.beginDrag(op.held);
        op.moved = true;
        this.doc = this.applyHandle(op.base, op.h, wp);
        break;
      case 'erase':
        this.eraseAt(wp, e, true);
        break;
    }
    this.invalidate();
  };

  private applyHandle(base: BoardDoc, h: Handle, wp: Pt): BoardDoc {
    const o = getObj(base, h.id);
    if (!o) return base;
    if (o.type === 'line') {
      if (h.kind === 'mid') {
        const st = this.state;
        const a = this.resolve(o.from, st);
        const b = this.resolve(o.to, st);
        // El punto medio de la curva pasa por el puntero.
        return updateObject<LineObj>(base, o.id, { control: { x: 2 * wp.x - (a.x + b.x) / 2, y: 2 * wp.y - (a.y + b.y) / 2 } });
      }
      const other = h.kind === 'from' ? o.to.objectId : o.from.objectId;
      const anchor = this.anchorAt(wp, other);
      return updateObject<LineObj>(base, o.id, h.kind === 'from' ? { from: anchor } : { to: anchor });
    }
    if (o.type === 'zone') {
      const p = this.snap(wp);
      const fixed = {
        nw: { x: o.x + o.w, y: o.y + o.h },
        ne: { x: o.x, y: o.y + o.h },
        sw: { x: o.x + o.w, y: o.y },
        se: { x: o.x, y: o.y },
      }[h.kind as 'nw' | 'ne' | 'sw' | 'se'];
      const r = normRect(fixed, p);
      return updateObject<ZoneObj>(base, o.id, { x: r.x, y: r.y, w: Math.max(0.5, r.w), h: Math.max(0.5, r.h) });
    }
    return base;
  }

  private eraseAt(wp: Pt, e: PointerEvent, dragging = false) {
    const id = this.hitObject(wp, e, dragging ? (it) => it.type === 'freehand' || it.type === 'line' : undefined);
    if (!id) return;
    const o = getObj(this.doc, id);
    if (!o || o.locked) return;
    this.doc = deleteObjects(this.doc, [id]);
    this.selection = this.selection.filter((x) => x !== id);
    this.invalidate();
  }

  private finishOp() {
    window.clearTimeout(this.holdTimer);
    const op = this.op;
    const base = this.opBase;
    this.op = null;
    this.opBase = null;
    if (!op) return;
    let committed: BoardDoc | null = null;
    let actionInfo: ActionInfo | null = null;
    switch (op.k) {
      case 'move':
        if (base && this.doc !== base) {
          // El balón de un pase sigue a quien lo recibe si este se mueve.
          if (this.doc.frames.length > 1) this.doc = syncPasses(this.doc, this.shownTokenRadius(), new Set(op.ids));
          committed = this.doc;
        }
        if (!op.moved && op.tap && !op.fresh && !op.held) this.tapObject(op.tap);
        break;
      case 'handle':
        if (base && this.doc !== base) {
          // Cambiar los extremos de una flecha de movimiento cambia su movimiento.
          this.doc = reapplyAction(this.doc, op.h.id, this.shownTokenRadius());
          committed = this.doc;
        }
        if (!op.moved && !op.held) this.tapObject(op.h.id);
        break;
      case 'erase':
        if (base && this.doc !== base) committed = this.doc;
        break;
      case 'marquee':
        // Al seleccionar varios por área, su menú aparece directamente.
        if (this.selection.length > 1) {
          this.menuOpen = true;
          this.menuKey = this.selection.join(',');
        }
        break;
      case 'line': {
        const to = this.anchorAt(op.cur, op.from.objectId);
        const fromPt = op.from.objectId ? this.resolve(op.from, this.state) : op.from;
        if (dist(fromPt, to.objectId ? this.resolve(to, this.state) : to) * this.cam.s > 12) {
          let l: BoardObject = makeLine(op.kind, op.from, to);
          if (isAction(l) && this.doc.frames.length > 1) {
            // Con movimiento, la flecha mueve las fichas al momento siguiente
            // (y, si la jugada sigue desde quien recibe, pasa a ese momento).
            const res = applyAction(this.doc, l, this.frameIndex, this.shownTokenRadius());
            this.doc = res.doc;
            this.frameIndex = res.frameIndex;
            this.time = frameTime(this.doc.frames, this.frameIndex);
            actionInfo = { kind: op.kind, frame: res.frameIndex, advanced: res.advanced, noBall: res.noBall, moved: res.moved.length };
          } else {
            // Una acción (pase, conducción…) es de su momento: al siguiente ya no está.
            // Una línea de referencia sigue desde aquí en adelante.
            if (isAction(l)) l = { ...l, frames: [this.doc.frames[this.frameIndex].id] };
            else if (this.frameIndex > 0) l = { ...l, frames: this.doc.frames.slice(this.frameIndex).map((f) => f.id) };
            this.doc = addObjects(this.doc, [l]);
          }
          committed = this.doc;
          this.selection = [l.id];
        }
        break;
      }
      case 'zone': {
        const r = normRect(op.start, op.cur);
        if (r.w * this.cam.s > 8 && r.h * this.cam.s > 8) {
          let z: BoardObject = makeZone(op.shape, op.start, op.cur, this.style.color);
          if (this.frameIndex > 0) z = { ...z, frames: this.doc.frames.slice(this.frameIndex).map((f) => f.id) };
          this.doc = addObjects(this.doc, [z]);
          committed = this.doc;
          this.selection = [z.id];
        }
        break;
      }
      case 'draw': {
        if (op.pts.length >= 4) {
          // El trazo se pone bonito al soltar: rectas rectas, círculos redondos y curvas suaves.
          const pts = beautifyStroke(op.pts, 3 / this.cam.s);
          let f: BoardObject = { ...makeFreehand(pts, this.style.color, this.style.width, this.style.dash), arrowEnd: this.style.arrow };
          if (this.frameIndex > 0) f = { ...f, frames: [this.doc.frames[this.frameIndex].id] };
          this.doc = addObjects(this.doc, [f]);
          committed = this.doc;
        }
        break;
      }
      case 'pan':
        // Un toque sin arrastre sobre el campo vacío deselecciona.
        if (!op.moved && op.tapId === null && this.editable) this.selection = [];
        break;
    }
    // Flechas y zonas son de un solo uso: tras dibujar se vuelve a «mover».
    // El lápiz no: se suelen hacer varios trazos seguidos (una flecha a mano
    // con varias líneas…), así que sigue activo hasta que se termina.
    if (!this.opts.stickyTools && (op.k === 'line' || op.k === 'zone')) {
      this.tool = 'select';
      this.updateCursor();
    }
    if (committed && base) {
      this.pushHistory(base);
      this.afterChange();
    } else {
      this.invalidate();
      this.emit();
    }
    if (actionInfo) this.opts.onAction?.(actionInfo);
  }

  /** Toque simple sobre un objeto: lo deja seleccionado (su menú se abre dejándolo pulsado). */
  private tapObject(id: string) {
    this.opts.onObjectTap?.(id, this.menuOpen);
  }

  /** Si la ficha se queda pulsada sin moverse, se abre su menú. */
  private startHold(op: Op, id: string) {
    window.clearTimeout(this.holdTimer);
    this.holdTimer = window.setTimeout(() => {
      if (this.op !== op || (op.k !== 'move' && op.k !== 'handle') || op.moved || this.pointers.size !== 1) return;
      op.held = true;
      navigator.vibrate?.(12);
      this.openMenu();
      this.opts.onObjectTap?.(id, true);
    }, HOLD_MS);
  }

  /** Empieza a arrastrar: ya no es una pulsación larga (y su menú se cierra). */
  private beginDrag(held?: boolean) {
    window.clearTimeout(this.holdTimer);
    if (held && this.menuOpen) {
      this.menuOpen = false;
      this.emit();
    }
  }

  private onUp = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    if (this.op?.k === 'pinch') {
      if (this.pointers.size === 0) {
        this.op = null;
        this.settleView();
        this.emit();
      }
      return;
    }
    // Doble toque en modo ver.
    const vt = this.viewTap;
    this.viewTap = null;
    if (!this.editable && vt && this.pointers.size === 0) {
      const sp = this.local(e);
      const now = performance.now();
      if (dist(sp, vt.sp) < 14 && now - vt.t < 350) {
        const lt = this.lastViewTap;
        if (lt && now - lt.t < 380 && dist(sp, lt.sp) < 40) {
          this.lastViewTap = null;
          this.toggleZoomAt(sp);
        } else this.lastViewTap = { sp, t: now };
      }
    }
    if (this.pointers.size === 0) this.finishOp();
  };

  /** Al soltar: si quedó demasiado lejos o fuera de los límites, vuelve con suavidad. */
  private settleView() {
    const z = this.zoom;
    if (z < 0.98) return this.fit(true);
    const cz = clampZoom(z);
    const pan = this.clampPan(cz, cz === z ? this.pan : zoomAround(this.camPitch, this.width, this.height, z, this.pan, cz, { x: this.width / 2, y: this.height / 2 }, this.view3d));
    if (cz !== z || pan.x !== this.pan.x || pan.y !== this.pan.y) this.animateView(cz, pan);
    else this.invalidate();
  }

  private onCancel = (e: PointerEvent) => {
    window.clearTimeout(this.holdTimer);
    this.pointers.delete(e.pointerId);
    this.viewTap = null;
    if (this.op?.k === 'pinch') {
      if (this.pointers.size === 0) {
        this.op = null;
        this.settleView();
        this.emit();
      }
      return;
    }
    if (this.opBase) this.doc = this.opBase;
    this.op = null;
    this.opBase = null;
    this.invalidate();
    this.emit();
  };

  private onWheel = (e: WheelEvent) => {
    // La rueda sola deja hacer scroll a la página: el campo no se mueve.
    // Ctrl + rueda (o pellizco en el trackpad, que llega con ctrlKey) amplía.
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    cancelAnimationFrame(this.zoomAnim);
    const nz = clampZoom(this.zoom * Math.exp(-e.deltaY * 0.01));
    this.pan = this.clampPan(nz, zoomAround(this.camPitch, this.width, this.height, this.zoom, this.pan, nz, this.local(e), this.view3d));
    this.zoom = nz;
    this.markGesture();
    this.invalidate();
    // Los botones (ver todo…) se actualizan al parar, no en cada paso de la rueda.
    window.clearTimeout(this.emitTimer);
    this.emitTimer = window.setTimeout(() => this.emit(), 160);
  };

  /**
   * Zona del gesto (normalmente todo el editor): con dos dedos y alguno en
   * ella, la página no se desplaza ni se amplía, aunque los dedos salgan del
   * césped o caigan sobre un botón o fuera del editor; ese dedo pasa a la
   * pizarra y el pellizco sigue.
   */
  attachGestureArea(el: HTMLElement): () => void {
    const inside = (t: EventTarget | null) => t instanceof Node && el.contains(t);
    const guard = (e: TouchEvent) => {
      if (!e.cancelable) return;
      // En modo ver, un dedo solo desplaza la página (como siempre).
      const busy = this.op?.k === 'pinch' || (this.editable && this.pointers.size > 0);
      if (busy || (e.touches.length >= 2 && [...e.touches].some((t) => inside(t.target)))) e.preventDefault();
    };
    const gesture = (e: Event) => {
      if (this.op?.k === 'pinch' || this.pointers.size > 0 || inside(e.target)) e.preventDefault();
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || e.target === this.canvas || !this.pointers.size) return;
      // Segundo dedo fuera del lienzo (botones, márgenes, resto de la página): se suma al pellizco.
      e.preventDefault();
      e.stopPropagation();
      this.onDown(e);
    };
    const doc = el.ownerDocument;
    doc.addEventListener('touchstart', guard, { passive: false });
    doc.addEventListener('touchmove', guard, { passive: false });
    doc.addEventListener('gesturestart', gesture);
    doc.addEventListener('gesturechange', gesture);
    doc.addEventListener('pointerdown', down, { capture: true });
    return () => {
      doc.removeEventListener('touchstart', guard);
      doc.removeEventListener('touchmove', guard);
      doc.removeEventListener('gesturestart', gesture);
      doc.removeEventListener('gesturechange', gesture);
      doc.removeEventListener('pointerdown', down, { capture: true });
    };
  }

  private updateCursor() {
    const t = this.tool;
    this.canvas.style.cursor = t === 'pan' ? 'grab' : t === 'select' ? 'default' : t === 'erase' ? 'not-allowed' : 'crosshair';
  }

  /** Atajos de teclado (el anfitrión decide cuándo llamarlo). */
  handleKey(e: KeyboardEvent): boolean {
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (k === ' ' && !mod) {
      this.toggle();
      return true;
    }
    if (!this.editable) return false;
    if (mod && k === 'z') {
      if (e.shiftKey) this.redo();
      else this.undo();
      return true;
    }
    if (mod && k === 'y') return this.redo(), true;
    if (mod && k === 'd') return this.duplicateSelection(), true;
    if (mod && k === 'c') return this.copy(), true;
    if (mod && k === 'v') return this.paste(), true;
    if (mod && k === 'a') return this.select(this.doc.objects.filter((o) => !o.hidden).map((o) => o.id)), true;
    if (k === 'delete' || k === 'backspace') return this.deleteSelection(), true;
    if (k === 'enter' && this.selection.length) return this.openMenu(!this.menuOpen), true;
    if (k === 'escape') {
      this.selection = [];
      this.setTool('select');
      return true;
    }
    const step = e.shiftKey ? 2 : 0.5;
    const arrows: Record<string, Pt> = { arrowleft: { x: -step, y: 0 }, arrowright: { x: step, y: 0 }, arrowup: { x: 0, y: -step }, arrowdown: { x: 0, y: step } };
    if (arrows[k] && this.selection.length) {
      let d = arrows[k];
      if (this.cam.p3) {
        // En 3D, la flecha mueve en la dirección que se ve en pantalla.
        const at = this.scene.find((it) => it.id === this.selection[0])?.anchor;
        const w = screenDeltaToWorld(this.cam, d.x, d.y, at);
        const l = Math.hypot(w.x, w.y) || 1;
        d = { x: (w.x / l) * step, y: (w.y / l) * step };
      } else if (this.cam.rot) d = screenDeltaToWorld({ ...this.cam, s: 1 }, d.x, d.y);
      this.nudge(d.x, d.y);
      return true;
    }
    return false;
  }

  /** Radio de ficha tal como se ve (en metros), con el mínimo de pantalla aplicado. */
  /**
   * Radio (m) con que se ven las fichas: el normal, sin bajar de un mínimo
   * legible en pantalla, por el tamaño elegido (`tokenScale`).
   */
  private radiusOnScreen(pitch: PitchSettings): number {
    const user = pitch.tokenScale || 1;
    const r1 = tokenRadius({ ...pitch, tokenScale: 1 });
    const s = this.cam?.s;
    if (!s) return r1 * user;
    const min = (coarsePointer() ? MIN_TOKEN_PX.coarse : MIN_TOKEN_PX.fine) / s;
    return Math.max(Math.max(r1, min) * user, 7 / s);
  }

  private shownTokenRadius(): number {
    const k = this.view3d ? tokenScale3D(this.doc.pitch) : 1;
    return this.radiusOnScreen(this.doc.pitch) * k;
  }

  /** Tamaño de las fichas (1 = normal): un paso más grande (+1) o más pequeño (−1). */
  stepTokenSize(dir: 1 | -1): number {
    const cur = this.doc.pitch.tokenScale || 1;
    const i = TOKEN_SIZES.findIndex((x) => x >= cur - 1e-6);
    const at = i < 0 ? TOKEN_SIZES.length - 1 : TOKEN_SIZES[i] > cur + 1e-6 && dir > 0 ? i - 1 : i;
    const next = TOKEN_SIZES[Math.max(0, Math.min(TOKEN_SIZES.length - 1, at + dir))];
    if (next !== cur) this.mutate((d) => ({ ...d, pitch: { ...d.pitch, tokenScale: next } }));
    return next;
  }

  /** Radio de ficha actual en píxeles (útil para la interfaz). */
  tokenPx(): number {
    return this.shownTokenRadius() * (this.cam?.s ?? 1);
  }

  /** Renderiza a un lienzo externo (exportación) en un instante dado. */
  renderTo(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, w: number, h: number, t: number, trails = this.trails) {
    const cam = fitCamera(this.doc.pitch, w, h, 1, { x: 0, y: 0 }, this.view3d);
    const items = buildScene(cam.p3 ? docFor3D(this.doc) : this.doc, { state: playStateAt(this.doc.frames, t), trails });
    (cam.p3 ? drawScene3D : drawScene)(ctx, items, cam, w, h, 1);
  }
}
