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

/** Ángulo (grados) entre −180 y 180. */
export function normAngle(a: number): number {
  const x = (((a + 180) % 360) + 360) % 360 - 180;
  return Object.is(x, -0) ? 0 : x;
}

/** Giro del campo en pantalla (grados): el guardado o, si no hay, el de la orientación. */
export function pitchAngle(p: PitchSettings): number {
  return normAngle(p.angle ?? (p.orientation === 'vertical' ? -90 : 0));
}

/** Orientación equivalente a un giro (para quien solo entiende horizontal/vertical). */
export function angleOrientation(a: number): Orientation {
  return Math.abs(Math.abs(normAngle(a)) - 90) < 1 ? 'vertical' : 'horizontal';
}

/** Tamaño que ocupa en pantalla un rectángulo girado `angle` grados. */
export function rotatedSize(r: Rect, angle: number): { w: number; h: number } {
  const a = (angle * Math.PI) / 180;
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  return { w: r.w * c + r.h * s, h: r.w * s + r.h * c };
}

/** Tamaño de la vista tal y como se ve en pantalla (tras girar). */
export function viewSize(p: PitchSettings): { w: number; h: number } {
  return rotatedSize(viewRect(p), pitchAngle(p));
}


/**
 * Cámara: pantalla = T + s · R · (mundo − c)
 * - c: centro de la vista en el mundo
 * - R: giro `rot` en grados, de 45 en 45 (−90° en vertical: la portería derecha queda arriba)
 * - s: píxeles por metro; T: punto de pantalla donde cae c.
 *
 * Con `p3` la cámara es en perspectiva (modo 3D): el campo se gira `yaw`
 * grados y se mira inclinado `tilt` grados desde la vertical, a una
 * distancia D. `s` es la escala en el centro de la vista.
 */
export interface Camera {
  s: number;
  rot: number;
  cx: number;
  cy: number;
  tx: number;
  ty: number;
  p3?: Persp;
}

/** Perspectiva: giro (yaw), inclinación (tilt) y distancia D (metros). */
export interface Persp {
  cy: number;
  sy: number;
  ct: number;
  st: number;
  D: number;
}

/** Modo 3D: giro de la cámara alrededor del campo (grados). */
export interface View3D {
  yaw: number;
}

/** Inclinación de la cámara 3D desde la vertical (grados) y distancia relativa al tamaño de la vista. */
export const TILT_3D = 36;
const DIST_3D = 2.5;

function persp(p: PitchSettings, v: View3D): Persp {
  const r = viewRect(p);
  const y = (v.yaw * Math.PI) / 180;
  const t = (TILT_3D * Math.PI) / 180;
  return { cy: Math.cos(y), sy: Math.sin(y), ct: Math.cos(t), st: Math.sin(t), D: DIST_3D * Math.max(r.w, r.h) };
}

/** Proyección de un punto (x, y, z) con escala 1 y origen 0: devuelve pantalla relativa y profundidad. */
function proj(q: Persp, dx: number, dy: number, z: number): { x: number; y: number; d: number } {
  const qx = dx * q.cy - dy * q.sy;
  const qy = dx * q.sy + dy * q.cy;
  const d = Math.max(q.D * 0.05, q.D - qy * q.st - z * q.ct);
  return { x: (q.D * qx) / d, y: (q.D * (qy * q.ct - z * q.st)) / d, d };
}

export function fitCamera(p: PitchSettings, width: number, height: number, zoom = 1, pan: Pt = { x: 0, y: 0 }, view3d?: View3D | null): Camera {
  const r = viewRect(p);
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  if (view3d) {
    const q = persp(p, view3d);
    const cs = [
      [r.x, r.y],
      [r.x + r.w, r.y],
      [r.x, r.y + r.h],
      [r.x + r.w, r.y + r.h],
    ].map(([x, y]) => proj(q, x - cx, y - cy, 0));
    const x0 = Math.min(...cs.map((c) => c.x));
    const x1 = Math.max(...cs.map((c) => c.x));
    const y0 = Math.min(...cs.map((c) => c.y));
    const y1 = Math.max(...cs.map((c) => c.y));
    const s = Math.min(width / (x1 - x0), height / (y1 - y0)) * zoom;
    return { s, rot: 0, cx, cy, tx: width / 2 + pan.x - (s * (x0 + x1)) / 2, ty: height / 2 + pan.y - (s * (y0 + y1)) / 2, p3: q };
  }
  const rot = pitchAngle(p);
  const o = rotatedSize(r, rot);
  const fit = Math.min(width / o.w, height / o.h);
  return {
    s: fit * zoom,
    rot,
    cx,
    cy,
    tx: width / 2 + pan.x,
    ty: height / 2 + pan.y,
  };
}

/** Punto de pantalla de un punto del mundo a altura `z` (metros; solo cuenta en 3D). */
export function project(cam: Camera, x: number, y: number, z = 0): { x: number; y: number; k: number } {
  const q = cam.p3;
  if (!q) {
    const p = toScreen(cam, { x, y });
    return { x: p.x, y: p.y, k: 1 };
  }
  const r = proj(q, x - cam.cx, y - cam.cy, z);
  return { x: cam.tx + cam.s * r.x, y: cam.ty + cam.s * r.y, k: q.D / r.d };
}

/** Gira un vector `deg` grados (en pantalla, con la y hacia abajo: positivo = horario). */
export function rotate(p: Pt, deg: number): Pt {
  if (!deg) return p;
  // Valores exactos en los múltiplos de 90° (sin restos de coma flotante).
  const n = normAngle(deg);
  if (n === -90) return { x: p.y, y: -p.x };
  if (n === 90) return { x: -p.y, y: p.x };
  if (n === -180) return { x: -p.x, y: -p.y };
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

export function toScreen(cam: Camera, pt: Pt): Pt {
  if (cam.p3) {
    const p = project(cam, pt.x, pt.y, 0);
    return { x: p.x, y: p.y };
  }
  const r = rotate({ x: pt.x - cam.cx, y: pt.y - cam.cy }, cam.rot);
  return { x: cam.tx + cam.s * r.x, y: cam.ty + cam.s * r.y };
}

/** Punto del mundo bajo un punto de pantalla (sobre el suelo o, en 3D, a la altura `z`). */
export function toWorld(cam: Camera, pt: Pt, z = 0): Pt {
  const q = cam.p3;
  if (q) {
    const a = (pt.x - cam.tx) / (cam.s * q.D);
    // Por encima del horizonte no hay suelo: se limita.
    const b = Math.max((pt.y - cam.ty) / (cam.s * q.D), -0.9 * (q.ct / q.st));
    const qy = (b * (q.D - z * q.ct) + z * q.st) / (q.ct + b * q.st);
    const d = q.D - qy * q.st - z * q.ct;
    const qx = a * d;
    return { x: cam.cx + qx * q.cy + qy * q.sy, y: cam.cy - qx * q.sy + qy * q.cy };
  }
  const w = rotate({ x: (pt.x - cam.tx) / cam.s, y: (pt.y - cam.ty) / cam.s }, -cam.rot);
  return { x: w.x + cam.cx, y: w.y + cam.cy };
}

/** Convierte un desplazamiento de pantalla en desplazamiento del mundo (en 3D, alrededor de `at`). */
export function screenDeltaToWorld(cam: Camera, dx: number, dy: number, at?: Pt): Pt {
  if (cam.p3) {
    const base = at ? toScreen(cam, at) : { x: cam.tx, y: cam.ty };
    const a = toWorld(cam, base);
    const b = toWorld(cam, { x: base.x + dx, y: base.y + dy });
    return { x: b.x - a.x, y: b.y - a.y };
  }
  return rotate({ x: dx / cam.s, y: dy / cam.s }, -cam.rot);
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
  view3d?: View3D | null,
): Pt {
  const cam = fitCamera(p, width, height, zoom, pan, view3d);
  const world = toWorld(cam, focus);
  const cam2 = fitCamera(p, width, height, newZoom, pan, view3d);
  const sc = toScreen(cam2, world);
  return { x: pan.x + (focus.x - sc.x), y: pan.y + (focus.y - sc.y) };
}

/** Proporción (ancho / alto) de la imagen en 3D. */
export function aspect3D(p: PitchSettings, v: View3D): number {
  const c = fitCamera(p, 1000, 1000, 1, { x: 0, y: 0 }, v);
  const r = viewRect(p);
  const pts = [
    [r.x, r.y],
    [r.x + r.w, r.y],
    [r.x, r.y + r.h],
    [r.x + r.w, r.y + r.h],
  ].map(([x, y]) => project(c, x, y, 0));
  const w = Math.max(...pts.map((q) => q.x)) - Math.min(...pts.map((q) => q.x));
  const h = Math.max(...pts.map((q) => q.y)) - Math.min(...pts.map((q) => q.y));
  return w / h;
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
