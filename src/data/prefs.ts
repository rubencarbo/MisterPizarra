import { useSyncExternalStore } from 'react';

/**
 * Preferencias de este dispositivo (equipo y temporada activos, borradores):
 * no se sincronizan, cada dispositivo recuerda lo suyo.
 */
const PREFIX = 'mp:';
const listeners = new Set<() => void>();

export function getPref<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? undefined : (JSON.parse(raw) as T);
  } catch {
    return undefined;
  }
}

export function setPref(key: string, value: unknown) {
  try {
    if (value === undefined) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // almacenamiento lleno o bloqueado: la preferencia no es crítica
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => e.key?.startsWith(PREFIX) && l();
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener('storage', onStorage);
  };
}

export function usePref<T>(key: string): T | undefined {
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(PREFIX + key));
  if (raw == null) return undefined;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

export const ACTIVE_TEAM = 'activeTeamId';
export const activeSeasonKey = (teamId: string) => `activeSeason:${teamId}`;
