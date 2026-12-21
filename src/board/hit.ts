import type { Pt } from './model';
import { distToSegment, rotate, type Rect } from './geometry';
import { estimateTextWidth, itemBounds, type Prim, type SceneItem } from './scene';

/**
 * Detección de toques/clics sobre la escena, independiente del backend de
 * dibujo. Los elementos "de pie" (fichas, texto) se contrarrotan cuando el
 * campo está girado, así que el punto se transforma antes de comprobarlo.
 */
function toItemSpace(it: SceneItem, pt: Pt, rot: number): Pt {
  if (!it.upright || rot === 0) return pt;
  // Inversa de la contrarrotación (−rot) alrededor del pivote: girar +rot.
  const d = rotate({ x: pt.x - it.upright.x, y: pt.y - it.upright.y }, rot);
  return { x: it.upright.x + d.x, y: it.upright.y + d.y };
}

function pointInPoly(pt: Pt, pts: number[]): boolean {
  let inside = false;
  const n = pts.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = pts[2 * i];
    const yi = pts[2 * i + 1];
    const xj = pts[2 * j];
    const yj = pts[2 * j + 1];
    if (yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function primHit(p: Prim, pt: Pt, tol: number): boolean {
  const sw = (p.sw ?? 0) / 2;
  switch (p.t) {
    case 'circle': {
      const d = Math.hypot(pt.x - p.x, pt.y - p.y);
      return p.fill ? d <= p.r + sw + tol : Math.abs(d - p.r) <= sw + tol;
    }
    case 'ellipse': {
      const nx = (pt.x - p.x) / (p.rx + sw + tol);
      const ny = (pt.y - p.y) / (p.ry + sw + tol);
      const outer = nx * nx + ny * ny <= 1;
      if (p.fill) return outer;
      const ix = (pt.x - p.x) / Math.max(0.01, p.rx - sw - tol);
      const iy = (pt.y - p.y) / Math.max(0.01, p.ry - sw - tol);
      return outer && ix * ix + iy * iy >= 1;
    }
    case 'rect': {
      const e = sw + tol;
      const inOuter = pt.x >= p.x - e && pt.x <= p.x + p.w + e && pt.y >= p.y - e && pt.y <= p.y + p.h + e;
      if (p.fill) return inOuter;
      const inInner = pt.x > p.x + e && pt.x < p.x + p.w - e && pt.y > p.y + e && pt.y < p.y + p.h - e;
      return inOuter && !inInner;
    }
    case 'poly': {
      if (p.closed && p.fill && pointInPoly(pt, p.pts)) return true;
      const n = p.pts.length / 2;
      for (let i = 1; i < n; i++) {
        const a = { x: p.pts[2 * i - 2], y: p.pts[2 * i - 1] };
        const b = { x: p.pts[2 * i], y: p.pts[2 * i + 1] };
        if (distToSegment(pt, a, b) <= sw + tol) return true;
      }
      if (n === 1) return Math.hypot(pt.x - p.pts[0], pt.y - p.pts[1]) <= sw + tol;
      return false;
    }
    case 'text': {
      const w = estimateTextWidth(p.text, p.size, p.bold) / 2;
      return Math.abs(pt.x - p.x) <= w + tol && Math.abs(pt.y - p.y) <= p.size * 0.6 + tol;
    }
  }
}

export function itemHit(it: SceneItem, pt: Pt, tol: number, rot: number): boolean {
  const local = toItemSpace(it, pt, rot);
  return it.prims.some((p) => !p.deco && primHit(p, local, tol));
}

/** Devuelve el id del objeto más alto bajo el punto (o null). */
export function hitTest(items: SceneItem[], pt: Pt, tol: number, rot: number, filter?: (it: SceneItem) => boolean): string | null {
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.type === 'pitch' || it.type === 'fx') continue;
    if (filter && !filter(it)) continue;
    if (itemHit(it, pt, tol, rot)) return it.id;
  }
  return null;
}

/** Límites de un elemento teniendo en cuenta la contrarrotación. */
export function orientedBounds(it: SceneItem, rot: number): Rect | null {
  const b = itemBounds(it);
  if (!b || !it.upright || rot === 0) return b;
  const cx = it.upright.x;
  const cy = it.upright.y;
  // Contrarrotación (−rot) de las cuatro esquinas alrededor del pivote.
  const corners = [
    { x: b.x, y: b.y },
    { x: b.x + b.w, y: b.y },
    { x: b.x, y: b.y + b.h },
    { x: b.x + b.w, y: b.y + b.h },
  ].map((p) => {
    const d = rotate({ x: p.x - cx, y: p.y - cy }, -rot);
    return { x: cx + d.x, y: cy + d.y };
  });
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  return { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 };
}

/** Ids de los objetos cuyo contorno toca el rectángulo de selección. */
export function itemsInRect(items: SceneItem[], r: Rect, rot: number): string[] {
  const out: string[] = [];
  for (const it of items) {
    if (it.type === 'pitch' || it.type === 'fx') continue;
    const b = orientedBounds(it, rot);
    if (!b) continue;
    // Objetos con ancla: cuenta el punto; resto: debe quedar dentro del todo.
    const inside = it.anchor && it.type !== 'zone'
      ? it.anchor.x >= r.x && it.anchor.x <= r.x + r.w && it.anchor.y >= r.y && it.anchor.y <= r.y + r.h
      : b.x >= r.x && b.y >= r.y && b.x + b.w <= r.x + r.w && b.y + b.h <= r.y + r.h;
    if (inside) out.push(it.id);
  }
  return out;
}
