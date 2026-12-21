/**
 * Dibujo en 3D (perspectiva) de la misma escena que usa el 2D.
 *
 * El campo se ve girado e inclinado; el césped tiene franjas anchas, se
 * oscurece hacia los bordes y, a lo lejos, hay gradas. Las fichas son
 * discos gruesos con canto, contorno oscuro, brillo y sombra; el portero es
 * un prisma hexagonal. Balón, conos, picas, banderines y porterías tienen
 * volumen. Lo que va pintado en el suelo (flechas, zonas, trazos) se proyecta
 * punto a punto. Los textos se ven siempre de frente.
 */
import type { BoardObject, EquipmentObj, PitchSettings, PlayerObj, Pt } from './model';
import { PITCH_L, PITCH_W, project, type Camera, type Rect } from './geometry';
import { drawPrim } from './render-canvas';
import { teamPaint, themeOf, type Prim, type SceneItem } from './scene';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Canvas = HTMLCanvasElement | OffscreenCanvas;
interface SP {
  x: number;
  y: number;
  k: number;
}

// ------------------------------------------------------------------ colores

function rgb(c: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((x) => x + x).join('') : m[1];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** Mezcla un color con negro (t > 0) o con blanco (t < 0). */
function shade(c: string, t: number): string {
  const v = rgb(c);
  if (!v) return c;
  const target = t > 0 ? 0 : 255;
  const a = Math.abs(t);
  const [r, g, b] = v.map((x) => Math.round(x + (target - x) * a));
  return `rgb(${r},${g},${b})`;
}

function isLight(c: string): boolean {
  const v = rgb(c);
  if (!v) return false;
  return 0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2] > 150;
}

// ------------------------------------------------------------------ geometría

/** Envolvente convexa (cadena monótona). */
function hull(pts: SP[]): SP[] {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const cross = (o: SP, a: SP, b: SP) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo: SP[] = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  const up: SP[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
    up.push(q);
  }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

function path(ctx: Ctx, pts: { x: number; y: number }[], close = true) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  if (close) ctx.closePath();
}

/** Contorno de una ficha en el plano de la pantalla (u a la derecha, v hacia quien mira). */
function outline(shape: 'circle' | 'hex' | 'square', r: number): [number, number][] {
  if (shape === 'hex') {
    const out: [number, number][] = [];
    for (let i = 0; i < 6; i++) {
      const a = ((-90 + i * 60) * Math.PI) / 180;
      out.push([Math.cos(a) * r * 1.14, Math.sin(a) * r * 1.14]);
    }
    return out;
  }
  if (shape === 'square') {
    const h = r * 0.95;
    const rc = r * 0.35;
    const out: [number, number][] = [];
    const corners: [number, number, number][] = [
      [h - rc, h - rc, 0],
      [-h + rc, h - rc, 90],
      [-h + rc, -h + rc, 180],
      [h - rc, -h + rc, 270],
    ];
    for (const [cx, cy, a0] of corners) {
      for (let i = 0; i <= 4; i++) {
        const a = ((a0 + i * 22.5) * Math.PI) / 180;
        out.push([cx + Math.cos(a) * rc, cy + Math.sin(a) * rc]);
      }
    }
    return out;
  }
  const out: [number, number][] = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

class Painter {
  /** Direcciones del mundo que en pantalla van a la derecha y hacia abajo (hacia quien mira). */
  private eR: Pt;
  private eD: Pt;
  constructor(
    readonly ctx: Ctx,
    readonly cam: Camera,
    readonly dpr: number,
  ) {
    const q = cam.p3!;
    this.eR = { x: q.cy, y: -q.sy };
    this.eD = { x: q.sy, y: q.cy };
  }

  P(x: number, y: number, z = 0): SP {
    return project(this.cam, x, y, z);
  }

  /** Punto a (u, v) metros de `at` en el plano de pantalla, a altura z. */
  L(at: Pt, u: number, v: number, z = 0): SP {
    return this.P(at.x + u * this.eR.x + v * this.eD.x, at.y + u * this.eR.y + v * this.eD.y, z);
  }

  /** Coordenadas locales (u, v) en metros sobre el plano horizontal z, con origen en `at`. */
  plane(at: Pt, z: number) {
    const e = 0.25;
    const o = this.L(at, 0, 0, z);
    const pu = this.L(at, e, 0, z);
    const pv = this.L(at, 0, e, z);
    const d = this.dpr;
    this.ctx.setTransform(d * ((pu.x - o.x) / e), d * ((pu.y - o.y) / e), d * ((pv.x - o.x) / e), d * ((pv.y - o.y) / e), d * o.x, d * o.y);
  }

  /** Coordenadas del mundo (metros) sobre el plano z alrededor de `at` (aproximación afín). */
  worldPlane(at: Pt, z: number) {
    const e = 0.25;
    const o = this.P(at.x, at.y, z);
    const px = this.P(at.x + e, at.y, z);
    const py = this.P(at.x, at.y + e, z);
    const a = (px.x - o.x) / e;
    const b = (px.y - o.y) / e;
    const c = (py.x - o.x) / e;
    const dd = (py.y - o.y) / e;
    const d = this.dpr;
    this.ctx.setTransform(d * a, d * b, d * c, d * dd, d * (o.x - a * at.x - c * at.y), d * (o.y - b * at.x - dd * at.y));
  }

  screen() {
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  /** Píxeles por metro en un punto. */
  px(p: SP): number {
    return this.cam.s * p.k;
  }

  // ---------------------------------------------------------------- suelo

  /** Una primitiva pintada en el suelo (o, si es texto, de frente). */
  groundPrim(p: Prim, z = 0.02) {
    const ctx = this.ctx;
    if (p.t === 'text') {
      this.billboard(p, { x: p.x, y: p.y });
      return;
    }
    let pts: SP[];
    let closed = false;
    switch (p.t) {
      case 'poly': {
        pts = [];
        for (let i = 0; i < p.pts.length; i += 2) pts.push(this.P(p.pts[i], p.pts[i + 1], z));
        closed = !!p.closed;
        break;
      }
      case 'circle':
      case 'ellipse': {
        const rx = p.t === 'circle' ? p.r : p.rx;
        const ry = p.t === 'circle' ? p.r : p.ry;
        const n = Math.max(16, Math.min(72, Math.round(Math.max(rx, ry) * this.cam.s * 0.5)));
        pts = [];
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          pts.push(this.P(p.x + Math.cos(a) * rx, p.y + Math.sin(a) * ry, z));
        }
        closed = true;
        break;
      }
      case 'rect':
        pts = [this.P(p.x, p.y, z), this.P(p.x + p.w, p.y, z), this.P(p.x + p.w, p.y + p.h, z), this.P(p.x, p.y + p.h, z)];
        closed = true;
        break;
    }
    if (pts.length < 2) return;
    const k = pts.reduce((a, q) => a + q.k, 0) / pts.length;
    const sc = this.cam.s * k;
    path(ctx, pts, closed);
    const base = ctx.globalAlpha;
    if (p.opacity !== undefined) ctx.globalAlpha = base * p.opacity;
    if (p.fill && (closed || p.t !== 'poly')) {
      ctx.fillStyle = p.fill;
      ctx.fill();
    }
    if (p.stroke && p.sw) {
      ctx.setLineDash(p.dash ? p.dash.map((d) => Math.max(0.01, d * sc)) : []);
      ctx.lineCap = p.round ? 'round' : 'butt';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = Math.max(0.75, p.sw * sc);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = base;
  }

  /** Primitivas en 2D, de frente a la cámara, con su escala en `at`. */
  billboard(p: Prim | Prim[], at: Pt, lift = 0) {
    const sp = this.P(at.x, at.y, lift);
    const sc = this.px(sp);
    const d = this.dpr;
    this.ctx.setTransform(d * sc, 0, 0, d * sc, d * (sp.x - sc * at.x), d * (sp.y - sc * at.y));
    for (const q of Array.isArray(p) ? p : [p]) drawPrim(this.ctx, q);
    this.screen();
  }

  /** Sombra suave en el suelo, desplazada hacia abajo a la derecha. */
  shadow(at: Pt, r: number, strength = 0.5) {
    const ctx = this.ctx;
    this.plane(at, 0);
    const cx = r * 0.28;
    const cy = r * 0.3;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.25);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.55, `rgba(0,0,0,${strength * 0.75})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.25, 0, Math.PI * 2);
    ctx.fill();
    this.screen();
  }

  // ---------------------------------------------------------------- fichas

  /** Ficha con volumen: base y tapa con la forma dada, canto oscuro y contorno (con rayas si las tiene). */
  puck(at: Pt, r: number, paintColor: string, shape: 'circle' | 'hex' | 'square', label?: string, keeper = false) {
    const ctx = this.ctx;
    const { base: color, stripe } = teamPaint(paintColor);
    const h = r * 0.42;
    const ol = outline(shape, r);
    const pts: SP[] = [];
    for (const [u, v] of ol) pts.push(this.L(at, u, v, 0), this.L(at, u, v, h));
    const hl = hull(pts);
    const c = this.P(at.x, at.y, h);
    const pxm = this.px(c);
    // Canto (más oscuro a la derecha) y contorno.
    const xs = hl.map((p) => p.x);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, shade(color, 0.28));
    g.addColorStop(1, shade(color, 0.55));
    path(ctx, hl);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.2, r * 0.1 * pxm);
    ctx.strokeStyle = 'rgba(6,10,7,0.92)';
    ctx.stroke();
    // Tapa: color, brillo arriba a la izquierda y borde redondeado más oscuro.
    this.plane(at, h);
    const top = () => {
      ctx.beginPath();
      ol.forEach(([u, v], i) => (i ? ctx.lineTo(u, v) : ctx.moveTo(u, v)));
      ctx.closePath();
    };
    top();
    ctx.fillStyle = color;
    ctx.fill();
    const R = r * (shape === 'hex' ? 1.14 : 1);
    if (stripe) {
      // Rayas que se ven verticales en pantalla, sea cual sea el giro de la cámara.
      const m = ctx.getTransform();
      const det = m.a * m.d - m.b * m.c || 1;
      const ang = Math.atan2(m.a / det, -m.c / det) - Math.PI / 2;
      ctx.save();
      ctx.clip();
      ctx.rotate(ang);
      ctx.fillStyle = stripe;
      const w = (R * 2) / 5;
      for (const k of [1, 3]) ctx.fillRect(-R + k * w, -R * 2, w, R * 4);
      ctx.restore();
      top();
    }
    const edge = ctx.createRadialGradient(0, 0, R * 0.62, 0, 0, R * 1.02);
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = edge;
    ctx.fill();
    const shine = ctx.createRadialGradient(-R * 0.3, -R * 0.38, 0, -R * 0.3, -R * 0.38, R * 0.95);
    shine.addColorStop(0, 'rgba(255,255,255,0.5)');
    shine.addColorStop(0.55, 'rgba(255,255,255,0.12)');
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shine;
    ctx.fill();
    ctx.lineWidth = r * 0.05;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.stroke();
    if (keeper) {
      // Portero: además de la forma, un ribete blanco en la tapa.
      const inner = outline('hex', r * 0.8);
      ctx.beginPath();
      inner.forEach(([u, v], i) => (i ? ctx.lineTo(u, v) : ctx.moveTo(u, v)));
      ctx.closePath();
      ctx.lineWidth = r * 0.12;
      ctx.strokeStyle = isLight(color) ? 'rgba(15,23,42,0.75)' : 'rgba(255,255,255,0.92)';
      ctx.stroke();
    }
    if (label) {
      const size = label.length <= 2 ? r * (keeper ? 0.9 : 1.05) : r * Math.max(0.5, (keeper ? 1.8 : 2.1) / label.length);
      const dark = isLight(color) && (!stripe || isLight(stripe));
      drawPrim(ctx, { t: 'text', x: 0, y: 0, text: label, size, bold: true, fill: dark ? '#111827' : '#ffffff', halo: stripe ? (dark ? 'rgba(255,255,255,0.9)' : 'rgba(17,24,39,0.85)') : undefined });
    }
    this.screen();
  }

  /** Hacia dónde mira el jugador: una flecha pintada en el suelo. */
  facing(it: SceneItem, o: PlayerObj) {
    const at = it.anchor!;
    const r = it.r!;
    const color = teamPaint(it.color ?? '#dc2626').base;
    if (o.facing !== undefined) {
      // Hacia dónde mira: una flecha pintada en el suelo.
      const a = (o.facing * Math.PI) / 180;
      const tip = { x: at.x + Math.cos(a) * r * 1.8, y: at.y + Math.sin(a) * r * 1.8 };
      const l = { x: at.x + Math.cos(a + 0.5) * r * 1.05, y: at.y + Math.sin(a + 0.5) * r * 1.05 };
      const rr = { x: at.x + Math.cos(a - 0.5) * r * 1.05, y: at.y + Math.sin(a - 0.5) * r * 1.05 };
      this.groundPrim({ t: 'poly', pts: [l.x, l.y, tip.x, tip.y, rr.x, rr.y], closed: true, fill: color, stroke: 'rgba(0,0,0,0.6)', sw: r * 0.06 });
    }
  }

  caption(it: SceneItem, o: PlayerObj, light: boolean) {
    if (!o.caption) return;
    const at = it.anchor!;
    const r = it.r!;
    const base = this.P(at.x, at.y, 0);
    const sc = this.px(base);
    const d = this.dpr;
    // Debajo de la ficha, en pantalla.
    const y = base.y + r * 1.55 * sc;
    this.ctx.setTransform(d * sc, 0, 0, d * sc, d * base.x, d * y);
    drawPrim(this.ctx, { t: 'text', x: 0, y: 0, text: o.caption, size: r * 0.78, bold: true, fill: light ? '#0f172a' : '#ffffff', halo: light ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.6)' });
    this.screen();
  }

  ball(it: SceneItem) {
    const ctx = this.ctx;
    const at = it.anchor!;
    const rb = it.r! * 0.45;
    const c = this.P(at.x, at.y, rb);
    const R = rb * this.px(c);
    const g = ctx.createRadialGradient(c.x - R * 0.35, c.y - R * 0.4, R * 0.05, c.x, c.y, R);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#eef0f2');
    g.addColorStop(1, '#a9afb6');
    ctx.beginPath();
    ctx.arc(c.x, c.y, R, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#16191d';
    const pent = (x: number, y: number, rr: number, rot: number) => {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = rot + (i * 2 * Math.PI) / 5;
        const px = x + Math.cos(a) * rr;
        const py = y + Math.sin(a) * rr;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };
    pent(c.x + R * 0.08, c.y + R * 0.05, R * 0.34, -Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + Math.PI / 5 + (i * 2 * Math.PI) / 5;
      pent(c.x + Math.cos(a) * R * 0.98, c.y + Math.sin(a) * R * 0.98, R * 0.3, a);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(c.x, c.y, R, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(1, R * 0.1);
    ctx.strokeStyle = 'rgba(10,12,14,0.85)';
    ctx.stroke();
  }

  /** Cuerpo sólido de revolución (cono o pica) de radio r0 abajo y r1 arriba, altura h. */
  solid(at: Pt, r0: number, r1: number, h: number, color: string) {
    const ctx = this.ctx;
    const pts: SP[] = [];
    const n = 20;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push(this.L(at, Math.cos(a) * r0, Math.sin(a) * r0, 0));
      pts.push(r1 > 0 ? this.L(at, Math.cos(a) * r1, Math.sin(a) * r1, h) : this.P(at.x, at.y, h));
    }
    const hl = hull(pts);
    const xs = hl.map((p) => p.x);
    const g = ctx.createLinearGradient(Math.min(...xs), 0, Math.max(...xs), 0);
    g.addColorStop(0, shade(color, -0.25));
    g.addColorStop(0.45, color);
    g.addColorStop(1, shade(color, 0.45));
    path(ctx, hl);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(0.8, r0 * 0.12 * this.px(this.P(at.x, at.y)));
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.stroke();
  }

  /** Segmento con grosor (en metros) entre dos puntos del espacio, con borde oscuro. */
  bar(a: [number, number, number], b: [number, number, number], w: number, color: string) {
    const ctx = this.ctx;
    const pa = this.P(...a);
    const pb = this.P(...b);
    const lw = Math.max(1.2, w * this.cam.s * (pa.k + pb.k) * 0.5);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = lw + 1.6;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.stroke();
  }

  equipment(it: SceneItem, o: EquipmentObj) {
    const at = it.anchor!;
    const r = it.r!;
    const c = it.color ?? o.color;
    const sc = o.scale ?? 1;
    const rot = ((o.rotation ?? 0) * Math.PI) / 180;
    const R = (dx: number, dy: number): Pt => ({ x: at.x + dx * Math.cos(rot) - dy * Math.sin(rot), y: at.y + dx * Math.sin(rot) + dy * Math.cos(rot) });
    switch (o.kind) {
      case 'cone':
        this.solid(at, r * 0.48, r * 0.05, r * 1.25, c);
        break;
      case 'pole':
        this.solid(at, r * 0.11, r * 0.11, r * 2.3, c);
        this.solid(at, r * 0.32, r * 0.3, r * 0.12, shade(c, 0.3));
        break;
      case 'flag': {
        this.solid(at, r * 0.07, r * 0.07, r * 2.2, '#e5e7eb');
        const f = [this.L(at, 0, 0, r * 2.2), this.L(at, r * 1.0, 0, r * 1.85), this.L(at, 0, 0, r * 1.5)];
        path(this.ctx, f);
        this.ctx.fillStyle = c;
        this.ctx.fill();
        this.ctx.lineWidth = 1;
        this.ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        this.ctx.stroke();
        break;
      }
      case 'mannequin': {
        // Silueta de pie, de frente a la cámara.
        const base = this.P(at.x, at.y, 0);
        const top = this.P(at.x, at.y, r * 2.8);
        const px = this.px(base);
        const w = r * 0.96 * px;
        const ctx = this.ctx;
        const hd = r * 0.4 * px;
        const bodyTop = { x: top.x, y: top.y + hd * 1.9 };
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(base.x - w / 2, bodyTop.y, w, base.y - bodyTop.y, w * 0.42);
        else ctx.rect(base.x - w / 2, bodyTop.y, w, base.y - bodyTop.y);
        ctx.fillStyle = c;
        ctx.fill();
        ctx.lineWidth = Math.max(1, r * 0.08 * px);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(top.x, top.y + hd, hd, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'hurdle': {
        const w = 1.1 * sc;
        const hh = 0.5 * sc;
        const a = R(-w, 0);
        const b = R(w, 0);
        this.bar([a.x, a.y, 0], [a.x, a.y, hh], 0.1 * sc, c);
        this.bar([b.x, b.y, 0], [b.x, b.y, hh], 0.1 * sc, c);
        this.bar([a.x, a.y, hh], [b.x, b.y, hh], 0.13 * sc, c);
        break;
      }
      case 'goal':
      case 'minigoal': {
        const big = o.kind === 'goal';
        const w = (big ? 7.32 : 3) * sc;
        const d = (big ? 2 : 1.1) * sc;
        const H = (big ? 2.44 : 1) * sc;
        const t = (big ? 0.14 : 0.1) * sc;
        const m1 = R(0, -w / 2);
        const m2 = R(0, w / 2);
        const k1 = R(d, -w / 2);
        const k2 = R(d, w / 2);
        const ctx = this.ctx;
        // Sombra y red (semitransparente, con malla).
        path(ctx, [this.P(m1.x, m1.y), this.P(m2.x, m2.y), this.P(k2.x, k2.y), this.P(k1.x, k1.y)]);
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.fill();
        const net = (q: SP[]) => {
          path(ctx, q);
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(255,255,255,0.5)';
          ctx.stroke();
        };
        net([this.P(m1.x, m1.y, 0), this.P(m1.x, m1.y, H), this.P(k1.x, k1.y, 0)]);
        net([this.P(m2.x, m2.y, 0), this.P(m2.x, m2.y, H), this.P(k2.x, k2.y, 0)]);
        net([this.P(m1.x, m1.y, H), this.P(m2.x, m2.y, H), this.P(k2.x, k2.y, 0), this.P(k1.x, k1.y, 0)]);
        // Malla del fondo.
        ctx.beginPath();
        const n = big ? 10 : 5;
        for (let i = 1; i < n; i++) {
          const f = i / n;
          const top = { x: m1.x + (m2.x - m1.x) * f, y: m1.y + (m2.y - m1.y) * f };
          const bot = { x: k1.x + (k2.x - k1.x) * f, y: k1.y + (k2.y - k1.y) * f };
          const a = this.P(top.x, top.y, H);
          const b = this.P(bot.x, bot.y, 0);
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
        for (let i = 1; i < 4; i++) {
          const f = i / 4;
          const a = this.P(m1.x + (k1.x - m1.x) * f, m1.y + (k1.y - m1.y) * f, H * (1 - f));
          const b = this.P(m2.x + (k2.x - m2.x) * f, m2.y + (k2.y - m2.y) * f, H * (1 - f));
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.stroke();
        this.bar([k1.x, k1.y, 0], [k2.x, k2.y, 0], t * 0.6, c);
        this.bar([m1.x, m1.y, 0], [m1.x, m1.y, H], t, c);
        this.bar([m2.x, m2.y, 0], [m2.x, m2.y, H], t, c);
        this.bar([m1.x, m1.y, H], [m2.x, m2.y, H], t, c);
        break;
      }
    }
  }
}

// ------------------------------------------------------------------ césped y gradas

/** Zona de césped alrededor de lo que se ve (más allá hay gradas). */
function grassRect(p: PitchSettings): Rect {
  if (p.view === 'free') {
    const m = Math.max(p.freeSize.w, p.freeSize.h) * 0.9 + 12;
    return { x: -m, y: -m, w: p.freeSize.w + 2 * m, h: p.freeSize.h + 2 * m };
  }
  return { x: -11, y: -9, w: PITCH_L + 22, h: PITCH_W + 18 };
}

let noise: Canvas | null | undefined;
function noiseTile(): Canvas | null {
  if (noise !== undefined) return noise;
  noise = null;
  try {
    const n = 96;
    const c: Canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(n, n) : Object.assign(document.createElement('canvas'), { width: n, height: n });
    const x = c.getContext('2d') as Ctx | null;
    if (!x) return null;
    const img = x.createImageData(n, n);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n * n; i++) {
      const v = rnd();
      const light = v > 0.5;
      img.data[i * 4] = light ? 255 : 0;
      img.data[i * 4 + 1] = light ? 255 : 0;
      img.data[i * 4 + 2] = light ? 255 : 0;
      img.data[i * 4 + 3] = Math.round(Math.abs(v - 0.5) * 2 * 14);
    }
    x.putImageData(img, 0, 0);
    noise = c;
  } catch {
    noise = null;
  }
  return noise;
}

const GRASS_3D = { base: '#23602a', stripe: '#2c6c32', line: '#ffffff' };

function drawGround(pt: Painter, pitchItem: SceneItem | undefined, width: number, height: number) {
  const ctx = pt.ctx;
  const p = pitchItem?.pitch;
  if (!p) return;
  const th = themeOf(p);
  const grass = p.theme === 'grass';
  pt.screen();
  // Fondo: hormigón y, encima, el césped.
  ctx.fillStyle = grass ? '#2a2f34' : th.bg;
  ctx.fillRect(0, 0, width, height);
  const G = grassRect(p);
  const quad = (x0: number, y0: number, x1: number, y1: number, z = 0) => [pt.P(x0, y0, z), pt.P(x1, y0, z), pt.P(x1, y1, z), pt.P(x0, y1, z)];
  path(ctx, quad(G.x, G.y, G.x + G.w, G.y + G.h));
  ctx.fillStyle = grass ? GRASS_3D.base : th.bg;
  ctx.fill();
  const free = p.view === 'free';
  const fw = free ? p.freeSize.w : PITCH_L;
  const fh = free ? p.freeSize.h : PITCH_W;
  if (!grass) {
    path(ctx, quad(0, 0, fw, fh));
    ctx.fillStyle = th.field;
    ctx.fill();
  }
  if (grass && p.stripes) {
    // Franjas anchas por todo el césped, alineadas con las del campo.
    const n = free ? Math.max(4, Math.round(fw / 5)) : 14;
    const sw = fw / n;
    const i0 = Math.floor(G.x / sw);
    const i1 = Math.ceil((G.x + G.w) / sw);
    ctx.fillStyle = GRASS_3D.stripe;
    for (let i = i0; i < i1; i++) {
      if (((i % 2) + 2) % 2 !== 0) continue;
      const x0 = Math.max(G.x, i * sw);
      const x1 = Math.min(G.x + G.w, (i + 1) * sw);
      path(ctx, quad(x0, G.y, x1, G.y + G.h));
      ctx.fill();
    }
  }
  const tile = grass ? noiseTile() : null;
  if (tile) {
    const pat = ctx.createPattern(tile as CanvasImageSource, 'repeat');
    if (pat) {
      path(ctx, quad(G.x, G.y, G.x + G.w, G.y + G.h));
      ctx.fillStyle = pat;
      ctx.fill();
    }
  }
  // Líneas del campo (sin los rectángulos de fondo), algo más gruesas.
  if (pitchItem) {
    for (const q of pitchItem.prims) {
      if (q.t === 'rect' && q.fill && !q.stroke) continue;
      const line = q.stroke === th.line ? { ...q, stroke: grass ? GRASS_3D.line : q.stroke, sw: (q.sw ?? 0) * 1.5 } : q;
      pt.groundPrim(line.fill === th.line && grass ? { ...line, fill: GRASS_3D.line } : line, 0);
    }
  }
  // Gradas alrededor, empezando con una valla baja.
  if (grass) {
    const g = 2.5;
    const depth = Math.max(18, Math.max(G.w, G.h) * 0.22);
    const H = depth * 0.5;
    const x0 = G.x - g;
    const y0 = G.y - g;
    const x1 = G.x + G.w + g;
    const y1 = G.y + G.h + g;
    const sides: { inner: [Pt, Pt]; out: Pt }[] = [
      { inner: [{ x: x0, y: y0 }, { x: x1, y: y0 }], out: { x: 0, y: -1 } },
      { inner: [{ x: x1, y: y0 }, { x: x1, y: y1 }], out: { x: 1, y: 0 } },
      { inner: [{ x: x1, y: y1 }, { x: x0, y: y1 }], out: { x: 0, y: 1 } },
      { inner: [{ x: x0, y: y1 }, { x: x0, y: y0 }], out: { x: -1, y: 0 } },
    ];
    const faces = sides.map((s) => {
      const [a, b] = s.inner;
      // Las esquinas de fuera se abren en diagonal para cerrar con el lado vecino.
      const ax = a.x + (s.out.x || (a.x === x0 ? -1 : 1)) * depth;
      const ay = a.y + (s.out.y || (a.y === y0 ? -1 : 1)) * depth;
      const bx = b.x + (s.out.x || (b.x === x0 ? -1 : 1)) * depth;
      const by = b.y + (s.out.y || (b.y === y0 ? -1 : 1)) * depth;
      const mid = pt.P((a.x + b.x) / 2, (a.y + b.y) / 2);
      return { a, b, A: { x: ax, y: ay }, B: { x: bx, y: by }, k: mid.k };
    });
    faces.sort((f1, f2) => f1.k - f2.k);
    for (const f of faces) {
      const z0 = 1.1;
      // Valla.
      path(ctx, [pt.P(f.a.x, f.a.y, 0), pt.P(f.b.x, f.b.y, 0), pt.P(f.b.x, f.b.y, z0), pt.P(f.a.x, f.a.y, z0)]);
      ctx.fillStyle = '#1f252b';
      ctx.fill();
      // Grada: filas de asientos subiendo hacia fuera.
      const rows = 9;
      for (let i = 0; i < rows; i++) {
        const t0 = i / rows;
        const t1 = (i + 1) / rows;
        const lerp = (u: Pt, v: Pt, t: number) => ({ x: u.x + (v.x - u.x) * t, y: u.y + (v.y - u.y) * t });
        const a0 = lerp(f.a, f.A, t0);
        const b0 = lerp(f.b, f.B, t0);
        const a1 = lerp(f.a, f.A, t1);
        const b1 = lerp(f.b, f.B, t1);
        path(ctx, [pt.P(a0.x, a0.y, z0 + H * t0), pt.P(b0.x, b0.y, z0 + H * t0), pt.P(b1.x, b1.y, z0 + H * t1), pt.P(a1.x, a1.y, z0 + H * t1)]);
        ctx.fillStyle = i % 2 ? '#3a4048' : '#434a53';
        ctx.fill();
      }
      const top = [pt.P(f.a.x, f.a.y, z0), pt.P(f.b.x, f.b.y, z0)];
      ctx.beginPath();
      ctx.moveTo(top[0].x, top[0].y);
      ctx.lineTo(top[1].x, top[1].y);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.stroke();
    }
  }
  // Luz: más clara arriba, viñeta oscura hacia los bordes y abajo.
  const lin = ctx.createLinearGradient(0, 0, 0, height);
  lin.addColorStop(0, 'rgba(255,255,255,0.05)');
  lin.addColorStop(0.5, 'rgba(0,0,0,0)');
  lin.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = lin;
  ctx.fillRect(0, 0, width, height);
  const m = Math.max(width, height);
  const vg = ctx.createRadialGradient(width / 2, height * 0.45, m * 0.3, width / 2, height * 0.45, m * 0.85);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, width, height);
}

// Caché del suelo: solo se repinta si cambia la cámara, el campo o el tamaño.
// La ampliación y el desplazamiento son una escala de la imagen en pantalla:
// durante un gesto (pellizco, rueda) se reutiliza el suelo ya pintado,
// escalado, y se repinta nítido al terminar.
let groundCache: { key: string; s: number; tx: number; ty: number; canvas: Canvas } | null = null;

interface GroundLayer {
  canvas: Canvas;
  /** Escala y desplazamiento (en pantalla) con que se dibuja la imagen guardada. */
  k: number;
  ox: number;
  oy: number;
}

function groundLayer(cam: Camera, pitchItem: SceneItem | undefined, width: number, height: number, dpr: number, fast: boolean): GroundLayer | null {
  const key = JSON.stringify([cam.cx, cam.cy, cam.p3, width, height, dpr, pitchItem?.pitch, pitchItem?.prims.length]);
  const g = groundCache;
  if (g && g.key === key) {
    if (g.s === cam.s && g.tx === cam.tx && g.ty === cam.ty) return { canvas: g.canvas, k: 1, ox: 0, oy: 0 };
    if (fast) {
      const k = cam.s / g.s;
      return { canvas: g.canvas, k, ox: cam.tx - k * g.tx, oy: cam.ty - k * g.ty };
    }
  }
  const W = Math.max(1, Math.round(width * dpr));
  const H = Math.max(1, Math.round(height * dpr));
  const c = newCanvas(W, H);
  const ctx = c?.getContext('2d') as Ctx | null | undefined;
  if (!c) return null;
  if (!ctx) return null;
  drawGround(new Painter(ctx, cam, dpr), pitchItem, width, height);
  groundCache = { key, s: cam.s, tx: cam.tx, ty: cam.ty, canvas: c };
  return { canvas: c, k: 1, ox: 0, oy: 0 };
}

/** Durante un gesto, las fichas reutilizan la imagen de un tamaño parecido. */
let fastSprites = false;

// ------------------------------------------------------------------ escena

const STANDING = new Set<EquipmentObj['kind']>(['cone', 'pole', 'flag', 'mannequin', 'hurdle', 'goal', 'minigoal']);

function standing(it: SceneItem): boolean {
  const o = it.obj;
  if (!o || !it.anchor) return false;
  return o.type === 'player' || o.type === 'ball' || (o.type === 'equipment' && STANDING.has(o.kind));
}

// ------------------------------------------------------------------ imágenes reutilizables

/** Extensión de una imagen, en radios de ficha: media anchura, hacia arriba y hacia abajo del punto de apoyo. */
type Ext = [number, number, number];
interface Sprite {
  c: Canvas;
  w: number;
  h: number;
  ax: number;
  ay: number;
}
const sprites = new Map<string, Sprite>();
const SPRITE_MAX = 300;
/** Los tamaños se redondean a pasos del 4 % (escalar tan poco no se nota). */
const STEP = Math.log(1.04);

function newCanvas(w: number, h: number): Canvas | null {
  try {
    return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  } catch {
    return null;
  }
}

/**
 * Dibuja un objeto con volumen usando una imagen ya preparada para su tamaño
 * en pantalla (se prepara mirando al centro de la cámara: en la práctica, la
 * diferencia de perspectiva dentro del campo no se aprecia en algo tan pequeño).
 */
function drawCached(pt: Painter, key: string, at: Pt, r: number, ext: Ext, draw: (p: Painter, at: Pt) => void) {
  const { cam, dpr, ctx } = pt;
  const g = pt.P(at.x, at.y, 0);
  const rPx = r * cam.s * g.k;
  if (!(rPx > 1) || rPx > 300) return draw(pt, at);
  let b = Math.round(Math.log(rPx) / STEP);
  const q = cam.p3!;
  const keyOf = (n: number) => `${key}|${n}|${q.cy.toFixed(4)}|${q.sy.toFixed(4)}|${q.st.toFixed(4)}|${dpr}`;
  let full = keyOf(b);
  let sp = sprites.get(full);
  if (!sp && fastSprites) {
    // En pleno gesto no se preparan imágenes nuevas: se escala la más parecida.
    for (let d = 1; d <= 24 && !sp; d++) {
      for (const n of [b + d, b - d]) {
        const hit = sprites.get(keyOf(n));
        if (hit) {
          sp = hit;
          b = n;
          full = keyOf(n);
          break;
        }
      }
    }
  }
  const bPx = Math.exp(b * STEP);
  if (sp) {
    sprites.delete(full);
    sprites.set(full, sp);
  } else {
    const w = Math.ceil(bPx * ext[0] * 2) + 4;
    const up = Math.ceil(bPx * ext[1]) + 2;
    const h = up + Math.ceil(bPx * ext[2]) + 2;
    const c = newCanvas(Math.ceil(w * dpr), Math.ceil(h * dpr));
    const sctx = c?.getContext('2d') as Ctx | null | undefined;
    if (!c || !sctx) return draw(pt, at);
    const scam: Camera = { ...cam, s: bPx / r, tx: w / 2, ty: up };
    const sp0 = new Painter(sctx, scam, dpr);
    sp0.screen();
    draw(sp0, { x: cam.cx, y: cam.cy });
    sp = { c, w, h, ax: w / 2, ay: up };
    sprites.set(full, sp);
    if (sprites.size > SPRITE_MAX) sprites.delete(sprites.keys().next().value!);
  }
  const f = rPx / bPx;
  pt.screen();
  ctx.drawImage(sp.c as CanvasImageSource, g.x - sp.ax * f, g.y - sp.ay * f, sp.w * f, sp.h * f);
}

/** Dibuja la escena en perspectiva (la cámara debe tener `p3`). */
export function drawScene3D(ctx: Ctx, items: SceneItem[], cam: Camera, width: number, height: number, dpr = 1, fast = false) {
  const pt = new Painter(ctx, cam, dpr);
  const pitchItem = items.find((i) => i.type === 'pitch');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.globalAlpha = 1;
  fastSprites = fast;
  const layer = groundLayer(cam, pitchItem, width, height, dpr, fast);
  if (layer) {
    const { k, ox, oy } = layer;
    // Al alejar en pleno gesto, lo que aún no está pintado es grada.
    if (k !== 1 && (ox > 0 || oy > 0 || ox + width * k < width || oy + height * k < height)) {
      ctx.fillStyle = pitchItem?.pitch?.theme === 'grass' ? '#2a2f34' : pitchItem?.pitch ? themeOf(pitchItem.pitch).bg : '#2a2f34';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(layer.canvas as CanvasImageSource, ox, oy, width * k, height * k);
  } else drawGround(pt, pitchItem, width, height);

  const solids: SceneItem[] = [];
  const texts: SceneItem[] = [];
  // Lo pintado en el suelo, en el orden de la escena.
  for (const it of items) {
    if (it.type === 'pitch') continue;
    if (standing(it)) {
      solids.push(it);
      continue;
    }
    if (it.type === 'text') {
      texts.push(it);
      continue;
    }
    ctx.globalAlpha = it.opacity;
    for (const p of it.prims) pt.groundPrim(p);
    ctx.globalAlpha = 1;
  }
  // Sombras primero, luego los objetos de lejos a cerca. Lo repetido (fichas,
  // balón, conos, sombras) se dibuja una vez en una imagen y se reutiliza.
  const depth = (it: SceneItem) => pt.P(it.anchor!.x, it.anchor!.y).k;
  solids.sort((a, b) => depth(a) - depth(b));
  const cached = (key: string, it: SceneItem, r: number, ext: Ext, draw: (p: Painter, at: Pt) => void) => drawCached(pt, key, it.anchor!, r, ext, draw);
  for (const it of solids) {
    const o = it.obj as BoardObject;
    const r = it.r ?? 1;
    ctx.globalAlpha = it.opacity;
    if (o.type === 'player') cached('sh-p', it, r, [1.6, 1.1, 1.5], (p, at) => p.shadow(at, r, 0.55));
    else if (o.type === 'ball') cached('sh-b', it, r, [0.75, 0.55, 0.75], (p, at) => p.shadow(at, r * 0.45, 0.5));
    else if (o.type === 'equipment' && (o.kind === 'cone' || o.kind === 'pole' || o.kind === 'flag' || o.kind === 'mannequin')) cached('sh-e', it, r, [1, 0.7, 0.95], (p, at) => p.shadow(at, r * 0.6, 0.4));
  }
  for (const it of solids) {
    const o = it.obj as BoardObject;
    const r = it.r ?? 1;
    ctx.globalAlpha = it.opacity;
    if (o.type === 'player') {
      pt.facing(it, o);
      const color = it.color ?? '#dc2626';
      const shape = o.goalkeeper ? 'hex' : o.team === 'C' ? 'square' : 'circle';
      const label = o.showLabel ? o.label : undefined;
      cached(`p|${color}|${shape}|${label ?? ''}|${o.goalkeeper ? 1 : 0}`, it, r, [1.4, 1.55, 1.4], (p, at) => p.puck(at, r, color, shape, label, !!o.goalkeeper));
    } else if (o.type === 'ball') cached('b', it, r, [0.65, 1.05, 0.65], (p, at) => p.ball({ ...it, anchor: at }));
    else if (o.type === 'equipment' && (o.kind === 'cone' || o.kind === 'pole' || o.kind === 'flag')) {
      const c = it.color ?? o.color;
      cached(`e|${o.kind}|${c}`, it, r, o.kind === 'cone' ? [0.7, 1.15, 0.65] : o.kind === 'pole' ? [0.55, 1.75, 0.55] : [1.3, 1.75, 0.5], (p, at) => p.equipment({ ...it, anchor: at, color: c }, o));
    } else if (o.type === 'equipment') pt.equipment(it, o);
  }
  // Textos y rótulos, siempre de frente y por encima.
  const light = pitchItem?.pitch?.theme === 'light';
  for (const it of solids) {
    if (it.obj?.type !== 'player') continue;
    ctx.globalAlpha = it.opacity;
    pt.caption(it, it.obj, light);
  }
  for (const it of texts) {
    ctx.globalAlpha = it.opacity;
    pt.billboard(it.prims, it.anchor!);
  }
  ctx.globalAlpha = 1;
  fastSprites = false;
  pt.screen();
}

/** Altura (metros) de lo que sobresale del suelo, para recuadros de selección. */
export function itemHeight3D(it: SceneItem): number {
  const o = it.obj;
  const r = it.r ?? 0;
  if (!o) return 0;
  if (o.type === 'player') return r * 0.42;
  if (o.type === 'ball') return r * 0.9;
  if (o.type === 'equipment') {
    switch (o.kind) {
      case 'cone':
        return r * 1.25;
      case 'pole':
        return r * 2.3;
      case 'flag':
        return r * 2.2;
      case 'mannequin':
        return r * 2.8;
      case 'hurdle':
        return 0.5 * (o.scale ?? 1);
      case 'goal':
        return 2.44 * (o.scale ?? 1);
      case 'minigoal':
        return 1 * (o.scale ?? 1);
    }
  }
  return 0;
}

