import { db } from '../db/db';
import type { Exercise } from './types';
import type { BoardDoc } from '../board/model';
import { PREDEFINED } from './predefined';
import { buildPredefined } from './buildPredefined';

export { buildPredefined };

/** Añade la biblioteca inicial al equipo (sin duplicar los ya presentes). */
export async function seedPredefinedExercises(teamId: string): Promise<number> {
  const existing = new Set(
    (await db.exercises.where('teamId').equals(teamId).toArray()).map((e) => e.predefinedKey).filter(Boolean),
  );
  const exercises: Exercise[] = [];
  const boards: BoardDoc[] = [];
  const now = Date.now();
  for (const p of PREDEFINED) {
    if (existing.has(p.key)) continue;
    const r = buildPredefined(teamId, p, now);
    exercises.push(r.exercise);
    if (r.board) boards.push(r.board);
  }
  await db.transaction('rw', db.exercises, db.boards, async () => {
    await db.exercises.bulkAdd(exercises);
    await db.boards.bulkAdd(boards);
  });
  return exercises.length;
}
