import type { Orientation, PitchSettings, Pt } from './model';
import { msg } from '../i18n';

/** Dimensiones de referencia del campo (metros). */
export const PITCH_L = 105;
export const PITCH_W = 68;
const M = 3.5; // margen alrededor del campo

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const VIEW_LABELS: Record<PitchSettings['view'], string> = {
  full: msg('Campo completo'),
  half: msg('Medio campo'),
  third: msg('Último tercio'),
  box: msg('Área'),
  free: msg('Espacio libre'),
};

/** Región del mundo visible para cada vista (en orientación horizontal). */
export function viewRect(p: PitchSettings): Rect {
  switch (p.view) {
    case 'full':
      return { x: -M, y: -M, w: PITCH_L + 2 * M, h: PITCH_W + 2 * M };
    case 'half':
      return { x: PITCH_L / 2 - 2, y: -M, w: PITCH_L / 2 + 2 + M, h: PITCH_W + 2 * M };
    case 'third':
      return { x: 68, y: -M, w: PITCH_L - 68 + M, h: PITCH_W + 2 * M };
    case 'box':
      return { x: PITCH_L - 24, y: 8, w: 24 + M, h: PITCH_W - 16 };
    case 'free':
      return { x: -2, y: -2, w: p.freeSize.w + 4, h: p.freeSize.h + 4 };
  }
}

/** Unidad visual: 1/100 del lado mayor de la vista. */
export function viewUnit(p: PitchSettings): number {
  const r = viewRect(p);
  return Math.max(r.w, r.h) / 100;
}

export function tokenRadius(p: PitchSettings): number {
  return 2.05 * viewUnit(p) * (p.tokenScale || 1);
}

/** Tamaño de la vista tal y como se ve en pantalla (tras orientar). */
export function orientedSize(r: Rect, o: Orientation): { w: number; h: number } {
  return o === 'vertical' ? { w: r.h, h: r.w } : { w: r.w, h: r.h };
}

/**
 * Cámara: pantalla = T + s · R · (mundo − c)
 * - c: centro de la vista en el mundo
 * - R: rotación (−90° en vertical: la portería derecha queda arriba)
 * - s: píxeles por metro; T: punto de pantalla donde cae c.
 */
export interface Camera {
  s: number;
  rot: 0 | -90;
  cx: number;
  cy: number;
  tx: number;
  ty: number;
}

export function fitCamera(p: PitchSettings, width: number, height: number, zoom = 1, pan: Pt = { x: 0, y: 0 }): Camera {
  const r = viewRect(p);
  const o = orientedSize(r, p.orientation);
  const fit = Math.min(width / o.w, height / o.h);
  return {
    s: fit * zoom,
    rot: p.orientation === 'vertical' ? -90 : 0,
    cx: r.x + r.w / 2,
    cy: r.y + r.h / 2,
    tx: width / 2 + pan.x,
    ty: height / 2 + pan.y,
  };
}

export function toScreen(cam: Camera, pt: Pt): Pt {
  const dx = pt.x - cam.cx;
  const dy = pt.y - cam.cy;
  // R(-90): (x, y) -> (y, -x)
  const rx = cam.rot === -90 ? dy : dx;
  const ry = cam.rot === -90 ? -dx : dy;
  return { x: cam.tx + cam.s * rx, y: cam.ty + cam.s * ry };
}

export function toWorld(cam: Camera, pt: Pt): Pt {
  const ax = (pt.x - cam.tx) / cam.s;
  const ay = (pt.y - cam.ty) / cam.s;
  // R^-1(+90): (a, b) -> (-b, a)
  const wx = cam.rot === -90 ? -ay : ax;
  const wy = cam.rot === -90 ? ax : ay;
  return { x: wx + cam.cx, y: wy + cam.cy };
}

/** Convierte un desplazamiento de pantalla en desplazamiento del mundo. */
export function screenDeltaToWorld(cam: Camera, dx: number, dy: number): Pt {
  const ax = dx / cam.s;
  const ay = dy / cam.s;
  return cam.rot === -90 ? { x: -ay, y: ax } : { x: ax, y: ay };
}

/** Zoom manteniendo fijo el punto de pantalla `focus`. Devuelve el nuevo pan. */
export function zoomAround(
  p: PitchSettings,
  width: number,
  height: number,
  zoom: number,
  pan: Pt,
  newZoom: number,
  focus: Pt,
): Pt {
  const cam = fitCamera(p, width, height, zoom, pan);
  const world = toWorld(cam, focus);
  const cam2 = fitCamera(p, width, height, newZoom, pan);
  const sc = toScreen(cam2, world);
  return { x: pan.x + (focus.x - sc.x), y: pan.y + (focus.y - sc.y) };
}

export function snapPt(pt: Pt, step: number): Pt {
  return { x: Math.round(pt.x / step) * step, y: Math.round(pt.y / step) * step };
}

export function dist(a: Pt, b: Pt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return dist(p, a);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function rectUnion(a: Rect | null, b: Rect): Rect {
  if (!a) return { ...b };
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
}

export function normRect(a: Pt, b: Pt): Rect {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

/** Muestrea una curva cuadrática (o recta si no hay control). */
export function samplePath(from: Pt, to: Pt, control?: Pt, n = 24): Pt[] {
  if (!control) return [from, to];
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push({
      x: u * u * from.x + 2 * u * t * control.x + t * t * to.x,
      y: u * u * from.y + 2 * u * t * control.y + t * t * to.y,
    });
  }
  return out;
}

export function pathLength(pts: Pt[]): number {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += dist(pts[i - 1], pts[i]);
  return l;
}

/** Recorta una polilínea `a` metros al principio y `b` al final. */
export function trimPath(pts: Pt[], a: number, b: number): Pt[] {
  const total = pathLength(pts);
  if (total <= a + b + 0.01) return pts.length ? [pts[0], pts[pts.length - 1]] : pts;
  return subPath(pts, a, total - b);
}

/** Tramo de una polilínea entre las distancias `s0` y `s1` desde el origen. */
export function subPath(pts: Pt[], s0: number, s1: number): Pt[] {
  const out: Pt[] = [];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1];
    const q = pts[i];
    const seg = dist(p, q);
    const segStart = acc;
    const segEnd = acc + seg;
    if (segEnd >= s0 && segStart <= s1 && seg > 0) {
      const t0 = Math.max(0, (s0 - segStart) / seg);
      const t1 = Math.min(1, (s1 - segStart) / seg);
      const a = { x: p.x + (q.x - p.x) * t0, y: p.y + (q.y - p.y) * t0 };
      const b = { x: p.x + (q.x - p.x) * t1, y: p.y + (q.y - p.y) * t1 };
      if (!out.length) out.push(a);
      out.push(b);
    }
    acc = segEnd;
  }
  return out.length >= 2 ? out : pts.slice(0, 2);
}

/** Suaviza un trazo a mano alzada (Chaikin) y elimina puntos redundantes. */
export function smoothStroke(points: number[], minDist: number): number[] {
  const pts: Pt[] = [];
  for (let i = 0; i < points.length; i += 2) {
    const p = { x: points[i], y: points[i + 1] };
    if (!pts.length || dist(pts[pts.length - 1], p) >= minDist) pts.push(p);
  }
  if (points.length >= 2) {
    const last = { x: points[points.length - 2], y: points[points.length - 1] };
    if (pts.length && dist(pts[pts.length - 1], last) > 0) pts.push(last);
  }
  if (pts.length < 3) return pts.flatMap((p) => [p.x, p.y]);
  let cur = pts;
  for (let k = 0; k < 2; k++) {
    const next: Pt[] = [cur[0]];
    for (let i = 0; i < cur.length - 1; i++) {
      const p = cur[i];
      const q = cur[i + 1];
      next.push({ x: 0.75 * p.x + 0.25 * q.x, y: 0.75 * p.y + 0.25 * q.y });
      next.push({ x: 0.25 * p.x + 0.75 * q.x, y: 0.25 * p.y + 0.75 * q.y });
    }
    next.push(cur[cur.length - 1]);
    cur = next;
  }
  return cur.flatMap((p) => [round2(p.x), round2(p.y)]);
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
