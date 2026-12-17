/**
 * Paleta del editor: qué se puede poner en la pizarra y cómo se dibuja cada
 * elemento en su botón (miniatura parecida a lo que aparecerá en el campo).
 */
import type { Complexity } from '../../domain/types';
import type { LineKind, TeamSide } from '../model';
import type { PlaceKind, Tool } from '../view';
import { DEFAULT_TEAM_COLORS, EQUIPMENT_COLORS, LINE_KIND_DEFAULTS } from '../scene';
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

/** Lo que siempre está a mano en la barra inferior. */
/**
 * Barra de fichas, en este orden: jugadores rojo y azul y balón; lápiz y
 * flechas (pase, conducción, carrera); portero, cono y portería; y «Más».
 */
export const MAIN_BAR: PaletteItem[][] = [
  [
    { key: 'player:A', label: msg('Jugador'), place: 'player:A', level: 'basic' },
    { key: 'player:B', label: msg('Rival'), place: 'player:B', level: 'basic' },
    { key: 'ball', label: msg('Balón'), place: 'ball', level: 'basic' },
  ],
  [
    { key: 'draw', label: msg('Lápiz'), tool: 'draw', level: 'basic' },
    { key: 'line:pass', label: msg('Pase'), tool: 'line:pass', level: 'basic' },
    { key: 'line:dribble', label: msg('Conducción'), tool: 'line:dribble', level: 'basic' },
    { key: 'line:run', label: msg('Carrera'), tool: 'line:run', level: 'basic' },
  ],
  [
    { key: 'gk:A', label: msg('Portero'), place: 'gk:A', level: 'basic' },
    { key: 'eq:cone', label: msg('Cono'), place: 'eq:cone', level: 'basic' },
    { key: 'eq:minigoal', label: msg('Portería'), place: 'eq:minigoal', level: 'basic' },
  ],
];

/** El resto, agrupado en la hoja «Más». */
export const MORE_GROUPS: { title: string; items: PaletteItem[] }[] = [
  {
    title: msg('Jugadores'),
    items: [
      { key: 'gk:B', label: msg('Portero rival'), place: 'gk:B', level: 'basic' },
      { key: 'player:C', label: msg('Comodín'), place: 'player:C', level: 'basic' },
    ],
  },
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
      { key: 'line:shot', label: msg('Tiro'), tool: 'line:shot', level: 'basic' },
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
  pass: msg('Arrastra desde quien pasa hasta quien recibe'),
  dribble: msg('Arrastra desde el jugador hasta donde conduce'),
  run: msg('Arrastra desde el jugador hasta donde corre'),
  unmark: msg('Arrastra desde el jugador hasta el hueco'),
  shot: msg('Arrastra desde quien tira hasta la portería'),
  press: msg('Arrastra desde quien presiona hasta el rival'),
  defensive: msg('Arrastra el recorrido defensivo'),
  reference: msg('Arrastra para trazar la línea'),
  draw: msg('Dibuja con el dedo: puedes hacer varios trazos'),
};

const NAMED: Record<string, string> = {
  '#dc2626': msg('Rojo'),
  '#2563eb': msg('Azul'),
  '#f59e0b': msg('Amarillo'),
};

/** Nombre visible de un equipo: su color si es uno de los de serie. */
export function teamName(team: TeamSide, colors: Record<TeamSide, string> = DEFAULT_TEAM_COLORS): string {
  const named = NAMED[colors[team]?.toLowerCase()];
  if (named) return t(named);
  return team === 'C' ? t('Comodín') : t('Equipo {team}', { team });
}

// ---------------------------------------------------------------------------
// Miniaturas
// ---------------------------------------------------------------------------

function Token({ color, gk }: { color: string; gk?: boolean }) {
  // El portero es un hexágono: se distingue a simple vista de los jugadores de campo.
  if (gk) return <polygon points="20,6 32.1,13 32.1,27 20,34 7.9,27 7.9,13" fill={color} stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />;
  return <circle cx="20" cy="20" r="12" fill={color} stroke="#fff" strokeWidth="2.2" />;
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
  if (k.startsWith('player:')) body = <Token color={c[k.slice(7) as TeamSide]} />;
  else if (k.startsWith('gk:')) body = <Token color={c[k.slice(3) as TeamSide]} gk />;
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
