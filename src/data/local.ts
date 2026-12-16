import Dexie, { liveQuery, type Table } from 'dexie';
import type { Team } from '../domain/types';
import { clean, docId, matches, teamInfo, type Col, type Cond, type DataStore, type Op, type StoreUser } from './store';

interface DocRow {
  key: string;
  teamId: string;
  col: Col;
  data: Record<string, unknown>;
}

class LocalDB extends Dexie {
  teams!: Table<Team, string>;
  docs!: Table<DocRow, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({ teams: 'id', docs: 'key, teamId, [teamId+col]' });
  }
}

const keyOf = (teamId: string, col: Col, id: string) => `${teamId}/${col}/${id}`;

/** Usuario del modo local: el propio dispositivo. */
export const LOCAL_USER: StoreUser = { uid: 'local', name: 'Entrenador' };

/**
 * Almacenamiento en el dispositivo (IndexedDB) con la misma semántica que
 * Firestore: lecturas reactivas y escrituras atómicas por lote.
 */
export class LocalStore implements DataStore {
  readonly mode = 'local' as const;
  private db: LocalDB;

  constructor(name = 'misterpizarra-local') {
    this.db = new LocalDB(name);
  }

  watchTeams(cb: (teams: Team[]) => void, onError?: (e: unknown) => void) {
    const sub = liveQuery(() => this.db.teams.toArray()).subscribe({ next: cb, error: onError });
    return () => sub.unsubscribe();
  }

  watch<T>(teamId: string, col: Col, conds: Cond[], cb: (rows: T[]) => void, onError?: (e: unknown) => void) {
    const sub = liveQuery(() => this.list<T>(teamId, col, conds)).subscribe({ next: cb, error: onError });
    return () => sub.unsubscribe();
  }

  watchDoc<T>(teamId: string, col: Col, id: string, cb: (row: T | undefined) => void, onError?: (e: unknown) => void) {
    const sub = liveQuery(() => this.get<T>(teamId, col, id)).subscribe({ next: cb, error: onError });
    return () => sub.unsubscribe();
  }

  async get<T>(teamId: string, col: Col, id: string): Promise<T | undefined> {
    const row = await this.db.docs.get(keyOf(teamId, col, id));
    return row ? structuredClone(row.data as T) : undefined;
  }

  async list<T>(teamId: string, col: Col, conds: Cond[] = []): Promise<T[]> {
    const rows = await this.db.docs.where('[teamId+col]').equals([teamId, col]).toArray();
    return rows.filter((r) => matches(r.data, conds)).map((r) => structuredClone(r.data as T));
  }

  async commit(ops: Op[]) {
    await this.db.transaction('rw', this.db.teams, this.db.docs, async () => {
      for (const op of ops) {
        if (op.kind === 'setTeam') {
          const prev = op.create ? undefined : await this.db.teams.get(op.team.id);
          await this.db.teams.put(clean(prev ? { ...prev, ...teamInfo(op.team) } : op.team));
        } else if (op.kind === 'member') {
          const t = await this.db.teams.get(op.teamId);
          if (!t) continue;
          const members = { ...(t.members ?? {}) };
          let uids = (t.memberUids ?? []).filter((u) => u !== op.uid);
          if (op.member) {
            members[op.uid] = op.member;
            uids = [...uids, op.uid];
          } else delete members[op.uid];
          await this.db.teams.put(clean({ ...t, members, memberUids: uids }));
        } else if (op.kind === 'deleteTeam') {
          await this.db.teams.delete(op.id);
          await this.db.docs.where('teamId').equals(op.id).delete();
        } else if (op.kind === 'set') {
          const data = clean(op.data) as Record<string, unknown>;
          await this.db.docs.put({ key: keyOf(op.teamId, op.col, docId(op.col, data)), teamId: op.teamId, col: op.col, data });
        } else await this.db.docs.delete(keyOf(op.teamId, op.col, op.id));
      }
    });
  }

  /** Solo para pruebas. */
  async destroy() {
    await this.db.delete();
  }
}
