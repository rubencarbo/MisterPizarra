import { uid } from './id';
import type { Exercise } from './types';
import type { BoardDoc } from '../board/model';
import { DiagramBuilder } from './diagramBuilder';
import type { PredefinedExercise } from './predefined';
import { boardToSVG } from '../board/render-svg';

export function buildPredefined(teamId: string, p: PredefinedExercise, now = Date.now()): { exercise: Exercise; board?: BoardDoc } {
  const exerciseId = uid();
  let board: BoardDoc | undefined;
  if (p.diagram) {
    const b = new DiagramBuilder(teamId, p.name, p.view ?? 'free', p.free ?? { w: 30, h: 20 });
    p.diagram(b);
    board = { ...b.doc, exerciseId, createdAt: now, updatedAt: now };
    board.thumbnail = boardToSVG(board, 0, 360);
  }
  const exercise: Exercise = {
    id: exerciseId,
    teamId,
    name: p.name,
    description: p.description,
    categories: p.categories,
    objectives: p.objectives,
    players: p.players,
    minPlayers: p.minPlayers,
    maxPlayers: p.maxPlayers,
    space: p.space,
    duration: p.duration,
    material: p.material,
    organization: p.organization,
    development: p.development,
    rules: p.rules,
    coachingPoints: p.coachingPoints,
    easier: p.easier,
    harder: p.harder,
    boardId: board?.id,
    predefinedKey: p.key,
    createdAt: now,
    updatedAt: now,
  };
  return { exercise, board };
}
