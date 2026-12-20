import { uid } from '../domain/id';
import type {
  BallObj,
  BoardDoc,
  EquipmentKind,
  EquipmentObj,
  FreehandObj,
  Frame,
  LineKind,
  LineObj,
  PitchSettings,
  PlayerObj,
  Pt,
  TeamSide,
  TextObj,
  ZoneObj,
  Anchor,
} from './model';
import { DEFAULT_TEAM_COLORS, EQUIPMENT_COLORS, LINE_KIND_DEFAULTS } from './scene';
import { PITCH_L } from './geometry';
import { t } from '../i18n';

export function defaultPitch(kind: 'tactic' | 'exercise'): PitchSettings {
  return {
    view: kind === 'exercise' ? 'free' : 'full',
    orientation: 'horizontal',
    markings: true,
    stripes: true,
    freeSize: { w: 40, h: 30 },
    grid: false,
    snap: false,
    gridStep: 1,
    tokenScale: 1,
    theme: 'grass',
  };
}

/**
 * Colores de equipo elegidos por el usuario (rojo/azul/comodín cambiados al
 * dejar pulsada su ficha): se recuerdan en el dispositivo y son los de las
 * pizarras nuevas.
 */
const COLORS_KEY = 'mp.teamColors';
/** Un color «#rrggbb» o, a rayas, «#rrggbb|#rrggbb». */
const HEX = /^#[0-9a-f]{6}(\|#[0-9a-f]{6})?$/i;

export function preferredTeamColors(): Partial<Record<TeamSide, string>> {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(COLORS_KEY) ?? '{}') as Record<string, unknown>;
    const out: Partial<Record<TeamSide, string>> = {};
    for (const k of ['A', 'B', 'C'] as const) if (typeof raw[k] === 'string' && HEX.test(raw[k] as string)) out[k] = raw[k] as string;
    return out;
  } catch {
    return {};
  }
}

export function savePreferredTeamColors(colors: Record<TeamSide, string>) {
  try {
    globalThis.localStorage?.setItem(COLORS_KEY, JSON.stringify(colors));
  } catch {
    // Sin almacenamiento (modo privado…): se usa solo en esta pizarra.
  }
}

export function newFrame(): Frame {
  return { id: uid(), duration: 1.2, hold: 0.4 };
}

export function newBoard(teamId: string, kind: 'tactic' | 'exercise', name?: string): BoardDoc {
  const now = Date.now();
  return {
    id: uid(),
    teamId,
    name: name ?? (kind === 'tactic' ? t('Nueva pizarra') : t('Diagrama de ejercicio')),
    kind,
    pitch: defaultPitch(kind),
    objects: [],
    frames: [{ id: uid(), duration: 0, hold: 0.6 }],
    teamColors: { ...DEFAULT_TEAM_COLORS, ...preferredTeamColors() },
    createdAt: now,
    updatedAt: now,
  };
}

export function nextLabel(doc: BoardDoc, team: TeamSide, goalkeeper?: boolean): string {
  if (goalkeeper) {
    const used = doc.objects.some((o) => o.type === 'player' && o.team === team && o.label === '1');
    if (!used) return '1';
  }
  const used = new Set(
    doc.objects.filter((o): o is PlayerObj => o.type === 'player' && o.team === team).map((o) => o.label),
  );
  for (let i = goalkeeper ? 1 : 2; i < 100; i++) if (!used.has(String(i))) return String(i);
  return '';
}

export function makePlayer(doc: BoardDoc, at: Pt, team: TeamSide, goalkeeper = false): PlayerObj {
  return {
    id: uid(),
    type: 'player',
    team,
    goalkeeper,
    label: nextLabel(doc, team, goalkeeper),
    showLabel: true,
    x: at.x,
    y: at.y,
  };
}

export function makeBall(at: Pt): BallObj {
  return { id: uid(), type: 'ball', x: at.x, y: at.y };
}

export function makeEquipment(kind: EquipmentKind, at: Pt): EquipmentObj {
  const rotation = kind === 'goal' || kind === 'minigoal' ? (at.x < PITCH_L / 2 ? 180 : 0) : 0;
  return { id: uid(), type: 'equipment', kind, color: EQUIPMENT_COLORS[kind], x: at.x, y: at.y, rotation };
}

export function makeLine(kind: LineKind, from: Anchor, to: Anchor): LineObj {
  return { id: uid(), type: 'line', kind, from, to, ...LINE_KIND_DEFAULTS[kind] };
}

export function makeZone(shape: 'rect' | 'ellipse', a: Pt, b: Pt, color = '#facc15'): ZoneObj {
  return {
    id: uid(),
    type: 'zone',
    shape,
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
    fill: color,
    opacity: 0.22,
    stroke: color,
    dashed: true,
  };
}

export function makeText(at: Pt, text = t('Texto')): TextObj {
  return { id: uid(), type: 'text', text, size: 2.4, color: '#ffffff', bold: true, x: at.x, y: at.y };
}

export function makeFreehand(points: number[], color: string, width: number, dash: FreehandObj['dash'] = 'solid'): FreehandObj {
  return { id: uid(), type: 'freehand', points, color, width, dash };
}

export const PALETTE = ['#ffffff', '#111827', '#facc15', '#f97316', '#ef4444', '#ec4899', '#a855f7', '#3b82f6', '#22d3ee', '#22c55e'];
