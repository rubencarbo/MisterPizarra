/**
 * Generación y modificación de entrenamientos recurrentes (spec 3.4).
 *
 * Reglas:
 * - Cada entrenamiento generado guarda `seriesId` (la pauta) y `seriesDate`
 *   (su fecha original). Regenerar es idempotente: nunca duplica.
 * - Un entrenamiento modificado de forma individual queda `detached` y la
 *   pauta deja de actualizarlo.
 * - Un entrenamiento eliminado de una serie queda como `removed` para no
 *   volver a generarse.
 * - Los cambios de pauta se aplican con alcance explícito: solo este día,
 *   desde esta fecha o toda la temporada.
 */
import type { CalendarEvent, ISODate, Season, TrainingSlot } from './types';
import { addDaysISO, eachDay, weekdayOf } from './dates';
import { uid } from './id';
import { t } from '../i18n';

export type ChangeScope = 'one' | 'future' | 'all';

export interface SlotChanges {
  start?: string;
  end?: string;
  venue?: string;
}

export function slotRange(slot: TrainingSlot, season: Season): [ISODate, ISODate] {
  const from = slot.validFrom && slot.validFrom > season.startDate ? slot.validFrom : season.startDate;
  const to = slot.validUntil && slot.validUntil < season.endDate ? slot.validUntil : season.endDate;
  return [from, to];
}

export function slotDates(slot: TrainingSlot, season: Season): ISODate[] {
  const [from, to] = slotRange(slot, season);
  if (from > to) return [];
  // Primer día coincidente y saltos de 7 días.
  let first = from;
  for (let i = 0; i < 7 && weekdayOf(first) !== slot.weekday; i++) first = addDaysISO(first, 1);
  const out: ISODate[] = [];
  for (let d = first; d <= to; d = addDaysISO(d, 7)) out.push(d);
  return out;
}

export function makeTrainingEvent(season: Season, slot: TrainingSlot, date: ISODate, now = Date.now()): CalendarEvent {
  return {
    id: uid(),
    teamId: season.teamId,
    seasonId: season.id,
    type: 'training',
    title: t('Entrenamiento'),
    date,
    start: slot.start,
    end: slot.end,
    venue: slot.venue,
    seriesId: slot.id,
    seriesDate: date,
    trainingStatus: 'planned',
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Calcula qué eventos hay que crear o actualizar para que la serie de una
 * pauta refleje su configuración actual. `existing` son los eventos de la
 * temporada (de cualquier serie). Solo toca fechas >= `fromDate` si se indica.
 */
export function planSeries(
  season: Season,
  slot: TrainingSlot,
  existing: CalendarEvent[],
  fromDate?: ISODate,
  now = Date.now(),
): { create: CalendarEvent[]; update: CalendarEvent[] } {
  const bySeriesDate = new Map<string, CalendarEvent>();
  for (const e of existing) {
    if (e.seriesId && e.seriesDate) bySeriesDate.set(`${e.seriesId}|${e.seriesDate}`, e);
  }
  const create: CalendarEvent[] = [];
  const update: CalendarEvent[] = [];
  for (const date of slotDates(slot, season)) {
    if (fromDate && date < fromDate) continue;
    const ev = bySeriesDate.get(`${slot.id}|${date}`);
    if (!ev) {
      create.push(makeTrainingEvent(season, slot, date, now));
    } else if (!ev.detached && !ev.removed) {
      if (ev.start !== slot.start || ev.end !== slot.end || ev.venue !== slot.venue || ev.date !== date) {
        update.push({ ...ev, date, start: slot.start, end: slot.end, venue: slot.venue, updatedAt: now });
      }
    }
  }
  return { create, update };
}

/** Genera todos los entrenamientos de la temporada a partir de sus pautas. */
export function planSeason(season: Season, existing: CalendarEvent[], now = Date.now()) {
  const create: CalendarEvent[] = [];
  const update: CalendarEvent[] = [];
  for (const slot of season.trainingSlots) {
    const r = planSeries(season, slot, existing, undefined, now);
    create.push(...r.create);
    update.push(...r.update);
  }
  return { create, update };
}

/**
 * Aplica un cambio de horario/instalación a un entrenamiento de una serie
 * con el alcance indicado. Devuelve la temporada (pautas) resultante y los
 * eventos que hay que guardar.
 */
export function applySeriesEdit(
  season: Season,
  event: CalendarEvent,
  changes: SlotChanges,
  scope: ChangeScope,
  seasonEvents: CalendarEvent[],
  now = Date.now(),
): { season: Season; put: CalendarEvent[] } {
  const clean = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined)) as SlotChanges;
  const slot = season.trainingSlots.find((s) => s.id === event.seriesId);
  if (scope === 'one' || !slot) {
    return {
      season,
      put: [{ ...event, ...clean, detached: true, updatedAt: now }],
    };
  }

  if (scope === 'all') {
    const newSlot: TrainingSlot = { ...slot, ...clean };
    const newSeason: Season = {
      ...season,
      trainingSlots: season.trainingSlots.map((s) => (s.id === slot.id ? newSlot : s)),
    };
    const put = seasonEvents
      .filter((e) => e.seriesId === slot.id && !e.detached && !e.removed)
      .map((e) => ({ ...e, ...clean, updatedAt: now }));
    return { season: newSeason, put };
  }

  // scope === 'future': se divide la pauta en dos tramos.
  const pivot = event.seriesDate ?? event.date;
  const newSlot: TrainingSlot = { ...slot, ...clean, id: uid(), validFrom: pivot, validUntil: slot.validUntil };
  const oldSlot: TrainingSlot = { ...slot, validUntil: addDaysISO(pivot, -1) };
  const newSeason: Season = {
    ...season,
    trainingSlots: season.trainingSlots.flatMap((s) => (s.id === slot.id ? [oldSlot, newSlot] : [s])),
  };
  const put = seasonEvents
    .filter((e) => e.seriesId === slot.id && (e.seriesDate ?? e.date) >= pivot)
    .map((e) => {
      const moved: CalendarEvent = { ...e, seriesId: newSlot.id, updatedAt: now };
      return e.detached || e.removed ? moved : { ...moved, ...clean };
    });
  return { season: newSeason, put };
}

/**
 * Eliminar una pauta desde una fecha: los entrenamientos futuros sin datos
 * asociados se borran; los que tienen sesión o asistencia se conservan
 * desvinculados para no perder información.
 */
export function planSlotRemoval(
  season: Season,
  slotId: string,
  fromDate: ISODate,
  seasonEvents: CalendarEvent[],
  eventsWithData: Set<string>,
  now = Date.now(),
): { season: Season; remove: string[]; put: CalendarEvent[] } {
  const slot = season.trainingSlots.find((s) => s.id === slotId);
  if (!slot) return { season, remove: [], put: [] };
  const [from] = slotRange(slot, season);
  const newSlots =
    fromDate <= from
      ? season.trainingSlots.filter((s) => s.id !== slotId)
      : season.trainingSlots.map((s) => (s.id === slotId ? { ...s, validUntil: addDaysISO(fromDate, -1) } : s));
  const remove: string[] = [];
  const put: CalendarEvent[] = [];
  for (const e of seasonEvents) {
    if (e.seriesId !== slotId || (e.seriesDate ?? e.date) < fromDate) continue;
    if (eventsWithData.has(e.id) || e.detached) put.push({ ...e, seriesId: undefined, seriesDate: undefined, detached: true, updatedAt: now });
    else remove.push(e.id);
  }
  return { season: { ...season, trainingSlots: newSlots }, remove, put };
}

/** Días de la temporada (útil para validar rangos). */
export function seasonDays(season: Season): ISODate[] {
  return eachDay(season.startDate, season.endDate);
}
