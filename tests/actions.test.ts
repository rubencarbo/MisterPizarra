import { describe, expect, it } from 'vitest';
import { newBoard, makePlayer, makeBall, makeLine } from '../src/board/factory';
import { posAtFrame, visibleInFrame } from '../src/board/animation';
import { insertFrame, deleteObjects, keepOnlyFrame } from '../src/board/ops';
import { applyAction, animateArrows, reapplyAction } from '../src/board/actions';
import { tokenRadius } from '../src/board/geometry';
import type { BoardDoc, LineObj, PlacedObject, Pt } from '../src/board/model';

/**
 * Jugada de prueba en el campo entero: el 2 (con balón) pasa al 10, el 7
 * corre al espacio y el 10 le pasa en carrera.
 */
function setup(animated = true) {
  let doc = newBoard('t', 'tactic');
  const r = tokenRadius(doc.pitch);
  const p2 = makePlayer(doc, { x: 30, y: 50 }, 'A');
  doc = { ...doc, objects: [p2] };
  const p10 = makePlayer(doc, { x: 45, y: 34 }, 'A');
  doc = { ...doc, objects: [p2, p10] };
  const p7 = makePlayer(doc, { x: 55, y: 60 }, 'A');
  const ball = makeBall({ x: 30 + r * 1.5, y: 50 });
  doc = { ...doc, objects: [p2, p10, p7, ball] };
  if (animated) doc = insertFrame(doc, 0).doc;
  return { doc, r, p2, p10, p7, ball };
}

const at = (doc: BoardDoc, id: string, i: number): Pt => posAtFrame(doc.objects.find((o) => o.id === id) as PlacedObject, doc.frames, i);
const near = (a: Pt, b: Pt, d: number) => Math.hypot(a.x - b.x, a.y - b.y) <= d;
const line = (doc: BoardDoc, id: string) => doc.objects.find((o) => o.id === id) as LineObj;

describe('flechas que mueven las fichas', () => {
  it('pase: el balón llega a los pies de quien recibe en el momento siguiente', () => {
    const { doc, r, p2, p10, ball } = setup();
    const pass = makeLine('pass', { x: p2.x, y: p2.y, objectId: p2.id }, { x: p10.x, y: p10.y, objectId: p10.id });
    const res = applyAction(doc, pass, 0, r);
    expect(res.frameIndex).toBe(0);
    expect(res.advanced).toBe(false);
    expect(res.moved).toEqual([ball.id]);
    expect(at(res.doc, ball.id, 0)).toEqual({ x: ball.x, y: ball.y });
    expect(near(at(res.doc, ball.id, 1), p10, 1.6 * r)).toBe(true);
    // La flecha es del momento 1 y recuerda lo que mueve.
    const l = line(res.doc, pass.id);
    expect(visibleInFrame(l, res.doc.frames, 0)).toBe(true);
    expect(visibleInFrame(l, res.doc.frames, 1)).toBe(false);
    expect(l.drives).toEqual([ball.id]);
  });

  it('crea el momento siguiente si no existe', () => {
    const { doc, r, p2, p10 } = setup();
    const one = { ...doc, frames: doc.frames.slice(0, 1) };
    const pass = makeLine('pass', { x: p2.x, y: p2.y, objectId: p2.id }, { x: p10.x, y: p10.y, objectId: p10.id });
    const res = applyAction(one, pass, 0, r);
    expect(res.doc.frames.length).toBe(2);
  });

  it('conducción: el jugador y su balón van al final de la flecha', () => {
    const { doc, r, p2, ball } = setup();
    const end = { x: 42, y: 56 };
    const res = applyAction(doc, makeLine('dribble', { x: p2.x, y: p2.y, objectId: p2.id }, end), 0, r);
    expect(at(res.doc, p2.id, 1)).toEqual(end);
    expect(near(at(res.doc, ball.id, 1), end, 1.6 * r)).toBe(true);
    expect(res.noBall).toBe(false);
  });

  it('carrera: solo se mueve el jugador', () => {
    const { doc, r, p7, ball } = setup();
    const end = { x: 70, y: 52 };
    const res = applyAction(doc, makeLine('run', { x: p7.x, y: p7.y, objectId: p7.id }, end), 0, r);
    expect(at(res.doc, p7.id, 1)).toEqual(end);
    expect(at(res.doc, ball.id, 1)).toEqual({ x: ball.x, y: ball.y });
  });

  it('pase y desmarque a la vez; el pase del que recibe sigue en el momento siguiente', () => {
    const { doc, r, p2, p10, p7, ball } = setup();
    let d = applyAction(doc, makeLine('pass', { x: p2.x, y: p2.y, objectId: p2.id }, { x: p10.x, y: p10.y, objectId: p10.id }), 0, r).doc;
    const runEnd = { x: 72, y: 50 };
    const run = applyAction(d, makeLine('run', { x: p7.x, y: p7.y, objectId: p7.id }, runEnd), 0, r);
    expect(run.frameIndex).toBe(0);
    d = run.doc;
    // El 10 aún no tiene el balón en el momento 1: su pase pasa al momento 2.
    const pass2 = makeLine('pass', { x: p10.x, y: p10.y, objectId: p10.id }, { x: p7.x, y: p7.y, objectId: p7.id });
    const res = applyAction(d, pass2, 0, r);
    expect(res.advanced).toBe(true);
    expect(res.frameIndex).toBe(1);
    expect(res.doc.frames.length).toBe(3);
    // El balón llega a donde está el 7 tras su carrera.
    expect(near(at(res.doc, ball.id, 2), runEnd, 1.6 * r)).toBe(true);
    expect(visibleInFrame(line(res.doc, pass2.id), res.doc.frames, 1)).toBe(true);
  });

  it('pase al hueco: si quien recibe corre en ese momento, el balón va a donde llega', () => {
    const { doc, r, p2, p7, ball } = setup();
    const runEnd = { x: 70, y: 48 };
    let d = applyAction(doc, makeLine('run', { x: p7.x, y: p7.y, objectId: p7.id }, runEnd), 0, r).doc;
    const pass = makeLine('pass', { x: p2.x, y: p2.y, objectId: p2.id }, { x: p7.x, y: p7.y, objectId: p7.id });
    d = applyAction(d, pass, 0, r).doc;
    expect(near(at(d, ball.id, 1), runEnd, 1.6 * r)).toBe(true);
    // La flecha del pase apunta al espacio (donde llega), no a donde está ahora.
    expect(line(d, pass.id).to.objectId).toBeUndefined();
    expect(near(line(d, pass.id).to, runEnd, 0.01)).toBe(true);
  });

  it('pase al hueco en el otro orden: primero el pase y luego la carrera', () => {
    const { doc, r, p2, p7, ball } = setup();
    const pass = makeLine('pass', { x: p2.x, y: p2.y, objectId: p2.id }, { x: p7.x, y: p7.y, objectId: p7.id });
    let d = applyAction(doc, pass, 0, r).doc;
    const runEnd = { x: 70, y: 48 };
    const res = applyAction(d, makeLine('run', { x: p7.x, y: p7.y, objectId: p7.id }, runEnd), 0, r);
    expect(res.frameIndex).toBe(0);
    d = res.doc;
    expect(near(at(d, ball.id, 1), runEnd, 1.6 * r)).toBe(true);
    expect(near(line(d, pass.id).to, runEnd, 0.01)).toBe(true);
  });

  it('conducción y pase del mismo jugador: el pase va después', () => {
    const { doc, r, p2, p10, ball } = setup();
    const end = { x: 40, y: 52 };
    let d = applyAction(doc, makeLine('dribble', { x: p2.x, y: p2.y, objectId: p2.id }, end), 0, r).doc;
    const res = applyAction(d, makeLine('pass', { x: p2.x, y: p2.y, objectId: p2.id }, { x: p10.x, y: p10.y, objectId: p10.id }), 0, r);
    expect(res.frameIndex).toBe(1);
    d = res.doc;
    expect(near(at(d, ball.id, 1), end, 1.6 * r)).toBe(true);
    expect(near(at(d, ball.id, 2), p10, 1.6 * r)).toBe(true);
  });

  it('pase sin balón cerca: solo se dibuja la flecha', () => {
    const { doc, r, p7, p10 } = setup();
    const res = applyAction(doc, makeLine('pass', { x: p7.x, y: p7.y, objectId: p7.id }, { x: p10.x, y: p10.y, objectId: p10.id }), 0, r);
    expect(res.noBall).toBe(true);
    expect(res.moved).toEqual([]);
  });

  it('el balón sigue a quien recibe aunque este se mueva después', () => {
    const { doc, r, p2, p10, p7, ball } = setup();
    // 2 → 10 y 10 → 7 (dos momentos); luego se añade la carrera del 7 en el primero.
    let d = applyAction(doc, makeLine('pass', { x: p2.x, y: p2.y, objectId: p2.id }, { x: p10.x, y: p10.y, objectId: p10.id }), 0, r).doc;
    d = applyAction(d, makeLine('pass', { x: p10.x, y: p10.y, objectId: p10.id }, { x: p7.x, y: p7.y, objectId: p7.id }), 0, r).doc;
    const runEnd = { x: 74, y: 44 };
    d = applyAction(d, makeLine('run', { x: p7.x, y: p7.y, objectId: p7.id }, runEnd), 0, r).doc;
    expect(near(at(d, ball.id, 2), runEnd, 1.6 * r)).toBe(true);
  });

  it('borrar la flecha deshace su movimiento', () => {
    const { doc, r, p7 } = setup();
    const run = makeLine('run', { x: p7.x, y: p7.y, objectId: p7.id }, { x: 70, y: 52 });
    const d = applyAction(doc, run, 0, r).doc;
    const back = deleteObjects(d, [run.id]);
    expect(at(back, p7.id, 1)).toEqual({ x: p7.x, y: p7.y });
  });

  it('cambiar el tipo de flecha cambia lo que mueve', () => {
    const { doc, r, p2, ball } = setup();
    const end = { x: 40, y: 58 };
    const l = makeLine('run', { x: p2.x, y: p2.y, objectId: p2.id }, end);
    let d = applyAction(doc, l, 0, r).doc;
    expect(at(d, ball.id, 1)).toEqual({ x: ball.x, y: ball.y });
    d = { ...d, objects: d.objects.map((o) => (o.id === l.id ? { ...o, kind: 'dribble' } : o)) as BoardDoc['objects'] };
    d = reapplyAction(d, l.id, r);
    expect(at(d, p2.id, 1)).toEqual(end);
    expect(near(at(d, ball.id, 1), end, 1.6 * r)).toBe(true);
  });

  it('al pasar a «con movimiento», las flechas dibujadas se convierten en jugada', () => {
    const { doc, r, p2, p10, p7, ball } = setup(false);
    // Dibujadas en otro orden: primero el segundo pase.
    const pass2 = makeLine('pass', { x: p10.x, y: p10.y, objectId: p10.id }, { x: p7.x, y: p7.y, objectId: p7.id });
    const pass1 = makeLine('pass', { x: p2.x, y: p2.y, objectId: p2.id }, { x: p10.x, y: p10.y, objectId: p10.id });
    const still = { ...doc, objects: [...doc.objects, { ...pass2, frames: [doc.frames[0].id] }, { ...pass1, frames: [doc.frames[0].id] }] };
    const res = animateArrows(still, r);
    expect(res.count).toBe(2);
    expect(res.doc.frames.length).toBe(3);
    expect(near(at(res.doc, ball.id, 1), p10, 1.6 * r)).toBe(true);
    expect(near(at(res.doc, ball.id, 2), p7, 1.6 * r)).toBe(true);
    // Y al volver a estática quedan como dibujo (sin movimiento guardado).
    const flat = keepOnlyFrame(res.doc, 0);
    expect(flat.objects.filter((o) => o.type === 'line').every((o) => !(o as LineObj).drives)).toBe(true);
  });
});
