import type { Invite, LibraryCrest, StaffPermissions, Team, TeamMember } from '../domain/types';
import type { DataStore, StoreUser, Unsub } from './store';
import { LOCAL_USER, LocalStore } from './local';

/** Sesión del usuario. En modo local siempre hay un único usuario. */
export interface AuthApi {
  current(): StoreUser | null;
  onUser(cb: (u: StoreUser | null) => void): Unsub;
  signInGoogle(): Promise<void>;
  signInEmail(email: string, password: string): Promise<void>;
  signUpEmail(name: string, email: string, password: string): Promise<void>;
  resetPassword(email: string): Promise<void>;
  signOut(): Promise<void>;
}

/** Invitaciones al cuerpo técnico (solo con Firebase). */
export interface InviteApi {
  create(team: Team, role: string, permissions: StaffPermissions, staffId?: string): Promise<Invite>;
  get(code: string): Promise<Invite | undefined>;
  listForTeam(teamId: string): Promise<Invite[]>;
  revoke(code: string): Promise<void>;
  /** Se une al equipo de la invitación con la cuenta actual. */
  join(invite: Invite, member: Pick<TeamMember, 'name' | 'email'>): Promise<void>;
  leave(teamId: string): Promise<void>;
}

/**
 * Biblioteca de escudos compartida por todos los entrenadores (solo con
 * Firebase). Lo que sube uno queda disponible para los demás.
 */
export interface CrestLibraryApi {
  /** Escudos cuyo nombre encaja con la búsqueda; sin búsqueda, los últimos subidos. */
  search(query: string): Promise<LibraryCrest[]>;
  /** Imagen grande de un escudo. */
  image(id: string): Promise<string | undefined>;
  /**
   * Añade un escudo (`id` = huella de la imagen). Si ya estaba, no lo toca.
   * No espera al servidor: sin conexión se envía al volver la red.
   */
  add(crest: { id: string; name: string; image: string; thumb: string }): Promise<void>;
}

export interface Backend {
  mode: 'local' | 'cloud';
  store: DataStore;
  auth: AuthApi;
  invites?: InviteApi;
  crestLibrary?: CrestLibraryApi;
  /** Nombre del proyecto de Firebase, para mostrarlo en Ajustes. */
  projectId?: string;
  emulator?: boolean;
}

let current: Backend | null = null;
let writeErrorHandler: (e: unknown) => void = (e) => console.error(e);

export function backend(): Backend {
  if (!current) throw new Error('Backend sin inicializar');
  return current;
}

export function setBackend(b: Backend) {
  current = b;
}

export const store = () => backend().store;
export const currentUid = () => backend().auth.current()?.uid ?? LOCAL_USER.uid;

/** Errores de escritura que llegan después (p. ej. permiso denegado por el servidor). */
export function onWriteError(fn: (e: unknown) => void): () => void {
  const prev = writeErrorHandler;
  writeErrorHandler = fn;
  return () => {
    writeErrorHandler = prev;
  };
}
export const reportWriteError = (e: unknown) => writeErrorHandler(e);

export function localBackend(store: DataStore = new LocalStore()): Backend {
  const auth: AuthApi = {
    current: () => LOCAL_USER,
    onUser: (cb) => {
      cb(LOCAL_USER);
      return () => {};
    },
    signInGoogle: async () => {},
    signInEmail: async () => {},
    signUpEmail: async () => {},
    resetPassword: async () => {},
    signOut: async () => {},
  };
  return { mode: 'local', store, auth };
}

export interface FirebaseEnv {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  messagingSenderId?: string;
  emulator: boolean;
}

/** Configuración del proyecto de Firebase (variables `VITE_FIREBASE_*`). */
export function firebaseEnv(): FirebaseEnv | null {
  const env = import.meta.env;
  const projectId = env.VITE_FIREBASE_PROJECT_ID;
  const emulator = env.VITE_FIREBASE_EMULATOR === '1' || env.VITE_FIREBASE_EMULATOR === 'true';
  if (!projectId || (!env.VITE_FIREBASE_API_KEY && !emulator)) return null;
  return {
    apiKey: env.VITE_FIREBASE_API_KEY || 'demo-key',
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
    projectId,
    appId: env.VITE_FIREBASE_APP_ID || 'demo-app',
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || undefined,
    emulator,
  };
}

/**
 * Elige el backend al arrancar: Firebase si está configurado; si no, el modo
 * local. Firebase se descarga bajo demanda para no penalizar el modo local.
 */
export async function initBackend(): Promise<Backend> {
  const env = firebaseEnv();
  if (env) {
    const { createFirebaseBackend } = await import('./firebase');
    current = await createFirebaseBackend(env);
  } else current = localBackend();
  return current;
}
