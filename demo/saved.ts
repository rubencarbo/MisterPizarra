/**
 * Jugadas, ejercicios y formaciones guardados en la demostración.
 *
 * Dentro de Claude se guardan en el espacio privado de cada persona (la
 * capacidad «db» del artefacto, en `data/users/<id>/…`: nadie más los ve).
 * Fuera de Claude, en el propio navegador (localStorage). Si no se puede
 * ninguna de las dos, se quedan mientras la página esté abierta.
 */
import { useEffect, useState } from 'react';
import type { BoardDoc } from '../src/board/model';

export type SavedKind = 'tac' | 'ex' | 'form';

export interface SavedDetails {
  /** Táctica: idea; ejercicio: objetivo. */
  idea?: string;
  /** Táctica: claves (una por línea); ejercicio: cómo se juega. */
  text?: string;
  duration?: number;
  players?: string;
  space?: string;
  material?: string;
}

export interface SavedPlay {
  id: string;
  kind: SavedKind;
  name: string;
  doc: BoardDoc;
  details: SavedDetails;
  savedAt: number;
}

/** Dónde quedan: en la cuenta de Claude, en este navegador o solo en esta visita. */
export type SavedWhere = 'claude' | 'browser' | 'memory';

interface Backend {
  where: SavedWhere;
  put(p: SavedPlay): Promise<void>;
  remove(id: string): Promise<void>;
  /** Escucha la lista; devuelve cómo dejar de escuchar. */
  listen(fn: (list: SavedPlay[]) => void, fail: () => void): () => void;
}

const LS_KEY = 'mp.demo.saved';

function valid(x: unknown): x is SavedPlay {
  const p = x as SavedPlay;
  return !!p && typeof p.id === 'string' && typeof p.name === 'string' && !!p.doc && Array.isArray(p.doc.objects) && Array.isArray(p.doc.frames) && ['tac', 'ex', 'form'].includes(p.kind);
}

const sortList = (l: SavedPlay[]) => [...l].sort((a, b) => b.savedAt - a.savedAt);

function storage(): Storage | null {
  try {
    const s = globalThis.localStorage;
    const k = LS_KEY + '.probe';
    s.setItem(k, '1');
    s.removeItem(k);
    return s;
  } catch {
    return null;
  }
}

/** En el navegador (o, si no se puede, en memoria). */
function localBackend(): Backend {
  const ls = storage();
  let mem: SavedPlay[] = [];
  const subs = new Set<(l: SavedPlay[]) => void>();
  const read = (): SavedPlay[] => {
    if (!ls) return mem;
    try {
      const raw = JSON.parse(ls.getItem(LS_KEY) ?? '[]') as unknown[];
      return Array.isArray(raw) ? raw.filter(valid) : [];
    } catch {
      return [];
    }
  };
  const write = (l: SavedPlay[]) => {
    if (ls) ls.setItem(LS_KEY, JSON.stringify(l));
    else mem = l;
    for (const s of subs) s(sortList(l));
  };
  return {
    where: ls ? 'browser' : 'memory',
    async put(p) {
      write([...read().filter((x) => x.id !== p.id), p]);
    },
    async remove(id) {
      write(read().filter((x) => x.id !== id));
    },
    listen(fn) {
      subs.add(fn);
      fn(sortList(read()));
      return () => subs.delete(fn);
    },
  };
}

// --- Claude: capacidad «db», en el espacio privado de cada persona ----------

type Snap = { id: string; exists: boolean; data(): Record<string, unknown> | undefined };
type DocRef = { set(d: Record<string, unknown>): Promise<void>; delete(): Promise<void> };
type Coll = { doc(id: string): DocRef; onSnapshot(next: (s: { docs: Snap[]; metadata: { fromCache: boolean } }) => void, err?: (e: unknown) => void): () => void };
type Db = { collection(path: string): Coll };
type User = { id(): Promise<string | null> };
type ClaudeApi = { use?: (name: string) => Promise<unknown> };

async function claudeBackend(api: ClaudeApi): Promise<Backend | null> {
  try {
    const [db, user] = (await Promise.all([api.use!('db'), api.use!('user')])) as [Db | null, User | null];
    const id = db && user ? await user.id() : null;
    if (!db || !id) return null;
    const coll = db.collection(`data/users/${id}`);
    return {
      where: 'claude',
      async put(p) {
        // Se guarda como texto: el documento de la pizarra va tal cual.
        await coll.doc(p.id).set({ kind: p.kind, name: p.name, savedAt: p.savedAt, details: { ...p.details }, doc: JSON.stringify(p.doc) });
      },
      async remove(id) {
        await coll.doc(id).delete();
      },
      listen(fn, fail) {
        return coll.onSnapshot(
          (snap) => {
            const list: SavedPlay[] = [];
            for (const d of snap.docs) {
              const x = d.data();
              if (!x) continue;
              try {
                const p = { id: d.id, kind: x.kind, name: x.name, savedAt: x.savedAt, details: { ...(x.details as SavedDetails) }, doc: JSON.parse(String(x.doc)) };
                if (valid(p)) list.push(p);
              } catch {
                /* un documento roto no impide ver los demás */
              }
            }
            fn(sortList(list));
          },
          () => fail(),
        );
      },
    };
  } catch {
    return null;
  }
}

let backend: Promise<Backend> | null = null;
function getBackend(): Promise<Backend> {
  if (!backend) {
    const api = (globalThis as { claude?: ClaudeApi }).claude;
    // Si Claude no contesta en unos segundos, se guarda en el navegador.
    const late = new Promise<null>((r) => setTimeout(() => r(null), 8000));
    backend = api?.use ? Promise.race([claudeBackend(api), late]).then((b) => b ?? localBackend()) : Promise.resolve(localBackend());
  }
  return backend;
}

export async function savePlay(p: SavedPlay): Promise<SavedWhere> {
  const b = await getBackend();
  await b.put(p);
  return b.where;
}

export async function deletePlay(id: string): Promise<void> {
  await (await getBackend()).remove(id);
}

/** Lo guardado, al día (null mientras se carga). */
export function useSaved(): { list: SavedPlay[] | null; where: SavedWhere | null; slow: boolean } {
  const [list, setList] = useState<SavedPlay[] | null>(null);
  const [where, setWhere] = useState<SavedWhere | null>(null);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    let stop: (() => void) | undefined;
    let alive = true;
    const timer = window.setTimeout(() => setSlow(true), 10000);
    void getBackend().then((b) => {
      if (!alive) return;
      setWhere(b.where);
      stop = b.listen(
        (l) => {
          window.clearTimeout(timer);
          setSlow(false);
          setList(l);
        },
        () => {
          window.clearTimeout(timer);
          setList((l) => l ?? []);
        },
      );
    });
    return () => {
      alive = false;
      window.clearTimeout(timer);
      stop?.();
    };
  }, []);
  return { list, where, slow };
}
