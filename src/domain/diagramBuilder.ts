/**
 * Pequeño constructor de diagramas para los ejercicios predefinidos. Produce
 * documentos del motor gráfico común, totalmente editables en la pizarra.
 */
import type { BoardDoc, EquipmentKind, LineKind, PitchViewKind, PlacedObject, TeamSide, Anchor } from '../board/model';
import { newBoard, makePlayer, makeBall, makeEquipment, makeLine, makeZone, makeText } from '../board/factory';
import { insertFrame, withPosition } from '../board/ops';
import { DEFAULT_TEAM_COLORS } from '../board/scene';
import { t as tr } from '../i18n';

type P = [number, number];
type Ref = string | P;

export class DiagramBuilder {
  doc: BoardDoc;
  private refs = new Map<string, string>();
  private frame = 0;
  /**
   * Cómo se leen las flechas de acción escritas tras `next()`: por defecto son
   * la acción que acaba de llevar a ese momento (y se ven en el momento
   * anterior, mientras se ejecuta); con `false`, la que sale de él.
   */
  arrowsAfterMove = true;

  constructor(teamId: string, name: string, view: PitchViewKind = 'free', free: { w: number; h: number } = { w: 30, h: 20 }) {
    this.doc = newBoard(teamId, 'exercise', tr(name));
    // Los ejemplos se ven siempre con sus colores (rojos, azules, comodines).
    this.doc.pitch = { ...this.doc.pitch, view, freeSize: free, markings: true };
    this.doc.teamColors = { ...DEFAULT_TEAM_COLORS };
  }

  private add<T extends { id: string }>(o: T, ref?: string): T {
    // Objetos creados después del primer momento solo se ven desde ese momento.
    const vis = this.frame > 0 ? { frames: this.doc.frames.slice(this.frame).map((f) => f.id) } : {};
    this.doc = { ...this.doc, objects: [...this.doc.objects, { ...o, ...vis } as never] };
    if (ref) this.refs.set(ref, o.id);
    return o;
  }

  private anchor(r: Ref): Anchor {
    if (typeof r === 'string') {
      const id = this.refs.get(r);
      const o = this.doc.objects.find((x) => x.id === id) as PlacedObject | undefined;
      if (!o) throw new Error('ref ' + r);
      return { x: o.x, y: o.y, objectId: o.id };
    }
    return { x: r[0], y: r[1] };
  }

  p(ref: string, team: TeamSide, x: number, y: number, label?: string) {
    const o = makePlayer(this.doc, { x, y }, team);
    if (label !== undefined) o.label = label;
    this.add(o, ref);
    return this;
  }

  gk(ref: string, team: TeamSide, x: number, y: number) {
    const o = makePlayer(this.doc, { x, y }, team, true);
    this.add(o, ref);
    return this;
  }

  ball(ref: string, x: number, y: number) {
    this.add(makeBall({ x, y }), ref);
    return this;
  }

  eq(kind: EquipmentKind, x: number, y: number, rotation?: number, ref?: string) {
    const o = makeEquipment(kind, { x, y });
    if (rotation !== undefined) o.rotation = rotation;
    this.add(o, ref);
    return this;
  }

  cones(points: P[], color?: string) {
    for (const [x, y] of points) {
      const o = makeEquipment('cone', { x, y });
      if (color) o.color = color;
      this.add(o);
    }
    return this;
  }

  /** Cuadrado delimitado por conos en las esquinas. */
  square(x: number, y: number, w: number, h: number, color?: string) {
    return this.cones([[x, y], [x + w, y], [x, y + h], [x + w, y + h]], color);
  }

  zone(x: number, y: number, w: number, h: number, color = '#facc15', label?: string, shape: 'rect' | 'ellipse' = 'rect') {
    const z = makeZone(shape, { x, y }, { x: x + w, y: y + h }, color);
    if (label) z.label = label;
    this.add(z);
    return this;
  }

  line(kind: LineKind, a: Ref, b: Ref, control?: P) {
    const l = makeLine(kind, this.anchor(a), this.anchor(b));
    if (control) l.control = { x: control[0], y: control[1] };
    if (kind === 'reference') this.add(l);
    else {
      // Una acción (pase, conducción, carrera…) se ve solo en su momento.
      const k = this.arrowsAfterMove ? Math.max(0, this.frame - 1) : this.frame;
      this.doc = { ...this.doc, objects: [...this.doc.objects, { ...l, frames: [this.doc.frames[k].id] }] };
    }
    return this;
  }

  text(x: number, y: number, t: string) {
    this.add(makeText({ x, y }, tr(t)));
    return this;
  }

  /** Crea un momento nuevo; los movimientos siguientes se aplican en él. */
  next(duration = 1.2, hold = 0.4) {
    const r = insertFrame(this.doc, this.frame);
    this.doc = r.doc;
    this.frame = r.index;
    this.doc.frames[this.frame] = { ...this.doc.frames[this.frame], duration, hold };
    return this;
  }

  mv(ref: string, x: number, y: number) {
    const id = this.refs.get(ref);
    this.doc = {
      ...this.doc,
      objects: this.doc.objects.map((o) => (o.id === id && 'x' in o && o.type !== 'zone' ? withPosition(o as PlacedObject, this.doc, this.frame, { x, y }) : o)),
    };
    return this;
  }

  vertical() {
    this.doc.pitch = { ...this.doc.pitch, orientation: 'vertical' };
    return this;
  }
}
