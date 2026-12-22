/**
 * Cartel del planning semanal dibujado en un <canvas>.
 *
 * Se dibuja a mano (sin capturar HTML) para que la vista previa, el JPG y el
 * PDF sean exactamente la misma imagen en cualquier móvil. Dos diseños:
 * - «horizontal»: siete columnas, el partido más ancho (1131 × 800, A4 apaisado).
 * - «list»: línea de tiempo de arriba abajo (800 × 1131, A4 vertical).
 *
 * Los textos del cartel van en el idioma elegido para el cartel, que puede no
 * ser el de la app (el club se comunica en catalán y el entrenador usa la app
 * en castellano, por ejemplo).
 */
import { format } from 'date-fns';
import { ca, es } from 'date-fns/locale';
import interUrl from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';
import barlow600 from '@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2?url';
import barlow700 from '@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2?url';
import barlow800 from '@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2?url';
import type { PlanDay, WeeklyPlan } from '../../../domain/types';
import { addDaysISO, fromISO } from '../../../domain/dates';
import { initials } from '../../../domain/weeklyPlan';

export const POSTER_SIZE = {
  horizontal: { w: 1131, h: 800 },
  list: { w: 800, h: 1131 },
} as const;

// ---------------------------------------------------------------------------
// Textos del cartel (castellano y catalán)
// ---------------------------------------------------------------------------

type Lang = WeeklyPlan['lang'];

const TX = {
  ca: {
    weekly: 'PLANNING SETMANAL',
    week: 'SETMANA',
    theWeek: 'La setmana',
    rest: 'Descans',
    training: 'ENTRENAMENT',
    session: 'Sessió {n}',
    until: 'fins a les {t}',
    meet: 'Convocatòria',
    place: 'Lloc',
    match: 'PARTIT',
    round: 'Jornada {n}',
    vs: 'contra',
    home: 'A casa',
    away: 'Fora de casa',
    kickoff: 'Inici del partit',
    kickoffShort: 'Inici',
    meetMatch: 'Convocatòria al camp',
    updated: 'Actualitzat el {d}',
    tbd: 'Rival per confirmar',
    days: ['Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte', 'Diumenge'],
    short: ['DL', 'DT', 'DC', 'DJ', 'DV', 'DS', 'DG'],
  },
  es: {
    weekly: 'PLANNING SEMANAL',
    week: 'SEMANA',
    theWeek: 'La semana',
    rest: 'Descanso',
    training: 'ENTRENAMIENTO',
    session: 'Sesión {n}',
    until: 'hasta las {t}',
    meet: 'Convocatoria',
    place: 'Lugar',
    match: 'PARTIDO',
    round: 'Jornada {n}',
    vs: 'contra',
    home: 'En casa',
    away: 'Fuera de casa',
    kickoff: 'Inicio del partido',
    kickoffShort: 'Inicio',
    meetMatch: 'Convocatoria en el campo',
    updated: 'Actualizado el {d}',
    tbd: 'Rival por confirmar',
    days: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'],
    short: ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'],
  },
} as const;

type Texts = (typeof TX)[Lang];

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

/** «de» se apostrofa ante vocal en catalán: «d’abril». */
const apos = (s: string) => s.replace(/\bde ([aeiouàèéíòóúh])/gi, 'd’$1');

function dfmt(iso: string, pattern: string, lang: Lang): string {
  const out = format(fromISO(iso), pattern, { locale: lang === 'ca' ? ca : es });
  return lang === 'ca' ? apos(out) : out;
}

/** «18 – 24 gener» (cabecera del diseño horizontal). */
export function rangeShort(ws: string, lang: Lang): string {
  const we = addDaysISO(ws, 6);
  const month = lang === 'ca' ? 'LLLL' : 'MMMM';
  if (ws.slice(0, 7) === we.slice(0, 7)) return `${dfmt(ws, 'd', lang)} – ${dfmt(we, `d ${month}`, lang)}`;
  return `${dfmt(ws, `d ${month}`, lang)} – ${dfmt(we, `d ${month}`, lang)}`;
}

/** «del 18 al 24 de gener» (diseño en lista). */
export function rangeLong(ws: string, lang: Lang): string {
  const we = addDaysISO(ws, 6);
  const same = ws.slice(0, 7) === we.slice(0, 7);
  const a = same ? dfmt(ws, 'd', lang) : dfmt(ws, "d 'de' MMMM", lang).replace(' de de ', ' de ');
  const b = dfmt(we, "d 'de' MMMM", lang).replace(' de de ', ' de ');
  if (lang === 'es') return `del ${a} al ${b}`;
  // Catalán: «de l’1», «a l’11».
  const one = (s: string) => /^(1|11)(\s|$)/.test(s);
  const from = one(a) ? `de l’${a}` : `del ${a}`;
  const to = one(b) ? `a l’${b}` : `al ${b}`;
  return `${from} ${to}`;
}

/** «43» → «Sessió 43»; un texto propio se deja tal cual. */
export function sessionLabel(s: string | undefined, tx: Texts): string {
  const v = (s ?? '').trim();
  if (!v) return '';
  return /^\d+$/.test(v) ? fill(tx.session, { n: v }) : v;
}

const roundLabel = (r: string | undefined, tx: Texts) => {
  const v = (r ?? '').trim();
  if (!v) return '';
  return /^\d+$/.test(v) ? fill(tx.round, { n: v }) : v;
};

// ---------------------------------------------------------------------------
// Fuentes e imágenes
// ---------------------------------------------------------------------------

let fontsReady: Promise<void> | null = null;

/** Carga Inter y Barlow Condensed (licencia OFL) solo cuando hace falta. */
export function loadPosterFonts(): Promise<void> {
  if (!fontsReady) {
    fontsReady = (async () => {
      if (typeof FontFace === 'undefined' || typeof document === 'undefined') return;
      const faces = [
        new FontFace('MP Inter', `url(${interUrl})`, { weight: '100 900' }),
        new FontFace('MP Barlow', `url(${barlow600})`, { weight: '600' }),
        new FontFace('MP Barlow', `url(${barlow700})`, { weight: '700' }),
        new FontFace('MP Barlow', `url(${barlow800})`, { weight: '800' }),
      ];
      await Promise.all(
        faces.map(async (f) => {
          await f.load();
          document.fonts.add(f);
        }),
      );
    })().catch((e) => console.warn('Fuentes del planning no disponibles', e));
  }
  return fontsReady;
}

const images = new Map<string, Promise<HTMLImageElement | null>>();

export function loadImage(src: string | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  let p = images.get(src);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
    images.set(src, p);
    if (images.size > 60) images.delete(images.keys().next().value!);
  }
  return p;
}

export interface PosterAssets {
  crest: HTMLImageElement | null;
  rivals: (HTMLImageElement | null)[];
}

export async function loadPosterAssets(plan: WeeklyPlan, clubCrest?: string): Promise<PosterAssets> {
  const [, crest, ...rivals] = await Promise.all([
    loadPosterFonts(),
    loadImage(plan.crest || clubCrest),
    ...plan.days.map((d) => (d.kind === 'match' ? loadImage(d.rivalCrest) : Promise.resolve(null))),
  ]);
  return { crest: crest as HTMLImageElement | null, rivals: rivals as (HTMLImageElement | null)[] };
}

// ---------------------------------------------------------------------------
// Utilidades de dibujo
// ---------------------------------------------------------------------------

type Ctx = CanvasRenderingContext2D;
type Fam = 'inter' | 'barlow';

const FAMILY: Record<Fam, string> = {
  inter: '"MP Inter", Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  barlow: '"MP Barlow", "Barlow Condensed", "Arial Narrow", sans-serif-condensed, sans-serif',
};
/** Ascendente y alto de la caja de texto (en em), como los calcula CSS. */
const ASC: Record<Fam, number> = { inter: 0.969, barlow: 1.0 };
const CONTENT: Record<Fam, number> = { inter: 1.21, barlow: 1.2 };

interface TS {
  fam?: Fam;
  size: number;
  weight?: number;
  color?: string;
  /** Espaciado entre letras en em. */
  ls?: number;
  align?: CanvasTextAlign;
}

function setFont(ctx: Ctx, s: TS) {
  ctx.font = `${s.weight ?? 400} ${s.size}px ${FAMILY[s.fam ?? 'inter']}`;
  ctx.fillStyle = s.color ?? '#111827';
  ctx.textAlign = s.align ?? 'left';
  ctx.textBaseline = 'alphabetic';
  const c = ctx as Ctx & { letterSpacing?: string };
  if ('letterSpacing' in c) c.letterSpacing = `${((s.ls ?? 0) * s.size).toFixed(2)}px`;
}

function tw(ctx: Ctx, text: string, s: TS): number {
  setFont(ctx, s);
  const w = ctx.measureText(text).width;
  // El espaciado final no cuenta (el texto acaba en la última letra).
  return Math.max(0, w - (s.ls ?? 0) * s.size);
}

/** Dibuja un texto con su línea base en `baseline`. */
function at(ctx: Ctx, text: string, x: number, baseline: number, s: TS) {
  setFont(ctx, s);
  let dx = 0;
  // Con espaciado, el texto centrado o a la derecha se desplaza por el hueco final.
  if (s.ls && s.align === 'center') dx = (s.ls * s.size) / 2;
  if (s.ls && s.align === 'right') dx = s.ls * s.size;
  ctx.fillText(text, x + dx, baseline);
}

/** Línea base de un texto centrado en una caja de alto `lh` que empieza en `top`. */
function baseOf(top: number, lh: number, s: TS): number {
  const fam = s.fam ?? 'inter';
  return top + (lh - CONTENT[fam] * s.size) / 2 + ASC[fam] * s.size;
}

/** Dibuja una línea dentro de una caja de alto `lh` que empieza en `top`. */
function line(ctx: Ctx, text: string, x: number, top: number, lh: number, s: TS) {
  at(ctx, text, x, baseOf(top, lh, s), s);
}

/** Tamaño de letra para que el texto quepa en una línea. */
function fit(ctx: Ctx, text: string, maxW: number, s: TS, min = 8): TS {
  let size = s.size;
  while (size > min && tw(ctx, text, { ...s, size }) > maxW) size -= 0.5;
  return { ...s, size };
}

/** Parte un texto en líneas; la última se acorta con «…» si no cabe. */
function wrap(ctx: Ctx, text: string, maxW: number, s: TS, maxLines = 99): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (!cur || tw(ctx, next, s) <= maxW) cur = next;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = `${kept[maxLines - 1]} ${lines.slice(maxLines).join(' ')}`;
    while (last.length > 1 && tw(ctx, `${last}…`, s) > maxW) last = last.slice(0, -1).trimEnd();
    kept[maxLines - 1] = `${last}…`;
    return kept;
  }
  // Una palabra sola más larga que la línea: se corta.
  return lines.map((l) => {
    if (tw(ctx, l, s) <= maxW) return l;
    let v = l;
    while (v.length > 1 && tw(ctx, `${v}…`, s) > maxW) v = v.slice(0, -1);
    return `${v}…`;
  });
}

function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

const ICONS = {
  users: 'M12 8a3 3 0 1 0-6 0a3 3 0 1 0 6 0M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5a3 3 0 0 1 0 6M21 20c0-2.6-1.6-4.8-4-5.6',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM14.5 10a2.5 2.5 0 1 0-5 0a2.5 2.5 0 1 0 5 0',
  car: 'M4 15l1.6-5A2 2 0 0 1 7.5 8.6h9a2 2 0 0 1 1.9 1.4L20 15v3H4zM9 18a1.5 1.5 0 1 0-3 0a1.5 1.5 0 1 0 3 0M18 18a1.5 1.5 0 1 0-3 0a1.5 1.5 0 1 0 3 0',
  clock: 'M21 12a9 9 0 1 0-18 0a9 9 0 1 0 18 0M12 7v5l3 2',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  info: 'M21 12a9 9 0 1 0-18 0a9 9 0 1 0 18 0M12 11v5M12 8h.01',
} as const;
type IconName = keyof typeof ICONS;
const paths = new Map<IconName, Path2D>();

function icon(ctx: Ctx, name: IconName, x: number, y: number, size: number, color: string, sw = 2.1) {
  let p = paths.get(name);
  if (!p) paths.set(name, (p = new Path2D(ICONS[name])));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.lineWidth = sw;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(p);
  ctx.restore();
}

function drawContain(ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const k = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * k;
  const dh = img.naturalHeight * k;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

const SHIELD = new Map<string, Path2D>();
const shieldPath = () => {
  let p = SHIELD.get('s');
  if (!p) SHIELD.set('s', (p = new Path2D('M20 2 L37 7.5 V23 C37 34.5 29.5 41.5 20 46 C10.5 41.5 3 34.5 3 23 V7.5 Z')));
  return p;
};

/** Escudo propio: la imagen del club o un escudo con iniciales. */
function ownCrest(ctx: Ctx, img: HTMLImageElement | null, x: number, y: number, w: number, h: number, color: string, name: string) {
  if (img) return drawContain(ctx, img, x, y, w, h);
  const k = Math.min(w / 40, h / 48);
  ctx.save();
  ctx.translate(x + (w - 40 * k) / 2, y + (h - 48 * k) / 2);
  ctx.scale(k, k);
  ctx.fillStyle = color;
  ctx.fill(shieldPath());
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#d9c58a';
  ctx.lineJoin = 'round';
  ctx.stroke(shieldPath());
  ctx.beginPath();
  ctx.moveTo(6.5, 15);
  ctx.lineTo(33.5, 15);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const txt = initials(name);
  const s = fit(ctx, txt, 26, { fam: 'barlow', size: 15, weight: 800, color: '#ffffff', align: 'center' }, 8);
  line(ctx, txt, 20, 21, 18, s);
  ctx.restore();
}

/** Escudo del rival: su imagen o un círculo con iniciales. */
function rivalCrest(ctx: Ctx, img: HTMLImageElement | null, cx: number, cy: number, size: number, color: string, name: string) {
  if (img) return drawContain(ctx, img, cx - size / 2, cy - size / 2, size, size);
  const r = size / 2 - 1;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = size * 0.05;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.76, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1, size * 0.022);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.stroke();
  ctx.restore();
  const txt = name.trim() ? initials(name) : '?';
  const s = fit(ctx, txt, size * 0.6, { fam: 'barlow', size: size * 0.3, weight: 800, color: '#ffffff', align: 'center' }, 8);
  line(ctx, txt, cx, cy - s.size * 0.62, s.size * 1.24, s);
}

interface Seg {
  text: string;
  bold?: boolean;
}

interface Chip {
  icon: IconName;
  segs: Seg[];
}

const segsWidth = (ctx: Ctx, segs: Seg[], size: number) =>
  segs.reduce((w, sg, i) => w + tw(ctx, (i ? ' ' : '') + sg.text, { size, weight: sg.bold ? 700 : 400 }), 0);

function drawSegs(ctx: Ctx, segs: Seg[], x: number, top: number, lh: number, size: number, color: string) {
  let cx = x;
  segs.forEach((sg, i) => {
    const text = (i ? ' ' : '') + sg.text;
    const s: TS = { size, weight: sg.bold ? 700 : 400, color };
    line(ctx, text, cx, top, lh, s);
    cx += tw(ctx, text, s);
  });
}

/** Etiquetas redondeadas que pasan a la línea siguiente si no caben. Devuelve el alto. */
function chips(ctx: Ctx, list: Chip[], x: number, top: number, maxW: number, o: { accent: string; bg: string; border?: string; ink: string; draw: boolean }): number {
  const H = 34;
  const GAP = 8;
  let cx = x;
  let cy = top;
  for (const c of list) {
    let segs = c.segs;
    let w = 13 + 16 + 7 + segsWidth(ctx, segs, 15) + 14;
    if (w > maxW) {
      // Demasiado larga: se acorta el último trozo.
      const last = segs[segs.length - 1];
      const room = maxW - (w - segsWidth(ctx, [last], 15));
      const cut = wrap(ctx, last.text, Math.max(40, room), { size: 15, weight: last.bold ? 700 : 400 }, 1)[0];
      segs = [...segs.slice(0, -1), { ...last, text: cut }];
      w = Math.min(maxW, 13 + 16 + 7 + segsWidth(ctx, segs, 15) + 14);
    }
    if (cx > x && cx + w > x + maxW) {
      cx = x;
      cy += H + GAP;
    }
    if (o.draw) {
      rrect(ctx, cx, cy, w, H, H / 2);
      ctx.fillStyle = o.bg;
      ctx.fill();
      if (o.border) {
        ctx.lineWidth = 1;
        ctx.strokeStyle = o.border;
        ctx.stroke();
      }
      icon(ctx, c.icon, cx + 13, cy + 9, 16, o.accent, 2.3);
      drawSegs(ctx, segs, cx + 13 + 16 + 7, cy, H, 15, o.ink);
    }
    cx += w + GAP;
  }
  return list.length ? cy + H - top : 0;
}

// ---------------------------------------------------------------------------
// Cartel
// ---------------------------------------------------------------------------

export interface PosterInput {
  plan: WeeklyPlan;
  assets: PosterAssets;
  /** Fecha de «Actualizado el…» (ISO). */
  updated: string;
}

export function drawPoster(ctx: Ctx, input: PosterInput) {
  if (input.plan.layout === 'list') drawList(ctx, input);
  else drawHorizontal(ctx, input);
}

/** Mayor tamaño (hasta `max`) con el que caben todos los textos en su ancho. */
function commonSize(ctx: Ctx, items: { text: string; maxW: number }[], s: TS, max: number, min = 8): number {
  let size = max;
  for (const it of items) size = Math.min(size, fit(ctx, it.text, it.maxW, { ...s, size: max }, min).size);
  return size;
}

// ------------------------------------------------------------- horizontal

function drawHorizontal(ctx: Ctx, { plan, assets, updated }: PosterInput) {
  const { w: W, h: H } = POSTER_SIZE.horizontal;
  const tx = TX[plan.lang];
  const A = plan.accent;
  const INK = '#111827';
  const MUTED = '#5b6472';
  /** Días libres: discretos, que no distraigan. */
  const REST_BG = '#f6f7f9';
  const REST_INK = '#98a1ae';
  const REST_NUM = '#b4bcc7';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const L = 44;
  const R = W - 44;
  let y = 38;

  // Cabecera
  ownCrest(ctx, assets.crest, L, y + 5, 56, 66, A, plan.teamName);
  const rightW = Math.max(tw(ctx, tx.week, { size: 12, weight: 700, ls: 0.16 }), tw(ctx, rangeShort(plan.weekStart, plan.lang), { fam: 'barlow', size: 38, weight: 800 }));
  const hx = L + 56 + 18;
  const hMax = R - rightW - 30 - hx;
  line(ctx, tx.weekly, hx, y, 15, { size: 12, weight: 700, ls: 0.16, color: A });
  line(ctx, plan.teamName || ' ', hx, y + 17, 40, fit(ctx, plan.teamName, hMax, { fam: 'barlow', size: 40, weight: 800, color: INK }, 24));
  if (plan.subtitle) line(ctx, plan.subtitle, hx, y + 59, 17, fit(ctx, plan.subtitle, hMax, { size: 14, color: MUTED }, 10));
  line(ctx, tx.week, R, y + 8, 15, { size: 12, weight: 700, ls: 0.16, color: MUTED, align: 'right' });
  line(ctx, rangeShort(plan.weekStart, plan.lang), R, y + 25, 40, { fam: 'barlow', size: 38, weight: 800, color: INK, align: 'right' });
  y += 76 + 22;

  // Pie y nota general
  const footTop = H - 30 - 16;
  line(ctx, fill(tx.updated, { d: dfmt(updated, 'dd/MM/yyyy', plan.lang) }), L, footTop, 16, { size: 13, color: MUTED });
  line(ctx, 'Mister Pizarra', R, footTop, 16, { size: 13, color: MUTED, align: 'right' });
  let colBottom = footTop - 22;
  const note = (plan.notes ?? '').trim();
  if (note) {
    const lines = wrap(ctx, note, R - L - 56, { size: 15 }, 2);
    const nh = lines.length * 20 + 22;
    const ny = colBottom - nh;
    rrect(ctx, L, ny, R - L, nh, 12);
    ctx.fillStyle = '#f5f6f8';
    ctx.fill();
    icon(ctx, 'info', L + 16, ny + 12, 20, A);
    lines.forEach((l, i) => line(ctx, l, L + 46, ny + 11 + i * 20, 20, { size: 15, color: INK }));
    colBottom = ny - 14;
  }

  // Columnas: los días libres, estrechos; el partido, el más ancho.
  const top = y;
  const h = colBottom - top;
  const GAP = 10;
  const weight = (d: PlanDay) => (d.kind === 'match' ? 2 : d.kind === 'training' ? 1.25 : 0.45);
  const room = R - L - GAP * 6;
  const rests = plan.days.filter((d) => d.kind === 'rest').length;
  const activeWeight = plan.days.reduce((s, d) => s + (d.kind === 'rest' ? 0 : weight(d)), 0);
  let unit = room / (activeWeight + rests * 0.45);
  // Estrecha, pero sin que «Descans» quede ilegible.
  const restW = rests === 7 ? room / 7 : Math.max(62, unit * 0.45);
  if (activeWeight) unit = (room - rests * restW) / activeWeight;
  const widths = plan.days.map((d) => (d.kind === 'rest' ? restW : unit * weight(d)));
  const pad = (d: PlanDay) => (d.kind === 'match' ? 18 : 14);

  // Cabecera de cada día: todos en la misma línea base. Los días con
  // actividad, iguales entre sí; los libres, abreviados y en gris claro.
  const NAME_B = top + 34.6;
  const NUM_B = top + 78.6;
  const CONTENT_TOP = top + 86;
  const nameS: TS = {
    size: commonSize(
      ctx,
      plan.days.flatMap((d, i) => (d.kind === 'rest' ? [] : [{ text: tx.days[i].toUpperCase(), maxW: widths[i] - pad(d) * 2 }])),
      { weight: 700, ls: 0.04, size: 14 },
      14,
      9,
    ),
    weight: 700,
    ls: 0.04,
    color: MUTED,
  };
  const restNameS: TS = {
    size: commonSize(
      ctx,
      plan.days.flatMap((d, i) => (d.kind === 'rest' ? [{ text: tx.short[i], maxW: widths[i] - 8 }] : [])),
      { weight: 700, ls: 0.06, size: 12 },
      12,
      8,
    ),
    weight: 700,
    ls: 0.06,
    color: REST_INK,
    align: 'center',
  };
  const restLabelS: TS = {
    size: commonSize(
      ctx,
      plan.days.flatMap((d, i) => (d.kind === 'rest' ? [{ text: tx.rest, maxW: widths[i] - 8 }] : [])),
      { weight: 600, size: 12 },
      12,
      8,
    ),
    weight: 600,
    color: REST_INK,
    align: 'center',
  };

  let x = L;
  plan.days.forEach((d, i) => {
    const w = widths[i];
    if (d.kind === 'rest') restCol(d, i, x, w);
    else if (d.kind === 'training') trainingCol(d, i, x, w);
    else matchCol(d, i, x, w, assets.rivals[i] ?? null);
    x += w + GAP;
  });

  function dayNumber(i: number) {
    return dfmt(addDaysISO(plan.weekStart, i), 'd', plan.lang);
  }

  /** Nombre y número de un día con actividad (alineado a la izquierda). */
  function activeHead(i: number, x0: number) {
    at(ctx, tx.days[i].toUpperCase(), x0, NAME_B, nameS);
    at(ctx, dayNumber(i), x0, NUM_B, { fam: 'barlow', size: 44, weight: 800, color: INK });
  }

  /** Franja de color arriba: marca los días con actividad. */
  function topBar(x: number, w: number) {
    ctx.save();
    rrect(ctx, x, top, w, h, 14);
    ctx.clip();
    ctx.fillStyle = A;
    ctx.fillRect(x, top, w, 5);
    ctx.restore();
  }

  function restCol(d: PlanDay, i: number, x: number, w: number) {
    rrect(ctx, x, top, w, h, 12);
    ctx.fillStyle = REST_BG;
    ctx.fill();
    const cx = x + w / 2;
    at(ctx, tx.short[i], cx, NAME_B, restNameS);
    at(ctx, dayNumber(i), cx, NUM_B, { fam: 'barlow', size: 30, weight: 800, color: REST_NUM, align: 'center' });
    const noteLines = d.note ? wrap(ctx, d.note, w - 8, { size: 11 }, 5) : [];
    const ch = 18 + 6 + 15 + (noteLines.length ? 6 + noteLines.length * 14 : 0);
    const cy = CONTENT_TOP + (top + h - 16 - CONTENT_TOP - ch) / 2;
    icon(ctx, 'moon', cx - 9, cy, 18, REST_NUM, 2);
    line(ctx, tx.rest, cx, cy + 24, 15, restLabelS);
    noteLines.forEach((l, k) => line(ctx, l, cx, cy + 45 + k * 14, 14, { size: 11, color: REST_INK, align: 'center' }));
  }

  function trainingCol(d: PlanDay, i: number, x: number, w: number) {
    rrect(ctx, x + 0.75, top + 0.75, w - 1.5, h - 1.5, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#e3e7ee';
    ctx.stroke();
    topBar(x, w);

    const x0 = x + 14;
    const iw = w - 28;
    activeHead(i, x0);

    // Abajo: convocatoria y lugar
    const items: { icon: IconName; label: string; lines: string[]; size: number; lh: number }[] = [];
    if (d.meet) items.push({ icon: 'users', label: tx.meet, lines: [d.meet], size: 20, lh: 24 });
    if (d.venue) items.push({ icon: 'pin', label: tx.place, lines: wrap(ctx, d.venue, iw, { size: 18, weight: 700 }, 3), size: 18, lh: 22 });
    let bottomTop = top + h - 18;
    if (items.length) {
      const gh = items.reduce((s, it) => s + 16 + it.lines.length * it.lh, 0) + (items.length - 1) * 12;
      bottomTop = top + h - 18 - gh - 12;
      ctx.fillStyle = '#e3e7ee';
      ctx.fillRect(x0, bottomTop, iw, 1);
      let by = bottomTop + 12;
      for (const it of items) {
        icon(ctx, it.icon, x0, by + 0.5, 15, A, 2.3);
        line(ctx, it.label, x0 + 21, by, 16, fit(ctx, it.label, iw - 21, { size: 13, color: MUTED }, 9));
        by += 16;
        it.lines.forEach((l) => {
          line(ctx, l, x0, by, it.lh, { size: it.size, weight: 700, color: INK });
          by += it.lh;
        });
        by += 12;
      }
    }

    // Centro: entreno y horario
    const ses = sessionLabel(d.session, tx);
    const noteLines = d.note ? wrap(ctx, d.note, iw, { size: 14 }, 3) : [];
    const timeS = d.start ? fit(ctx, d.start, iw, { fam: 'barlow', size: 54, weight: 800, color: INK }, 30) : null;
    const until = d.end ? fill(tx.until, { t: d.end }) : '';
    const mh = 16 + (ses ? 23 : 0) + (timeS ? 12 + 54 : 0) + (until ? 22 : 0) + (noteLines.length ? 10 + noteLines.length * 18 : 0);
    let my = CONTENT_TOP + Math.max(10, (bottomTop - CONTENT_TOP - mh) / 2);
    line(ctx, tx.training, x0, my, 16, fit(ctx, tx.training, iw, { size: 13, weight: 800, ls: 0.1, color: A }, 8));
    my += 16;
    if (ses) {
      line(ctx, ses, x0, my + 2, 21, fit(ctx, ses, iw, { size: 17, weight: 600, color: INK }, 11));
      my += 23;
    }
    if (timeS) {
      line(ctx, d.start!, x0, my + 12, 54, timeS);
      my += 66;
    }
    if (until) {
      line(ctx, until, x0, my + 2, 20, fit(ctx, until, iw, { fam: 'barlow', size: 18, weight: 700, color: MUTED }, 11));
      my += 22;
    }
    noteLines.forEach((l, k) => line(ctx, l, x0, my + 10 + k * 18, 18, { size: 14, color: MUTED }));
  }

  function matchCol(d: PlanDay, i: number, x: number, w: number, img: HTMLImageElement | null) {
    rrect(ctx, x, top, w, h, 14);
    ctx.fillStyle = plan.soft;
    ctx.fill();
    topBar(x, w);
    const x0 = x + 18;
    const iw = w - 36;
    const SUB = '#4b5563';
    activeHead(i, x0);

    // «PARTIT» y «Jornada 12 · Lliga», como «ENTRENAMENT» y «Sessió 43»
    const second = [roundLabel(d.round, tx), (d.competition ?? '').trim()].filter(Boolean).join(' · ');
    const labelH = 16 + (second ? 23 : 0) + 12;

    // Información
    const rows: { icon: IconName; segs: Seg[] }[] = [];
    if (d.meet) rows.push({ icon: 'users', segs: [{ text: tx.meetMatch }, { text: d.meet, bold: true }] });
    if (d.venue) rows.push({ icon: 'pin', segs: [{ text: d.venue }] });
    if (d.travel) rows.push({ icon: 'car', segs: [{ text: d.travel }] });
    if (d.note) rows.push({ icon: 'info', segs: [{ text: d.note }] });
    const rowLines = rows.map((r) => {
      const full = r.segs.map((s) => s.text).join(' ');
      if (r.segs.length === 2 && segsWidth(ctx, r.segs, 15) > iw - 26) {
        const first = wrap(ctx, r.segs[0].text, iw - 26, { size: 15 }, 2).map((l) => [{ text: l }]);
        return [...first, [r.segs[1]]] as Seg[][];
      }
      if (r.segs.length === 2) return [r.segs];
      return wrap(ctx, full, iw - 26, { size: 15 }, 3).map((l) => [{ text: l }]);
    });
    const infoH = rowLines.reduce((s, l) => s + l.length * 19.5, 0) + Math.max(0, rows.length - 1) * 10;

    const rival = (d.rival ?? '').trim();
    const rivalText = rival || tx.tbd;
    const sub = d.home === undefined ? '' : d.home ? tx.home : tx.away;
    const timeH = d.start ? 86 : 0;
    const bottom = top + h - 20;
    let crest = 88;
    let rs = fit(ctx, rivalText, iw - 24, { fam: 'barlow', size: 30, weight: 800, color: rival ? INK : SUB, align: 'center' }, 20);
    let rivalLines = tw(ctx, rivalText, rs) > iw - 24 ? wrap(ctx, rivalText, iw - 24, rs, 2) : [rivalText];
    const cardH = () => 16 + crest + 8 + 16 + 6 + rivalLines.length * rs.size + 6 + (sub ? 16 : 0) + 14;
    const freeNow = () => bottom - CONTENT_TOP - labelH - cardH() - timeH - infoH;
    let free = freeNow();
    if (free < 36) {
      crest = Math.max(44, crest - (36 - free));
      free = freeNow();
    }
    if (free < 24 && rivalLines.length > 1) {
      rs = { ...rs, size: 22 };
      rivalLines = wrap(ctx, rivalText, iw - 24, rs, 1);
      free = freeNow();
    }
    const gap = Math.max(10, free / (timeH ? 3 : 2));

    let cy = CONTENT_TOP + gap;
    line(ctx, tx.match, x0, cy, 16, fit(ctx, tx.match, iw, { size: 13, weight: 800, ls: 0.1, color: A }, 8));
    if (second) line(ctx, second, x0, cy + 18, 21, fit(ctx, second, iw, { size: 17, weight: 600, color: INK }, 11));
    cy += labelH;

    // Tarjeta del rival (solo su escudo)
    const ch = cardH();
    rrect(ctx, x0, cy, iw, ch, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fill();
    const ccx = x0 + iw / 2;
    rivalCrest(ctx, img, ccx, cy + 16 + crest / 2, crest, A, rival);
    let ty = cy + 16 + crest + 8;
    line(ctx, tx.vs, ccx, ty, 16, { size: 13, color: SUB, align: 'center' });
    ty += 22;
    rivalLines.forEach((l) => {
      line(ctx, l, ccx, ty, rs.size, rs);
      ty += rs.size;
    });
    if (sub) line(ctx, sub, ccx, ty + 6, 16, { size: 13, color: SUB, align: 'center' });
    cy += ch + gap;

    if (d.start) {
      line(ctx, d.start, x0, cy, 65, fit(ctx, d.start, iw, { fam: 'barlow', size: 76, weight: 800, color: INK }, 40));
      line(ctx, tx.kickoff, x0, cy + 69, 17, { size: 14, color: SUB });
    }

    let ry = bottom - infoH;
    rows.forEach((r, k) => {
      icon(ctx, r.icon, x0, ry + 1, 18, A, 2);
      rowLines[k].forEach((segs) => {
        drawSegs(ctx, segs, x0 + 26, ry, 19.5, 15, INK);
        ry += 19.5;
      });
      ry += 10;
    });
  }
}

// ------------------------------------------------------------------ lista

function drawList(ctx: Ctx, { plan, assets, updated }: PosterInput) {
  const { w: W, h: H } = POSTER_SIZE.list;
  const tx = TX[plan.lang];
  const A = plan.accent;
  const PAPER = '#f8f6f1';
  const INK = '#1c1a17';
  const MUTED = '#6b6458';
  const SUB = '#4b4740';
  const RULE = '#ddd5c4';
  /** Días libres: una línea fina y clara. */
  const REST_INK = '#9a917f';
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  const L = 48;
  const R = W - 48;

  // Cabecera: título a la izquierda, escudo y nombre a la derecha
  const teamS: TS = { size: 15, weight: 700, color: INK, align: 'center' };
  const nameLines = plan.teamName ? wrap(ctx, plan.teamName, 220, teamS, 2) : [];
  const bw = Math.max(58, ...nameLines.map((l) => tw(ctx, l, teamS)));
  const rightH = 69 + (nameLines.length ? 6 + nameLines.length * 18 : 0);
  const leftH = 16 + 8 + 48 + 6 + 29;
  const hh = Math.max(leftH, rightH);
  const top = 44;
  const rx = R - bw;
  ownCrest(ctx, assets.crest, rx + bw / 2 - 29, top + hh - rightH, 58, 69, A, plan.teamName);
  nameLines.forEach((l, k) => line(ctx, l, rx + bw / 2, top + hh - rightH + 75 + k * 18, 18, teamS));
  const lx = top + hh - leftH;
  const label = plan.subtitle ? `${tx.weekly} · ${plan.subtitle.toUpperCase()}` : tx.weekly;
  line(ctx, label, L, lx, 16, fit(ctx, label, rx - L - 18, { size: 13, weight: 700, ls: 0.16, color: A }, 9));
  line(ctx, tx.theWeek, L, lx + 24, 48, { size: 48, weight: 800, ls: -0.02, color: INK });
  line(ctx, rangeLong(plan.weekStart, plan.lang), L, lx + 78, 29, fit(ctx, rangeLong(plan.weekStart, plan.lang), rx - L - 18, { size: 24, weight: 500, color: '#5c564b' }, 14));
  const ruleY = top + hh + 20;
  ctx.fillStyle = INK;
  ctx.fillRect(L, ruleY, R - L, 2);

  // Pie
  const footTop = H - 30 - 16;
  line(ctx, fill(tx.updated, { d: dfmt(updated, "d 'de' MMMM 'de' yyyy", plan.lang).replace(' de de ', ' de ') }), L, footTop, 16, { size: 13, color: MUTED });
  line(ctx, 'Mister Pizarra', R, footTop, 16, { size: 13, color: MUTED, align: 'right' });
  ctx.fillStyle = RULE;
  ctx.fillRect(L, footTop - 12, R - L, 1);
  let areaBottom = footTop - 12 - 24;

  // Nota general
  const note = (plan.notes ?? '').trim();
  if (note) {
    const lines = wrap(ctx, note, R - L - 58, { size: 15 }, 3);
    const nh = lines.length * 21 + 24;
    const ny = areaBottom - nh;
    rrect(ctx, L, ny, R - L, nh, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#e6dfd0';
    ctx.stroke();
    icon(ctx, 'info', L + 18, ny + 13, 20, A);
    lines.forEach((l, i) => line(ctx, l, L + 48, ny + 12 + i * 21, 21, { size: 15, color: INK }));
    areaBottom = ny - 20;
  }

  const areaTop = ruleY + 2 + 24;
  const DAYX = L + 112;
  const NODEX = DAYX + 20;
  const CX = NODEX + 20;
  const CW = R - CX;
  const REST_H = 26;
  /** El partido va en una tarjeta: su rótulo queda `CARD_PAD` más abajo. */
  const CARD_PAD = 20;

  // Nombres de los días con actividad: todos iguales (mismo tamaño y color).
  const dayS: TS = {
    size: commonSize(
      ctx,
      plan.days.flatMap((d, i) => (d.kind === 'rest' ? [] : [{ text: tx.days[i], maxW: 108 }])),
      { weight: 700, size: 15 },
      15,
      11,
    ),
    weight: 700,
    color: A,
    align: 'right',
  };
  const restS: TS = { size: 13, weight: 500, color: REST_INK };
  /** Línea base del nombre del día y del rótulo de la derecha. */
  const nameBase = (y: number, d: PlanDay) => baseOf(y + (d.kind === 'match' ? CARD_PAD : 0), 18, { size: 15 });

  const chipsOf = (d: PlanDay): Chip[] => {
    const out: Chip[] = [];
    if (d.kind === 'training') {
      if (d.meet) out.push({ icon: 'clock', segs: [{ text: tx.meet }, { text: d.meet, bold: true }] });
      if (d.venue) out.push({ icon: 'pin', segs: [{ text: d.venue, bold: true }] });
    } else if (d.kind === 'match') {
      if (d.meet) out.push({ icon: 'clock', segs: [{ text: tx.meetMatch }, { text: d.meet, bold: true }] });
      if (d.venue) out.push({ icon: 'pin', segs: [{ text: d.venue, bold: true }] });
      if (d.travel) out.push({ icon: 'car', segs: [{ text: d.travel }] });
    }
    return out;
  };
  const chipOpts = { accent: A, bg: '#ffffff', border: '#e6dfd0', ink: INK, draw: false };
  const timeText = (d: PlanDay) => (d.start ? (d.end ? `${d.start} – ${d.end}` : d.start) : '');

  // Alto de cada fila; lo que sobra se reparte por igual entre las filas.
  const heights = plan.days.map((d, i) => {
    if (d.kind === 'rest') return REST_H;
    if (d.kind === 'training') {
      const c = chips(ctx, chipsOf(d), CX, 0, CW, chipOpts);
      const n = d.note ? wrap(ctx, d.note, CW, { size: 14 }, 2).length : 0;
      return Math.max(62, 22 + (timeText(d) ? 46 : 0) + (c ? 10 + c : 0) + (n ? 8 + n * 19 : 0));
    }
    return matchCard(d, i, 0, false);
  });
  const MIN_GAP = 14;
  const natural = heights.reduce((s, v) => s + v, 0) + MIN_GAP * 6;
  const avail = areaBottom - areaTop;
  const k = natural > avail ? avail / natural : 1;
  const gap = MIN_GAP + (natural < avail ? Math.min(60, (avail - natural) / 6) : 0);

  ctx.save();
  if (k < 1) {
    ctx.translate(L, areaTop);
    ctx.scale(k, k);
    ctx.translate(-L, -areaTop);
  }
  const tops: number[] = [];
  let y = areaTop;
  plan.days.forEach((_, i) => {
    tops.push(y);
    y += heights[i] + gap;
  });
  const nodeY = (i: number) => (plan.days[i].kind === 'rest' ? tops[i] + REST_H / 2 : nameBase(tops[i], plan.days[i]) - 5.5);

  // Línea de tiempo
  ctx.fillStyle = RULE;
  ctx.fillRect(NODEX - 1, nodeY(0), 2, nodeY(6) - nodeY(0));

  plan.days.forEach((d, i) => {
    const y = tops[i];
    const date = addDaysISO(plan.weekStart, i);
    const n = dfmt(date, 'd', plan.lang);
    if (d.kind === 'rest') {
      const b = baseOf(y, REST_H, restS);
      at(ctx, `${tx.days[i]} ${n}`, DAYX, b, { ...restS, align: 'right' });
      ctx.beginPath();
      ctx.arc(NODEX, nodeY(i), 4.5, 0, Math.PI * 2);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#cdc4b0';
      ctx.stroke();
      const restText = d.note ? `${tx.rest} · ${d.note}` : tx.rest;
      at(ctx, wrap(ctx, restText, CW, restS, 1)[0], CX, b, restS);
      return;
    }
    const nb = nameBase(y, d);
    at(ctx, tx.days[i], DAYX, nb, dayS);
    at(ctx, n, DAYX, nb + 39, { size: 40, weight: 800, ls: -0.02, color: INK, align: 'right' });
    ctx.beginPath();
    ctx.arc(NODEX, nodeY(i), 8, 0, Math.PI * 2);
    ctx.fillStyle = A;
    ctx.lineWidth = 8;
    ctx.strokeStyle = PAPER;
    ctx.stroke();
    ctx.fill();
    if (d.kind === 'training') {
      const ses = sessionLabel(d.session, tx);
      const lab = ses ? `${tx.training} · ${ses.toUpperCase()}` : tx.training;
      at(ctx, lab, CX, nb, fit(ctx, lab, CW, { size: 13, weight: 800, ls: 0.12, color: A }, 9));
      let cy = y + 22;
      const tt = timeText(d);
      if (tt) {
        line(ctx, tt, CX, cy, 44, fit(ctx, tt, CW, { size: 40, weight: 700, ls: -0.02, color: INK }, 24));
        cy += 46;
      }
      const list = chipsOf(d);
      if (list.length) cy += 10 + chips(ctx, list, CX, cy + 10, CW, { ...chipOpts, draw: true });
      if (d.note) wrap(ctx, d.note, CW, { size: 14 }, 2).forEach((l, j) => line(ctx, l, CX, cy + 8 + j * 19, 19, { size: 14, color: MUTED }));
    } else {
      matchCard(d, i, y, true);
    }
  });
  ctx.restore();

  /** Tarjeta del partido. Devuelve su alto; con draw=false solo mide. */
  function matchCard(d: PlanDay, i: number, top: number, draw: boolean): number {
    const PX = 22;
    const iw = CW - PX * 2;
    const x0 = CX + PX;
    const head = d.competition ? `${tx.match} · ${d.competition.toUpperCase()}` : tx.match;
    const right = [roundLabel(d.round, tx), d.home === undefined ? '' : d.home ? tx.home : tx.away].filter(Boolean).join(' · ');
    const rival = (d.rival ?? '').trim();
    const rivalText = rival || tx.tbd;
    const timeS: TS = { size: 52, weight: 800, ls: -0.03, color: INK, align: 'right' };
    const timeW = d.start ? Math.max(tw(ctx, d.start, timeS), tw(ctx, tx.kickoffShort, { size: 14 })) : 0;
    const textW = iw - 80 - 16 - (timeW ? timeW + 16 : 0);
    const rs: TS = fit(ctx, rivalText, textW, { size: 30, weight: 800, ls: -0.01, color: rival ? INK : SUB }, 20);
    const rLines = tw(ctx, rivalText, rs) > textW ? wrap(ctx, rivalText, textW, rs, 2) : [rivalText];
    const textH = 17 + rLines.length * rs.size * 1.1;
    const row2 = Math.max(80, textH, d.start ? 71 : 0);
    const list = chipsOf(d);
    const chipOptsCard = { accent: A, bg: '#ffffff', ink: INK, draw: false };
    const ch = list.length ? chips(ctx, list, x0, 0, iw, chipOptsCard) : 0;
    const noteLines = d.note ? wrap(ctx, d.note, iw, { size: 14 }, 2) : [];
    const h = CARD_PAD + 18 + 16 + row2 + (ch ? 16 + ch : 0) + (noteLines.length ? 10 + noteLines.length * 19 : 0) + 20;
    if (!draw) return h;

    rrect(ctx, CX, top, CW, h, 16);
    ctx.fillStyle = plan.soft;
    ctx.fill();
    // El rótulo comparte línea base con el nombre del día.
    const nb = nameBase(top, d);
    const headS = fit(ctx, head, iw - tw(ctx, right, { size: 14, weight: 500 }) - 16, { size: 13, weight: 800, ls: 0.12, color: A }, 9);
    at(ctx, head, x0, nb, headS);
    if (right) at(ctx, right, x0 + iw, nb, { size: 14, weight: 500, color: SUB, align: 'right' });
    let y = top + CARD_PAD + 18 + 16;
    rivalCrest(ctx, assets.rivals[i] ?? null, x0 + 40, y + row2 / 2, 80, A, rival);
    const tx0 = x0 + 96;
    let ty = y + (row2 - textH) / 2;
    line(ctx, tx.vs, tx0, ty, 17, { size: 14, color: SUB });
    ty += 17;
    rLines.forEach((l) => {
      line(ctx, l, tx0, ty, rs.size * 1.1, rs);
      ty += rs.size * 1.1;
    });
    if (d.start) {
      const t0 = y + (row2 - 71) / 2;
      line(ctx, d.start, x0 + iw, t0, 52, timeS);
      line(ctx, tx.kickoffShort, x0 + iw, t0 + 54, 17, { size: 14, color: SUB, align: 'right' });
    }
    y += row2;
    if (ch) {
      chips(ctx, list, x0, y + 16, iw, { ...chipOptsCard, draw: true });
      y += 16 + ch;
    }
    noteLines.forEach((l, j) => line(ctx, l, x0, y + 10 + j * 19, 19, { size: 14, color: SUB }));
    return h;
  }
}

// ---------------------------------------------------------------------------
// Exportación
// ---------------------------------------------------------------------------

/** Dibuja el cartel en un canvas nuevo a `scale` píxeles por unidad. */
export async function renderPoster(plan: WeeklyPlan, clubCrest: string | undefined, updated: string, scale = 2): Promise<HTMLCanvasElement> {
  const assets = await loadPosterAssets(plan, clubCrest);
  const { w, h } = POSTER_SIZE[plan.layout];
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);
  drawPoster(ctx, { plan, assets, updated });
  return c;
}

export function canvasBlob(c: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo crear la imagen'))), type, quality));
}
