import { describe, expect, it } from 'vitest';
import { newBoard, makePlayer, makeBall, makeEquipment, makeZone } from '../src/board/factory';
import { beautifyStroke } from '../src/board/geometry';
import { boardFacts } from '../src/board/facts';
import { actionBox } from '../src/board/focus';
import { buildScene, teamPaint } from '../src/board/scene';
import { frameState } from '../src/board/animation';
import { insertFrame } from '../src/board/ops';
import { setLang } from '../src/i18n';
import type { BoardDoc, PlayerObj } from '../src/board/model';

/** Trazo con temblor de pulso (determinista). */
const shaky = (f: (t: number) => [number, number], n = 80, amp = 0.25) => {
  const out: number[] = [];
  for (let i = 0; i <= n; i++) {
    const [x, y] = f(i / n);
    out.push(x + Math.sin(i * 1.7) * amp, y + Math.cos(i * 2.3) * amp);
  }
  return out;
};

describe('lápiz: el trazo queda bonito', () => {
  it('una línea casi recta se convierte en una recta', () => {
    const out = beautifyStroke(shaky((t) => [10 + 30 * t, 20 + 5 * t]), 0.3);
    expect(out).toHaveLength(4);
    expect(Math.abs(out[0] - 10)).toBeLessThan(0.5);
    expect(Math.abs(out[2] - 40)).toBeLessThan(0.5);
  });

  it('un círculo a mano alzada se convierte en un círculo limpio y cerrado', () => {
    const out = beautifyStroke(shaky((t) => [50 + 8 * Math.cos(t * 2 * Math.PI), 30 + 8 * Math.sin(t * 2 * Math.PI)], 90), 0.3);
    const pts: [number, number][] = [];
    for (let i = 0; i < out.length; i += 2) pts.push([out[i], out[i + 1]]);
    expect(pts.length).toBeGreaterThan(40);
    expect(pts[0]).toEqual(pts[pts.length - 1]);
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const radii = pts.map((p) => Math.hypot(p[0] - cx, p[1] - cy));
    expect(Math.max(...radii) - Math.min(...radii)).toBeLessThan(0.4);
  });

  it('una «L» conserva la esquina y sus dos tramos quedan rectos', () => {
    const half = (t: number): [number, number] => (t < 0.5 ? [10, 10 + 40 * t] : [10 + 40 * (t - 0.5), 30]);
    const out = beautifyStroke(shaky(half, 80, 0.15), 0.3);
    const pts: [number, number][] = [];
    for (let i = 0; i < out.length; i += 2) pts.push([out[i], out[i + 1]]);
    // Hay un punto cerca de la esquina (10, 30).
    expect(pts.some(([x, y]) => Math.hypot(x - 10, y - 30) < 1.2)).toBe(true);
    // Los puntos del primer tramo siguen en x≈10 (sin redondear la esquina de más).
    const first = pts.filter(([, y]) => y < 26);
    expect(first.every(([x]) => Math.abs(x - 10) < 0.8)).toBe(true);
  });

  it('una curva se suaviza y no pierde sus extremos', () => {
    const raw = shaky((t) => [10 + 40 * t, 30 + 8 * Math.sin(t * Math.PI)], 80, 0.3);
    const out = beautifyStroke(raw, 0.3);
    expect(out.length).toBeGreaterThan(8);
    expect(Math.abs(out[0] - raw[0])).toBeLessThan(0.01);
    expect(Math.abs(out[out.length - 2] - raw[raw.length - 2])).toBeLessThan(0.01);
    // Sin el temblor: el giro entre tramos consecutivos es pequeño.
    let maxTurn = 0;
    for (let i = 2; i + 3 < out.length; i += 2) {
      const a1 = Math.atan2(out[i + 1] - out[i - 1], out[i] - out[i - 2]);
      const a2 = Math.atan2(out[i + 3] - out[i + 1], out[i + 2] - out[i]);
      maxTurn = Math.max(maxTurn, Math.abs(((a2 - a1 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI));
    }
    expect(maxTurn).toBeLessThan(0.6);
  });
});

describe('datos que se leen del dibujo', () => {
  it('cuenta equipos, comodines, porteros, espacio y material', () => {
    setLang('es');
    let doc: BoardDoc = newBoard('t', 'exercise');
    const add = (o: BoardDoc['objects'][number]) => (doc = { ...doc, objects: [...doc.objects, o] });
    for (let i = 0; i < 4; i++) add(makePlayer(doc, { x: 40 + i * 3, y: 30 }, 'A'));
    for (let i = 0; i < 2; i++) add(makePlayer(doc, { x: 40 + i * 3, y: 36 }, 'B'));
    add(makePlayer(doc, { x: 50, y: 40 }, 'C'));
    add(makePlayer(doc, { x: 5, y: 34 }, 'B', true));
    add(makeBall({ x: 41, y: 30 }));
    for (let i = 0; i < 4; i++) add(makeEquipment('cone', { x: 35 + i * 5, y: 25 }));
    add(makeZone('rect', { x: 35, y: 25 }, { x: 55, y: 40 }, '#fff'));
    const f = boardFacts(doc);
    expect(f.teams).toEqual({ A: 4, B: 3, C: 1 });
    expect(f.total).toBe(8);
    expect(f.players).toBe('4 vs 3 (con portero) + 1 comodín');
    expect(f.space).toBe('20 × 15 m');
    expect(f.material).toBe('1 balón, 4 conos');
  });

  it('sin zona, el espacio es la parte del campo que se ve', () => {
    setLang('es');
    const doc = newBoard('t', 'tactic');
    expect(boardFacts(doc).space).toBe('Campo completo');
    expect(boardFacts(doc).players).toBe('');
  });
});

describe('vista 3D: zona de la acción', () => {
  it('encuadra el balón y a quien está cerca, no a los lejanos', () => {
    let doc = newBoard('t', 'tactic');
    const near = makePlayer(doc, { x: 80, y: 30 }, 'A');
    const far = makePlayer(doc, { x: 10, y: 60 }, 'B');
    doc = { ...doc, objects: [near, far, makeBall({ x: 82, y: 32 })] };
    const box = actionBox(doc)!;
    expect(box.x).toBeGreaterThan(50);
    expect(box.x).toBeLessThan(80);
    expect(box.x + box.w).toBeGreaterThan(84);
    expect(box.y).toBeLessThan(30);
  });

  it('sigue el balón en todos los momentos', () => {
    let doc = newBoard('t', 'tactic');
    const ball = makeBall({ x: 30, y: 30 });
    doc = { ...doc, objects: [ball] };
    doc = insertFrame(doc, 0).doc;
    const f1 = doc.frames[1].id;
    doc = { ...doc, objects: [{ ...ball, kf: { [f1]: { x: 70, y: 40 } } }] };
    const box = actionBox(doc)!;
    expect(box.x).toBeLessThan(30);
    expect(box.x + box.w).toBeGreaterThan(70);
  });

  it('sin nada en el campo no hay zona', () => {
    expect(actionBox(newBoard('t', 'tactic'))).toBeNull();
  });
});

describe('camisetas a rayas', () => {
  it('el color con «|» es fondo y rayas', () => {
    expect(teamPaint('#ffffff|#2563eb')).toEqual({ base: '#ffffff', stripe: '#2563eb' });
    expect(teamPaint('#dc2626')).toEqual({ base: '#dc2626', stripe: undefined });
  });

  it('una ficha a rayas se dibuja con su fondo, dos rayas y el contorno', () => {
    let doc = newBoard('t', 'tactic');
    doc = { ...doc, teamColors: { ...doc.teamColors, A: '#f8fafc|#dc2626' } };
    const p = makePlayer(doc, { x: 50, y: 30 }, 'A') as PlayerObj;
    doc = { ...doc, objects: [p] };
    const item = buildScene(doc, { state: frameState(0) }).find((i) => i.id === p.id)!;
    const stripes = item.prims.filter((q) => q.t === 'poly' && q.fill === '#dc2626');
    expect(stripes).toHaveLength(2);
    expect(item.prims.some((q) => q.t === 'circle' && q.fill === '#f8fafc')).toBe(true);
    expect(item.prims.some((q) => q.t === 'circle' && !q.fill && q.stroke)).toBe(true);
    // Las rayas no se salen del círculo.
    const r = (item.prims.find((q) => q.t === 'circle') as { r: number }).r;
    for (const s of stripes) {
      const pts = (s as { pts: number[] }).pts;
      for (let i = 0; i < pts.length; i += 2) expect(Math.hypot(pts[i] - 50, pts[i + 1] - 30)).toBeLessThanOrEqual(r + 1e-6);
    }
  });
});

describe('botón «Portero»', () => {
  it('alterna: primero un equipo y después el rival, siempre el que tiene menos', async () => {
    const { nextKeeper } = await import('../src/board/editor/palette');
    let d = newBoard('t', 'tactic');
    const seq: string[] = [];
    for (let i = 0; i < 4; i++) {
      const k = nextKeeper(d.objects);
      seq.push(k);
      d = { ...d, objects: [...d.objects, makePlayer(d, { x: 10 * i, y: 30 }, k.slice(3) as 'A' | 'B', true)] };
    }
    expect(seq).toEqual(['gk:A', 'gk:B', 'gk:A', 'gk:B']);
    // Con solo el portero azul, el siguiente es el rojo.
    const onlyB = newBoard('t', 'tactic');
    onlyB.objects.push(makePlayer(onlyB, { x: 100, y: 34 }, 'B', true));
    expect(nextKeeper(onlyB.objects)).toBe('gk:A');
  });
});
