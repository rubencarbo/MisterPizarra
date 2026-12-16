import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CA } from '../src/i18n/ca';
import { CA_EXERCISES, CA_TACTICS } from '../src/i18n/ca-content';
import { t, tn } from '../src/i18n';
import { PREDEFINED } from '../src/domain/predefined';
import { TACTICS } from '../src/domain/tacticTemplates';
import { buildPredefined } from '../src/domain/buildPredefined';
import type { TextObj } from '../src/board/model';

const ROOT = join(__dirname, '..');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === 'i18n' ? [] : sources(p);
    return /\.tsx?$/.test(f) ? [p] : [];
  });
}

const unescape = (s: string) => s.replace(/\\(.)/g, (_, c: string) => (c === 'n' ? '\n' : c));
const LIT = `'((?:[^'\\\\]|\\\\.)*)'`;

/** Textos marcados en el código con t(), tr(), msg() o tn(). */
function markedTexts(): Map<string, string> {
  const out = new Map<string, string>();
  for (const file of [...sources(join(ROOT, 'src')), ...sources(join(ROOT, 'demo'))]) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(new RegExp(`\\b(?:t|tr|msg)\\(\\s*${LIT}`, 'g'))) out.set(unescape(m[1]), file);
    for (const m of src.matchAll(new RegExp(`\\btn\\([^,]+,\\s*${LIT},\\s*${LIT}`, 'g'))) {
      out.set(unescape(m[1]), file);
      out.set(unescape(m[2]), file);
    }
  }
  return out;
}

const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe('traducción al catalán', () => {
  it('todos los textos de la interfaz tienen traducción', () => {
    const texts = markedTexts();
    expect(texts.size).toBeGreaterThan(800);
    const missing = [...texts].filter(([k]) => !(k in CA)).map(([k, f]) => `${f.replace(ROOT, '')}: ${k}`);
    expect(missing).toEqual([]);
  });

  it('las traducciones conservan las variables {…}', () => {
    const wrong = Object.entries(CA).filter(([k, v]) => vars(k).join() !== vars(v).join());
    expect(wrong).toEqual([]);
  });

  it('la biblioteca inicial está completa en catalán', () => {
    for (const p of PREDEFINED) {
      const ca = CA_EXERCISES[p.key];
      expect(ca, p.key).toBeDefined();
      expect(Boolean(ca.rules), p.key).toBe(Boolean(p.rules));
      for (const c of p.categories) expect(CA[c], c).toBeDefined();
      const board = buildPredefined('t', p).board;
      for (const o of board?.objects ?? []) if (o.type === 'text') expect(CA[(o as TextObj).text], (o as TextObj).text).toBeDefined();
    }
    for (const x of TACTICS) {
      expect(CA[x.name], x.name).toBeDefined();
      expect(CA_TACTICS[x.key]?.points.length, x.key).toBe(x.points.length);
      for (const o of x.build('t').objects) if (o.type === 'text') expect(CA[(o as TextObj).text], (o as TextObj).text).toBeDefined();
    }
  });

  it('t() sustituye variables y tn() elige singular o plural', () => {
    expect(t('Momento {n}', { n: 3 })).toBe('Momento 3');
    expect(tn(1, '{n} elemento', '{n} elementos')).toBe('1 elemento');
    expect(tn(4, '{n} elemento', '{n} elementos')).toBe('4 elementos');
  });
});
