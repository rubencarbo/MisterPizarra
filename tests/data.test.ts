import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LocalStore } from '../src/data/local';
import { localBackend, setBackend, store } from '../src/data/backend';
import {
  createTeam,
  deleteEvent,
  deletePlayer,
  newPlayer,
  saveSeasonAndSync,
  deleteTeam,
  duplicateExercise,
  editSeriesEvent,
  exportTeam,
  importBackup,
  parseBackup,
  put,
  removeMember,
  saveStaff,
  saveTeam,
  seedPredefinedExercises,
} from '../src/data/repo';
import type { Attendance, CalendarEvent, Exercise, Season, StaffMember, Team } from '../src/domain/types';
import type { BoardDoc } from '../src/board/model';
import { permissionsFor } from '../src/domain/defaults';
import { PREDEFINED } from '../src/domain/predefined';

let local: LocalStore;
let n = 0;

beforeEach(() => {
  local = new LocalStore(`test-${n++}`);
  setBackend(localBackend(local));
});

afterEach(async () => {
  await local.destroy();
});

const input = (seedExercises = false) => ({
  name: 'Alevín B',
  category: 'Alevín',
  coachName: 'Marta',
  seasonName: '2026/27',
  startDate: '2026-09-01',
  endDate: '2026-09-30',
  competitions: ['Liga'],
  venues: ['Campo 1'],
  slots: [{ id: 'slot-tue', weekday: 2, start: '18:00', end: '19:30', venue: 'Campo 1' }],
  primary: '#000000',
  secondary: '#ffffff',
  seedExercises,
});

const teamOf = async (id: string) => {
  let teams: Team[] = [];
  await new Promise<void>((resolve) => {
    const unsub = store().watchTeams((t) => {
      teams = t;
      resolve();
      queueMicrotask(() => unsub());
    });
  });
  return teams.find((t) => t.id === id)!;
};

describe('repositorio sobre el almacén local', () => {
  it('crear un equipo genera temporada, entrenamientos, ajustes y propietario', async () => {
    const id = await createTeam(input());
    const team = await teamOf(id);
    expect(team.ownerUid).toBe('local');
    expect(team.memberUids).toEqual(['local']);
    expect(team.members?.local.role).toBe('Entrenador principal');
    const seasons = await store().list<Season>(id, 'seasons');
    expect(seasons).toHaveLength(1);
    const events = await store().list<CalendarEvent>(id, 'events');
    // martes de septiembre de 2026: 1, 8, 15, 22, 29
    expect(events.map((e) => e.date).sort()).toEqual(['2026-09-01', '2026-09-08', '2026-09-15', '2026-09-22', '2026-09-29']);
    expect(await store().get(id, 'settings', 'main')).toBeTruthy();
    const staff = await store().list<StaffMember>(id, 'staff');
    expect(staff[0].isHeadCoach).toBe(true);
    expect(team.members?.local.staffId).toBe(staff[0].id);
  });

  it('las consultas filtran por igualdad y "in"', async () => {
    const id = await createTeam(input());
    const evs = await store().list<CalendarEvent>(id, 'events', [['date', '==', '2026-09-08']]);
    expect(evs).toHaveLength(1);
    const two = await store().list<CalendarEvent>(id, 'events', [['date', 'in', ['2026-09-08', '2026-09-15']]]);
    expect(two).toHaveLength(2);
  });

  it('las lecturas reactivas reciben los cambios', async () => {
    const id = await createTeam(input());
    const seen: number[] = [];
    const unsub = store().watch<CalendarEvent>(id, 'events', [], (rows) => seen.push(rows.length));
    await new Promise((r) => setTimeout(r, 30));
    const [ev] = await store().list<CalendarEvent>(id, 'events');
    await deleteEvent({ ...ev, seriesId: undefined });
    await new Promise((r) => setTimeout(r, 30));
    unsub();
    expect(seen[0]).toBe(5);
    expect(seen.at(-1)).toBe(4);
  });

  it('borrar un evento elimina sus datos y se puede deshacer', async () => {
    const id = await createTeam(input());
    const [ev] = await store().list<CalendarEvent>(id, 'events');
    const att: Attendance = { eventId: ev.id, playerId: 'p1', teamId: id, date: ev.date, status: 'present', updatedAt: 1 };
    await put('attendance', att);
    expect(await store().get(id, 'attendance', `${ev.id}_p1`)).toBeTruthy();
    const undo = await deleteEvent(ev);
    const after = await store().get<CalendarEvent>(id, 'events', ev.id);
    expect(after?.removed).toBe(true); // de una serie: queda la marca para no regenerarlo
    expect(await store().list(id, 'attendance')).toHaveLength(0);
    await undo();
    expect((await store().get<CalendarEvent>(id, 'events', ev.id))?.removed).toBeUndefined();
    expect(await store().list(id, 'attendance')).toHaveLength(1);
  });

  it('cambiar la pauta "desde esta fecha" y deshacer', async () => {
    const id = await createTeam(input());
    const evs = (await store().list<CalendarEvent>(id, 'events')).sort((a, b) => a.date.localeCompare(b.date));
    const r = await editSeriesEvent(evs[2], { start: '19:00', end: '20:30' }, 'future');
    expect(r.count).toBe(3);
    const changed = (await store().list<CalendarEvent>(id, 'events')).filter((e) => e.start === '19:00');
    expect(changed.map((e) => e.date).sort()).toEqual(['2026-09-15', '2026-09-22', '2026-09-29']);
    await r.undo();
    expect((await store().list<CalendarEvent>(id, 'events')).every((e) => e.start === '18:00')).toBe(true);
  });

  it('borrar un jugador elimina sus registros y se puede deshacer', async () => {
    const id = await createTeam(input());
    const p = newPlayer(id, { firstName: 'Leo', dorsal: 10 });
    await put('players', p);
    const [ev] = await store().list<CalendarEvent>(id, 'events');
    await put('attendance', { eventId: ev.id, playerId: p.id, teamId: id, date: ev.date, status: 'present', updatedAt: 1 } as Attendance);
    await put('attendance', { eventId: ev.id, playerId: 'otro', teamId: id, date: ev.date, status: 'present', updatedAt: 1 } as Attendance);
    const undo = await deletePlayer(p);
    expect(await store().get(id, 'players', p.id)).toBeUndefined();
    expect((await store().list<Attendance>(id, 'attendance')).map((a) => a.playerId)).toEqual(['otro']);
    await undo();
    expect(await store().get(id, 'players', p.id)).toBeTruthy();
    expect(await store().list(id, 'attendance')).toHaveLength(2);
  });

  it('acortar la temporada quita los entrenamientos sin datos y conserva los que tienen', async () => {
    const id = await createTeam(input());
    const [season] = await store().list<Season>(id, 'seasons');
    const evs = (await store().list<CalendarEvent>(id, 'events')).sort((a, b) => a.date.localeCompare(b.date));
    const last = evs.at(-1)!; // 29 de septiembre: con asistencia
    await put('attendance', { eventId: last.id, playerId: 'p1', teamId: id, date: last.date, status: 'present', updatedAt: 1 } as Attendance);
    const r = await saveSeasonAndSync({ ...season, endDate: '2026-09-10' });
    expect(r.removed).toBe(2); // 15 y 22
    const dates = (await store().list<CalendarEvent>(id, 'events')).filter((e) => !e.removed).map((e) => e.date).sort();
    expect(dates).toEqual(['2026-09-01', '2026-09-08', '2026-09-29']);
    const longer = await saveSeasonAndSync({ ...season, endDate: '2026-10-06' });
    expect(longer.created).toBe(3); // 15, 22 y 6 de octubre
  });

  it('la biblioteca inicial no se duplica y duplicar copia también la pizarra', async () => {
    const id = await createTeam(input(true));
    expect(await store().list(id, 'exercises')).toHaveLength(PREDEFINED.length);
    expect(await seedPredefinedExercises(id)).toBe(0);
    const ex = (await store().list<Exercise>(id, 'exercises')).find((e) => e.boardId)!;
    const copy = await duplicateExercise(ex);
    expect(copy.boardId).toBeTruthy();
    expect(copy.boardId).not.toBe(ex.boardId);
    const board = await store().get<BoardDoc>(id, 'boards', copy.boardId!);
    expect(board?.exerciseId).toBe(copy.id);
  });

  it('guardar el equipo no toca la lista de miembros', async () => {
    const id = await createTeam(input());
    const team = await teamOf(id);
    await local.commit([{ kind: 'member', teamId: id, uid: 'u2', member: { name: 'Pablo', role: 'Delegado', permissions: permissionsFor('Delegado'), joinedAt: 1 } }]);
    // una copia antigua del equipo (sin u2) no debe borrar al nuevo miembro
    await saveTeam({ ...team, name: 'Alevín B renombrado' });
    const now = await teamOf(id);
    expect(now.name).toBe('Alevín B renombrado');
    expect(now.memberUids).toEqual(['local', 'u2']);
  });

  it('los permisos de una ficha se aplican a su cuenta vinculada', async () => {
    const id = await createTeam(input());
    const staff: StaffMember = { id: 's2', teamId: id, name: 'Pablo', role: 'Delegado', permissions: permissionsFor('Delegado'), createdAt: 1 };
    await put('staff', staff);
    await local.commit([{ kind: 'member', teamId: id, uid: 'u2', member: { name: 'Pablo', role: 'Delegado', permissions: staff.permissions, staffId: 's2', joinedAt: 1 } }]);
    const team = await teamOf(id);
    await saveStaff({ ...staff, role: 'Segundo entrenador', permissions: { ...staff.permissions, editExercises: true } }, team);
    const now = await teamOf(id);
    expect(now.members?.u2.role).toBe('Segundo entrenador');
    expect(now.members?.u2.permissions.editExercises).toBe(true);
    await removeMember(now, 'u2');
    expect((await teamOf(id)).memberUids).toEqual(['local']);
    expect(() => removeMember(now, 'local')).toThrow();
  });

  it('copia de seguridad: exportar e importar como equipo nuevo', async () => {
    const id = await createTeam(input(true));
    const team = await teamOf(id);
    const backup = parseBackup(JSON.stringify(await exportTeam(team)));
    expect(backup.team.memberUids).toBeUndefined();
    const newId = await importBackup(backup);
    expect(newId).not.toBe(id);
    expect(await store().list(newId, 'events')).toHaveLength(5);
    expect(await store().list(newId, 'exercises')).toHaveLength(PREDEFINED.length);
    const ex = await store().list<Exercise>(newId, 'exercises');
    expect(ex.every((e) => e.teamId === newId)).toBe(true);
    expect((await teamOf(newId)).ownerUid).toBe('local');
    expect(() => parseBackup('{"format":"otro"}')).toThrow();
  });

  it('borrar el equipo elimina todos sus datos', async () => {
    const id = await createTeam(input(true));
    await deleteTeam(id);
    expect(await store().list(id, 'events')).toHaveLength(0);
    expect(await store().list(id, 'exercises')).toHaveLength(0);
    expect(await teamOf(id)).toBeUndefined();
  });
});
