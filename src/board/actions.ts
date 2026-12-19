/**
 * Flechas que mueven las fichas (pizarras con movimiento).
 *
 * Una flecha de acción dibujada en el momento i cuenta lo que pasa hasta el
 * momento i+1, y la propia flecha deja hecho ese movimiento:
 *
 * - Pase y tiro: el balón de quien pasa viaja hasta quien recibe (a sus pies)
 *   o hasta el punto donde se suelta la flecha.
 * - Conducción: el jugador y su balón van hasta el final de la flecha.
 * - Carrera (y desmarque, presión, trayectoria defensiva): solo el jugador.
 *
 * Para que crear una jugada sea fácil, el momento se elige solo:
 * - Flechas de jugadores distintos en el mismo momento ocurren a la vez (un
 *   pase y, mientras tanto, el desmarque de un compañero).
 * - Si la flecha sale de quien recibe el balón en ese momento, o de alguien
 *   que ya se mueve en él, la jugada sigue en el momento siguiente (que se
 *   crea si hace falta): pase, control y pase; conducción y pase…
 * - Un pase a un compañero que corre va a donde llega (pase al hueco).
 *
 * Cada flecha recuerda qué fichas mueve (`drives`): al borrarla se deshace su
 * movimiento y al cambiarla (tipo o extremos) se recalcula.
 */
import type { BallObj, BoardDoc, BoardObject, LineKind, LineObj, PlacedObject, PlayerObj, Pt } from './model';
import { isPlaced } from './model';
import { firstFrameIndex, isAction, posAtFrame, visibleInFrame } from './animation';
import { clearKeyframe, getObj, insertFrame, touch, withPosition } from './ops';

/** Mueven al jugador (sin balón). */
const RUN_KINDS: LineKind[] = ['run', 'unmark', 'press', 'defensive'];
/** Mueven el balón. */
const BALL_KINDS: LineKind[] = ['pass', 'shot'];

/** ¿Este tipo de flecha mueve alguna ficha en una pizarra con movimiento? */
export const isMoveKind = (k: LineKind) => k === 'dribble' || RUN_KINDS.includes(k) || BALL_KINDS.includes(k);

/** Distancia (en radios de ficha) a la que un balón se considera «de» un jugador. */
const BALL_REACH = 2.6;
/** Distancia (en radios) entre el jugador y el balón que tiene en los pies. */
const AT_FEET = 1.5;

export interface ActionOutcome {
  doc: BoardDoc;
  /** Momento en que ha quedado la flecha (posterior si la jugada sigue desde quien recibe). */
  frameIndex: number;
  /** La jugada ha pasado al momento siguiente. */
  advanced: boolean;
  /** Pase o conducción sin balón cerca de quien lo hace. */
  noBall: boolean;
  /** Fichas que se mueven con esta flecha. */
  moved: string[];
}

interface Move {
  id: string;
  to: Pt;
}

interface Plan {
  advance?: boolean;
  moves: Move[];
  noBall: boolean;
  /** Nuevo extremo final (libre) de la flecha: pase al hueco. */
  to?: Pt;
  /** Otras flechas cuyo balón se redirige (pase a quien ahora corre). */
  retarget: { lineId: string; ballId: string; to: Pt; ballTo: Pt }[];
}

const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const len = (v: Pt) => Math.hypot(v.x, v.y);
const unit = (v: Pt, fallback: Pt = { x: -1, y: 0 }): Pt => {
  const l = len(v);
  return l < 1e-6 ? fallback : { x: v.x / l, y: v.y / l };
};
const along = (p: Pt, dir: Pt, d: number): Pt => ({ x: p.x + dir.x * d, y: p.y + dir.y * d });

function pos(doc: BoardDoc, o: PlacedObject, i: number): Pt {
  return posAtFrame(o, doc.frames, i);
}

/** Flechas de movimiento que ocurren en el momento i (sin contar `skip`). */
function actionsIn(doc: BoardDoc, i: number, skip?: string): LineObj[] {
  return doc.objects.filter((o): o is LineObj => o.type === 'line' && o.id !== skip && isAction(o) && !!o.drives && firstFrameIndex(o, doc.frames) === i);
}

/** ¿Alguna flecha ya mueve esta ficha entre el momento i y el siguiente? */
function drivenIn(doc: BoardDoc, id: string, i: number, skip?: string): boolean {
  return actionsIn(doc, i, skip).some((l) => l.drives!.includes(id));
}

/** Balón más cercano a un punto en el momento i (si está a su alcance). */
function ballNear(doc: BoardDoc, p: Pt, i: number, r: number): BallObj | null {
  let best: BallObj | null = null;
  let bestD = BALL_REACH * r;
  for (const o of doc.objects) {
    if (o.type !== 'ball' || !visibleInFrame(o, doc.frames, i)) continue;
    const d = len(sub(pos(doc, o, i), p));
    if (d <= bestD) {
      best = o;
      bestD = d;
    }
  }
  return best;
}

/** Jugador más cercano a un punto en el momento i (si está a su alcance). */
function playerNear(doc: BoardDoc, p: Pt, i: number, r: number): PlayerObj | null {
  let best: PlayerObj | null = null;
  let bestD = BALL_REACH * r;
  for (const o of doc.objects) {
    if (o.type !== 'player' || !visibleInFrame(o, doc.frames, i)) continue;
    const d = len(sub(pos(doc, o, i), p));
    if (d <= bestD) {
      best = o;
      bestD = d;
    }
  }
  return best;
}

/**
 * Adónde va la flecha en el momento siguiente: a una ficha (y dónde estará)
 * o a un punto. Si apunta a un compañero que corre en ese momento (o a donde
 * llega su carrera), el destino es su llegada: pase al hueco.
 */
function targetOf(doc: BoardDoc, line: LineObj, k: number, r: number, skip: string): { obj?: PlacedObject; at: Pt; space?: Pt } {
  const next = Math.min(k + 1, doc.frames.length - 1);
  const t = line.to.objectId ? getObj(doc, line.to.objectId) : undefined;
  if (t && isPlaced(t)) {
    const at = pos(doc, t, next);
    return { obj: t, at, space: drivenIn(doc, t.id, k, skip) ? at : undefined };
  }
  const end = { x: line.to.x, y: line.to.y };
  if (k + 1 < doc.frames.length) {
    for (const l of actionsIn(doc, k, skip)) {
      for (const id of l.drives!) {
        const o = getObj(doc, id);
        if (o?.type !== 'player') continue;
        const arrive = pos(doc, o, k + 1);
        if (len(sub(arrive, end)) <= 2 * r) return { obj: o, at: arrive, space: arrive };
      }
    }
  }
  return { at: end };
}

/** Qué mueve la flecha si ocurre en el momento k (o si debe pasar al siguiente). */
function planAt(doc: BoardDoc, line: LineObj, k: number, r: number, canAdvance: boolean): Plan {
  const skip = line.id;
  const hasNext = k + 1 < doc.frames.length;
  const may = canAdvance && hasNext;
  const from = line.from.objectId ? getObj(doc, line.from.objectId) : undefined;
  const fromPt = from && isPlaced(from) ? pos(doc, from, k) : { x: line.from.x, y: line.from.y };
  const none: Plan = { moves: [], noBall: false, retarget: [] };

  if (BALL_KINDS.includes(line.kind)) {
    let ball: BallObj | null = null;
    let passer: PlayerObj | null = from?.type === 'player' ? from : null;
    if (from?.type === 'ball') {
      if (may && drivenIn(doc, from.id, k, skip)) return { ...none, advance: true };
      ball = from;
      passer = playerNear(doc, fromPt, k, r);
    } else {
      const b0 = ballNear(doc, fromPt, k, r);
      if (b0 && !drivenIn(doc, b0.id, k, skip)) ball = b0;
      else {
        // Aún no tiene el balón: lo recibe en este momento, así que pasa después.
        if (may && passer && ballNear(doc, pos(doc, passer, k + 1), k + 1, r)) return { ...none, advance: true };
        ball = b0;
      }
    }
    if (!ball) return { ...none, noBall: true };
    const tg = targetOf(doc, line, k, r, skip);
    const origin = passer ? pos(doc, passer, k) : pos(doc, ball, k);
    const to = tg.obj?.type === 'player' ? along(tg.at, unit(sub(origin, tg.at)), AT_FEET * r) : tg.at;
    return { moves: [{ id: ball.id, to }], noBall: false, to: tg.space, retarget: [] };
  }

  if (line.kind === 'dribble' || RUN_KINDS.includes(line.kind)) {
    let player: PlayerObj | null = from?.type === 'player' ? from : null;
    // Conducción que empieza en el balón: la hace el jugador que lo tiene.
    if (!player && from?.type === 'ball' && line.kind === 'dribble') player = playerNear(doc, fromPt, k, r);
    if (!player) {
      if (from?.type === 'ball' && line.kind === 'dribble') return { moves: [{ id: from.id, to: { x: line.to.x, y: line.to.y } }], noBall: false, retarget: [] };
      return none;
    }
    // Ya se mueve en este momento: esta flecha es lo siguiente que hace.
    if (may && drivenIn(doc, player.id, k, skip)) return { ...none, advance: true };
    const start = pos(doc, player, k);
    let ball: BallObj | null = null;
    if (line.kind === 'dribble') {
      const b0 = ballNear(doc, start, k, r);
      if (b0 && !drivenIn(doc, b0.id, k, skip)) ball = b0;
      else if (may && ballNear(doc, pos(doc, player, k + 1), k + 1, r)) return { ...none, advance: true };
    }
    // Destino: el final de la flecha; si apunta a una ficha, se queda a su lado.
    const tg = line.to.objectId ? targetOf(doc, line, k, r, skip) : { at: { x: line.to.x, y: line.to.y } as Pt, obj: undefined };
    const gap = tg.obj?.type === 'ball' ? AT_FEET * r : tg.obj ? 2.3 * r : 0;
    const dest = gap ? along(tg.at, unit(sub(start, tg.at)), gap) : tg.at;
    const moves: Move[] = [{ id: player.id, to: dest }];
    if (ball) moves.push({ id: ball.id, to: along(dest, unit(sub(dest, start), { x: 1, y: 0 }), AT_FEET * r) });
    const plan: Plan = { moves, noBall: line.kind === 'dribble' && !ball, retarget: [] };
    // Si en este momento le pasan el balón, el pase va a donde llega.
    if (!ball && line.kind !== 'press') {
      for (const l of actionsIn(doc, k, skip)) {
        if (!BALL_KINDS.includes(l.kind) || l.to.objectId !== player.id) continue;
        const ballId = l.drives!.find((id) => getObj(doc, id)?.type === 'ball');
        if (!ballId) continue;
        const pf = l.from.objectId ? getObj(doc, l.from.objectId) : undefined;
        const origin = pf && isPlaced(pf) ? pos(doc, pf, k) : { x: l.from.x, y: l.from.y };
        plan.retarget.push({ lineId: l.id, ballId, to: dest, ballTo: along(dest, unit(sub(origin, dest)), AT_FEET * r) });
      }
    }
    return plan;
  }
  return none;
}

function setAt(doc: BoardDoc, id: string, index: number, p: Pt): BoardDoc {
  return touch(
    doc,
    doc.objects.map((o) => (o.id === id && isPlaced(o) ? withPosition(o, doc, index, p) : o)),
  );
}

function commit(doc: BoardDoc, line: LineObj, k: number, plan: Plan, at?: number): BoardDoc {
  let d = doc;
  if (plan.moves.length && k + 1 >= d.frames.length) d = insertFrame(d, k).doc;
  for (const m of plan.moves) d = setAt(d, m.id, k + 1, m.to);
  for (const rt of plan.retarget) {
    d = setAt(d, rt.ballId, k + 1, rt.ballTo);
    d = touch(
      d,
      d.objects.map((o) => (o.id === rt.lineId && o.type === 'line' ? { ...o, to: { x: rt.to.x, y: rt.to.y } } : o)),
    );
  }
  const placed: LineObj = {
    ...line,
    frames: [d.frames[k].id],
    drives: plan.moves.map((m) => m.id),
    to: plan.to ? { x: plan.to.x, y: plan.to.y } : line.to,
  };
  const objects = [...d.objects];
  if (at !== undefined && at >= 0) objects.splice(at, 0, placed);
  else objects.push(placed);
  return touch(d, objects);
}

/**
 * Añade una flecha de acción dibujada en el momento `frameIndex` de una
 * pizarra con movimiento y deja hecho su movimiento. `r` es el radio de las
 * fichas (en metros) para saber qué balón tiene cada jugador.
 */
export function applyAction(doc: BoardDoc, line: LineObj, frameIndex: number, r: number): ActionOutcome {
  let k = Math.max(0, Math.min(frameIndex, doc.frames.length - 1));
  let plan = planAt(doc, line, k, r, true);
  for (let guard = 0; plan.advance && guard < 60; guard++) {
    k++;
    plan = planAt(doc, line, k, r, true);
  }
  let d = commit(doc, line, k, plan);
  // Los pases (de cualquier momento) a quien se acaba de mover le siguen.
  const players = plan.moves.filter((m) => getObj(d, m.id)?.type === 'player').map((m) => m.id);
  if (players.length) d = syncPasses(d, r, new Set(players));
  return { doc: d, frameIndex: k, advanced: k > frameIndex, noBall: plan.noBall, moved: plan.moves.map((m) => m.id) };
}

/**
 * El balón de un pase a un compañero llega a sus pies aunque el compañero se
 * haya movido después de dibujar el pase. `ids`: solo los pases a esas fichas.
 */
export function syncPasses(doc: BoardDoc, r: number, ids?: Set<string>): BoardDoc {
  let d = doc;
  for (const l of doc.objects) {
    if (l.type !== 'line' || !l.drives || !BALL_KINDS.includes(l.kind) || !l.to.objectId) continue;
    if (ids && !ids.has(l.to.objectId)) continue;
    const fi = firstFrameIndex(l, d.frames);
    if (fi < 0 || fi + 1 >= d.frames.length) continue;
    const q = getObj(d, l.to.objectId);
    const ball = l.drives.map((id) => getObj(d, id)).find((o): o is BallObj => o?.type === 'ball');
    if (q?.type !== 'player' || !ball) continue;
    const pf = l.from.objectId ? getObj(d, l.from.objectId) : undefined;
    const origin = pf && isPlaced(pf) ? pos(d, pf, fi) : { x: l.from.x, y: l.from.y };
    const at = pos(d, q, fi + 1);
    const want = along(at, unit(sub(origin, at)), AT_FEET * r);
    if (len(sub(pos(d, ball, fi + 1), want)) > 0.01) d = setAt(d, ball.id, fi + 1, want);
  }
  return d;
}

/** Deshace el movimiento que hace una flecha (sin quitarla). */
export function clearDrives(doc: BoardDoc, line: LineObj): BoardDoc {
  if (!line.drives?.length) return doc;
  const fi = firstFrameIndex(line, doc.frames);
  if (fi < 0 || fi + 1 >= doc.frames.length) return doc;
  return clearKeyframe(doc, line.drives, fi + 1);
}

/**
 * Recalcula el movimiento de una flecha que ha cambiado (tipo o extremos),
 * en su mismo momento. Las flechas que solo se dibujan no cambian nada.
 */
export function reapplyAction(doc: BoardDoc, lineId: string, r: number): BoardDoc {
  const i = doc.objects.findIndex((o) => o.id === lineId);
  const line = doc.objects[i];
  if (!line || line.type !== 'line' || !line.drives || doc.frames.length < 2) return doc;
  const k = Math.max(0, firstFrameIndex(line, doc.frames));
  let d = clearDrives(doc, line);
  d = touch(
    d,
    d.objects.filter((o) => o.id !== lineId),
  );
  if (!isAction(line)) return touch(d, [...d.objects.slice(0, i), { ...line, drives: undefined }, ...d.objects.slice(i)]);
  // Sin crear momentos nuevos ni cambiar de momento: solo se rehace su efecto.
  const plan = k + 1 < d.frames.length ? planAt(d, line, k, r, false) : { moves: [], noBall: false, retarget: [] };
  return commit(d, line, k, plan, i);
}

/**
 * Al pasar una pizarra estática a «con movimiento»: las flechas de acción que
 * ya había (solo dibujadas) se convierten en movimiento, en orden. Las que aún
 * no pueden moverse (el pase de quien todavía no tiene el balón) se intentan
 * de nuevo después de las demás.
 */
export function animateArrows(doc: BoardDoc, r: number): { doc: BoardDoc; count: number } {
  const arrows = doc.objects.filter((o): o is LineObj => o.type === 'line' && isAction(o) && !o.drives && firstFrameIndex(o, doc.frames) === 0 && isMoveKind(o.kind));
  if (!arrows.length) return { doc, count: 0 };
  const ids = new Set(arrows.map((a) => a.id));
  let d = touch(
    doc,
    doc.objects.filter((o) => !ids.has(o.id)),
  );
  let pending = arrows;
  let count = 0;
  while (pending.length) {
    const later: LineObj[] = [];
    for (const a of pending) {
      const res = applyAction(d, { ...a, frames: undefined }, 0, r);
      if ((res.noBall || !res.moved.length) && pending.length > 1 && later.length < pending.length - 1) {
        later.push(a);
        continue;
      }
      d = res.doc;
      if (res.moved.length) count++;
    }
    if (later.length === pending.length) {
      for (const a of later) d = applyAction(d, { ...a, frames: undefined }, 0, r).doc;
      break;
    }
    pending = later;
  }
  return { doc: d, count };
}

/** ¿El objeto es una flecha de movimiento (que mueve fichas)? */
export const isDriving = (o: BoardObject): o is LineObj => o.type === 'line' && !!o.drives;
