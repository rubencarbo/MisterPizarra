import { describe, expect, it } from 'vitest';
import { applySeriesEdit, planSeason, planSeries, planSlotRemoval, slotDates } from '../src/domain/recurrence';
import type { CalendarEvent, Season } from '../src/domain/types';
import { weekDays, weekStart, monthGrid, todayISO, weekdayOf } from '../src/domain/dates';

const season: Season = {
  id: 's1',
  teamId: 't1',
  name: '2026/27',
  category: 'Alevín',
  startDate: '2026-09-01', // martes
  endDate: '2026-09-30',
  competitions: [],
  venues: ['Campo 1'],
  trainingSlots: [
    { id: 'mon', weekday: 1, start: '18:00', end: '19:30', venue: 'Campo 1' },
    { id: 'wed', weekday: 3, start: '18:00', end: '19:30', venue: 'Campo 1' },
  ],
  createdAt: 0,
};

describe('fechas', () => {
  it('la semana empieza en lunes y termina en domingo', () => {
    const days = weekDays('2026-12-16');
    expect(days[0]).toBe('2026-12-14');
    expect(weekdayOf(days[0])).toBe(1);
    expect(days[6]).toBe('2026-12-20');
    expect(weekdayOf(days[6])).toBe(7);
    expect(weekStart('2026-12-20')).toBe('2026-12-14');
  });
  it('la rejilla mensual cubre semanas completas', () => {
    const g = monthGrid('2026-12-16');
    expect(g.length % 7).toBe(0);
    expect(weekdayOf(g[0])).toBe(1);
    expect(g).toContain('2026-12-01');
    expect(g).toContain('2026-12-31');
  });
  it('hoy usa la fecha local', () => {
    expect(todayISO(new Date(2026, 11, 16, 23, 59))).toBe('2026-12-16');
    expect(todayISO(new Date(2026, 11, 17, 0, 1))).toBe('2026-12-17');
  });
});

describe('entrenamientos recurrentes', () => {
  it('genera los días correctos dentro de la temporada', () => {
    expect(slotDates(season.trainingSlots[0], season)).toEqual(['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28']);
    expect(slotDates(season.trainingSlots[1], season)).toEqual(['2026-09-02', '2026-09-09', '2026-09-16', '2026-09-23', '2026-09-30']);
  });

  it('regenerar no duplica eventos', () => {
    const first = planSeason(season, []);
    expect(first.create).toHaveLength(9);
    const second = planSeason(season, first.create);
    expect(second.create).toHaveLength(0);
    expect(second.update).toHaveLength(0);
  });

  it('respeta eventos modificados individualmente', () => {
    const { create } = planSeason(season, []);
    const ev = { ...create[0], start: '17:00', detached: true };
    const events = [ev, ...create.slice(1)];
    const changed: Season = { ...season, trainingSlots: season.trainingSlots.map((s) => ({ ...s, start: '19:00' })) };
    const r = planSeason(changed, events);
    expect(r.create).toHaveLength(0);
    expect(r.update.find((e) => e.id === ev.id)).toBeUndefined();
    expect(r.update).toHaveLength(8);
  });

  it('cambio "solo este día" desvincula el evento', () => {
    const { create } = planSeason(season, []);
    const ev = create.find((e) => e.date === '2026-09-14')!;
    const r = applySeriesEdit(season, ev, { start: '17:00' }, 'one', create);
    expect(r.season).toBe(season);
    expect(r.put).toHaveLength(1);
    expect(r.put[0]).toMatchObject({ start: '17:00', detached: true });
  });

  it('cambio "desde esta fecha" divide la pauta sin duplicar', () => {
    const { create } = planSeason(season, []);
    const mondays = create.filter((e) => e.seriesId === 'mon');
    const ev = mondays.find((e) => e.date === '2026-09-14')!;
    const r = applySeriesEdit(season, ev, { start: '19:00', venue: 'Campo 2' }, 'future', create);
    const slots = r.season.trainingSlots.filter((s) => s.weekday === 1);
    expect(slots).toHaveLength(2);
    expect(slots[0].validUntil).toBe('2026-09-13');
    expect(slots[1].validFrom).toBe('2026-09-14');
    expect(r.put.map((e) => e.date)).toEqual(['2026-09-14', '2026-09-21', '2026-09-28']);
    expect(r.put.every((e) => e.start === '19:00' && e.venue === 'Campo 2')).toBe(true);
    // Aplicar y regenerar: no hay duplicados ni cambios pendientes.
    const merged: CalendarEvent[] = create.map((e) => r.put.find((p) => p.id === e.id) ?? e);
    const again = planSeason(r.season, merged);
    expect(again.create).toHaveLength(0);
    expect(again.update).toHaveLength(0);
  });

  it('cambio "toda la temporada" actualiza la pauta y todos los no desvinculados', () => {
    const { create } = planSeason(season, []);
    const wed = create.filter((e) => e.seriesId === 'wed');
    const detached = { ...wed[1], detached: true, start: '16:00' };
    const events = create.map((e) => (e.id === detached.id ? detached : e));
    const r = applySeriesEdit(season, wed[0], { end: '20:00' }, 'all', events);
    expect(r.season.trainingSlots.find((s) => s.id === 'wed')!.end).toBe('20:00');
    expect(r.put).toHaveLength(4);
    expect(r.put.find((e) => e.id === detached.id)).toBeUndefined();
  });

  it('planSeries con fecha de inicio solo toca el futuro', () => {
    const r = planSeries(season, season.trainingSlots[0], [], '2026-09-20');
    expect(r.create.map((e) => e.date)).toEqual(['2026-09-21', '2026-09-28']);
  });

  it('eliminar una pauta conserva los entrenamientos con datos', () => {
    const { create } = planSeason(season, []);
    const mondays = create.filter((e) => e.seriesId === 'mon');
    const withData = new Set([mondays[3].id]);
    const r = planSlotRemoval(season, 'mon', '2026-09-14', create, withData);
    expect(r.remove).toHaveLength(2);
    expect(r.put).toHaveLength(1);
    expect(r.put[0].detached).toBe(true);
    expect(r.season.trainingSlots.find((s) => s.id === 'mon')!.validUntil).toBe('2026-09-13');
  });
});
