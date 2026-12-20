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

// ---------------------------------------------------------------- lápiz

const toPts = (flat: number[]): Pt[] => {
  const out: Pt[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) out.push({ x: flat[i], y: flat[i + 1] });
  return out;
};
const flatOf = (pts: Pt[]) => pts.flatMap((p) => [round2(p.x), round2(p.y)]);
const pathLen = (pts: Pt[]) => pts.reduce((l, p, i) => (i ? l + dist(pts[i - 1], p) : 0), 0);

/** Distancia de un punto al segmento ab. */
function segDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  if (!l2) return dist(p, a);
  const k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - (a.x + k * dx), p.y - (a.y + k * dy));
}

/** Puntos a la misma distancia unos de otros a lo largo del trazo. */
function resample(pts: Pt[], step: number): Pt[] {
  const out: Pt[] = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const d = dist(a, b);
    if (!d) continue;
    let t = step - carry;
    while (t <= d) {
      out.push({ x: a.x + ((b.x - a.x) * t) / d, y: a.y + ((b.y - a.y) * t) / d });
      t += step;
    }
    carry = d - (t - step);
  }
  const last = pts[pts.length - 1];
  if (dist(out[out.length - 1], last) > step * 0.3) out.push(last);
  else out[out.length - 1] = last;
  return out;
}

/** Media móvil (los extremos no se mueven): quita el temblor del pulso. */
function steady(pts: Pt[], k: number, closed = false): Pt[] {
  const n = pts.length;
  return pts.map((p, i) => {
    if (!closed && (i === 0 || i === n - 1)) return p;
    let x = 0;
    let y = 0;
    let w = 0;
    for (let j = -k; j <= k; j++) {
      let q = i + j;
      if (closed) q = (q + n) % n;
      else if (q < 0 || q >= n) continue;
      const f = k + 1 - Math.abs(j);
      x += pts[q].x * f;
      y += pts[q].y * f;
      w += f;
    }
    return { x: x / w, y: y / w };
  });
}

/** Ramer–Douglas–Peucker: deja solo los puntos que dan forma al trazo. */
function simplify(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [i0, i1] = stack.pop()!;
    let best = -1;
    let far = eps;
    for (let i = i0 + 1; i < i1; i++) {
      const d = segDist(pts[i], pts[i0], pts[i1]);
      if (d > far) {
        far = d;
        best = i;
      }
    }
    if (best >= 0) {
      keep[best] = 1;
      stack.push([i0, best], [best, i1]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Curva suave (Catmull-Rom centrípeta) que pasa por los puntos. */
function spline(pts: Pt[], per: number): Pt[] {
  if (pts.length < 3) return pts;
  const out: Pt[] = [pts[0]];
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const tj = (a: Pt, b: Pt) => Math.sqrt(Math.max(1e-6, dist(a, b)));
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const t1 = tj(p0, p1);
    const t2 = t1 + tj(p1, p2);
    const t3 = t2 + tj(p2, p3);
    for (let s = 1; s <= per; s++) {
      const t = t1 + ((t2 - t1) * s) / per;
      const lerp = (a: Pt, b: Pt, ta: number, tb: number) => ({ x: ((tb - t) * a.x + (t - ta) * b.x) / (tb - ta), y: ((tb - t) * a.y + (t - ta) * b.y) / (tb - ta) });
      const a1 = lerp(p0, p1, 0, t1);
      const a2 = lerp(p1, p2, t1, t2);
      const a3 = lerp(p2, p3, t2, t3);
      const b1 = lerp(a1, a2, 0, t2);
      const b2 = lerp(a2, a3, t1, t3);
      out.push(lerp(b1, b2, t1, t2));
    }
  }
  return out;
}

/** Giro (grados) en el vértice b del camino a→b→c. */
function turn(a: Pt, b: Pt, c: Pt): number {
  const u = Math.atan2(b.y - a.y, b.x - a.x);
  const v = Math.atan2(c.y - b.y, c.x - b.x);
  return Math.abs(normAngle(((v - u) * 180) / Math.PI));
}

/** Si el trazo cerrado es casi una elipse, la elipse limpia (si no, null). */
function asEllipse(pts: Pt[]): Pt[] | null {
  const n = pts.length;
  const cx = pts.reduce((s, p) => s + p.x, 0) / n;
  const cy = pts.reduce((s, p) => s + p.y, 0) / n;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of pts) {
    sxx += (p.x - cx) ** 2;
    syy += (p.y - cy) ** 2;
    sxy += (p.x - cx) * (p.y - cy);
  }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const c = Math.cos(th);
  const s = Math.sin(th);
  const uv = pts.map((p) => ({ u: (p.x - cx) * c + (p.y - cy) * s, v: -(p.x - cx) * s + (p.y - cy) * c }));
  const rx = (Math.max(...uv.map((q) => q.u)) - Math.min(...uv.map((q) => q.u))) / 2;
  const ry = (Math.max(...uv.map((q) => q.v)) - Math.min(...uv.map((q) => q.v))) / 2;
  if (rx < 1e-3 || ry < 1e-3 || Math.min(rx, ry) / Math.max(rx, ry) < 0.2) return null;
  const err = uv.reduce((e, q) => e + Math.abs(Math.hypot(q.u / rx, q.v / ry) - 1), 0) / n;
  if (err > 0.13) return null;
  // Casi redonda: un círculo.
  const round = Math.min(rx, ry) / Math.max(rx, ry) > 0.85;
  const RX = round ? (rx + ry) / 2 : rx;
  const RY = round ? (rx + ry) / 2 : ry;
  const out: Pt[] = [];
  const N = 64;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const u = Math.cos(a) * RX;
    const v = Math.sin(a) * RY;
    out.push({ x: cx + u * c - v * s, y: cy + u * s + v * c });
  }
  return out;
}

/**
 * Pone bonito un trazo a mano alzada, sin pedir buen pulso:
 * - casi recto → una recta limpia;
 * - cerrado y casi redondo → un círculo o una elipse;
 * - lo demás → una curva suave que respeta las esquinas (una «V», una «L»…).
 * `tol` es la tolerancia en metros (unos pocos píxeles de pantalla).
 */
export function beautifyStroke(points: number[], tol: number): number[] {
  let pts = toPts(points);
  if (pts.length < 2) return points;
  const len = pathLen(pts);
  const a = pts[0];
  const b = pts[pts.length - 1];
  if (len < tol * 4) return flatOf([a, b]);
  pts = resample(pts, tol);
  // Recta: sin el temblor, el trazo apenas se separa de la línea entre los extremos.
  const chord = dist(a, b);
  const calm = steady(steady(pts, 3), 3);
  const calmLen = pathLen(calm);
  const dev = Math.max(...calm.map((p) => segDist(p, a, b)));
  if (chord > calmLen * 0.9 && dev < Math.max(tol * 2.5, calmLen * 0.05)) return flatOf([a, b]);
  // Cerrado: círculo o elipse si se parece.
  const closed = chord < Math.max(tol * 5, len * 0.12) && len > tol * 14;
  if (closed) {
    const e = asEllipse(steady(pts, 2, true));
    if (e) return flatOf(e);
  }
  // Curva: sin temblor, solo los puntos que dan forma y una curva suave entre esquinas.
  const smooth = steady(steady(pts, 2), 2);
  const key = simplify(smooth, tol * 1.2);
  const out: Pt[] = [key[0]];
  let start = 0;
  for (let i = 1; i < key.length; i++) {
    const corner = i === key.length - 1 || turn(key[i - 1], key[i], key[i + 1]) > 55;
    if (!corner) continue;
    const part = key.slice(start, i + 1);
    out.push(...(part.length < 3 ? part.slice(1) : spline(part, 6).slice(1)));
    start = i;
  }
  if (closed) out[out.length - 1] = out[0];
  return flatOf(out);
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
