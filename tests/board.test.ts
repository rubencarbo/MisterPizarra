import { describe, expect, it } from 'vitest';
import { newBoard, makePlayer, makeBall, makeLine } from '../src/board/factory';
import { fitCamera, toScreen, toWorld, smoothStroke, project, viewRect, pitchAngle, normAngle } from '../src/board/geometry';
import { playStateAt, posAt, posAtFrame, totalDuration, timeline, opacityAt, visibleInFrame } from '../src/board/animation';
import { insertFrame, removeFrame, moveFrom, duplicateObjects, deleteObjects, alignObjects, setVisibility, keepOnlyFrame } from '../src/board/ops';
import { TACTICS } from '../src/domain/tacticTemplates';
import { buildScene } from '../src/board/scene';
import { hitTest, orientedBounds } from '../src/board/hit';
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
  it('gira de 45° en 45°: ida y vuelta y el campo entero cabe', () => {
    const { doc } = setup();
    expect(pitchAngle(doc.pitch)).toBe(0);
    expect(pitchAngle({ ...doc.pitch, orientation: 'vertical' })).toBe(-90);
    expect(normAngle(-180 - 45)).toBe(135);
    for (let angle = -180; angle < 180; angle += 45) {
      const pitch = { ...doc.pitch, angle };
      const cam = fitCamera(pitch, 390, 520);
      const w = { x: 12.3, y: 45.6 };
      const back = toWorld(cam, toScreen(cam, w));
      expect(back.x).toBeCloseTo(w.x, 6);
      expect(back.y).toBeCloseTo(w.y, 6);
      const r = viewRect(pitch);
      for (const [x, y] of [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]]) {
        const p = toScreen(cam, { x, y });
        expect(p.x).toBeGreaterThan(-0.5);
        expect(p.x).toBeLessThan(390.5);
        expect(p.y).toBeGreaterThan(-0.5);
        expect(p.y).toBeLessThan(520.5);
      }
    }
  });
  it('a 45° las fichas siguen de pie y se tocan donde se ven', () => {
    const { doc, a } = setup();
    const pitch = { ...doc.pitch, angle: -45 };
    const cam = fitCamera(pitch, 600, 600);
    const items = buildScene({ ...doc, pitch }, { state: { from: 0, to: 0, alpha: 0 } });
    // El centro de la ficha cae sobre ella con cualquier giro.
    expect(hitTest(items, { x: a.x, y: a.y }, 0.1, cam.rot)).toBe(a.id);
    const it = items.find((i) => i.id === a.id)!;
    const b = orientedBounds(it, cam.rot)!;
    expect(b.x).toBeLessThan(a.x);
    expect(b.x + b.w).toBeGreaterThan(a.x);
  });
});

describe('cámara 3D', () => {
  it('ida y vuelta mundo ↔ pantalla sobre el suelo y a una altura', () => {
    const { doc } = setup();
    for (const yaw of [-45, 45, 135, -135]) {
      const cam = fitCamera(doc.pitch, 390, 520, 1.4, { x: 12, y: -8 }, { yaw });
      for (const w of [{ x: 12.3, y: 45.6 }, { x: 90, y: 3 }, { x: 52.5, y: 34 }]) {
        const back = toWorld(cam, toScreen(cam, w));
        expect(back.x).toBeCloseTo(w.x, 6);
        expect(back.y).toBeCloseTo(w.y, 6);
        const up = project(cam, w.x, w.y, 1.5);
        const back2 = toWorld(cam, up, 1.5);
        expect(back2.x).toBeCloseTo(w.x, 6);
        expect(back2.y).toBeCloseTo(w.y, 6);
      }
    }
  });

  it('cabe en la pantalla y lo lejano se ve más pequeño', () => {
    const { doc } = setup();
    const cam = fitCamera(doc.pitch, 390, 520, 1, { x: 0, y: 0 }, { yaw: -45 });
    const r = viewRect(doc.pitch);
    for (const [x, y] of [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]]) {
      const p = project(cam, x, y);
      expect(p.x).toBeGreaterThan(-0.5);
      expect(p.x).toBeLessThan(390.5);
      expect(p.y).toBeGreaterThan(-0.5);
      expect(p.y).toBeLessThan(520.5);
    }
    // Con yaw −45° la portería derecha queda al fondo (arriba): más pequeña.
    const far = project(cam, 105, 34);
    const near = project(cam, 0, 34);
    expect(far.y).toBeLessThan(near.y);
    expect(far.k).toBeLessThan(near.k);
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

describe('flechas de acción (un solo momento)', () => {
  const twoMoments = () => {
    const { doc: d0, a, b } = setup();
    const pass = { ...makeLine('pass', { x: 30, y: 30, objectId: a.id }, { x: 60, y: 40, objectId: b.id }), frames: [d0.frames[0].id] };
    const ref = makeLine('reference', { x: 10, y: 10 }, { x: 10, y: 60 });
    const doc = { ...d0, objects: [...d0.objects, pass, ref] };
    return { doc: insertFrame(doc, 0).doc, pass, ref };
  };

  it('el pase se ve en su momento y no pasa al siguiente', () => {
    const { doc, pass, ref } = twoMoments();
    const p = doc.objects.find((o) => o.id === pass.id)!;
    expect(p.frames).toEqual([doc.frames[0].id]);
    expect(visibleInFrame(p, doc.frames, 0)).toBe(true);
    expect(visibleInFrame(p, doc.frames, 1)).toBe(false);
    // La línea de referencia sí sigue.
    const r = doc.objects.find((o) => o.id === ref.id)!;
    expect(visibleInFrame(r, doc.frames, 1)).toBe(true);
  });

  it('se mantiene mientras dura la acción y se apaga al final', () => {
    const { doc, pass } = twoMoments();
    const p = doc.objects.find((o) => o.id === pass.id)!;
    expect(opacityAt(p, doc.frames, { from: 0, to: 1, alpha: 0.5 })).toBe(1);
    expect(opacityAt(p, doc.frames, { from: 0, to: 1, alpha: 0.85 })).toBeGreaterThan(0);
    expect(opacityAt(p, doc.frames, { from: 0, to: 1, alpha: 0.85 })).toBeLessThan(1);
    expect(opacityAt(p, doc.frames, { from: 0, to: 1, alpha: 1 })).toBe(0);
  });

  it('pizarras antiguas: la flecha copiada a otros momentos solo se ve en el primero', () => {
    const { doc: d0, a, b } = setup();
    let doc = insertFrame(insertFrame(d0, 0).doc, 1).doc;
    const ids = doc.frames.map((f) => f.id);
    const old = { ...makeLine('run', { x: 30, y: 30, objectId: a.id }, { x: 60, y: 40, objectId: b.id }), frames: ids.slice(1) };
    const legacy = makeLine('pass', { x: 30, y: 30 }, { x: 60, y: 40 });
    doc = { ...doc, objects: [...doc.objects, old, legacy] };
    expect([0, 1, 2].map((i) => visibleInFrame(old, doc.frames, i))).toEqual([false, true, false]);
    expect([0, 1, 2].map((i) => visibleInFrame(legacy, doc.frames, i))).toEqual([true, false, false]);
    // Al quitar el primer momento, la acción de ese momento se va con él.
    const rm = removeFrame(doc, 0);
    expect(rm.objects.some((o) => o.id === legacy.id)).toBe(false);
    expect(rm.objects.some((o) => o.id === old.id)).toBe(true);
    // Dejar estático un momento conserva solo sus flechas.
    const st = keepOnlyFrame(doc, 1);
    expect(st.objects.some((o) => o.id === old.id)).toBe(true);
    expect(st.objects.some((o) => o.id === legacy.id)).toBe(false);
  });

  it('en las plantillas tácticas cada flecha de acción vive en un solo momento', () => {
    for (const tpl of TACTICS) {
      const doc = tpl.build('t');
      for (const o of doc.objects) {
        if (o.type !== 'line' || o.kind === 'reference') continue;
        expect(doc.frames.filter((_, i) => visibleInFrame(o, doc.frames, i)).length).toBe(1);
      }
    }
  });
});
