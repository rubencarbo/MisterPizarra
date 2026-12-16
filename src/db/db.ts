import Dexie, { type Table } from 'dexie';
import type {
  Attendance,
  Availability,
  CalendarEvent,
  Callup,
  Exercise,
  Player,
  Season,
  Session,
  StaffMember,
  Team,
  TeamSettings,
} from '../domain/types';
import type { BoardDoc } from '../board/model';

export interface MetaRow {
  key: string;
  value: unknown;
}

/**
 * Base de datos local (IndexedDB). La app funciona sin servidor: los datos
 * viven en el dispositivo y se pueden exportar/importar como copia de
 * seguridad. El esquema separa los datos por equipo (`teamId`) para permitir
 * varios equipos y una futura sincronización.
 */
export class AppDB extends Dexie {
  teams!: Table<Team, string>;
  seasons!: Table<Season, string>;
  events!: Table<CalendarEvent, string>;
  players!: Table<Player, string>;
  staff!: Table<StaffMember, string>;
  attendance!: Table<Attendance, [string, string]>;
  availability!: Table<Availability, [string, string]>;
  callups!: Table<Callup, [string, string]>;
  exercises!: Table<Exercise, string>;
  sessions!: Table<Session, string>;
  boards!: Table<BoardDoc, string>;
  settings!: Table<TeamSettings, string>;
  meta!: Table<MetaRow, string>;

  constructor(name = 'misterpizarra') {
    super(name);
    this.version(1).stores({
      teams: 'id',
      seasons: 'id, teamId',
      events: 'id, teamId, seasonId, date, type, seriesId, [teamId+date]',
      players: 'id, teamId',
      staff: 'id, teamId',
      attendance: '[eventId+playerId], eventId, playerId, teamId, date',
      availability: '[eventId+playerId], eventId, playerId, teamId',
      callups: '[eventId+playerId], eventId, playerId, teamId',
      exercises: 'id, teamId, *categories, predefinedKey',
      sessions: 'id, teamId, eventId, isTemplate',
      boards: 'id, teamId, kind, exerciseId',
      settings: 'teamId',
      meta: 'key',
    });
  }
}

export const db = new AppDB();

export const TEAM_TABLES = [
  'seasons',
  'events',
  'players',
  'staff',
  'attendance',
  'availability',
  'callups',
  'exercises',
  'sessions',
  'boards',
  'settings',
] as const;

export type TeamTable = (typeof TEAM_TABLES)[number];

export { uid } from '../domain/id';

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const row = await db.meta.get(key);
  return row?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}
