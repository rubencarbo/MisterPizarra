import { useMemo } from 'react';
import type { Attendance, Availability, CalendarEvent, Callup, Exercise, Player, Session, StaffMember } from '../domain/types';
import type { BoardDoc } from '../board/model';
import { useCol, useDocument } from '../data/hooks';
import { sortEvents, sortPlayers } from '../pages/common';
import { useTeam } from './team';

/** Eventos visibles de la temporada activa, ordenados. */
export function useSeasonEvents(): CalendarEvent[] | undefined {
  const { team, season } = useTeam();
  const rows = useCol<CalendarEvent>(team.id, 'events', [['seasonId', '==', season.id]]);
  return useMemo(() => rows?.filter((e) => !e.removed).sort(sortEvents), [rows]);
}

export function usePlayers(): Player[] | undefined {
  const { team } = useTeam();
  const rows = useCol<Player>(team.id, 'players');
  return useMemo(() => rows?.slice().sort(sortPlayers), [rows]);
}

export function useStaff(): StaffMember[] | undefined {
  const { team } = useTeam();
  const rows = useCol<StaffMember>(team.id, 'staff');
  return useMemo(() => rows?.slice().sort((a, b) => Number(!!b.isHeadCoach) - Number(!!a.isHeadCoach) || a.name.localeCompare(b.name, 'es')), [rows]);
}

export function useExercises(): Exercise[] | undefined {
  const { team } = useTeam();
  const rows = useCol<Exercise>(team.id, 'exercises');
  return useMemo(() => rows?.slice().sort((a, b) => a.name.localeCompare(b.name, 'es')), [rows]);
}

export function useSessions(): Session[] | undefined {
  const { team } = useTeam();
  const rows = useCol<Session>(team.id, 'sessions');
  return useMemo(() => rows?.slice().sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.updatedAt - a.updatedAt), [rows]);
}

export function useTacticBoards(): BoardDoc[] | undefined {
  const { team } = useTeam();
  const rows = useCol<BoardDoc>(team.id, 'boards', [['kind', '==', 'tactic']]);
  return useMemo(() => rows?.slice().sort((a, b) => b.updatedAt - a.updatedAt), [rows]);
}

export function useBoard(id: string | undefined) {
  const { team } = useTeam();
  return useDocument<BoardDoc>(team.id, 'boards', id);
}

/** Asistencia, disponibilidad y convocatoria de un evento. */
export function useEventRows(eventId: string) {
  const { team, can } = useTeam();
  const by: [string, '==', string][] = [['eventId', '==', eventId]];
  const tid = can('viewPlayers') ? team.id : undefined;
  return {
    attendance: useCol<Attendance>(tid, 'attendance', by),
    availability: useCol<Availability>(tid, 'availability', by),
    callups: useCol<Callup>(tid, 'callups', by),
  };
}

/** Índice por id. */
export function byId<T extends { id: string }>(rows: T[] | undefined): Map<string, T> {
  return new Map((rows ?? []).map((r) => [r.id, r]));
}
