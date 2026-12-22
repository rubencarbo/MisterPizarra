import { initializeApp } from 'firebase/app';
import {
  arrayRemove,
  arrayUnion,
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  deleteField,
  doc,
  FieldPath,
  getDoc,
  getDocs,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  setDoc,
  where,
  writeBatch,
  type Firestore,
  type FirestoreError,
  type WriteBatch,
} from 'firebase/firestore';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';
import type { Invite, LibraryCrest, Team } from '../domain/types';
import { crestKeywords, matchesQuery, searchToken, sortByQuery } from '../domain/crests';
import { chunk, clean, docId, teamInfo, type Col, type Cond, type DataStore, type Op, type StoreUser } from './store';
import { reportWriteError, type AuthApi, type Backend, type CrestLibraryApi, type FirebaseEnv, type InviteApi } from './backend';
import { t } from '../i18n';

const toUser = (u: User | null): StoreUser | null =>
  u ? { uid: u.uid, name: u.displayName || u.email?.split('@')[0] || t('Entrenador'), email: u.email ?? undefined } : null;

/**
 * Firestore como backend. Estructura:
 *
 *   teams/{teamId}                 datos del equipo + miembros y permisos
 *   teams/{teamId}/{col}/{docId}   temporadas, eventos, jugadores, ejercicios…
 *   invites/{code}                 invitaciones al cuerpo técnico
 *   crestLibrary/{id}              escudos compartidos por todos (miniatura)
 *   crestLibrary/{id}/files/full   imagen grande del escudo
 *
 * La caché persistente permite trabajar sin conexión (en el campo, en el
 * vestuario): las escrituras se aplican al momento en local y se envían al
 * servidor cuando vuelve la red.
 */
/**
 * Escucha que se rehace si el servidor la rechaza por permisos. Ocurre justo
 * después de crear un equipo o de unirse a él: la caché local ya muestra el
 * equipo (escritura pendiente) y la app empieza a leer sus colecciones antes
 * de que el servidor haya confirmado la escritura de la que dependen las
 * reglas. Firestore cancela una escucha rechazada, así que se vuelve a abrir
 * con espera creciente; solo si sigue fallando se avisa con `onError`.
 */
const RETRY_DELAYS = [300, 800, 2000, 5000];

function resilient<T>(
  listen: (next: (v: T) => void, fail: (e: FirestoreError) => void) => () => void,
  cb: (v: T) => void,
  onError?: (e: unknown) => void,
): () => void {
  let stop: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let attempt = 0;
  let closed = false;
  const open = () => {
    stop = listen(
      (v) => {
        attempt = 0;
        cb(v);
      },
      (e) => {
        stop = null;
        if (closed) return;
        if (e.code === 'permission-denied' && attempt < RETRY_DELAYS.length) {
          timer = setTimeout(open, RETRY_DELAYS[attempt++]);
        } else onError?.(e);
      },
    );
  };
  open();
  return () => {
    closed = true;
    clearTimeout(timer);
    stop?.();
  };
}

export class CloudStore implements DataStore {
  readonly mode = 'cloud' as const;

  constructor(
    private fs: Firestore,
    private auth: Auth,
  ) {}

  private coll(teamId: string, col: Col) {
    return collection(this.fs, 'teams', teamId, col);
  }

  private q(teamId: string, col: Col, conds: Cond[]) {
    return query(this.coll(teamId, col), ...conds.map(([f, op, v]) => where(f, op, v)));
  }

  watchTeams(cb: (teams: Team[]) => void, onError?: (e: unknown) => void) {
    const uid = this.auth.currentUser?.uid;
    if (!uid) {
      cb([]);
      return () => {};
    }
    return onSnapshot(
      query(collection(this.fs, 'teams'), where('memberUids', 'array-contains', uid)),
      (s) => cb(s.docs.map((d) => d.data() as Team)),
      onError,
    );
  }

  watch<T>(teamId: string, col: Col, conds: Cond[], cb: (rows: T[]) => void, onError?: (e: unknown) => void) {
    return resilient((next, fail) => onSnapshot(this.q(teamId, col, conds), (s) => next(s.docs.map((d) => d.data() as T)), fail), cb, onError);
  }

  watchDoc<T>(teamId: string, col: Col, id: string, cb: (row: T | undefined) => void, onError?: (e: unknown) => void) {
    return resilient(
      (next, fail) => onSnapshot(doc(this.coll(teamId, col), id), (s) => next(s.exists() ? (s.data() as T) : undefined), fail),
      cb,
      onError,
    );
  }

  async get<T>(teamId: string, col: Col, id: string): Promise<T | undefined> {
    const s = await getDoc(doc(this.coll(teamId, col), id));
    return s.exists() ? (s.data() as T) : undefined;
  }

  async list<T>(teamId: string, col: Col, conds: Cond[] = []): Promise<T[]> {
    const s = await getDocs(this.q(teamId, col, conds));
    return s.docs.map((d) => d.data() as T);
  }

  private apply(b: WriteBatch, op: Op) {
    switch (op.kind) {
      case 'set': {
        const data = clean(op.data) as Record<string, unknown>;
        b.set(doc(this.coll(op.teamId, op.col), docId(op.col, data)), data);
        break;
      }
      case 'delete':
        b.delete(doc(this.coll(op.teamId, op.col), op.id));
        break;
      case 'setTeam': {
        const ref = doc(this.fs, 'teams', op.team.id);
        if (op.create) b.set(ref, clean(op.team));
        else b.set(ref, clean(teamInfo(op.team)), { merge: true });
        break;
      }
      case 'member': {
        const ref = doc(this.fs, 'teams', op.teamId);
        if (op.member)
          b.update(ref, new FieldPath('members', op.uid), clean(op.member), 'memberUids', arrayUnion(op.uid));
        else b.update(ref, new FieldPath('members', op.uid), deleteField(), 'memberUids', arrayRemove(op.uid));
        break;
      }
      case 'deleteTeam':
        b.delete(doc(this.fs, 'teams', op.id));
        break;
    }
  }

  async commit(ops: Op[], opts?: { confirm?: boolean }) {
    // El borrado del equipo va siempre en el último lote: las reglas de las
    // subcolecciones consultan el documento del equipo.
    const last = ops.filter((o) => o.kind === 'deleteTeam');
    const parts: Op[][] = chunk(ops.filter((o) => o.kind !== 'deleteTeam'));
    if (last.length) parts.push(last);
    // Firestore aplica los lotes en el orden en que se envían.
    const pending = parts.map((part) => {
      const b = writeBatch(this.fs);
      for (const op of part) this.apply(b, op);
      return b.commit();
    });
    const all = Promise.all(pending).then(() => undefined);
    if (opts?.confirm) return all;
    all.catch(reportWriteError);
  }
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function inviteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}
const INVITE_DAYS = 7;

export async function createFirebaseBackend(env: FirebaseEnv): Promise<Backend> {
  const app = initializeApp({
    apiKey: env.apiKey,
    authDomain: env.authDomain,
    projectId: env.projectId,
    appId: env.appId,
    messagingSenderId: env.messagingSenderId,
  });
  const fs = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true,
  });
  const auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  auth.languageCode = 'es';
  if (env.emulator) {
    const host = location.hostname || '127.0.0.1';
    connectFirestoreEmulator(fs, host, 8080);
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  }
  await auth.authStateReady();

  const api: AuthApi = {
    current: () => toUser(auth.currentUser),
    onUser: (cb) => onAuthStateChanged(auth, (u) => cb(toUser(u))),
    async signInGoogle() {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        await signInWithPopup(auth, provider);
      } catch (e) {
        // En algunos móviles y navegadores integrados no se permiten ventanas emergentes.
        const code = (e as { code?: string }).code;
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
          await signInWithRedirect(auth, provider);
        } else throw e;
      }
    },
    async signInEmail(email, password) {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    },
    async signUpEmail(name, email, password) {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
        await cred.user.reload();
      }
    },
    async resetPassword(email) {
      await sendPasswordResetEmail(auth, email.trim());
    },
    async signOut() {
      await signOut(auth);
    },
  };

  const invites: InviteApi = {
    async create(team, role, permissions, staffId) {
      const now = Date.now();
      const invite: Invite = {
        code: inviteCode(),
        teamId: team.id,
        teamName: team.name,
        role,
        permissions,
        staffId,
        createdBy: auth.currentUser!.uid,
        createdAt: now,
        expiresAt: now + INVITE_DAYS * 86_400_000,
      };
      await setDoc(doc(fs, 'invites', invite.code), clean(invite));
      return invite;
    },
    async get(code) {
      const s = await getDoc(doc(fs, 'invites', code.trim().toUpperCase()));
      return s.exists() ? (s.data() as Invite) : undefined;
    },
    async listForTeam(teamId) {
      const s = await getDocs(query(collection(fs, 'invites'), where('teamId', '==', teamId)));
      return s.docs.map((d) => d.data() as Invite);
    },
    async revoke(code) {
      await deleteDoc(doc(fs, 'invites', code));
    },
    async join(invite, member) {
      const uid = auth.currentUser!.uid;
      const b = writeBatch(fs);
      b.update(
        doc(fs, 'teams', invite.teamId),
        new FieldPath('members', uid),
        clean({ ...member, role: invite.role, permissions: invite.permissions, staffId: invite.staffId, joinedAt: Date.now() }),
        'memberUids',
        arrayUnion(uid),
        'joinInvite',
        invite.code,
      );
      await b.commit();
    },
    async leave(teamId) {
      const uid = auth.currentUser!.uid;
      const b = writeBatch(fs);
      b.update(doc(fs, 'teams', teamId), new FieldPath('members', uid), deleteField(), 'memberUids', arrayRemove(uid));
      await b.commit();
    },
  };

  const crestLibrary: CrestLibraryApi = {
    async search(text) {
      const lib = collection(fs, 'crestLibrary');
      const token = searchToken(text);
      const s = await getDocs(token ? query(lib, where('keywords', 'array-contains', token), limit(60)) : query(lib, orderBy('createdAt', 'desc'), limit(24)));
      const rows = s.docs.map((d) => d.data() as LibraryCrest).filter((c) => matchesQuery(c.name, text));
      return token ? sortByQuery(rows, text) : rows;
    },
    async image(id) {
      const s = await getDoc(doc(fs, 'crestLibrary', id, 'files', 'full'));
      return s.exists() ? (s.data().image as string) : undefined;
    },
    async add({ id, name, image, thumb }) {
      const ref = doc(fs, 'crestLibrary', id);
      try {
        if ((await getDoc(ref)).exists()) return;
      } catch {
        // Sin conexión y sin caché: se intenta crear igualmente.
      }
      const row: LibraryCrest = { id, name: name.trim().slice(0, 80), keywords: crestKeywords(name), thumb, createdBy: auth.currentUser!.uid, createdAt: Date.now() };
      const b = writeBatch(fs);
      b.set(ref, row);
      b.set(doc(ref, 'files', 'full'), { image });
      // Si otro entrenador lo subió a la vez, las reglas rechazan este lote: no pasa nada.
      b.commit().catch((e) => console.warn('Biblioteca de escudos', e));
    },
  };

  return {
    mode: 'cloud',
    store: new CloudStore(fs, auth),
    auth: api,
    invites,
    crestLibrary,
    projectId: env.projectId,
    emulator: env.emulator,
  };
}
