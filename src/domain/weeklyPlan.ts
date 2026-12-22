/**
 * Planning semanal: el cartel con entrenos, partido y descansos que el
 * entrenador envía cada semana a jugadores y familias.
 *
 * Lo que se rellena una semana sirve de punto de partida para la siguiente:
 * se copian horarios, lugares y convocatorias, se avanzan los números de
 * sesión y de jornada, y el rival se deja en blanco (o se toma del
 * calendario si ya hay un partido apuntado).
 */
import type { CalendarEvent, ISODate, PlanDay, Time, TrainingSlot, WeeklyPlan } from './types';
import { addDaysISO, weekStart as isoWeekStart } from './dates';

export const PLAN_ACCENTS = ['#3b5b92', '#4f7a63', '#8a4f5e', '#5b6472', '#8a6d3b', '#3d6f7d'] as const;
export const PLAN_SOFTS = ['#e8eef8', '#e4f0e8', '#f3ebdc', '#f5e6ea', '#e6f2f3', '#efeaf5'] as const;

export const REST: PlanDay = { kind: 'rest' };

export interface PlanBase {
  teamId: string;
  weekStart: ISODate;
  teamName: string;
  subtitle?: string;
  lang: 'es' | 'ca';
  competition?: string;
}

function blank(base: PlanBase, now: number): WeeklyPlan {
  const ws = isoWeekStart(base.weekStart);
  return {
    id: ws,
    teamId: base.teamId,
    weekStart: ws,
    teamName: base.teamName,
    subtitle: base.subtitle,
    days: Array.from({ length: 7 }, () => ({ ...REST })),
    layout: 'horizontal',
    accent: PLAN_ACCENTS[0],
    soft: PLAN_SOFTS[0],
    lang: base.lang,
    createdAt: now,
    updatedAt: now,
  };
}

/** Eventos visibles de la semana (sin cancelados ni borrados de una serie). */
function weekEvents(events: CalendarEvent[], ws: ISODate): CalendarEvent[] {
  const end = addDaysISO(ws, 6);
  return events
    .filter((e) => e.date >= ws && e.date <= end && !e.cancelled && !e.removed && e.match?.status !== 'cancelled')
    .sort((a, b) => (a.date + (a.start ?? '')).localeCompare(b.date + (b.start ?? '')));
}

const dayIndex = (ws: ISODate, date: ISODate) => {
  for (let i = 0; i < 7; i++) if (addDaysISO(ws, i) === date) return i;
  return -1;
};

/**
 * Primer planning (no hay ninguno anterior): días de entreno y partido del
 * calendario; si la semana está vacía, la pauta de entrenos de la temporada.
 */
export function planFromCalendar(base: PlanBase, events: CalendarEvent[], slots: TrainingSlot[], now = Date.now()): WeeklyPlan {
  const plan = blank(base, now);
  const ws = plan.weekStart;
  const evs = weekEvents(events, ws);
  if (evs.some((e) => e.type === 'training' || e.type === 'match')) {
    for (const e of evs) {
      const i = dayIndex(ws, e.date);
      if (i < 0) continue;
      if (e.type === 'match' && e.match) plan.days[i] = matchFromEvent(e, base.competition);
      else if (e.type === 'training' && plan.days[i].kind === 'rest') plan.days[i] = { kind: 'training', start: e.start, end: e.end, venue: e.venue };
    }
    return plan;
  }
  for (const s of slots) {
    const date = addDaysISO(ws, s.weekday - 1);
    if ((s.validFrom && date < s.validFrom) || (s.validUntil && date > s.validUntil)) continue;
    plan.days[s.weekday - 1] = { kind: 'training', start: s.start, end: s.end, venue: s.venue || undefined };
  }
  return plan;
}

function matchFromEvent(e: CalendarEvent, competition?: string): PlanDay {
  return {
    kind: 'match',
    rival: e.match?.opponent || undefined,
    home: e.match?.home ?? true,
    start: e.start,
    venue: e.venue,
    competition: e.match?.competition || competition,
  };
}

const num = (s?: string) => (s && /^\d+$/.test(s.trim()) ? Number(s.trim()) : undefined);

const toMin = (t?: Time) => {
  if (!t || !/^\d{1,2}:\d{2}$/.test(t)) return undefined;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

const fromMin = (m: number): Time => {
  const v = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
};

/** Convocatoria con la misma antelación que tenía respecto al inicio. */
export function shiftMeet(meet: Time | undefined, oldStart: Time | undefined, newStart: Time | undefined): Time | undefined {
  const a = toMin(meet);
  const b = toMin(oldStart);
  const c = toMin(newStart);
  if (a === undefined || b === undefined || c === undefined) return meet;
  return fromMin(c - (b - a));
}

/**
 * Semana siguiente (u otra) a partir de un planning ya hecho. Si el
 * calendario tiene el partido de esa semana, se usan su día, rival y hora.
 */
export function planFromPrevious(prev: WeeklyPlan, weekStart: ISODate, events: CalendarEvent[] = [], now = Date.now()): WeeklyPlan {
  const ws = isoWeekStart(weekStart);
  const weeks = Math.round((Date.parse(ws) - Date.parse(prev.weekStart)) / (7 * 86400000));
  const forward = weeks > 0;
  const days: PlanDay[] = prev.days.map((d) => ({ ...d }));

  if (forward) {
    // Sesiones y jornadas siguen contando desde donde se quedaron.
    const sessions = prev.days.filter((d) => d.kind === 'training').map((d) => num(d.session)).filter((n): n is number => n !== undefined);
    let s = sessions.length ? Math.max(...sessions) + (weeks - 1) * sessions.length : undefined;
    const rounds = prev.days.filter((d) => d.kind === 'match').map((d) => num(d.round)).filter((n): n is number => n !== undefined);
    let r = rounds.length ? Math.max(...rounds) + (weeks - 1) * rounds.length : undefined;
    for (const d of days) {
      if (d.kind === 'training' && s !== undefined && num(d.session) !== undefined) d.session = String(++s);
      if (d.kind === 'match' && r !== undefined && num(d.round) !== undefined) d.round = String(++r);
    }
  }
  // El rival cambia cada semana: no se arrastra el de la anterior.
  for (const d of days) {
    if (d.kind !== 'match') continue;
    delete d.rival;
    delete d.rivalCrest;
  }

  const matches = weekEvents(events, ws).filter((e) => e.type === 'match' && e.match);
  if (matches.length) {
    const template = days.find((d) => d.kind === 'match');
    const used = new Set<number>();
    for (const e of matches) {
      const i = dayIndex(ws, e.date);
      if (i < 0) continue;
      const fromCal = matchFromEvent(e, template?.competition);
      const base = template ?? { kind: 'match' as const };
      days[i] = {
        ...base,
        ...Object.fromEntries(Object.entries(fromCal).filter(([, v]) => v !== undefined)),
        kind: 'match',
        meet: shiftMeet(base.meet, base.start, fromCal.start),
      };
      used.add(i);
    }
    // El partido de la plantilla estaba otro día: ese día pasa a descanso.
    days.forEach((d, i) => {
      if (d.kind === 'match' && !used.has(i)) days[i] = { ...REST };
    });
  }

  return { ...prev, id: ws, weekStart: ws, days, createdAt: now, updatedAt: now };
}

/** El planning guardado más cercano, mejor uno anterior que uno posterior. */
export function nearestPlan(plans: WeeklyPlan[], weekStart: ISODate): WeeklyPlan | undefined {
  const ws = isoWeekStart(weekStart);
  const before = plans.filter((p) => p.weekStart < ws).sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0];
  if (before) return before;
  return plans.filter((p) => p.weekStart > ws).sort((a, b) => a.weekStart.localeCompare(b.weekStart))[0];
}

/**
 * Escudos de rivales ya usados, por nombre (sin mayúsculas ni acentos): en la
 * segunda vuelta el escudo aparece solo al escribir el nombre.
 */
export function rivalCrests(plans: WeeklyPlan[]): Map<string, string> {
  const out = new Map<string, string>();
  const sorted = [...plans].sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  for (const p of sorted) for (const d of p.days) if (d.kind === 'match' && d.rival && d.rivalCrest) out.set(rivalKey(d.rival), d.rivalCrest);
  return out;
}

export const rivalKey = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** Rivales y lugares ya escritos, para sugerirlos en el formulario. */
export function planSuggestions(plans: WeeklyPlan[]) {
  const rivals = new Set<string>();
  const venues = new Set<string>();
  const travel = new Set<string>();
  const competitions = new Set<string>();
  for (const p of plans)
    for (const d of p.days) {
      if (d.rival) rivals.add(d.rival);
      if (d.venue) venues.add(d.venue);
      if (d.travel) travel.add(d.travel);
      if (d.competition) competitions.add(d.competition);
    }
  const sort = (s: Set<string>) => [...s].sort((a, b) => a.localeCompare(b));
  return { rivals: sort(rivals), venues: sort(venues), travel: sort(travel), competitions: sort(competitions) };
}

/** Copia horario, convocatoria y lugar de un entreno a los demás entrenos. */
export function copyTrainingToAll(plan: WeeklyPlan, from: number): WeeklyPlan {
  const src = plan.days[from];
  if (src.kind !== 'training') return plan;
  return {
    ...plan,
    days: plan.days.map((d, i) => (i !== from && d.kind === 'training' ? { ...d, start: src.start, end: src.end, meet: src.meet, venue: src.venue } : d)),
  };
}

/** Iniciales para el escudo provisional: «Juvenil B Femení» → «JB». */
export function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w && !/^(de|del|la|el|les|los|las|i|y|d|l)$/i.test(w));
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}
