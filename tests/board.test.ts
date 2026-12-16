import { describe, expect, it } from 'vitest';
import { newBoard, makePlayer, makeBall, makeLine } from '../src/board/factory';
import { fitCamera, toScreen, toWorld, smoothStroke } from '../src/board/geometry';
import { playStateAt, posAt, posAtFrame, totalDuration, timeline } from '../src/board/animation';
import { insertFrame, removeFrame, moveFrom, duplicateObjects, deleteObjects, alignObjects, setVisibility } from '../src/board/ops';
import { buildScene } from '../src/board/scene';
import { hitTest } from '../src/board/hit';
import { boardToSVG } from '../src/board/render-svg';
import type { PlayerObj } from '../src/board/model';

function setup() {
  let doc = newBoard('t', 'tactic');
  const a = makePlayer(doc, { x: 30, y: 30 }, 'A');
  doc = { ...doc, objects: [a] };
  const b = makePlayer(doc, { x: 60, y: 40 }, 'B');
  // El balón, a unos pasos del jugador A (con las fichas actuales no se solapan).
  const ball = makeBall({ x: 32.5, y: 32.5 });
  doc = { ...doc, objects: [a, b, ball] };
  return { doc, a, b, ball };
}

describe('cámara', () => {
  it('ida y vuelta mundo ↔ pantalla en horizontal y vertical', () => {
    const { doc } = setup();
    for (const orientation of ['horizontal', 'vertical'] as const) {
      const cam = fitCamera({ ...doc.pitch, orientation }, 800, 600, 1.7, { x: 20, y: -15 });
      const w = { x: 12.3, y: 45.6 };
      const back = toWorld(cam, toScreen(cam, w));
      expect(back.x).toBeCloseTo(w.x, 6);
      expect(back.y).toBeCloseTo(w.y, 6);
    }
  });
  it('en vertical la portería derecha queda arriba', () => {
    const { doc } = setup();
    const cam = fitCamera({ ...doc.pitch, orientation: 'vertical' }, 400, 800);
    expect(toScreen(cam, { x: 105, y: 34 }).y).toBeLessThan(toScreen(cam, { x: 0, y: 34 }).y);
  });
});

describe('animación', () => {
  it('los momentos heredan posiciones e interpolan', () => {
    const { doc: d0, a } = setup();
    const { doc: d1, index } = insertFrame(d0, 0);
    expect(index).toBe(1);
    const moved = moveFrom(d1, [a.id], { x: 10, y: 0 }, 1);
    const pa = moved.objects.find((o) => o.id === a.id) as PlayerObj;
    expect(posAtFrame(pa, moved.frames, 0)).toEqual({ x: 30, y: 30 });
    expect(posAtFrame(pa, moved.frames, 1)).toEqual({ x: 40, y: 30 });
    const tl = timeline(moved.frames);
    const mid = (tl[1].start + tl[1].arrive) / 2;
    const p = posAt(pa, moved.frames, playStateAt(moved.frames, mid));
    expect(p.x).toBeCloseTo(35, 5);
    expect(totalDuration(moved.frames)).toBeCloseTo(tl[1].end, 6);
    // Un tercer momento sin cambios mantiene la posición.
    const { doc: d2 } = insertFrame(moved, 1);
    const pa2 = d2.objects.find((o) => o.id === a.id) as PlayerObj;
    expect(posAtFrame(pa2, d2.frames, 2)).toEqual({ x: 40, y: 30 });
  });

  it('eliminar el primer momento promueve el siguiente a base', () => {
    const { doc: d0, a } = setup();
    const { doc: d1 } = insertFrame(d0, 0);
    const moved = moveFrom(d1, [a.id], { x: 5, y: 5 }, 1);
    const r = removeFrame(moved, 0);
    expect(r.frames).toHaveLength(1);
    const pa = r.objects.find((o) => o.id === a.id) as PlayerObj;
    expect(pa.x).toBe(35);
    expect(pa.kf).toBeUndefined();
  });

  it('visibilidad por momentos', () => {
    const { doc: d0, ball } = setup();
    const { doc: d1 } = insertFrame(d0, 0);
    const d2 = setVisibility(d1, [ball.id], 'only', 1);
    const s0 = buildScene(d2, { state: { from: 0, to: 0, alpha: 0 } });
    const s1 = buildScene(d2, { state: { from: 1, to: 1, alpha: 0 } });
    expect(s0.some((i) => i.id === ball.id)).toBe(false);
    expect(s1.some((i) => i.id === ball.id)).toBe(true);
  });
});

describe('edición', () => {
  it('duplicar mantiene anclajes internos y borrar libera los externos', () => {
    const { doc: d0, a, b } = setup();
    const line = makeLine('pass', { x: 30, y: 30, objectId: a.id }, { x: 60, y: 40, objectId: b.id });
    const doc = { ...d0, objects: [...d0.objects, line] };
    const dup = duplicateObjects(doc, [a.id, line.id], { x: 2, y: 2 });
    const newLine = dup.doc.objects.find((o) => o.id === dup.ids[1]);
    expect(newLine?.type).toBe('line');
    if (newLine?.type === 'line') {
      expect(newLine.from.objectId).toBe(dup.ids[0]);
      expect(newLine.to.objectId).toBeUndefined();
    }
    const del = deleteObjects(doc, [b.id]);
    const l2 = del.objects.find((o) => o.id === line.id);
    if (l2?.type === 'line') {
      expect(l2.to.objectId).toBeUndefined();
      expect(l2.to.x).toBeCloseTo(60);
    }
  });

  it('alinear en ejes de pantalla', () => {
    const { doc, a, b } = setup();
    const r = alignObjects(doc, [a.id, b.id], 'top', 0, 0);
    const ys = r.objects.filter((o) => o.type === 'player').map((o) => (o as PlayerObj).y);
    expect(ys).toEqual([30, 30]);
  });

  it('detecta toques sobre fichas, incluida la orientación vertical', () => {
    const { doc, a } = setup();
    const items = buildScene(doc, { state: { from: 0, to: 0, alpha: 0 } });
    expect(hitTest(items, { x: 30.3, y: 29.8 }, 0.2, 0)).toBe(a.id);
    expect(hitTest(items, { x: 30.3, y: 29.8 }, 0.2, -90)).toBe(a.id);
    expect(hitTest(items, { x: 80, y: 10 }, 0.2, 0)).toBeNull();
  });

  it('suaviza trazos a mano alzada', () => {
    const pts = [0, 0, 0.01, 0.01, 1, 0, 2, 1, 3, 0];
    const out = smoothStroke(pts, 0.05);
    expect(out.length).toBeGreaterThan(4);
    expect(out[0]).toBe(0);
    expect(out[out.length - 2]).toBe(3);
  });

  it('genera SVG', () => {
    const { doc } = setup();
    const svg = boardToSVG(doc, 0, 300);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('<circle');
  });
});
