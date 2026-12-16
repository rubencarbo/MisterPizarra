import { useEffect, useRef, useState } from 'react';
import type { Col, Cond, Unsub } from './store';
import { store } from './backend';

/**
 * Suscripción reactiva genérica. `key` identifica la consulta: si cambia se
 * vuelve a suscribir; con `null` no hay consulta. Si el servidor deniega la
 * lectura (permisos) se devuelve `fallback`.
 */
export function useSubscription<T>(
  key: string | null,
  subscribe: (cb: (v: T) => void, onError: (e: unknown) => void) => Unsub,
  fallback?: T,
): T | undefined {
  const [state, setState] = useState<{ key: string | null; value: T | undefined }>({ key, value: undefined });
  const sub = useRef(subscribe);
  sub.current = subscribe;
  const fb = useRef(fallback);
  fb.current = fallback;

  useEffect(() => {
    if (key == null) return;
    let alive = true;
    const unsub = sub.current(
      (value) => alive && setState({ key, value }),
      (e) => {
        console.warn('Lectura denegada o fallida', key, e);
        if (alive) setState({ key, value: fb.current });
      },
    );
    return () => {
      alive = false;
      unsub();
    };
  }, [key]);

  return state.key === key ? state.value : undefined;
}

/** Filas de una colección del equipo (undefined mientras carga). */
export function useCol<T>(teamId: string | undefined, col: Col, conds: Cond[] = []): T[] | undefined {
  const key = teamId ? `${teamId}/${col}?${JSON.stringify(conds)}` : null;
  return useSubscription<T[]>(key, (cb, err) => store().watch<T>(teamId!, col, conds, cb, err), []);
}

/** Un documento: undefined mientras carga, null si no existe. */
export function useDocument<T>(teamId: string | undefined, col: Col, id: string | undefined): T | null | undefined {
  const key = teamId && id ? `${teamId}/${col}/${id}` : null;
  return useSubscription<T | null>(key, (cb, err) => store().watchDoc<T>(teamId!, col, id!, (v) => cb(v ?? null), err), null);
}
