import { describe, expect, it } from 'vitest';
import type { CalendarEvent, TrainingSlot, WeeklyPlan } from '../src/domain/types';
import {
  copyTrainingToAll,
  initials,
  nearestPlan,
  planFromCalendar,
  planFromPrevious,
  planSuggestions,
  rivalCrests,
  rivalKey,
  shiftMeet,
} from '../src/domain/weeklyPlan';
import { rangeLong, rangeShort, sessionLabel } from '../src/pages/more/planning/poster';
import { jpegToPdf } from '../src/pages/more/planning/pdf';

const base = { teamId: 't1', weekStart: '2027-01-18', teamName: 'Juvenil B Femení', subtitle: 'Temporada 2026/27', lang: 'ca' as const, competition: 'Lliga' };

const ev = (p: Partial<CalendarEvent>): CalendarEvent => ({
  id: p.id ?? Math.random().toString(36).slice(2),
  teamId: 't1',
  seasonId: 's1',
  type: 'training',
  title: '',
  date: '2027-01-19',
  createdAt: 0,
  updatedAt: 0,
  ...p,
});

/** La semana del ejemplo: martes, jueves y viernes entreno; domingo partido fuera. */
function week(): WeeklyPlan {
  const p = planFromCalendar(base, [], [], 0);
  const tr = { kind: 'training' as const, start: '20:15', end: '22:00', meet: '20:10', venue: 'Annex antic' };
  p.days[1] = { ...tr, session: '43' };
  p.days[3] = { ...tr, session: '44' };
  p.days[4] = { ...tr, session: '45' };
  p.days[6] = { kind: 'match', rival: 'UE Rocamar', rivalCrest: 'data:image/png;base64,AAA', home: false, competition: 'Lliga', round: '12', start: '17:00', meet: '15:45', venue: 'Camp Municipal de Rocamar', travel: 'Viatge amb cotxes' };
  return p;
}

describe('planning semanal: primera vez', () => {
  it('usa los entrenos y el partido del calendario de esa semana', () => {
    const p = planFromCalendar(
      base,
      [
        ev({ date: '2027-01-19', start: '20:15', end: '22:00', venue: 'Annex' }),
        ev({ date: '2027-01-21', start: '20:15', end: '22:00', cancelled: true }),
        ev({ date: '2027-01-24', type: 'match', start: '17:00', venue: 'Rocamar', match: { opponent: 'UE Rocamar', home: false, status: 'scheduled' } }),
        ev({ date: '2027-01-26', start: '20:15' }), // otra semana
      ],
      [],
      0,
    );
    expect(p.id).toBe('2027-01-18');
    expect(p.days.map((d) => d.kind)).toEqual(['rest', 'training', 'rest', 'rest', 'rest', 'rest', 'match']);
    expect(p.days[1]).toMatchObject({ start: '20:15', end: '22:00', venue: 'Annex' });
    expect(p.days[6]).toMatchObject({ rival: 'UE Rocamar', home: false, start: '17:00', venue: 'Rocamar', competition: 'Lliga' });
  });

  it('sin eventos esa semana, usa la pauta de entrenos de la temporada', () => {
    const slots: TrainingSlot[] = [
      { id: 'a', weekday: 2, start: '20:15', end: '22:00', venue: 'Annex' },
      { id: 'b', weekday: 4, start: '20:15', end: '22:00', venue: 'Annex', validUntil: '2027-01-01' },
    ];
    const p = planFromCalendar(base, [], slots, 0);
    expect(p.days.map((d) => d.kind)).toEqual(['rest', 'training', 'rest', 'rest', 'rest', 'rest', 'rest']);
  });
});

describe('planning semanal: la semana siguiente parte de la anterior', () => {
  it('copia horarios, convocatorias y lugares; avanza sesiones y jornada; deja el rival en blanco', () => {
    const next = planFromPrevious(week(), '2027-01-25', [], 1);
    expect(next.id).toBe('2027-01-25');
    expect(next.weekStart).toBe('2027-01-25');
    expect(next.days.map((d) => d.session).filter(Boolean)).toEqual(['46', '47', '48']);
    expect(next.days[1]).toMatchObject({ start: '20:15', end: '22:00', meet: '20:10', venue: 'Annex antic' });
    expect(next.days[6]).toMatchObject({ kind: 'match', round: '13', start: '17:00', meet: '15:45', travel: 'Viatge amb cotxes' });
    expect(next.days[6].rival).toBeUndefined();
    expect(next.days[6].rivalCrest).toBeUndefined();
    expect(next.teamName).toBe('Juvenil B Femení');
  });

  it('si se salta semanas, las sesiones siguen la cuenta', () => {
    const p = planFromPrevious(week(), '2027-02-01', [], 1);
    expect(p.days.map((d) => d.session).filter(Boolean)).toEqual(['49', '50', '51']);
    expect(p.days[6].round).toBe('14');
  });

  it('el partido del calendario manda: día, rival y hora, con la misma antelación de convocatoria', () => {
    const p = planFromPrevious(
      week(),
      '2027-01-25',
      [ev({ date: '2027-01-30', type: 'match', start: '12:00', venue: 'Camp Nou de Baix', match: { opponent: 'CF Pineda', home: true, status: 'scheduled' } })],
      1,
    );
    expect(p.days[6].kind).toBe('rest');
    expect(p.days[5]).toMatchObject({ kind: 'match', rival: 'CF Pineda', home: true, start: '12:00', meet: '10:45', venue: 'Camp Nou de Baix', travel: 'Viatge amb cotxes', round: '13' });
  });

  it('busca el planning guardado más cercano (mejor uno anterior)', () => {
    const a = { ...week(), id: '2027-01-04', weekStart: '2027-01-04' };
    const b = { ...week(), id: '2027-01-11', weekStart: '2027-01-11' };
    const c = { ...week(), id: '2027-02-01', weekStart: '2027-02-01' };
    expect(nearestPlan([a, c, b], '2027-01-20')?.id).toBe('2027-01-11');
    expect(nearestPlan([c], '2027-01-20')?.id).toBe('2027-02-01');
    expect(nearestPlan([], '2027-01-20')).toBeUndefined();
  });
});

describe('planning semanal: ayudas del formulario', () => {
  it('recuerda el escudo de cada rival por su nombre', () => {
    const m = rivalCrests([week()]);
    expect(m.get(rivalKey('  ue  ROCAMAR '))).toBe('data:image/png;base64,AAA');
    expect(rivalKey('Ràpid de Sant Andreu')).toBe('rapid de sant andreu');
  });

  it('sugiere lugares, rivales y desplazamientos ya usados', () => {
    const s = planSuggestions([week()]);
    expect(s.venues).toEqual(['Annex antic', 'Camp Municipal de Rocamar']);
    expect(s.rivals).toEqual(['UE Rocamar']);
    expect(s.travel).toEqual(['Viatge amb cotxes']);
  });

  it('copia el horario de un entreno a los demás', () => {
    const p = week();
    p.days[1] = { ...p.days[1], start: '19:00', end: '20:30', meet: '18:50', venue: 'Camp 2' };
    const q = copyTrainingToAll(p, 1);
    expect(q.days[3]).toMatchObject({ start: '19:00', end: '20:30', meet: '18:50', venue: 'Camp 2', session: '44' });
    expect(q.days[6].start).toBe('17:00');
  });

  it('calcula la convocatoria con la misma antelación', () => {
    expect(shiftMeet('15:45', '17:00', '12:00')).toBe('10:45');
    expect(shiftMeet('00:30', '01:00', '00:15')).toBe('23:45');
    expect(shiftMeet(undefined, '17:00', '12:00')).toBeUndefined();
  });

  it('iniciales para el escudo provisional', () => {
    expect(initials('Juvenil B Femení')).toBe('JBF');
    expect(initials('UE Rocamar')).toBe('UR');
    expect(initials('Rocamar')).toBe('ROC');
    expect(initials('Club de Futbol de la Pineda')).toBe('CFP');
  });
});

describe('cartel: textos', () => {
  it('fechas de la semana en catalán y castellano', () => {
    expect(rangeShort('2027-01-18', 'ca')).toBe('18 – 24 gener');
    expect(rangeShort('2027-01-18', 'es')).toBe('18 – 24 enero');
    expect(rangeLong('2027-01-18', 'ca')).toBe('del 18 al 24 de gener');
    expect(rangeLong('2027-01-18', 'es')).toBe('del 18 al 24 de enero');
    expect(rangeLong('2027-03-29', 'ca')).toBe('del 29 de març al 4 d’abril');
    expect(rangeLong('2027-02-01', 'ca')).toBe('de l’1 al 7 de febrer');
    expect(rangeShort('2027-03-29', 'es')).toBe('29 marzo – 4 abril');
  });

  it('número de sesión o texto libre', () => {
    const tx = { session: 'Sessió {n}' } as never;
    expect(sessionLabel('43', tx)).toBe('Sessió 43');
    expect(sessionLabel(' Tècnica ', tx)).toBe('Tècnica');
    expect(sessionLabel('', tx)).toBe('');
  });
});

describe('PDF', () => {
  it('una página A4 con la imagen y una tabla de referencias correcta', async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
    const pdf = new Uint8Array(await jpegToPdf(jpeg, 1600, 1131).arrayBuffer());
    const text = new TextDecoder('latin1').decode(pdf);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/MediaBox [0 0 841.89 595.28]');
    expect(text).toContain('/Width 1600 /Height 1131');
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    const xref = Number(text.match(/startxref\n(\d+)/)![1]);
    expect(text.slice(xref, xref + 4)).toBe('xref');
    const offs = [...text.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
    expect(offs).toHaveLength(5);
    offs.forEach((o, i) => expect(text.slice(o, o + 8)).toBe(`${i + 1} 0 obj\n`));
  });
});
