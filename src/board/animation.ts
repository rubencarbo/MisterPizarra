import type { BoardDoc, BoardObject, Frame, PlacedObject, Pt } from './model';
import { isPlaced } from './model';

/**
 * Línea de tiempo:
 *   t=0 → momento 1 (espera hold₁) → transición duration₂ → momento 2 (espera hold₂) → …
 */
export interface TimelineSegment {
  index: number; // índice del momento de destino
  start: number; // inicio de la transición
  arrive: number; // llegada al momento
  end: number; // fin de la espera
}

export function timeline(frames: Frame[]): TimelineSegment[] {
  const out: TimelineSegment[] = [];
  let t = 0;
  frames.forEach((f, i) => {
    const trans = i === 0 ? 0 : Math.max(0, f.duration);
    const start = t;
    const arrive = start + trans;
    const end = arrive + Math.max(0, f.hold);
    out.push({ index: i, start, arrive, end });
    t = end;
  });
  return out;
}

export function totalDuration(frames: Frame[]): number {
  const tl = timeline(frames);
  return tl.length ? tl[tl.length - 1].end : 0;
}

/** Momento de inicio (llegada) de cada fotograma clave. */
export function frameTime(frames: Frame[], index: number): number {
  const tl = timeline(frames);
  return tl[Math.max(0, Math.min(index, tl.length - 1))]?.arrive ?? 0;
}

/**
 * Estado de reproducción en el instante t: entre qué momentos estamos y qué
 * fracción de la transición se ha completado (con suavizado).
 */
export interface PlayState {
  from: number;
  to: number;
  alpha: number; // 0 → en `from`, 1 → en `to`
}

export const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

export function playStateAt(frames: Frame[], t: number): PlayState {
  const tl = timeline(frames);
  if (!tl.length) return { from: 0, to: 0, alpha: 0 };
  for (let i = 1; i < tl.length; i++) {
    const seg = tl[i];
    if (t < seg.start) return { from: i - 1, to: i - 1, alpha: 0 };
    if (t < seg.arrive) {
      const raw = (t - seg.start) / Math.max(0.0001, seg.arrive - seg.start);
      return { from: i - 1, to: i, alpha: easeInOut(raw) };
    }
  }
  // Tras la llegada al último momento (o dentro de su espera).
  let idx = 0;
  for (let i = 0; i < tl.length; i++) if (t >= tl[i].arrive) idx = i;
  return { from: idx, to: idx, alpha: 0 };
}

export function frameState(index: number): PlayState {
  return { from: index, to: index, alpha: 0 };
}

/** Posición de un objeto en un momento concreto (hereda la anterior definida). */
export function posAtFrame(o: PlacedObject, frames: Frame[], index: number): Pt {
  let p: Pt = { x: o.x, y: o.y };
  if (!o.kf) return p;
  for (let i = 1; i <= index && i < frames.length; i++) {
    const k = o.kf[frames[i].id];
    if (k) p = k;
  }
  return p;
}

export function posAt(o: PlacedObject, frames: Frame[], st: PlayState): Pt {
  const a = posAtFrame(o, frames, st.from);
  if (st.from === st.to || st.alpha === 0) return a;
  const b = posAtFrame(o, frames, st.to);
  return { x: a.x + (b.x - a.x) * st.alpha, y: a.y + (b.y - a.y) * st.alpha };
}

/**
 * Flechas de acción (pase, conducción, carrera, tiro…): son algo puntual, así
 * que solo se ven en su momento y mientras dura el movimiento hacia el
 * siguiente. Las líneas de referencia, zonas y dibujos a mano no.
 */
export function isAction(o: BoardObject): boolean {
  return o.type === 'line' && o.kind !== 'reference';
}

/** Momento en que aparece un objeto (−1 si en ninguno). */
export function firstFrameIndex(o: BoardObject, frames: Frame[]): number {
  if (!o.frames) return 0;
  return frames.findIndex((f) => o.frames!.includes(f.id));
}

/** ¿Forma parte el objeto de ese momento? (sin contar si está oculto). */
export function inFrame(o: BoardObject, frames: Frame[], index: number): boolean {
  // Una acción vive solo en su primer momento (también en pizarras antiguas
  // en las que la flecha se copiaba a los momentos siguientes).
  if (isAction(o)) return index === firstFrameIndex(o, frames);
  if (!o.frames) return true;
  const f = frames[index];
  return !!f && o.frames.includes(f.id);
}

export function visibleInFrame(o: BoardObject, frames: Frame[], index: number): boolean {
  return !o.hidden && inFrame(o, frames, index);
}

/** Opacidad (0..1) para fundidos de aparición/desaparición entre momentos. */
/** Parte final del paso entre momentos en que una flecha de acción se apaga (o aparece). */
export const ACTION_FADE = 0.3;

export function opacityAt(o: BoardObject, frames: Frame[], st: PlayState): number {
  const a = visibleInFrame(o, frames, st.from) ? 1 : 0;
  if (st.from === st.to) return a;
  const b = visibleInFrame(o, frames, st.to) ? 1 : 0;
  // La flecha de una acción se mantiene mientras se ejecuta y se apaga al final.
  const k = isAction(o) ? Math.min(1, Math.max(0, (st.alpha - (1 - ACTION_FADE)) / ACTION_FADE)) : st.alpha;
  return k >= 1 ? b : a + (b - a) * k;
}

/** Objetos que se mueven entre el momento i-1 y el i (para dibujar estelas). */
export function movesInto(doc: BoardDoc, index: number): { id: string; from: Pt; to: Pt }[] {
  if (index <= 0) return [];
  const out: { id: string; from: Pt; to: Pt }[] = [];
  for (const o of doc.objects) {
    if (!isPlaced(o)) continue;
    if (!visibleInFrame(o, doc.frames, index)) continue;
    const a = posAtFrame(o, doc.frames, index - 1);
    const b = posAtFrame(o, doc.frames, index);
    if (Math.hypot(a.x - b.x, a.y - b.y) > 0.05) out.push({ id: o.id, from: a, to: b });
  }
  return out;
}
