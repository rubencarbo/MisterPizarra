import { createContext, useContext, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getMeta, setMeta } from '../db/db';
import type { Season, Team, TeamSettings } from '../domain/types';
import { defaultSettings } from '../domain/defaults';

export interface TeamContext {
  team: Team;
  season: Season;
  seasons: Season[];
  settings: TeamSettings;
  teams: Team[];
}

const Ctx = createContext<TeamContext | null>(null);

export const ACTIVE_TEAM = 'activeTeamId';
export const activeSeasonKey = (teamId: string) => `activeSeason:${teamId}`;

/** Carga el equipo activo, su temporada y su configuración (reactivo). */
export function useLoadTeam() {
  return useLiveQuery(async () => {
    const teams = await db.teams.toArray();
    if (!teams.length) return { state: 'empty' as const };
    const activeId = (await getMeta<string>(ACTIVE_TEAM)) ?? teams[0].id;
    const team = teams.find((t) => t.id === activeId) ?? teams[0];
    const seasons = (await db.seasons.where('teamId').equals(team.id).toArray()).sort((a, b) => b.startDate.localeCompare(a.startDate));
    const wanted = await getMeta<string>(activeSeasonKey(team.id));
    const season = seasons.find((s) => s.id === wanted) ?? seasons.find((s) => !s.archived) ?? seasons[0];
    const settings = (await db.settings.get(team.id)) ?? defaultSettings(team.id);
    if (!season) return { state: 'no-season' as const, team, teams };
    return { state: 'ready' as const, ctx: { team, season, seasons, settings, teams } satisfies TeamContext };
  }, []);
}

export function TeamProvider({ value, children }: { value: TeamContext; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTeam(): TeamContext {
  const c = useContext(Ctx);
  if (!c) throw new Error('Sin equipo activo');
  return c;
}

export async function switchTeam(id: string) {
  await setMeta(ACTIVE_TEAM, id);
}

export async function switchSeason(teamId: string, seasonId: string) {
  await setMeta(activeSeasonKey(teamId), seasonId);
}

export async function saveSettings(s: TeamSettings) {
  await db.settings.put(s);
}
