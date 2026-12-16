import { addDays, format, getISODay, parseISO, startOfISOWeek, endOfISOWeek, startOfMonth, endOfMonth, differenceInYears } from 'date-fns';
import { ca, es } from 'date-fns/locale';
import { getLang } from '../i18n';
import type { ISODate } from './types';

/** Fecha local del dispositivo en formato YYYY-MM-DD (no UTC). */
export function todayISO(now: Date = new Date()): ISODate {
  return toISO(now);
}

export function toISO(d: Date): ISODate {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Interpreta YYYY-MM-DD como fecha LOCAL (mediodía para evitar saltos de horario). */
export function fromISO(s: ISODate): Date {
  const d = parseISO(s);
  d.setHours(12, 0, 0, 0);
  return d;
}

export function addDaysISO(s: ISODate, n: number): ISODate {
  return toISO(addDays(fromISO(s), n));
}

/** 1 = lunes … 7 = domingo */
export function weekdayOf(s: ISODate): number {
  return getISODay(fromISO(s));
}

export function weekStart(s: ISODate): ISODate {
  return toISO(startOfISOWeek(fromISO(s)));
}

export function weekEnd(s: ISODate): ISODate {
  return toISO(endOfISOWeek(fromISO(s)));
}

export function weekDays(s: ISODate): ISODate[] {
  const start = weekStart(s);
  return Array.from({ length: 7 }, (_, i) => addDaysISO(start, i));
}

/** Días visibles en la vista mensual (semanas completas de lunes a domingo). */
export function monthGrid(s: ISODate): ISODate[] {
  const d = fromISO(s);
  const first = toISO(startOfISOWeek(startOfMonth(d)));
  const last = toISO(endOfISOWeek(endOfMonth(d)));
  const out: ISODate[] = [];
  for (let cur = first; cur <= last; cur = addDaysISO(cur, 1)) out.push(cur);
  return out;
}

export function addMonthsISO(s: ISODate, n: number): ISODate {
  const d = fromISO(s);
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
  return toISO(target);
}

export function eachDay(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let cur = from; cur <= to; cur = addDaysISO(cur, 1)) out.push(cur);
  return out;
}

// La app recarga la página al cambiar de idioma: basta con leerlo al cargar el módulo.
const CAT = getLang() === 'ca';

export const WEEKDAY_NAMES = CAT
  ? ['dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres', 'dissabte', 'diumenge']
  : ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const WEEKDAY_SHORT = CAT ? ['Dl', 'Dt', 'Dc', 'Dj', 'Dv', 'Ds', 'Dg'] : ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const WEEKDAY_ABBR = CAT ? ['Dl.', 'Dt.', 'Dc.', 'Dj.', 'Dv.', 'Ds.', 'Dg.'] : ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

/** En catalán, «de» se apostrofa ante vocal: «1 d’abril», «3 d’agost». */
const apostrophe = (s: string) => s.replace(/\bde ([aeiouàèéíòóúh])/gi, 'd’$1');

function formatDate(d: Date, pattern: string): string {
  if (!CAT) return format(d, pattern, { locale: es });
  return apostrophe(format(d, pattern.replace(/MMMM 'de' yyyy/, "LLLL 'de' yyyy"), { locale: ca }));
}

export function fmt(s: ISODate, pattern: string): string {
  return formatDate(fromISO(s), pattern);
}

/** "martes, 16 de diciembre" */
export function longDate(s: ISODate): string {
  return fmt(s, "EEEE, d 'de' MMMM");
}

/** "16 dic" */
export function shortDate(s: ISODate): string {
  return fmt(s, 'd MMM');
}

export function monthTitle(s: ISODate): string {
  const t = fmt(s, "MMMM 'de' yyyy");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function weekTitle(s: ISODate): string {
  const a = weekStart(s);
  const b = weekEnd(s);
  const sameMonth = a.slice(0, 7) === b.slice(0, 7);
  return sameMonth ? `${fmt(a, 'd')}–${fmt(b, "d 'de' MMMM")}` : `${fmt(a, 'd MMM')} – ${fmt(b, 'd MMM')}`;
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function ageOn(birth: ISODate | undefined, on: ISODate): number | undefined {
  if (!birth) return undefined;
  return differenceInYears(fromISO(on), fromISO(birth));
}

export function minutesBetween(start?: string, end?: string): number | undefined {
  if (!start || !end) return undefined;
  const [h1, m1] = start.split(':').map(Number);
  const [h2, m2] = end.split(':').map(Number);
  const d = h2 * 60 + m2 - (h1 * 60 + m1);
  return d > 0 ? d : undefined;
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function formatTimestamp(ms: number): string {
  return formatDate(new Date(ms), 'd MMM yyyy, HH:mm');
}
