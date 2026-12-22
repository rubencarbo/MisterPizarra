import type { Team, TeamMember } from '../domain/types';

/**
 * Contrato de almacenamiento de la app.
 *
 * Hay dos implementaciones con el mismo comportamiento:
 * - `cloud` (Firebase): Firestore con caché persistente sin conexión y reglas
 *   de seguridad por equipo. Es el backend de producción.
 * - `local` (IndexedDB): sin cuenta ni servidor, para usar la app en un solo
 *   dispositivo, para desarrollo y para las pruebas.
 *
 * Los datos de un equipo viven en colecciones propias del equipo
 * (`teams/{teamId}/{col}/{id}` en Firestore). Las consultas son siempre de
 * igualdad sobre un campo, así que no hacen falta índices compuestos.
 */

export const TEAM_COLS = [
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
  'plans',
  'crests',
] as const;

export type Col = (typeof TEAM_COLS)[number];

export type CondOp = '==' | 'in' | 'array-contains';
export type Cond = [field: string, op: CondOp, value: unknown];

export type Op =
  | { kind: 'set'; col: Col; teamId: string; data: object }
  | { kind: 'delete'; col: Col; teamId: string; id: string }
  /**
   * Datos del equipo. Al crear se escribe el documento completo; después solo
   * se fusionan los datos descriptivos, nunca la lista de miembros (para no
   * pisar a alguien que acaba de unirse desde otro dispositivo).
   */
  | { kind: 'setTeam'; team: Team; create?: boolean }
  /** Alta, cambio de permisos o baja (member = null) de una cuenta del equipo. */
  | { kind: 'member'; teamId: string; uid: string; member: TeamMember | null }
  | { kind: 'deleteTeam'; id: string };

export type Unsub = () => void;

export interface StoreUser {
  uid: string;
  name: string;
  email?: string;
}

export interface DataStore {
  readonly mode: 'local' | 'cloud';
  /** Equipos a los que tiene acceso el usuario actual. */
  watchTeams(cb: (teams: Team[]) => void, onError?: (e: unknown) => void): Unsub;
  watch<T>(teamId: string, col: Col, conds: Cond[], cb: (rows: T[]) => void, onError?: (e: unknown) => void): Unsub;
  watchDoc<T>(teamId: string, col: Col, id: string, cb: (row: T | undefined) => void, onError?: (e: unknown) => void): Unsub;
  get<T>(teamId: string, col: Col, id: string): Promise<T | undefined>;
  list<T>(teamId: string, col: Col, conds?: Cond[]): Promise<T[]>;
  /**
   * Aplica varias escrituras de forma atómica. En la nube la promesa se
   * resuelve en cuanto el cambio está en la caché local (los listeners ya lo
   * ven); la confirmación del servidor llega después, también sin conexión.
   * Con `confirm` se espera a que el servidor la acepte.
   */
  commit(ops: Op[], opts?: { confirm?: boolean }): Promise<void>;
}

/**
 * Identificador del documento. Las filas por evento y jugador (asistencia,
 * disponibilidad, convocatoria) usan una clave compuesta para que nunca haya
 * duplicados; la configuración es un único documento por equipo.
 */
export function docId(col: Col, row: Record<string, unknown>): string {
  if (col === 'attendance' || col === 'availability' || col === 'callups') return `${row.eventId}_${row.playerId}`;
  if (col === 'settings') return 'main';
  const id = row.id;
  if (typeof id !== 'string' || !id) throw new Error(`Documento sin id en ${col}`);
  return id;
}

export function matches(row: Record<string, unknown>, conds: Cond[]): boolean {
  return conds.every(([field, op, value]) => {
    const v = row[field];
    if (op === '==') return v === value;
    if (op === 'in') return Array.isArray(value) && value.includes(v);
    return Array.isArray(v) && v.includes(value);
  });
}

/** Firestore no admite `undefined`: se eliminan las claves vacías en profundidad. */
export function clean<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => clean(v)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) if (v !== undefined) out[k] = clean(v);
    return out as T;
  }
  return value;
}

/** Firestore limita un lote a 500 escrituras. */
export function chunk<T>(items: T[], size = 450): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Campos del equipo que solo cambian con la operación `member`. */
export const MEMBERSHIP_FIELDS = ['ownerUid', 'memberUids', 'members'] as const;

export function teamInfo(team: Team): Partial<Team> {
  const out: Record<string, unknown> = { ...team };
  for (const f of MEMBERSHIP_FIELDS) delete out[f];
  return out as Partial<Team>;
}

export const setOp = (col: Col, teamId: string, data: object): Op => ({ kind: 'set', col, teamId, data });
export const delOp = (col: Col, teamId: string, id: string): Op => ({ kind: 'delete', col, teamId, id });
