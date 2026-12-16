import type { CalendarEvent, Session } from '../domain/types';
import { newSession, put } from '../data/repo';
import { newBoard } from '../board/factory';
import type { BoardDoc } from '../board/model';
import { eventTitle } from './common';
import { t } from '../i18n';

/** Crea la sesión de un entrenamiento (o una suelta) y devuelve su id. */
export async function createSession(teamId: string, ev?: CalendarEvent): Promise<string> {
  const s: Session = newSession(teamId, {
    eventId: ev?.id,
    date: ev?.date,
    title: ev ? t('Sesión · {v0}', { v0: eventTitle(ev) }) : t('Sesión de entrenamiento'),
  });
  await put('sessions', s);
  return s.id;
}

/** Crea una pizarra táctica vacía y devuelve su id. */
export async function createTacticBoard(teamId: string, name = t('Nueva pizarra')): Promise<string> {
  const b: BoardDoc = newBoard(teamId, 'tactic', name);
  await put('boards', b);
  return b.id;
}
