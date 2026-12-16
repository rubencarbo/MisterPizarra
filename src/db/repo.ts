import { db, setMeta, uid } from './db';
import type {
  CalendarEvent,
  Exercise,
  Season,
  Session,
  StaffMember,
  Team,
  TrainingSlot,
  ISODate,
} from '../domain/types';
import { applySeriesEdit, planSeason, planSlotRemoval, type ChangeScope, type SlotChanges } from '../domain/recurrence';
import { defaultSettings, permissionsFor } from '../domain/defaults';
import { ACTIVE_TEAM, activeSeasonKey } from '../state/team';
import { seedPredefinedExercises } from '../domain/seed';

export interface NewTeamInput {
  name: string;
  clubName?: string;
  category: string;
  coachName?: string;
  seasonName: string;
  startDate: ISODate;
  endDate: ISODate;
  competitions: string[];
  venues: string[];
  slots: TrainingSlot[];
  primary: string;
  secondary: string;
  seedExercises: boolean;
}

export async function createTeam(input: NewTeamInput): Promise<string> {
  const now = Date.now();
  const team: Team = {
    id: uid(),
    name: input.name.trim(),
    clubName: input.clubName?.trim() || undefined,
    category: input.category,
    colors: { primary: input.primary, secondary: input.secondary },
    coachName: input.coachName?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };
  const season: Season = {
    id: uid(),
    teamId: team.id,
    name: input.seasonName,
    category: input.category,
    startDate: input.startDate,
    endDate: input.endDate,
    competitions: input.competitions,
    venues: input.venues,
    trainingSlots: input.slots,
    createdAt: now,
  };
  const { create } = planSeason(season, [], now);
  await db.transaction('rw', db.tables, async () => {
    await db.teams.add(team);
    await db.seasons.add(season);
    await db.settings.put(defaultSettings(team.id));
    await db.events.bulkAdd(create);
    if (input.coachName?.trim()) {
      const coach: StaffMember = {
        id: uid(),
        teamId: team.id,
        name: input.coachName.trim(),
        role: 'Entrenador principal',
        isHeadCoach: true,
        permissions: permissionsFor('Entrenador principal'),
        createdAt: now,
      };
      await db.staff.add(coach);
    }
    await setMeta(ACTIVE_TEAM, team.id);
    await setMeta(activeSeasonKey(team.id), season.id);
  });
  if (input.seedExercises) await seedPredefinedExercises(team.id);
  return team.id;
}

export async function createSeason(teamId: string, s: Omit<Season, 'id' | 'teamId' | 'createdAt'>): Promise<Season> {
  const season: Season = { ...s, id: uid(), teamId, createdAt: Date.now() };
  const { create } = planSeason(season, []);
  await db.transaction('rw', db.seasons, db.events, db.meta, async () => {
    await db.seasons.add(season);
    await db.events.bulkAdd(create);
    await setMeta(activeSeasonKey(teamId), season.id);
  });
  return season;
}

/** Guarda la temporada y sincroniza sus entrenamientos generados. */
export async function saveSeasonAndSync(season: Season): Promise<{ created: number; updated: number }> {
  const existing = await db.events.where('seasonId').equals(season.id).toArray();
  const { create, update } = planSeason(season, existing);
  await db.transaction('rw', db.seasons, db.events, async () => {
    await db.seasons.put(season);
    if (create.length) await db.events.bulkAdd(create);
    if (update.length) await db.events.bulkPut(update);
  });
  return { created: create.length, updated: update.length };
}

export async function eventsWithData(eventIds: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  const [att, ses, cal, av] = await Promise.all([
    db.attendance.where('eventId').anyOf(eventIds).toArray(),
    db.sessions.where('eventId').anyOf(eventIds).toArray(),
    db.callups.where('eventId').anyOf(eventIds).toArray(),
    db.availability.where('eventId').anyOf(eventIds).toArray(),
  ]);
  for (const r of [...att, ...ses, ...cal, ...av]) if (r.eventId) out.add(r.eventId);
  return out;
}

export async function removeSlot(season: Season, slotId: string, fromDate: ISODate) {
  const evs = await db.events.where('seasonId').equals(season.id).toArray();
  const withData = await eventsWithData(evs.filter((e) => e.seriesId === slotId).map((e) => e.id));
  const r = planSlotRemoval(season, slotId, fromDate, evs, withData);
  await db.transaction('rw', db.seasons, db.events, async () => {
    await db.seasons.put(r.season);
    await db.events.bulkDelete(r.remove);
    await db.events.bulkPut(r.put);
  });
  return r;
}

/**
 * Aplica un cambio de pauta con alcance y devuelve una función para
 * deshacerlo (restaura temporada y eventos previos).
 */
export async function editSeriesEvent(
  ev: CalendarEvent,
  changes: SlotChanges,
  scope: ChangeScope,
): Promise<{ count: number; undo: () => Promise<void> }> {
  const season = await db.seasons.get(ev.seasonId);
  if (!season) throw new Error('Temporada no encontrada');
  const evs = await db.events.where('seasonId').equals(season.id).toArray();
  const r = applySeriesEdit(season, ev, changes, scope, evs);
  const before = evs.filter((e) => r.put.some((p) => p.id === e.id));
  await db.transaction('rw', db.seasons, db.events, async () => {
    await db.seasons.put(r.season);
    await db.events.bulkPut(r.put);
  });
  return {
    count: r.put.length,
    undo: async () => {
      await db.transaction('rw', db.seasons, db.events, async () => {
        await db.seasons.put(season);
        await db.events.bulkPut(before);
      });
    },
  };
}

export async function saveEvent(ev: CalendarEvent, summary?: string) {
  const now = Date.now();
  const history = summary ? [...(ev.history ?? []), { at: now, summary }] : ev.history;
  await db.events.put({ ...ev, history, updatedAt: now });
}

/** Elimina un evento con todos sus datos asociados. Devuelve una función de deshacer. */
export async function deleteEvent(ev: CalendarEvent): Promise<() => Promise<void>> {
  const [att, av, cal, ses] = await Promise.all([
    db.attendance.where('eventId').equals(ev.id).toArray(),
    db.availability.where('eventId').equals(ev.id).toArray(),
    db.callups.where('eventId').equals(ev.id).toArray(),
    db.sessions.where('eventId').equals(ev.id).toArray(),
  ]);
  await db.transaction('rw', [db.events, db.attendance, db.availability, db.callups, db.sessions], async () => {
    if (ev.seriesId) await db.events.put({ ...ev, removed: true, updatedAt: Date.now() });
    else await db.events.delete(ev.id);
    await db.attendance.where('eventId').equals(ev.id).delete();
    await db.availability.where('eventId').equals(ev.id).delete();
    await db.callups.where('eventId').equals(ev.id).delete();
    // Las sesiones se conservan desvinculadas: son trabajo del entrenador.
    for (const s of ses) await db.sessions.put({ ...s, eventId: undefined });
  });
  return async () => {
    await db.transaction('rw', [db.events, db.attendance, db.availability, db.callups, db.sessions], async () => {
      await db.events.put(ev);
      await db.attendance.bulkPut(att);
      await db.availability.bulkPut(av);
      await db.callups.bulkPut(cal);
      await db.sessions.bulkPut(ses);
    });
  };
}

export function newEvent(teamId: string, seasonId: string, partial: Partial<CalendarEvent>): CalendarEvent {
  const now = Date.now();
  return {
    id: uid(),
    teamId,
    seasonId,
    type: 'training',
    title: 'Entrenamiento',
    date: partial.date ?? new Date().toISOString().slice(0, 10),
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

// ---------------------------------------------------------------------------
// Ejercicios y sesiones
// ---------------------------------------------------------------------------

export function newExercise(teamId: string, partial: Partial<Exercise> = {}): Exercise {
  const now = Date.now();
  return { id: uid(), teamId, name: '', categories: [], createdAt: now, updatedAt: now, ...partial };
}

export async function duplicateExercise(ex: Exercise): Promise<Exercise> {
  const now = Date.now();
  let boardId: string | undefined;
  if (ex.boardId) {
    const b = await db.boards.get(ex.boardId);
    if (b) {
      boardId = uid();
      await db.boards.add({ ...structuredClone(b), id: boardId, createdAt: now, updatedAt: now });
    }
  }
  const copy: Exercise = { ...ex, id: uid(), name: `${ex.name} (copia)`, boardId, favorite: false, predefinedKey: undefined, createdAt: now, updatedAt: now };
  if (boardId) await db.boards.update(boardId, { exerciseId: copy.id });
  await db.exercises.add(copy);
  return copy;
}

export async function deleteExercise(ex: Exercise): Promise<() => Promise<void>> {
  const board = ex.boardId ? await db.boards.get(ex.boardId) : undefined;
  await db.transaction('rw', db.exercises, db.boards, async () => {
    await db.exercises.delete(ex.id);
    if (board) await db.boards.delete(board.id);
  });
  return async () => {
    await db.exercises.put(ex);
    if (board) await db.boards.put(board);
  };
}

export function newSession(teamId: string, partial: Partial<Session> = {}): Session {
  const now = Date.now();
  return { id: uid(), teamId, title: 'Sesión de entrenamiento', blocks: [], status: 'planned', createdAt: now, updatedAt: now, ...partial };
}

export async function duplicateSession(s: Session, overrides: Partial<Session> = {}): Promise<Session> {
  const now = Date.now();
  const copy: Session = {
    ...structuredClone(s),
    id: uid(),
    blocks: s.blocks.map((b) => ({ ...b, id: uid(), done: undefined })),
    status: 'planned',
    plannedSnapshot: undefined,
    postNotes: undefined,
    eventId: undefined,
    isTemplate: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
  await db.sessions.add(copy);
  return copy;
}

export const sessionMinutes = (s: Pick<Session, 'blocks'>) => s.blocks.reduce((acc, b) => acc + (Number(b.duration) || 0), 0);
