/**
 * Zona de la acción: el balón y los jugadores que tiene cerca, a lo largo de
 * toda la jugada. La vista 3D se acerca a esta zona en lugar de enseñar el
 * campo entero (donde las fichas se ven pequeñas y amontonadas).
 */
import type { BoardDoc, PlacedObject, Pt } from './model';
import { inFrame, posAtFrame } from './animation';
import { viewRect, type Rect } from './geometry';

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Rectángulo (en metros) que contiene la acción en todos los momentos, con un
 * margen. Sin balón, el de todos los jugadores. null si no hay nada.
 */
export function actionBox(doc: BoardDoc, pad = 5): Rect | null {
  const view = viewRect(doc.pitch);
  // «Cerca del balón» depende de lo que se ve: en el campo entero, ~20 m.
  const near = Math.max(10, view.w * 0.19);
  const balls = doc.objects.filter((o): o is PlacedObject => o.type === 'ball' && !o.hidden);
  const players = doc.objects.filter((o): o is PlacedObject => o.type === 'player' && !o.hidden);
  const pts: Pt[] = [];
  for (let i = 0; i < doc.frames.length; i++) {
    const here = (o: PlacedObject) => inFrame(o, doc.frames, i);
    const bs = balls.filter(here).map((b) => posAtFrame(b, doc.frames, i));
    const ps = players.filter(here).map((p) => posAtFrame(p, doc.frames, i));
    if (!bs.length) {
      pts.push(...ps);
      continue;
    }
    pts.push(...bs);
    for (const p of ps) if (bs.some((b) => dist(b, p) <= near)) pts.push(p);
  }
  if (!pts.length) return null;
  // En un espacio pequeño (un rondo), el margen y el tamaño mínimo también son pequeños.
  pad = Math.min(pad, Math.max(2, view.w * 0.06));
  let x0 = Math.min(...pts.map((p) => p.x)) - pad;
  let x1 = Math.max(...pts.map((p) => p.x)) + pad;
  let y0 = Math.min(...pts.map((p) => p.y)) - pad;
  let y1 = Math.max(...pts.map((p) => p.y)) + pad;
  // Nunca demasiado pequeña: se ve dónde está la jugada en el campo.
  const minW = Math.max(view.w * 0.3, Math.min(26, view.w * 0.6));
  const minH = Math.max(view.h * 0.3, Math.min(18, view.h * 0.6));
  if (x1 - x0 < minW) {
    const c = (x0 + x1) / 2;
    x0 = c - minW / 2;
    x1 = c + minW / 2;
  }
  if (y1 - y0 < minH) {
    const c = (y0 + y1) / 2;
    y0 = c - minH / 2;
    y1 = c + minH / 2;
  }
  // Dentro de lo que se ve.
  x0 = Math.max(view.x, x0);
  y0 = Math.max(view.y, y0);
  x1 = Math.min(view.x + view.w, x1);
  y1 = Math.min(view.y + view.h, y1);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
