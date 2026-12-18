import { describe, expect, it } from 'vitest';
import { PREDEFINED } from '../src/domain/predefined';
import { buildPredefined } from '../src/domain/buildPredefined';
import { totalDuration, visibleInFrame } from '../src/board/animation';

describe('biblioteca inicial', () => {
  it('tiene tres ejemplos con claves únicas', () => {
    const keys = PREDEFINED.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(PREDEFINED).toHaveLength(3);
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
    expect(animated).toBe(PREDEFINED.length);
  });
});

describe('animación de los ejemplos', () => {
  it('cada flecha de acción vive en un solo momento y el balón siempre está en juego', () => {
    for (const p of PREDEFINED) {
      const doc = buildPredefined('t', p).board!;
      const ball = doc.objects.find((o) => o.type === 'ball') as { kf?: Record<string, unknown> } | undefined;
      expect(ball, p.key).toBeDefined();
      // El balón se mueve en todos los momentos: cada paso es una acción con balón.
      expect(Object.keys(ball!.kf ?? {}).length, p.key).toBe(doc.frames.length - 1);
      for (const o of doc.objects) {
        if (o.type !== 'line' || o.kind === 'reference') continue;
        expect(doc.frames.filter((_, i) => visibleInFrame(o, doc.frames, i)).length, p.key).toBe(1);
      }
    }
  });
});
