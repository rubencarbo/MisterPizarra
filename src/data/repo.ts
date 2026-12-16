/**
 * Operaciones de la app sobre los datos (independientes del backend).
 * Cada operación compuesta se escribe en un único lote atómico; las que se
 * pueden deshacer devuelven la función que restaura el estado anterior.
 */
import type {
  Attendance,
  Availability,
  CalendarEvent,
  Callup,
  Exercise,
  ISODate,
  Player,
  Season,
  Session,
  StaffMember,
  Team,
  TeamMember,
  TeamSettings,
  TrainingSlot,
} from '../domain/types';
import type { BoardDoc } from '../board/model';
import { applySeriesEdit, planSeason, planSlotRemoval, type ChangeScope, type SlotChanges } from '../domain/recurrence';
import { defaultSettings, permissionsFor } from '../domain/defaults';
import { PREDEFINED } from '../domain/predefined';
import { localizeExercise } from '../domain/localize';
import { buildPredefined } from '../domain/buildPredefined';
import { uid } from '../domain/id';
import { backend, currentUid, store } from './backend';
import { chunk, delOp, docId, setOp, TEAM_COLS, type Col, type Cond, type Op } from './store';
import { ACTIVE_TEAM, activeSeasonKey, setPref } from './prefs';
import { t } from '../i18n';

export { uid };

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

/** Guarda una fila de una colección del equipo. */
export function put<T extends { teamId: string }>(col: Col, row: T) {
  return store().commit([setOp(col, row.teamId, row)]);
}

export function putMany(col: Col, teamId: string, rows: object[]) {
  return store().commit(rows.map((r) => setOp(col, teamId, r)));
}

export function remove(col: Col, teamId: string, id: string) {
  return store().commit([delOp(col, teamId, id)]);
}

/** Lista filas cuyo campo está en `values` (Firestore admite 30 valores por consulta). */
async function listIn<T>(teamId: string, col: Col, field: string, values: string[]): Promise<T[]> {
  if (!values.length) return [];
  const parts = await Promise.all(chunk(values, 30).map((v) => store().list<T>(teamId, col, [[field, 'in', v]])));
  return parts.flat();
}

// ---------------------------------------------------------------------------
// Equipo y temporada
// ---------------------------------------------------------------------------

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
  const user = backend().auth.current();
  const me = currentUid();
  const coachName = input.coachName?.trim() || user?.name || t('Entrenador');
  const coach: StaffMember = {
    id: uid(),
    teamId: '',
    name: coachName,
    role: t('Entrenador principal'),
    email: user?.email,
    isHeadCoach: true,
    permissions: permissionsFor(t('Entrenador principal')),
    createdAt: now,
  };
  const member: TeamMember = {
    name: coachName,
    role: coach.role,
    email: user?.email,
    permissions: coach.permissions,
    staffId: coach.id,
    joinedAt: now,
  };
  const team: Team = {
    id: uid(),
    name: input.name.trim(),
    clubName: input.clubName?.trim() || undefined,
    category: input.category,
    colors: { primary: input.primary, secondary: input.secondary },
    coachName,
    ownerUid: me,
    memberUids: [me],
    members: { [me]: member },
    createdAt: now,
    updatedAt: now,
  };
  coach.teamId = team.id;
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
  const ops: Op[] = [
    { kind: 'setTeam', team, create: true },
    setOp('seasons', team.id, season),
    setOp('settings', team.id, defaultSettings(team.id)),
    setOp('staff', team.id, coach),
    ...create.map((e) => setOp('events', team.id, e)),
  ];
  if (input.seedExercises) ops.push(...predefinedOps(team.id, new Set(), now));
  await store().commit(ops);
  setPref(ACTIVE_TEAM, team.id);
  setPref(activeSeasonKey(team.id), season.id);
  return team.id;
}

export function saveTeam(team: Team) {
  return store().commit([{ kind: 'setTeam', team: { ...team, updatedAt: Date.now() } }]);
}

export function saveSettings(s: TeamSettings) {
  return put('settings', s);
}

/** Borra el equipo con todos sus datos (solo el propietario). */
export async function deleteTeam(teamId: string) {
  const ops: Op[] = [];
  for (const col of TEAM_COLS) {
    const rows = await store().list<Record<string, unknown>>(teamId, col);
    for (const r of rows) ops.push(delOp(col, teamId, docId(col, r)));
  }
  ops.push({ kind: 'deleteTeam', id: teamId });
  await store().commit(ops, { confirm: backend().mode === 'cloud' });
  setPref(activeSeasonKey(teamId), undefined);
}

export function switchTeam(id: string) {
  setPref(ACTIVE_TEAM, id);
}

export function switchSeason(teamId: string, seasonId: string) {
  setPref(activeSeasonKey(teamId), seasonId);
}

export async function createSeason(teamId: string, s: Omit<Season, 'id' | 'teamId' | 'createdAt'>): Promise<Season> {
  const season: Season = { ...s, id: uid(), teamId, createdAt: Date.now() };
  const { create } = planSeason(season, []);
  await store().commit([setOp('seasons', teamId, season), ...create.map((e) => setOp('events', teamId, e))]);
  setPref(activeSeasonKey(teamId), season.id);
  return season;
}

const seasonEvents = (season: Season) => store().list<CalendarEvent>(season.teamId, 'events', [['seasonId', '==', season.id]]);

/**
 * Guarda la temporada y sincroniza sus entrenamientos generados. Si las
 * fechas se acortan, los entrenamientos habituales que quedan fuera se
 * eliminan salvo que tengan datos (asistencia, sesión…).
 */
export async function saveSeasonAndSync(season: Season): Promise<{ created: number; updated: number; removed: number }> {
  const evs = await seasonEvents(season);
  const outside = evs.filter((e) => e.seriesId && !e.removed && (e.date < season.startDate || e.date > season.endDate));
  const withData = await eventsWithData(season.teamId, outside.map((e) => e.id));
  const drop = outside.filter((e) => !withData.has(e.id));
  const { create, update } = planSeason(season, evs);
  await store().commit([
    setOp('seasons', season.teamId, season),
    ...[...create, ...update].map((e) => setOp('events', season.teamId, e)),
    ...drop.map((e) => delOp('events', season.teamId, e.id)),
  ]);
  return { created: create.length, updated: update.length, removed: drop.length };
}

/** Eventos con datos asociados (asistencia, convocatoria, disponibilidad o sesión). */
export async function eventsWithData(teamId: string, eventIds: string[]): Promise<Set<string>> {
  const cols: Col[] = ['attendance', 'sessions', 'callups', 'availability'];
  const rows = await Promise.all(cols.map((c) => listIn<{ eventId?: string }>(teamId, c, 'eventId', eventIds)));
  return new Set(rows.flat().flatMap((r) => (r.eventId ? [r.eventId] : [])));
}

export async function removeSlot(season: Season, slotId: string, fromDate: ISODate) {
  const evs = await seasonEvents(season);
  const withData = await eventsWithData(
    season.teamId,
    evs.filter((e) => e.seriesId === slotId && (e.seriesDate ?? e.date) >= fromDate).map((e) => e.id),
  );
  const r = planSlotRemoval(season, slotId, fromDate, evs, withData);
  await store().commit([
    setOp('seasons', season.teamId, r.season),
    ...r.remove.map((id) => delOp('events', season.teamId, id)),
    ...r.put.map((e) => setOp('events', season.teamId, e)),
  ]);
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
  const season = await store().get<Season>(ev.teamId, 'seasons', ev.seasonId);
  if (!season) throw new Error('Temporada no encontrada');
  const evs = await seasonEvents(season);
  const r = applySeriesEdit(season, ev, changes, scope, evs);
  const before = evs.filter((e) => r.put.some((p) => p.id === e.id));
  await store().commit([setOp('seasons', season.teamId, r.season), ...r.put.map((e) => setOp('events', season.teamId, e))]);
  return {
    count: r.put.length,
    undo: () => store().commit([setOp('seasons', season.teamId, season), ...before.map((e) => setOp('events', season.teamId, e))]),
  };
}

// ---------------------------------------------------------------------------
// Eventos
// ---------------------------------------------------------------------------

export function saveEvent(ev: CalendarEvent, summary?: string) {
  const now = Date.now();
  const history = summary ? [...(ev.history ?? []), { at: now, summary }] : ev.history;
  return put('events', { ...ev, history, updatedAt: now });
}

/** Elimina un evento con todos sus datos asociados. Devuelve una función de deshacer. */
export async function deleteEvent(ev: CalendarEvent): Promise<() => Promise<void>> {
  const t = ev.teamId;
  const by: Cond[] = [['eventId', '==', ev.id]];
  const [att, av, cal, ses] = await Promise.all([
    store().list<Attendance>(t, 'attendance', by),
    store().list<Availability>(t, 'availability', by),
    store().list<Callup>(t, 'callups', by),
    store().list<Session>(t, 'sessions', by),
  ]);
  const ops: Op[] = [
    ev.seriesId ? setOp('events', t, { ...ev, removed: true, updatedAt: Date.now() }) : delOp('events', t, ev.id),
    ...att.map((r) => delOp('attendance', t, docId('attendance', { ...r }))),
    ...av.map((r) => delOp('availability', t, docId('availability', { ...r }))),
    ...cal.map((r) => delOp('callups', t, docId('callups', { ...r }))),
    // Las sesiones se conservan desvinculadas: son trabajo del entrenador.
    ...ses.map((s) => setOp('sessions', t, { ...s, eventId: undefined })),
  ];
  await store().commit(ops);
  return () =>
    store().commit([
      setOp('events', t, ev),
      ...att.map((r) => setOp('attendance', t, r)),
      ...av.map((r) => setOp('availability', t, r)),
      ...cal.map((r) => setOp('callups', t, r)),
      ...ses.map((r) => setOp('sessions', t, r)),
    ]);
}

export function newEvent(teamId: string, seasonId: string, partial: Partial<CalendarEvent>): CalendarEvent {
  const now = Date.now();
  return {
    id: uid(),
    teamId,
    seasonId,
    type: 'training',
    title: t('Entrenamiento'),
    date: partial.date ?? new Date().toISOString().slice(0, 10),
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

// ---------------------------------------------------------------------------
// Cuerpo técnico
// ---------------------------------------------------------------------------

/**
 * Guarda una ficha del cuerpo técnico. Si está vinculada a una cuenta, sus
 * permisos y su función se aplican también a esa cuenta.
 */
export function saveStaff(staff: StaffMember, team: Team) {
  const ops: Op[] = [setOp('staff', team.id, staff)];
  for (const [memberUid, m] of Object.entries(team.members ?? {})) {
    if (m.staffId !== staff.id || memberUid === team.ownerUid) continue;
    ops.push({ kind: 'member', teamId: team.id, uid: memberUid, member: { ...m, name: staff.name, role: staff.role, permissions: staff.permissions } });
  }
  return store().commit(ops);
}

/** Quita el acceso de una cuenta al equipo (no se puede con el propietario). */
export function removeMember(team: Team, memberUid: string) {
  if (memberUid === team.ownerUid) throw new Error(t('El propietario no se puede quitar'));
  return store().commit([{ kind: 'member', teamId: team.id, uid: memberUid, member: null }], { confirm: backend().mode === 'cloud' });
}

// ---------------------------------------------------------------------------
// Jugadores
// ---------------------------------------------------------------------------

export function newPlayer(teamId: string, partial: Partial<Player> = {}): Player {
  const now = Date.now();
  return { id: uid(), teamId, firstName: '', lastName: '', positions: [], active: true, createdAt: now, updatedAt: now, ...partial };
}

/** Elimina definitivamente un jugador y sus registros (asistencia, disponibilidad, convocatorias). */
export async function deletePlayer(p: Player): Promise<() => Promise<void>> {
  const t = p.teamId;
  const by: Cond[] = [['playerId', '==', p.id]];
  const [att, av, cal] = await Promise.all([
    store().list<Attendance>(t, 'attendance', by),
    store().list<Availability>(t, 'availability', by),
    store().list<Callup>(t, 'callups', by),
  ]);
  await store().commit([
    delOp('players', t, p.id),
    ...att.map((r) => delOp('attendance', t, docId('attendance', { ...r }))),
    ...av.map((r) => delOp('availability', t, docId('availability', { ...r }))),
    ...cal.map((r) => delOp('callups', t, docId('callups', { ...r }))),
  ]);
  return () =>
    store().commit([
      setOp('players', t, p),
      ...att.map((r) => setOp('attendance', t, r)),
      ...av.map((r) => setOp('availability', t, r)),
      ...cal.map((r) => setOp('callups', t, r)),
    ]);
}

// ---------------------------------------------------------------------------
// Ejercicios, pizarras y sesiones
// ---------------------------------------------------------------------------

function predefinedOps(teamId: string, existing: Set<string>, now: number): Op[] {
  const ops: Op[] = [];
  for (const p of PREDEFINED) {
    if (existing.has(p.key)) continue;
    const r = buildPredefined(teamId, localizeExercise(p), now);
    ops.push(setOp('exercises', teamId, r.exercise));
    if (r.board) ops.push(setOp('boards', teamId, r.board));
  }
  return ops;
}

/** Añade la biblioteca inicial al equipo (sin duplicar los ya presentes). */
export async function seedPredefinedExercises(teamId: string): Promise<number> {
  const existing = new Set(
    (await store().list<Exercise>(teamId, 'exercises')).flatMap((e) => (e.predefinedKey ? [e.predefinedKey] : [])),
  );
  const ops = predefinedOps(teamId, existing, Date.now());
  await store().commit(ops);
  return ops.filter((o) => o.kind === 'set' && o.col === 'exercises').length;
}

export function newExercise(teamId: string, partial: Partial<Exercise> = {}): Exercise {
  const now = Date.now();
  return { id: uid(), teamId, name: '', categories: [], createdAt: now, updatedAt: now, ...partial };
}

export async function duplicateExercise(ex: Exercise): Promise<Exercise> {
  const now = Date.now();
  const copy: Exercise = {
    ...ex,
    id: uid(),
    name: t('{name} (copia)', { name: ex.name }),
    boardId: undefined,
    favorite: false,
    predefinedKey: undefined,
    createdAt: now,
    updatedAt: now,
  };
  const ops: Op[] = [];
  const b = ex.boardId ? await store().get<BoardDoc>(ex.teamId, 'boards', ex.boardId) : undefined;
  if (b) {
    copy.boardId = uid();
    ops.push(setOp('boards', ex.teamId, { ...structuredClone(b), id: copy.boardId, exerciseId: copy.id, createdAt: now, updatedAt: now }));
  }
  ops.push(setOp('exercises', ex.teamId, copy));
  await store().commit(ops);
  return copy;
}

export async function deleteExercise(ex: Exercise): Promise<() => Promise<void>> {
  const board = ex.boardId ? await store().get<BoardDoc>(ex.teamId, 'boards', ex.boardId) : undefined;
  await store().commit([delOp('exercises', ex.teamId, ex.id), ...(board ? [delOp('boards', ex.teamId, board.id)] : [])]);
  return () => store().commit([setOp('exercises', ex.teamId, ex), ...(board ? [setOp('boards', ex.teamId, board)] : [])]);
}

export function newSession(teamId: string, partial: Partial<Session> = {}): Session {
  const now = Date.now();
  return { id: uid(), teamId, title: t('Sesión de entrenamiento'), blocks: [], status: 'planned', createdAt: now, updatedAt: now, ...partial };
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
  await put('sessions', copy);
  return copy;
}

export const sessionMinutes = (s: Pick<Session, 'blocks'>) => s.blocks.reduce((acc, b) => acc + (Number(b.duration) || 0), 0);

// ---------------------------------------------------------------------------
// Copia de seguridad
// ---------------------------------------------------------------------------

export const BACKUP_FORMAT = 'misterpizarra-backup';
export const BACKUP_VERSION = 1;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: number;
  team: Team;
  data: Partial<Record<Col, Record<string, unknown>[]>>;
}

/** Exporta todos los datos del equipo a los que tiene acceso el usuario. */
export async function exportTeam(team: Team): Promise<Backup> {
  const data: Backup['data'] = {};
  for (const col of TEAM_COLS) {
    try {
      data[col] = await store().list<Record<string, unknown>>(team.id, col);
    } catch {
      // sin permiso de lectura para esa colección: se omite
    }
  }
  const { ownerUid: _o, memberUids: _u, members: _m, ...info } = team;
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: Date.now(), team: info as Team, data };
}

export function parseBackup(text: string): Backup {
  const b = JSON.parse(text) as Backup;
  if (b?.format !== BACKUP_FORMAT || !b.team?.id || typeof b.data !== 'object') throw new Error(t('El archivo no es una copia de seguridad de Mister Pizarra'));
  if (b.version > BACKUP_VERSION) throw new Error(t('La copia es de una versión más reciente de la app'));
  return b;
}

/**
 * Restaura una copia como un equipo nuevo (no sobrescribe nada). El usuario
 * actual queda como propietario.
 */
export async function importBackup(b: Backup): Promise<string> {
  const now = Date.now();
  const me = currentUid();
  const user = backend().auth.current();
  const teamId = uid();
  const staff = (b.data.staff ?? []) as unknown as StaffMember[];
  const head = staff.find((s) => s.isHeadCoach);
  const team: Team = {
    ...b.team,
    id: teamId,
    ownerUid: me,
    memberUids: [me],
    members: {
      [me]: {
        name: user?.name ?? head?.name ?? t('Entrenador'),
        role: t('Entrenador principal'),
        email: user?.email,
        permissions: permissionsFor(t('Entrenador principal')),
        staffId: head?.id,
        joinedAt: now,
      },
    },
    updatedAt: now,
  };
  const ops: Op[] = [{ kind: 'setTeam', team, create: true }];
  for (const col of TEAM_COLS) for (const row of b.data[col] ?? []) ops.push(setOp(col, teamId, { ...row, teamId }));
  await store().commit(ops);
  const seasons = (b.data.seasons ?? []) as unknown as Season[];
  const current = seasons.filter((s) => !s.archived).sort((a, c) => c.startDate.localeCompare(a.startDate))[0];
  setPref(ACTIVE_TEAM, teamId);
  if (current) setPref(activeSeasonKey(teamId), current.id);
  return teamId;
}
