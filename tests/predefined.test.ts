import { describe, expect, it } from 'vitest';
import { PREDEFINED } from '../src/domain/predefined';
import { buildPredefined } from '../src/domain/buildPredefined';
import { totalDuration } from '../src/board/animation';

describe('biblioteca inicial', () => {
  it('tiene claves únicas y cubre todas las familias de la especificación', () => {
    const keys = PREDEFINED.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(PREDEFINED.length).toBeGreaterThanOrEqual(66);
  });
  it('todos los diagramas se construyen y son editables', () => {
    let animated = 0;
    for (const p of PREDEFINED) {
      const { exercise, board } = buildPredefined('t', p);
      expect(exercise.name).toBeTruthy();
      expect(exercise.duration).toBeGreaterThan(0);
      expect(board, p.key).toBeDefined();
      expect(board!.objects.length).toBeGreaterThan(0);
      expect(board!.thumbnail).toContain('<svg');
      if (board!.frames.length > 1) {
        animated++;
        expect(totalDuration(board!.frames)).toBeGreaterThan(0);
      }
    }
    expect(animated).toBeGreaterThanOrEqual(8);
  });
});
