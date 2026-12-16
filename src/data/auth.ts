import { useEffect, useState } from 'react';
import { backend } from './backend';
import type { StoreUser } from './store';

/** Usuario con sesión: undefined mientras se comprueba, null si no hay sesión. */
export function useUser(): StoreUser | null | undefined {
  const [user, setUser] = useState<StoreUser | null | undefined>(() => backend().auth.current() ?? undefined);
  useEffect(() => backend().auth.onUser(setUser), []);
  return user;
}
