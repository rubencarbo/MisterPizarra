/**
 * Paleta del editor: qué se puede poner en la pizarra y cómo se dibuja cada
 * elemento en su botón (miniatura parecida a lo que aparecerá en el campo).
 */
import { useId } from 'react';
import type { Complexity } from '../../domain/types';
import type { LineKind, TeamSide } from '../model';
import type { PlaceKind, Tool } from '../view';
import { DEFAULT_TEAM_COLORS, EQUIPMENT_COLORS, LINE_KIND_DEFAULTS, isWhitish, teamPaint } from '../scene';
import { ICON_PATHS } from '../../ui/icons';
import { msg, t } from '../../i18n';

export interface PaletteItem {
  key: string;
  label: string;
  /** Se coloca con un toque o arrastrándolo al campo. */
  place?: PlaceKind;
  /** Herramienta de dibujo (se arma y se dibuja con el dedo). */
  tool?: Tool;
  level: Complexity;
}

export const COMPLEXITY_ORDER: Record<Complexity, number> = { basic: 0, intermediate: 1, advanced: 2 };

/**
 * Barra de fichas, en este orden: jugadores (rojo, azul, comodín amarillo y
 * portero, juntos); balón, lápiz y «Flechas» (que despliega pase, conducción,
 * carrera y tiro); cono y portería; y «Más».
 *
 * «Portero» pone el del equipo rojo y, si ya lo hay, el del azul. Las fichas
 * de equipo cambian de color dejándolas pulsadas.
 */
export const MAIN_BAR: PaletteItem[][] = [
  [
    { key: 'player:A', label: msg('Jugador'), place: 'player:A', level: 'basic' },
    { key: 'player:B', label: msg('Rival'), place: 'player:B', level: 'basic' },
    { key: 'player:C', label: msg('Comodín'), place: 'player:C', level: 'basic' },
    { key: 'gk', label: msg('Portero'), place: 'gk:A', level: 'basic' },
  ],
  [
    { key: 'ball', label: msg('Balón'), place: 'ball', level: 'basic' },
    { key: 'draw', label: msg('Lápiz'), tool: 'draw', level: 'basic' },
    { key: 'arrows', label: msg('Flechas'), level: 'basic' },
  ],
  [
    { key: 'eq:cone', label: msg('Cono'), place: 'eq:cone', level: 'basic' },
    { key: 'eq:minigoal', label: msg('Portería'), place: 'eq:minigoal', level: 'basic' },
  ],
];

/** Flechas de acción: se despliegan con «Flechas». Con movimiento, mueven las fichas. */
export const ACTION_BAR: PaletteItem[] = [
  { key: 'line:pass', label: msg('Pase'), tool: 'line:pass', level: 'basic' },
  { key: 'line:dribble', label: msg('Conducción'), tool: 'line:dribble', level: 'basic' },
  { key: 'line:run', label: msg('Carrera'), tool: 'line:run', level: 'basic' },
  { key: 'line:shot', label: msg('Tiro'), tool: 'line:shot', level: 'basic' },
];

/**
 * Portero que añade «Portero»: primero el de un equipo y el siguiente, el del
 * rival (con su color). Siempre el del equipo que tiene menos porteros.
 */
export function nextKeeper(objects: { type: string; goalkeeper?: boolean; team?: TeamSide }[]): PlaceKind {
  const count = (tm: TeamSide) => objects.filter((o) => o.type === 'player' && o.goalkeeper && o.team === tm).length;
  return count('A') <= count('B') ? 'gk:A' : 'gk:B';
}

/** El resto, agrupado en la hoja «Más». */
export const MORE_GROUPS: { title: string; items: PaletteItem[] }[] = [
  {
    title: msg('Material'),
    items: [
      { key: 'eq:pole', label: msg('Pica'), place: 'eq:pole', level: 'basic' },
      { key: 'eq:hoop', label: msg('Aro'), place: 'eq:hoop', level: 'basic' },
      { key: 'eq:goal', label: msg('Portería grande'), place: 'eq:goal', level: 'basic' },
      { key: 'eq:hurdle', label: msg('Valla'), place: 'eq:hurdle', level: 'intermediate' },
      { key: 'eq:ladder', label: msg('Escalera'), place: 'eq:ladder', level: 'intermediate' },
      { key: 'eq:mannequin', label: msg('Maniquí'), place: 'eq:mannequin', level: 'intermediate' },
      { key: 'eq:flag', label: msg('Banderín'), place: 'eq:flag', level: 'intermediate' },
    ],
  },
  {
    title: msg('Flechas'),
    items: [
      { key: 'line:unmark', label: msg('Desmarque'), tool: 'line:unmark', level: 'basic' },
      { key: 'line:press', label: msg('Presión'), tool: 'line:press', level: 'intermediate' },
      { key: 'line:defensive', label: msg('Defensa'), tool: 'line:defensive', level: 'advanced' },
      { key: 'line:reference', label: msg('Línea'), tool: 'line:reference', level: 'intermediate' },
    ],
  },
  {
    title: msg('Zonas y texto'),
    items: [
      { key: 'zone:rect', label: msg('Zona'), place: 'zone:rect', level: 'basic' },
      { key: 'zone:ellipse', label: msg('Óvalo'), place: 'zone:ellipse', level: 'intermediate' },
      { key: 'text', label: msg('Texto'), place: 'text', level: 'basic' },
    ],
  },
];

/** Tipos de flecha que se ofrecen al cambiar el tipo de una línea. */
export const LINE_CHOICES: { kind: LineKind; label: string; level: Complexity }[] = [
  { kind: 'pass', label: msg('Pase'), level: 'basic' },
  { kind: 'dribble', label: msg('Conducción'), level: 'basic' },
  { kind: 'run', label: msg('Carrera'), level: 'basic' },
  { kind: 'unmark', label: msg('Desmarque'), level: 'basic' },
  { kind: 'shot', label: msg('Tiro'), level: 'basic' },
  { kind: 'press', label: msg('Presión'), level: 'intermediate' },
  { kind: 'defensive', label: msg('Defensa'), level: 'advanced' },
  { kind: 'reference', label: msg('Línea'), level: 'intermediate' },
];

export const DRAW_HINTS: Record<string, string> = {
  pass: msg('Arrastra desde quien tiene el balón hasta quien lo recibe'),
  dribble: msg('Arrastra desde el jugador con balón hasta donde lo lleva'),
  run: msg('Arrastra desde el jugador hasta donde corre'),
  unmark: msg('Arrastra desde el jugador hasta el hueco'),
  shot: msg('Arrastra desde quien tira hasta la portería'),
  press: msg('Arrastra desde quien presiona hasta el rival'),
  defensive: msg('Arrastra el recorrido defensivo'),
  reference: msg('Arrastra para trazar la línea'),
};

/** Colores para los equipos (se eligen dejando pulsada su ficha en la barra). */
export const TEAM_COLOR_CHOICES: { color: string; name: string }[] = [
  { color: '#dc2626', name: msg('Rojo') },
  { color: '#2563eb', name: msg('Azul') },
  { color: '#facc15', name: msg('Amarillo') },
  // Verde flúor (como los petos): se distingue bien del césped.
  { color: '#a3e635', name: msg('Verde flúor') },
  { color: '#f97316', name: msg('Naranja') },
  { color: '#7c3aed', name: msg('Morado') },
  { color: '#38bdf8', name: msg('Celeste') },
  { color: '#ec4899', name: msg('Rosa') },
  { color: '#f8fafc', name: msg('Blanco') },
  { color: '#111827', name: msg('Negro') },
];

/** Camisetas a rayas: el fondo y el color de las rayas. */
export const TEAM_STRIPE_CHOICES: { color: string; name: string }[] = [
  { color: '#1d4ed8|#9f1239', name: msg('Azul y grana') },
  { color: '#f8fafc|#2563eb', name: msg('Blanco y azul') },
  { color: '#f8fafc|#38bdf8', name: msg('Blanco y celeste') },
  { color: '#f8fafc|#dc2626', name: msg('Rojo y blanco') },
  { color: '#f8fafc|#16a34a', name: msg('Verde y blanco') },
  { color: '#f8fafc|#111827', name: msg('Blanco y negro') },
  { color: '#dc2626|#111827', name: msg('Rojo y negro') },
  { color: '#facc15|#111827', name: msg('Amarillo y negro') },
  { color: '#1d4ed8|#facc15', name: msg('Azul y amarillo') },
  { color: '#7c3aed|#f8fafc', name: msg('Morado y blanco') },
];

const NAMED: Record<string, string> = {
  ...Object.fromEntries([...TEAM_COLOR_CHOICES, ...TEAM_STRIPE_CHOICES].map((c) => [c.color, c.name])),
  // Colores de las pizarras anteriores.
  '#f59e0b': msg('Amarillo'),
  '#16a34a': msg('Verde'),
};

/** Fondo CSS de una muestra de color (con rayas si las tiene). */
export function swatchBg(color: string): string {
  const { base, stripe } = teamPaint(color);
  if (!stripe) return base;
  return `linear-gradient(90deg, ${base} 0 20%, ${stripe} 20% 40%, ${base} 40% 60%, ${stripe} 60% 80%, ${base} 80%)`;
}

/** Nombre de un color de equipo (o null si no es uno de los de la lista). */
export function colorName(color: string): string | null {
  const n = NAMED[color?.toLowerCase()];
  return n ? t(n) : null;
}

/** Nombre visible de un equipo: su color si es uno de los de serie. */
export function teamName(team: TeamSide, colors: Record<TeamSide, string> = DEFAULT_TEAM_COLORS): string {
  return colorName(colors[team]) ?? (team === 'C' ? t('Comodín') : t('Equipo {team}', { team }));
}

// ---------------------------------------------------------------------------
// Miniaturas
// ---------------------------------------------------------------------------

/** Ficha de jugador como en el campo: rojo lleno, rival en blanco con aro, comodín cuadrado. */
function Token({ color: paint, team, gk }: { color: string; team: TeamSide; gk?: boolean }) {
  const { base: color, stripe } = teamPaint(paint);
  const clip = 'tk' + useId().replace(/[^a-zA-Z0-9]/g, '');
  if (stripe) {
    // Con rayas: la forma con su fondo, las rayas recortadas dentro y el borde encima.
    const shape = gk ? (
      <polygon points="20,6 32.1,13 32.1,27 20,34 7.9,27 7.9,13" />
    ) : team === 'C' ? (
      <rect x="8.5" y="8.5" width="23" height="23" rx="5" />
    ) : (
      <circle cx="20" cy="20" r="12" />
    );
    const line = isWhitish(color) || isWhitish(stripe) ? 'rgba(17,24,39,0.8)' : '#fff';
    return (
      <>
        <defs>
          <clipPath id={clip}>{shape}</clipPath>
        </defs>
        <g clipPath={`url(#${clip})`}>
          <rect x="6" y="6" width="28" height="28" fill={color} />
          <rect x="13" y="6" width="5" height="28" fill={stripe} />
          <rect x="23" y="6" width="5" height="28" fill={stripe} />
        </g>
        <g fill="none" stroke={line} strokeWidth="2.2" strokeLinejoin="round">
          {shape}
        </g>
      </>
    );
  }
  const ring = team === 'B' && !isWhitish(color);
  const edge = isWhitish(color) ? 'rgba(17,24,39,0.8)' : '#fff';
  // El portero es un hexágono: se distingue a simple vista de los jugadores de campo.
  if (gk)
    return (
      <polygon
        points="20,6 32.1,13 32.1,27 20,34 7.9,27 7.9,13"
        fill={ring ? '#fff' : color}
        stroke={ring ? color : edge}
        strokeWidth={ring ? 3.2 : 2.2}
        strokeLinejoin="round"
      />
    );
  if (ring) return <circle cx="20" cy="20" r="11" fill="#fff" stroke={color} strokeWidth="3.6" />;
  if (team === 'C') return <rect x="8.5" y="8.5" width="23" height="23" rx="5" fill={color} stroke={edge} strokeWidth="2.2" />;
  return <circle cx="20" cy="20" r="12" fill={color} stroke={edge} strokeWidth="2.2" />;
}

/** Tres flechas (pase, conducción y carrera): el botón que las despliega. */
function Arrows() {
  const head = (y: number) => <path d={`M31 ${y} l-5 -3.6 m5 3.6 l-5 3.6`} stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" />;
  return (
    <>
      <path d="M8 11 H30" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      {head(11)}
      <path d="M8 20 q2.5 -4 5 0 t5 0 t5 0 t6 0" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {head(20)}
      <path d="M8 29 H30" stroke="currentColor" strokeWidth="2.4" strokeDasharray="4 3.5" strokeLinecap="round" />
      {head(29)}
    </>
  );
}

function Arrow({ kind }: { kind: LineKind }) {
  const d = LINE_KIND_DEFAULTS[kind];
  const color = d.color === '#ffffff' || d.color === '#e2e8f0' ? 'currentColor' : d.color;
  const dash = d.dash === 'dashed' ? '5 4' : d.dash === 'dotted' ? '1.5 4' : undefined;
  const w = kind === 'shot' ? 3.4 : kind === 'press' ? 3 : 2.4;
  const path =
    kind === 'dribble'
      ? 'M6 30 q3 -5 6 0 t6 0 t6 0 t6 0'
      : kind === 'unmark'
        ? 'M7 31 Q12 9 31 10'
        : kind === 'defensive'
          ? 'M7 10 Q20 34 32 26'
          : 'M7 31 L31 9';
  const tip =
    kind === 'dribble' ? (
      <path d="M30 30 l-5 -4 m5 4 l-5 4" stroke={color} strokeWidth={w} fill="none" strokeLinecap="round" />
    ) : kind === 'reference' ? null : kind === 'unmark' ? (
      <path d="M31 10 l-6 -3.5 m6 3.5 l-5 4.5" stroke={color} strokeWidth={w} fill="none" strokeLinecap="round" />
    ) : kind === 'defensive' ? (
      <path d="M32 26 l-7 0.5 m7 -0.5 l-3.5 -6" stroke={color} strokeWidth={w} fill="none" strokeLinecap="round" />
    ) : (
      <path d="M31 9 l-8 1.2 m8 -1.2 l-1.2 8" stroke={color} strokeWidth={w} fill="none" strokeLinecap="round" />
    );
  return (
    <>
      <path d={path} stroke={color} strokeWidth={w} strokeDasharray={dash} fill="none" strokeLinecap="round" />
      {tip}
    </>
  );
}

function Glyph({ name, color }: { name: string; color: string }) {
  return (
    <g transform="translate(6 6) scale(1.17)">
      <path d={ICON_PATHS[name] ?? ''} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/** Miniatura de un elemento de la paleta (40×40). */
export function PaletteIcon({ item, colors, size = 34 }: { item: PaletteItem; colors?: Record<TeamSide, string>; size?: number }) {
  const c = colors ?? DEFAULT_TEAM_COLORS;
  let body: React.ReactNode = null;
  const k = item.place ?? item.tool ?? '';
  if (k.startsWith('player:')) body = <Token color={c[k.slice(7) as TeamSide]} team={k.slice(7) as TeamSide} />;
  else if (k.startsWith('gk:')) body = <Token color={c[k.slice(3) as TeamSide]} team={k.slice(3) as TeamSide} gk />;
  else if (item.key === 'arrows') body = <Arrows />;
  else if (k === 'ball')
    body = (
      <>
        <circle cx="20" cy="20" r="9.5" fill="#fff" stroke="#111" strokeWidth="1.6" />
        <path d="M20 15.5 l4.2 3 -1.6 5 h-5.2 l-1.6 -5 z" fill="#111" />
      </>
    );
  else if (k === 'eq:cone')
    body = (
      <>
        <path d="M20 8 L29 29 H11 Z" fill={EQUIPMENT_COLORS.cone} stroke="#7c2d12" strokeWidth="1.2" strokeLinejoin="round" />
        <rect x="8" y="29" width="24" height="3.5" rx="1.5" fill={EQUIPMENT_COLORS.cone} />
      </>
    );
  else if (k.startsWith('eq:')) {
    const kind = k.slice(3) as keyof typeof EQUIPMENT_COLORS;
    const col = kind === 'goal' || kind === 'minigoal' || kind === 'mannequin' ? 'currentColor' : EQUIPMENT_COLORS[kind];
    body = <Glyph name={kind} color={col} />;
  } else if (k.startsWith('line:')) body = <Arrow kind={k.slice(5) as LineKind} />;
  else if (k === 'draw') body = <Glyph name="pencil" color="currentColor" />;
  else if (k === 'zone:rect') body = <rect x="7" y="10" width="26" height="20" rx="2" fill="rgba(250,204,21,0.3)" stroke="#eab308" strokeWidth="2" strokeDasharray="4 3" />;
  else if (k === 'zone:ellipse') body = <ellipse cx="20" cy="20" rx="14" ry="10" fill="rgba(250,204,21,0.3)" stroke="#eab308" strokeWidth="2" strokeDasharray="4 3" />;
  else if (k === 'text')
    body = (
      <text x="20" y="27" textAnchor="middle" fontSize="19" fontWeight="800" fill="currentColor" fontFamily="system-ui, sans-serif">
        Aa
      </text>
    );
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      {body}
    </svg>
  );
}
