/**
 * Construcción de escena: traduce el documento (objetos + momento/instante)
 * a primitivas gráficas sencillas en coordenadas del mundo (metros).
 *
 * Las primitivas las dibujan distintos "backends" con el mismo resultado:
 * Canvas 2D (editor y exportación PNG/vídeo) y SVG (miniaturas e impresión).
 */
import type {
  BoardDoc,
  BoardObject,
  EquipmentObj,
  FreehandObj,
  LineObj,
  PlayerObj,
  Pt,
  TextObj,
  ZoneObj,
  PitchSettings,
} from './model';
import { isPlaced } from './model';
import { type PlayState, opacityAt, posAt, posAtFrame, frameState } from './animation';
import { PITCH_L, PITCH_W, type Rect, samplePath, trimPath, tokenRadius, viewRect, viewUnit, dist, subPath, pathLength } from './geometry';

interface Style {
  fill?: string;
  stroke?: string;
  sw?: number;
  dash?: number[];
  opacity?: number;
  round?: boolean;
  /** Solo decoración (sombras): no cuenta para tocar ni para el recuadro de selección. */
  deco?: boolean;
}

export type Prim =
  | ({ t: 'circle'; x: number; y: number; r: number } & Style)
  | ({ t: 'rect'; x: number; y: number; w: number; h: number; rx?: number } & Style)
  | ({ t: 'ellipse'; x: number; y: number; rx: number; ry: number } & Style)
  | ({ t: 'poly'; pts: number[]; closed?: boolean } & Style)
  | ({ t: 'text'; x: number; y: number; text: string; size: number; bold?: boolean; halo?: string } & Style);

export interface SceneItem {
  id: string;
  type: BoardObject['type'] | 'pitch' | 'fx';
  prims: Prim[];
  opacity: number;
  /** Se dibuja siempre "de pie" (contrarrotado) alrededor de este punto. */
  upright?: Pt;
  /** Punto de referencia del objeto (posición actual). */
  anchor?: Pt;
  /** Para el dibujo en 3D: el objeto, su radio de ficha y su color. */
  obj?: BoardObject;
  r?: number;
  color?: string;
  /** Solo en el campo: sus ajustes (el 3D dibuja su propio césped). */
  pitch?: PitchSettings;
  /** Solo en el campo: color de fondo de todo el lienzo (con el campo girado, las esquinas). */
  bg?: string;
}

export interface SceneOptions {
  state: PlayState;
  grid?: boolean;
  /** Estelas de movimiento durante la reproducción. */
  trails?: boolean;
  /** Fantasmas del momento anterior (edición de animaciones). */
  ghosts?: boolean;
  /** Objetos que no se dibujan (p. ej. mientras se editan). */
  skip?: Set<string>;
}

export const DEFAULT_TEAM_COLORS = { A: '#dc2626', B: '#2563eb', C: '#facc15' } as const;

/**
 * Color de un equipo: liso («#dc2626») o a rayas verticales («#1d4ed8|#a50044»:
 * el primero es el fondo y el segundo, las rayas).
 */
export function teamPaint(c: string): { base: string; stripe?: string } {
  const [base, stripe] = c.split('|');
  return { base, stripe: stripe || undefined };
}
export const isStriped = (c: string) => c.includes('|');

/** Brillo percibido (0..255) de un color #rrggbb (null si no se entiende). En rayas, el del fondo. */
export function colorLuma(c: string): number | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(teamPaint(c).base.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
}

/** Color claro: el dorsal se escribe en oscuro encima (amarillo, blanco, celeste…). */
export const isLightColor = (c: string) => (colorLuma(c) ?? 0) > 150;
/** Casi blanco: necesita un borde oscuro para verse. */
export const isWhitish = (c: string) => (colorLuma(c) ?? 0) > 215;

export const LINE_KIND_LABELS: Record<LineObj['kind'], string> = {
  pass: 'Pase',
  run: 'Desplazamiento',
  dribble: 'Conducción',
  unmark: 'Desmarque',
  press: 'Presión',
  defensive: 'Trayectoria defensiva',
  shot: 'Tiro / remate',
  reference: 'Línea de referencia',
};

export const LINE_KIND_DEFAULTS: Record<LineObj['kind'], Pick<LineObj, 'color' | 'width' | 'dash' | 'arrowEnd'>> = {
  pass: { color: '#ffffff', width: 0.32, dash: 'solid', arrowEnd: true },
  run: { color: '#ffffff', width: 0.3, dash: 'dashed', arrowEnd: true },
  dribble: { color: '#ffffff', width: 0.28, dash: 'solid', arrowEnd: true },
  unmark: { color: '#facc15', width: 0.3, dash: 'dashed', arrowEnd: true },
  press: { color: '#f87171', width: 0.4, dash: 'solid', arrowEnd: true },
  defensive: { color: '#93c5fd', width: 0.3, dash: 'dotted', arrowEnd: true },
  shot: { color: '#fde047', width: 0.45, dash: 'solid', arrowEnd: true },
  reference: { color: '#e2e8f0', width: 0.2, dash: 'solid', arrowEnd: false },
};

export const EQUIPMENT_LABELS: Record<EquipmentObj['kind'], string> = {
  cone: 'Cono',
  pole: 'Pica',
  hoop: 'Aro',
  goal: 'Portería',
  minigoal: 'Miniportería',
  flag: 'Banderín',
  ladder: 'Escalera',
  mannequin: 'Maniquí',
  hurdle: 'Valla',
};

export const EQUIPMENT_COLORS: Record<EquipmentObj['kind'], string> = {
  cone: '#f97316',
  pole: '#facc15',
  hoop: '#38bdf8',
  goal: '#ffffff',
  minigoal: '#ffffff',
  flag: '#ef4444',
  ladder: '#facc15',
  mannequin: '#1e293b',
  hurdle: '#f97316',
};

/** Objetos de tamaño real (metros) que giran con el campo. */
export const REAL_SIZE_EQUIPMENT = new Set<EquipmentObj['kind']>(['goal', 'minigoal', 'ladder', 'hurdle']);

// ---------------------------------------------------------------------------
// Campo
// ---------------------------------------------------------------------------

const THEMES = {
  grass: { bg: '#21582f', field: '#2a6e3b', stripe: '#317a43', line: 'rgba(255,255,255,0.9)', grid: 'rgba(255,255,255,0.12)' },
  light: { bg: '#e2e8f0', field: '#ffffff', stripe: '#ffffff', line: '#64748b', grid: 'rgba(15,23,42,0.08)' },
  dark: { bg: '#0b1220', field: '#16233a', stripe: '#1a2942', line: 'rgba(226,232,240,0.75)', grid: 'rgba(226,232,240,0.08)' },
};

export function themeOf(p: PitchSettings) {
  return THEMES[p.theme] ?? THEMES.grass;
}

function arcPts(cx: number, cy: number, r: number, a0: number, a1: number, n = 32): number[] {
  const out: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    out.push(cx + r * Math.cos(a), cy + r * Math.sin(a));
  }
  return out;
}

export function pitchItem(p: PitchSettings, grid: boolean): SceneItem {
  const th = themeOf(p);
  const vr = viewRect(p);
  const u = viewUnit(p);
  const lw = Math.max(0.12, 0.17 * u);
  const L: Style = { stroke: th.line, sw: lw, round: true };
  const prims: Prim[] = [{ t: 'rect', x: vr.x - 50, y: vr.y - 50, w: vr.w + 100, h: vr.h + 100, fill: th.bg }];

  const free = p.view === 'free';
  const fw = free ? p.freeSize.w : PITCH_L;
  const fh = free ? p.freeSize.h : PITCH_W;
  prims.push({ t: 'rect', x: 0, y: 0, w: fw, h: fh, fill: th.field });
  if (p.stripes && p.theme === 'grass') {
    const n = free ? Math.max(4, Math.round(fw / 5)) : 14;
    const sw = fw / n;
    for (let i = 0; i < n; i += 2) prims.push({ t: 'rect', x: i * sw, y: 0, w: sw, h: fh, fill: th.stripe });
  }
  if (grid) {
    const step = p.gridStep || 1;
    const big = step < 2 ? 5 : 1;
    const x0 = Math.floor(vr.x / step) * step;
    const y0 = Math.floor(vr.y / step) * step;
    for (let x = x0, i = Math.round(x0 / step); x <= vr.x + vr.w; x += step, i++) {
      prims.push({ t: 'poly', pts: [x, vr.y, x, vr.y + vr.h], stroke: th.grid, sw: i % big === 0 ? lw * 0.7 : lw * 0.35 });
    }
    for (let y = y0, i = Math.round(y0 / step); y <= vr.y + vr.h; y += step, i++) {
      prims.push({ t: 'poly', pts: [vr.x, y, vr.x + vr.w, y], stroke: th.grid, sw: i % big === 0 ? lw * 0.7 : lw * 0.35 });
    }
  }
  if (p.markings) {
    prims.push({ t: 'rect', x: 0, y: 0, w: fw, h: fh, ...L });
    if (!free) {
      const cy = PITCH_W / 2;
      prims.push({ t: 'poly', pts: [PITCH_L / 2, 0, PITCH_L / 2, PITCH_W], ...L });
      prims.push({ t: 'circle', x: PITCH_L / 2, y: cy, r: 9.15, ...L });
      prims.push({ t: 'circle', x: PITCH_L / 2, y: cy, r: 0.32, fill: th.line });
      for (const side of [0, 1]) {
        const gx = side ? PITCH_L : 0;
        const dir = side ? -1 : 1;
        // Área grande y pequeña
        prims.push({ t: 'poly', pts: [gx, cy - 20.16, gx + dir * 16.5, cy - 20.16, gx + dir * 16.5, cy + 20.16, gx, cy + 20.16], ...L });
        prims.push({ t: 'poly', pts: [gx, cy - 9.16, gx + dir * 5.5, cy - 9.16, gx + dir * 5.5, cy + 9.16, gx, cy + 9.16], ...L });
        // Punto de penalti y semicírculo
        prims.push({ t: 'circle', x: gx + dir * 11, y: cy, r: 0.3, fill: th.line });
        const a = (Math.acos(5.5 / 9.15) * 180) / Math.PI;
        prims.push({ t: 'poly', pts: side ? arcPts(PITCH_L - 11, cy, 9.15, 180 - a, 180 + a) : arcPts(11, cy, 9.15, -a, a), ...L });
        // Portería
        prims.push({ t: 'poly', pts: [gx, cy - 3.66, gx - dir * 1.8, cy - 3.66, gx - dir * 1.8, cy + 3.66, gx, cy + 3.66], ...L, sw: lw * 1.3 });
        // Córners
        prims.push({ t: 'poly', pts: side ? arcPts(PITCH_L, 0, 1, 90, 180, 8) : arcPts(0, 0, 1, 0, 90, 8), ...L });
        prims.push({ t: 'poly', pts: side ? arcPts(PITCH_L, PITCH_W, 1, 180, 270, 8) : arcPts(0, PITCH_W, 1, 270, 360, 8), ...L });
      }
    }
  }
  return { id: 'pitch', type: 'pitch', prims, opacity: 1, pitch: p, bg: th.bg };
}

// ---------------------------------------------------------------------------
// Objetos
// ---------------------------------------------------------------------------

function rotPts(pts: number[], cx: number, cy: number, deg: number): number[] {
  if (!deg) return pts;
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const out: number[] = [];
  for (let i = 0; i < pts.length; i += 2) {
    const dx = pts[i] - cx;
    const dy = pts[i + 1] - cy;
    out.push(cx + dx * c - dy * s, cy + dx * s + dy * c);
  }
  return out;
}

function haloFor(p: PitchSettings): { fill: string; halo: string } {
  return p.theme === 'light' ? { fill: '#0f172a', halo: 'rgba(255,255,255,0.9)' } : { fill: '#ffffff', halo: 'rgba(0,0,0,0.6)' };
}

/** Hexágono con un vértice arriba: la forma del portero (se distingue de los jugadores de campo). */
export function hexPts(x: number, y: number, R: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a = ((-90 + i * 60) * Math.PI) / 180;
    out.push(x + Math.cos(a) * R, y + Math.sin(a) * R);
  }
  return out;
}

/** Medio alto de una forma convexa a una distancia `u` del centro (para recortar las rayas). */
type HalfHeight = (u: number) => number;
const circleHH = (R: number): HalfHeight => (u) => Math.sqrt(Math.max(0, R * R - u * u));
const roundRectHH = (s: number, rx: number): HalfHeight => (u) => {
  const a = Math.abs(u);
  if (a <= s - rx) return s;
  const d = a - (s - rx);
  return s - rx + Math.sqrt(Math.max(0, rx * rx - d * d));
};
// Hexágono con un vértice arriba (como `hexPts`).
const hexHH = (R: number): HalfHeight => (u) => Math.max(0, R - Math.abs(u) * Math.tan(Math.PI / 6));

/**
 * Rayas verticales de una camiseta dentro de una forma: cinco franjas del
 * ancho total, pintadas la segunda y la cuarta (el fondo ya está pintado).
 */
function stripePrims(x: number, y: number, halfW: number, hh: HalfHeight, color: string): Prim[] {
  const out: Prim[] = [];
  const w = (halfW * 2) / 5;
  for (const k of [1, 3]) {
    const u0 = -halfW + k * w;
    const top: number[] = [];
    const N = 8;
    for (let i = 0; i <= N; i++) {
      const u = u0 + (w * i) / N;
      top.push(x + u, y - hh(u));
    }
    const back: number[] = [];
    for (let i = 0; i <= N; i++) {
      const u = u0 + w - (w * i) / N;
      back.push(x + u, y + hh(u));
    }
    out.push({ t: 'poly', pts: [...top, ...back], closed: true, fill: color });
  }
  return out;
}

/** Sombra de una ficha: su misma forma, algo desplazada hacia abajo, en dos capas (borde suave). */
function tokenShadow(o: PlayerObj, x: number, y: number, r: number): Prim[] {
  const out: Prim[] = [];
  for (const [grow, alpha] of [
    [1.12, 0.13],
    [1.0, 0.22],
  ] as const) {
    const dy = r * 0.2;
    const fill = `rgba(4,12,7,${alpha})`;
    if (o.goalkeeper) out.push({ t: 'poly', pts: hexPts(x, y + dy, r * 1.14 * grow), closed: true, fill, deco: true });
    else if (o.team === 'C') {
      const sq = r * 0.95 * grow;
      out.push({ t: 'rect', x: x - sq, y: y + dy - sq, w: sq * 2, h: sq * 2, rx: r * 0.4, fill, deco: true });
    } else out.push({ t: 'circle', x, y: y + dy, r: r * grow, fill, deco: true });
  }
  return out;
}

function playerPrims(o: PlayerObj, at: Pt, doc: BoardDoc): Prim[] {
  const r = tokenRadius(doc.pitch);
  const paint = teamPaint(o.fill || doc.teamColors[o.team] || DEFAULT_TEAM_COLORS[o.team]);
  const color = paint.base;
  const prims: Prim[] = [];
  const { x, y } = at;
  // Sombra suave bajo la ficha: la levanta del césped.
  prims.push(...tokenShadow(o, x, y, r));
  if (o.facing !== undefined) {
    const a = (o.facing * Math.PI) / 180;
    const tip = { x: x + Math.cos(a) * r * 1.75, y: y + Math.sin(a) * r * 1.75 };
    const l = { x: x + Math.cos(a + 0.5) * r * 1.05, y: y + Math.sin(a + 0.5) * r * 1.05 };
    const rr = { x: x + Math.cos(a - 0.5) * r * 1.05, y: y + Math.sin(a - 0.5) * r * 1.05 };
    prims.push({ t: 'poly', pts: [l.x, l.y, tip.x, tip.y, rr.x, rr.y], closed: true, fill: color });
  }
  // Con cualquier color elegido el dorsal se lee: en oscuro sobre colores
  // claros y con borde oscuro si el color es casi blanco.
  const ink = isLightColor(color) ? '#111827' : '#ffffff';
  const edge = isWhitish(color) ? 'rgba(17,24,39,0.8)' : '#ffffff';
  // Con rayas: fondo, rayas y el contorno encima; el dorsal, con un halo para leerse.
  if (paint.stripe) {
    const stripe = paint.stripe;
    const anyWhite = isWhitish(color) || isWhitish(stripe);
    const line = anyWhite ? 'rgba(17,24,39,0.8)' : '#ffffff';
    if (o.goalkeeper) {
      const R = r * 1.14;
      prims.push({ t: 'poly', pts: hexPts(x, y, R), closed: true, fill: color }, ...stripePrims(x, y, R * Math.cos(Math.PI / 6), hexHH(R), stripe));
      prims.push({ t: 'poly', pts: hexPts(x, y, R), closed: true, stroke: line, sw: r * 0.14 });
    } else if (o.team === 'C') {
      const sq = r * 0.95;
      prims.push({ t: 'rect', x: x - sq, y: y - sq, w: sq * 2, h: sq * 2, rx: r * 0.35, fill: color }, ...stripePrims(x, y, sq, roundRectHH(sq, r * 0.35), stripe));
      prims.push({ t: 'rect', x: x - sq, y: y - sq, w: sq * 2, h: sq * 2, rx: r * 0.35, stroke: line, sw: r * 0.14 });
    } else {
      prims.push({ t: 'circle', x, y, r, fill: color }, ...stripePrims(x, y, r, circleHH(r), stripe));
      prims.push({ t: 'circle', x, y, r, stroke: line, sw: r * 0.14 });
    }
    if (o.showLabel && o.label) {
      const size = o.label.length <= 2 ? r * 1.18 : r * Math.max(0.6, 2.4 / o.label.length);
      const dark = isLightColor(color) && isLightColor(stripe);
      prims.push({ t: 'text', x, y, text: o.label, size, fill: dark ? '#111827' : '#ffffff', halo: dark ? 'rgba(255,255,255,0.9)' : 'rgba(17,24,39,0.85)', bold: true });
    }
  } else {
    // El rival (B) se dibuja en blanco con un aro de su color, salvo si su color es blanco.
    const ring = o.team === 'B' && !isWhitish(color);
    const ringInk = isLightColor(color) ? '#111827' : color;
    let textColor = ink;
    if (o.goalkeeper) {
      prims.push({ t: 'poly', pts: hexPts(x, y, r * 1.14), closed: true, fill: ring ? '#ffffff' : color, stroke: ring ? color : edge, sw: r * (ring ? 0.26 : 0.14) });
      textColor = ring ? ringInk : ink;
    } else if (ring) {
      prims.push({ t: 'circle', x, y, r: r * 0.92, fill: '#ffffff', stroke: color, sw: r * 0.3 });
      textColor = ringInk;
    } else if (o.team === 'C') {
      prims.push({ t: 'rect', x: x - r * 0.95, y: y - r * 0.95, w: r * 1.9, h: r * 1.9, rx: r * 0.35, fill: color, stroke: edge, sw: r * 0.14 });
    } else {
      prims.push({ t: 'circle', x, y, r, fill: color, stroke: edge, sw: r * 0.14 });
    }
    if (o.showLabel && o.label) {
      const size = o.label.length <= 2 ? r * 1.18 : r * Math.max(0.6, 2.4 / o.label.length);
      prims.push({ t: 'text', x, y, text: o.label, size, fill: textColor, bold: true });
    }
  }
  if (o.caption) {
    const h = haloFor(doc.pitch);
    prims.push({ t: 'text', x, y: y + r * 1.75, text: o.caption, size: r * 0.78, fill: h.fill, halo: h.halo, bold: true });
  }
  return prims;
}

function ballPrims(at: Pt, doc: BoardDoc): Prim[] {
  const r = tokenRadius(doc.pitch) * 0.62;
  const pent: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    pent.push(at.x + Math.cos(a) * r * 0.42, at.y + Math.sin(a) * r * 0.42);
  }
  return [
    { t: 'circle', x: at.x, y: at.y + r * 0.22, r: r * 1.05, fill: 'rgba(4,12,7,0.28)', deco: true },
    { t: 'circle', x: at.x, y: at.y, r, fill: '#ffffff', stroke: '#111827', sw: r * 0.16 },
    { t: 'poly', pts: pent, closed: true, fill: '#111827' },
  ];
}

function equipmentPrims(o: EquipmentObj, at: Pt, doc: BoardDoc): Prim[] {
  const r = tokenRadius(doc.pitch) * (o.scale ?? 1);
  const { x, y } = at;
  const c = o.color;
  const dark = 'rgba(0,0,0,0.45)';
  const rot = o.rotation ?? 0;
  const sc = o.scale ?? 1;
  switch (o.kind) {
    case 'cone':
      return [{ t: 'poly', pts: [x, y - r * 0.8, x + r * 0.7, y + r * 0.55, x - r * 0.7, y + r * 0.55], closed: true, fill: c, stroke: dark, sw: r * 0.08 }];
    case 'pole':
      return [
        { t: 'ellipse', x, y: y + r * 0.95, rx: r * 0.35, ry: r * 0.14, fill: dark },
        { t: 'poly', pts: [x, y + r * 0.95, x, y - r * 1.05], stroke: c, sw: r * 0.24, round: true },
        { t: 'circle', x, y: y - r * 1.05, r: r * 0.18, fill: c },
      ];
    case 'hoop':
      return [{ t: 'circle', x, y, r: r * 0.95, stroke: c, sw: r * 0.2 }];
    case 'flag':
      return [
        { t: 'poly', pts: [x, y + r * 0.95, x, y - r * 1.05], stroke: '#e5e7eb', sw: r * 0.12, round: true },
        { t: 'poly', pts: [x, y - r * 1.05, x + r * 0.95, y - r * 0.72, x, y - r * 0.38], closed: true, fill: c },
      ];
    case 'mannequin':
      return [
        { t: 'rect', x: x - r * 0.48, y: y - r * 0.55, w: r * 0.96, h: r * 1.55, rx: r * 0.42, fill: c, stroke: '#ffffff', sw: r * 0.08 },
        { t: 'circle', x, y: y - r * 0.92, r: r * 0.36, fill: c, stroke: '#ffffff', sw: r * 0.08 },
      ];
    case 'hurdle': {
      const w = 1.1 * sc;
      const pts = rotPts([x - w, y, x + w, y], x, y, rot);
      return [{ t: 'poly', pts, stroke: c, sw: 0.28 * sc, round: true }];
    }
    case 'ladder': {
      const len = 4 * sc;
      const wd = 0.8 * sc;
      const prims: Prim[] = [
        { t: 'poly', pts: rotPts([x - len / 2, y - wd / 2, x + len / 2, y - wd / 2], x, y, rot), stroke: c, sw: 0.09 * sc },
        { t: 'poly', pts: rotPts([x - len / 2, y + wd / 2, x + len / 2, y + wd / 2], x, y, rot), stroke: c, sw: 0.09 * sc },
      ];
      for (let i = 0; i <= 8; i++) {
        const lx = x - len / 2 + (len * i) / 8;
        prims.push({ t: 'poly', pts: rotPts([lx, y - wd / 2, lx, y + wd / 2], x, y, rot), stroke: c, sw: 0.08 * sc });
      }
      return prims;
    }
    case 'goal':
    case 'minigoal': {
      const w = (o.kind === 'goal' ? 7.32 : 3) * sc;
      const d = (o.kind === 'goal' ? 2 : 1.1) * sc;
      const sw = (o.kind === 'goal' ? 0.24 : 0.18) * sc;
      const prims: Prim[] = [
        { t: 'poly', pts: rotPts([x, y - w / 2, x + d, y - w / 2, x + d, y + w / 2, x, y + w / 2, x, y - w / 2], x, y, rot), closed: true, fill: 'rgba(255,255,255,0.12)' },
      ];
      const n = o.kind === 'goal' ? 8 : 4;
      for (let i = 1; i < n; i++) {
        const ly = y - w / 2 + (w * i) / n;
        prims.push({ t: 'poly', pts: rotPts([x, ly, x + d, ly], x, y, rot), stroke: 'rgba(255,255,255,0.45)', sw: sw * 0.25 });
      }
      prims.push({ t: 'poly', pts: rotPts([x, y - w / 2, x + d, y - w / 2, x + d, y + w / 2, x, y + w / 2], x, y, rot), stroke: c, sw, round: true });
      prims.push({ t: 'poly', pts: rotPts([x, y - w / 2, x, y + w / 2], x, y, rot), stroke: c, sw: sw * 1.25, round: true });
      return prims;
    }
  }
}

function dashFor(kind: 'solid' | 'dashed' | 'dotted' | undefined, sw: number): number[] | undefined {
  if (kind === 'dashed') return [sw * 3.2, sw * 2.2];
  if (kind === 'dotted') return [sw * 0.01, sw * 2];
  return undefined;
}

function arrowHead(tip: Pt, from: Pt, size: number, color: string): Prim {
  const a = Math.atan2(tip.y - from.y, tip.x - from.x);
  const l = { x: tip.x - size * Math.cos(a - 0.42), y: tip.y - size * Math.sin(a - 0.42) };
  const r = { x: tip.x - size * Math.cos(a + 0.42), y: tip.y - size * Math.sin(a + 0.42) };
  return { t: 'poly', pts: [tip.x, tip.y, l.x, l.y, r.x, r.y], closed: true, fill: color };
}

function endBar(tip: Pt, from: Pt, size: number, color: string, sw: number): Prim {
  const a = Math.atan2(tip.y - from.y, tip.x - from.x) + Math.PI / 2;
  return {
    t: 'poly',
    pts: [tip.x + Math.cos(a) * size, tip.y + Math.sin(a) * size, tip.x - Math.cos(a) * size, tip.y - Math.sin(a) * size],
    stroke: color,
    sw: sw * 1.3,
    round: true,
  };
}

/** Punto anterior a una distancia dada del final (dirección estable de flecha). */
function pointBack(pts: Pt[], d: number): Pt {
  const total = pathLength(pts);
  const sp = subPath(pts, Math.max(0, total - d), total);
  return sp[0];
}

function wavy(pts: Pt[], amp: number, wave: number, straightEnd: number): Pt[] {
  const total = pathLength(pts);
  const out: Pt[] = [];
  const steps = Math.max(8, Math.ceil(total / (wave / 8)));
  const waveLen = Math.max(0, total - straightEnd);
  let seg = 0;
  let acc = 0;
  for (let i = 0; i <= steps; i++) {
    const s = (total * i) / steps;
    while (seg < pts.length - 2 && acc + dist(pts[seg], pts[seg + 1]) < s) {
      acc += dist(pts[seg], pts[seg + 1]);
      seg++;
    }
    const a = pts[seg];
    const b = pts[seg + 1] ?? a;
    const L = dist(a, b) || 1;
    const t = Math.min(1, (s - acc) / L);
    const px = a.x + (b.x - a.x) * t;
    const py = a.y + (b.y - a.y) * t;
    const nx = -(b.y - a.y) / L;
    const ny = (b.x - a.x) / L;
    const k = s < waveLen ? Math.sin((s / wave) * Math.PI * 2) * amp * Math.min(1, s / wave, (waveLen - s) / wave + 0.0001) : 0;
    out.push({ x: px + nx * k, y: py + ny * k });
  }
  return out;
}

function flat(pts: Pt[]): number[] {
  return pts.flatMap((p) => [p.x, p.y]);
}

export function resolveAnchor(doc: BoardDoc, a: LineObj['from'], st: PlayState): { pt: Pt; trim: number } {
  if (a.objectId) {
    const o = doc.objects.find((x) => x.id === a.objectId);
    if (o && isPlaced(o)) {
      const pt = posAt(o, doc.frames, st);
      const r = tokenRadius(doc.pitch);
      const trim = o.type === 'player' ? r * 1.12 : o.type === 'ball' ? r * 0.7 : o.type === 'equipment' ? r * 0.9 : 0;
      return { pt, trim };
    }
  }
  return { pt: { x: a.x, y: a.y }, trim: 0 };
}

export function linePath(doc: BoardDoc, o: LineObj, st: PlayState): Pt[] {
  const a = resolveAnchor(doc, o.from, st);
  const b = resolveAnchor(doc, o.to, st);
  const raw = samplePath(a.pt, b.pt, o.control);
  return trimPath(raw, a.trim, b.trim);
}

function linePrims(o: LineObj, doc: BoardDoc, st: PlayState): Prim[] {
  const u = viewUnit(doc.pitch);
  const sw = Math.max(0.05, o.width * u);
  const pts = linePath(doc, o, st);
  const head = Math.max(sw * 3.2, 0.95 * u);
  const prims: Prim[] = [];
  const total = pathLength(pts);
  const tipEnd = pts[pts.length - 1];
  const tipStart = pts[0];
  const backEnd = pointBack(pts, Math.min(total, head));
  const backStart = subPath(pts, 0, Math.min(total, head)).slice(-1)[0];
  const isPress = o.kind === 'press';
  // Acortar para que el trazo no sobresalga de la punta.
  let body = pts;
  if (o.arrowEnd && !isPress && total > head) body = subPath(body, 0, pathLength(body) - head * 0.75);
  if (o.arrowStart && total > head) body = subPath(body, head * 0.75, pathLength(body));
  if (o.kind === 'dribble') body = wavy(body, Math.max(sw * 1.6, 0.45 * u), Math.max(sw * 6, 1.6 * u), head * 1.2);
  prims.push({ t: 'poly', pts: flat(body), stroke: o.color, sw, dash: dashFor(o.dash, sw), round: true });
  if (o.arrowEnd) prims.push(isPress ? endBar(tipEnd, backEnd, head * 0.6, o.color, sw) : arrowHead(tipEnd, backEnd, head, o.color));
  if (o.arrowStart) prims.push(arrowHead(tipStart, backStart, head, o.color));
  if (o.kind === 'shot') {
    // Doble trazo para distinguir el tiro del pase sin depender del color.
    prims.unshift({ t: 'poly', pts: flat(body), stroke: 'rgba(0,0,0,0.35)', sw: sw * 2.1, round: true });
  }
  return prims;
}

function zonePrims(o: ZoneObj, doc: BoardDoc): Prim[] {
  const u = viewUnit(doc.pitch);
  const sw = 0.22 * u;
  const dash = o.dashed ? [sw * 3, sw * 2] : undefined;
  const prims: Prim[] =
    o.shape === 'ellipse'
      ? [
          { t: 'ellipse', x: o.x + o.w / 2, y: o.y + o.h / 2, rx: o.w / 2, ry: o.h / 2, fill: o.fill, opacity: o.opacity },
          { t: 'ellipse', x: o.x + o.w / 2, y: o.y + o.h / 2, rx: o.w / 2, ry: o.h / 2, stroke: o.stroke, sw, dash },
        ]
      : [
          { t: 'rect', x: o.x, y: o.y, w: o.w, h: o.h, fill: o.fill, opacity: o.opacity },
          { t: 'rect', x: o.x, y: o.y, w: o.w, h: o.h, stroke: o.stroke, sw, dash },
        ];
  if (o.label) {
    const h = haloFor(doc.pitch);
    prims.push({ t: 'text', x: o.x + o.w / 2, y: o.y + o.h / 2, text: o.label, size: 2.2 * u, fill: h.fill, halo: h.halo, bold: true });
  }
  return prims;
}

export function estimateTextWidth(text: string, size: number, bold?: boolean): number {
  return text.length * size * (bold ? 0.6 : 0.55);
}

function textPrims(o: TextObj, at: Pt, doc: BoardDoc): Prim[] {
  const u = viewUnit(doc.pitch);
  const size = o.size * u;
  const lines = o.text.split('\n');
  const w = Math.max(...lines.map((l) => estimateTextWidth(l, size, o.bold)));
  const h = lines.length * size * 1.25;
  const prims: Prim[] = [];
  if (o.background) prims.push({ t: 'rect', x: at.x - w / 2 - size * 0.4, y: at.y - h / 2 - size * 0.25, w: w + size * 0.8, h: h + size * 0.5, rx: size * 0.3, fill: o.background });
  const halo = o.background ? undefined : haloFor(doc.pitch).halo;
  lines.forEach((line, i) => {
    prims.push({ t: 'text', x: at.x, y: at.y - h / 2 + size * 1.25 * (i + 0.5), text: line, size, fill: o.color, bold: o.bold, halo });
  });
  return prims;
}

function freehandPrims(o: FreehandObj, doc: BoardDoc): Prim[] {
  const u = viewUnit(doc.pitch);
  const sw = Math.max(0.05, o.width * u);
  const prims: Prim[] = [{ t: 'poly', pts: o.points, stroke: o.color, sw, dash: dashFor(o.dash, sw), round: true }];
  if (o.arrowEnd && o.points.length >= 4) {
    const pts: Pt[] = [];
    for (let i = 0; i < o.points.length; i += 2) pts.push({ x: o.points[i], y: o.points[i + 1] });
    const head = Math.max(sw * 3.2, 0.95 * u);
    prims.push(arrowHead(pts[pts.length - 1], pointBack(pts, head), head, o.color));
  }
  return prims;
}

export function objectItem(o: BoardObject, doc: BoardDoc, st: PlayState): SceneItem | null {
  const opacity = opacityAt(o, doc.frames, st);
  if (opacity <= 0.001) return null;
  const r = tokenRadius(doc.pitch);
  switch (o.type) {
    case 'player': {
      const at = posAt(o, doc.frames, st);
      const color = o.fill || doc.teamColors[o.team] || DEFAULT_TEAM_COLORS[o.team];
      return { id: o.id, type: o.type, prims: playerPrims(o, at, doc), opacity, upright: at, anchor: at, obj: o, r, color };
    }
    case 'ball': {
      const at = posAt(o, doc.frames, st);
      return { id: o.id, type: o.type, prims: ballPrims(at, doc), opacity, upright: at, anchor: at, obj: o, r };
    }
    case 'equipment': {
      const at = posAt(o, doc.frames, st);
      const upright = REAL_SIZE_EQUIPMENT.has(o.kind) ? undefined : at;
      return { id: o.id, type: o.type, prims: equipmentPrims(o, at, doc), opacity, upright, anchor: at, obj: o, r: r * (o.scale ?? 1), color: o.color };
    }
    case 'text': {
      const at = posAt(o, doc.frames, st);
      return { id: o.id, type: o.type, prims: textPrims(o, at, doc), opacity, upright: at, anchor: at, obj: o };
    }
    case 'line':
      return { id: o.id, type: o.type, prims: linePrims(o, doc, st), opacity, obj: o };
    case 'zone':
      return { id: o.id, type: o.type, prims: zonePrims(o, doc), opacity, anchor: { x: o.x + o.w / 2, y: o.y + o.h / 2 }, obj: o };
    case 'freehand':
      return { id: o.id, type: o.type, prims: freehandPrims(o, doc), opacity, obj: o };
  }
}

/** Cuánto crecen las fichas en 3D (menos con el campo entero, que hay más). */
export function tokenScale3D(p: PitchSettings): number {
  // La cámara 3D se acerca a la acción: las fichas pueden ser algo más
  // pequeñas que en el plano y no se amontonan.
  return p.view === 'full' ? 0.8 : p.view === 'half' || p.view === 'third' ? 0.9 : 1;
}

/**
 * Ajustes para verlo en 3D: fichas a la medida de la vista en perspectiva
 * (como discos sobre el césped) y flechas algo más gruesas, que en
 * perspectiva se ven más finas.
 */
export function docFor3D(doc: BoardDoc): BoardDoc {
  return {
    ...doc,
    pitch: { ...doc.pitch, tokenScale: (doc.pitch.tokenScale || 1) * tokenScale3D(doc.pitch) },
    objects: doc.objects.map((o) => (o.type === 'line' || o.type === 'freehand' ? { ...o, width: o.width * 1.4 } : o)),
  };
}

/** Escena completa: campo + objetos (+ estelas/fantasmas opcionales). */
export function buildScene(doc: BoardDoc, opts: SceneOptions): SceneItem[] {
  const items: SceneItem[] = [pitchItem(doc.pitch, !!opts.grid)];
  const st = opts.state;
  const u = viewUnit(doc.pitch);
  const r = tokenRadius(doc.pitch);

  // Fantasmas del momento anterior (solo edición).
  if (opts.ghosts && st.from === st.to && st.from > 0) {
    const prev = frameState(st.from - 1);
    const fx: Prim[] = [];
    for (const o of doc.objects) {
      if (!isPlaced(o) || o.type === 'text' || o.hidden) continue;
      const a = posAt(o, doc.frames, prev);
      const b = posAt(o, doc.frames, st);
      if (dist(a, b) < 0.05) continue;
      fx.push({ t: 'circle', x: a.x, y: a.y, r: o.type === 'ball' ? r * 0.5 : r * 0.9, fill: 'rgba(255,255,255,0.18)', stroke: 'rgba(255,255,255,0.55)', sw: 0.12 * u, dash: [0.4 * u, 0.3 * u] });
      fx.push({ t: 'poly', pts: [a.x, a.y, b.x, b.y], stroke: 'rgba(255,255,255,0.55)', sw: 0.16 * u, dash: [0.01, 0.55 * u], round: true });
    }
    if (fx.length) items.push({ id: 'fx-ghosts', type: 'fx', prims: fx, opacity: 1 });
  }

  // Estelas durante la reproducción.
  if (opts.trails && st.from !== st.to && st.alpha > 0) {
    const fx: Prim[] = [];
    for (const o of doc.objects) {
      if (!isPlaced(o) || o.type === 'text' || o.hidden) continue;
      const a = posAtFrame(o, doc.frames, st.from);
      const b = posAt(o, doc.frames, st);
      if (dist(a, b) < 0.05) continue;
      fx.push({ t: 'poly', pts: [a.x, a.y, b.x, b.y], stroke: o.type === 'ball' ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.45)', sw: 0.18 * u, dash: [0.01, 0.6 * u], round: true });
    }
    if (fx.length) items.push({ id: 'fx-trails', type: 'fx', prims: fx, opacity: 1 });
  }

  for (const o of doc.objects) {
    if (opts.skip?.has(o.id)) continue;
    const it = objectItem(o, doc, st);
    if (it) items.push(it);
  }
  return items;
}

/** Límites aproximados de un elemento de escena (en metros). */
export function itemBounds(it: SceneItem): Rect | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const add = (x: number, y: number, pad = 0) => {
    x0 = Math.min(x0, x - pad);
    y0 = Math.min(y0, y - pad);
    x1 = Math.max(x1, x + pad);
    y1 = Math.max(y1, y + pad);
  };
  for (const p of it.prims) {
    if (p.deco) continue;
    const pad = (p.sw ?? 0) / 2;
    switch (p.t) {
      case 'circle':
        add(p.x - p.r, p.y - p.r, pad);
        add(p.x + p.r, p.y + p.r, pad);
        break;
      case 'ellipse':
        add(p.x - p.rx, p.y - p.ry, pad);
        add(p.x + p.rx, p.y + p.ry, pad);
        break;
      case 'rect':
        add(p.x, p.y, pad);
        add(p.x + p.w, p.y + p.h, pad);
        break;
      case 'poly':
        for (let i = 0; i < p.pts.length; i += 2) add(p.pts[i], p.pts[i + 1], pad);
        break;
      case 'text': {
        const w = estimateTextWidth(p.text, p.size, p.bold);
        add(p.x - w / 2, p.y - p.size * 0.6);
        add(p.x + w / 2, p.y + p.size * 0.6);
        break;
      }
    }
  }
  if (!isFinite(x0)) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
