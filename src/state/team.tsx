import { createContext, useContext, type ReactNode } from 'react';
import type { Season, StaffPermissions, Team, TeamSettings } from '../domain/types';
import { defaultSettings, permissionsFor } from '../domain/defaults';
import { useCol, useDocument, useSubscription } from '../data/hooks';
import { store } from '../data/backend';
import { ACTIVE_TEAM, activeSeasonKey, usePref } from '../data/prefs';
import type { StoreUser } from '../data/store';
import { t } from '../i18n';

export interface Me {
  uid: string;
  name: string;
  role: string;
  isOwner: boolean;
  permissions: StaffPermissions;
  staffId?: string;
}

export interface TeamContext {
  team: Team;
  season: Season;
  seasons: Season[];
  settings: TeamSettings;
  teams: Team[];
  me: Me;
  /** ¿Puede el usuario actual hacer esto en el equipo? */
  can: (perm: keyof StaffPermissions) => boolean;
}

const Ctx = createContext<TeamContext | null>(null);

export function meIn(team: Team, user: StoreUser): Me {
  const m = team.members?.[user.uid];
  // Sin control de acceso (modo local) o propietario: todos los permisos.
  const isOwner = !team.ownerUid || team.ownerUid === user.uid;
  return {
    uid: user.uid,
    name: m?.name ?? user.name,
    role: m?.role ?? t('Entrenador principal'),
    isOwner,
    permissions: isOwner ? permissionsFor(t('Entrenador principal')) : (m?.permissions ?? permissionsFor(t('Colaborador / observador'))),
    staffId: m?.staffId,
  };
}

export type TeamLoad =
  | undefined
  | { state: 'empty' }
  | { state: 'no-season'; team: Team; teams: Team[]; me: Me }
  | { state: 'ready'; ctx: TeamContext };

/** Carga el equipo activo, su temporada y su configuración (reactivo). */
export function useLoadTeam(user: StoreUser): TeamLoad {
  const teams = useSubscription<Team[]>(`teams:${user.uid}`, (cb, err) => store().watchTeams(cb, err), []);
  const activeId = usePref<string>(ACTIVE_TEAM);
  const sorted = teams?.slice().sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const team = sorted?.find((t) => t.id === activeId) ?? sorted?.[0];
  const seasons = useCol<Season>(team?.id, 'seasons');
  const settings = useDocument<TeamSettings>(team?.id, 'settings', 'main');
  const wanted = usePref<string>(activeSeasonKey(team?.id ?? '-'));

  if (!sorted) return undefined;
  if (!team) return { state: 'empty' };
  if (!seasons || settings === undefined) return undefined;
  const me = meIn(team, user);
  const ordered = seasons.slice().sort((a, b) => b.startDate.localeCompare(a.startDate));
  const season = ordered.find((s) => s.id === wanted) ?? ordered.find((s) => !s.archived) ?? ordered[0];
  if (!season) return { state: 'no-season', team, teams: sorted, me };
  const can = (perm: keyof StaffPermissions) => me.permissions[perm] === true;
  return {
    state: 'ready',
    ctx: { team, season, seasons: ordered, settings: settings ?? defaultSettings(team.id), teams: sorted, me, can },
  };
}

export function TeamProvider({ value, children }: { value: TeamContext; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTeam(): TeamContext {
  const c = useContext(Ctx);
  if (!c) throw new Error('Sin equipo activo');
  return c;
}
