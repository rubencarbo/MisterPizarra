import { describe, expect, it } from 'vitest';
import { crestHash, crestKeywords, matchesQuery, nameFromFile, normalizeName, pastRivalCrests, searchToken, sortByQuery } from '../src/domain/crests';
import type { WeeklyPlan } from '../src/domain/types';

describe('escudos: búsqueda por nombre', () => {
  it('normaliza acentos, mayúsculas y signos', () => {
    expect(normalizeName('  C.F. Reus  Deportiu ')).toBe('c f reus deportiu');
    expect(normalizeName('Unió Esportiva Sant Andreu')).toBe('unio esportiva sant andreu');
    expect(normalizeName('CE L·Hospitalet')).toBe('ce lhospitalet');
  });

  it('guarda los prefijos de cada palabra', () => {
    const k = crestKeywords('CF Reus Deportiu');
    expect(k).toContain('cf');
    expect(k).toContain('re');
    expect(k).toContain('reus');
    expect(k).toContain('dep');
    expect(k).toContain('deportiu');
    expect(k).not.toContain('r');
    expect(new Set(k).size).toBe(k.length);
  });

  it('consulta por la palabra más larga y filtra por todas', () => {
    expect(searchToken('ue rocamar')).toBe('rocamar');
    expect(searchToken('  ')).toBeNull();
    // La palabra buscada siempre está entre los prefijos guardados.
    expect(crestKeywords('UE Rocamar')).toContain(searchToken('roca')!);
    expect(matchesQuery('UE Rocamar', 'roca')).toBe(true);
    expect(matchesQuery('UE Rocamar', 'ue roc')).toBe(true);
    expect(matchesQuery('UE Rocamar', 'reus')).toBe(false);
    expect(matchesQuery('CF Reus Deportiu', 'reus dep')).toBe(true);
    expect(matchesQuery('Unió Esportiva', 'unio')).toBe(true);
    expect(matchesQuery('Cualquiera', '')).toBe(true);
  });

  it('ordena: nombre exacto, luego los que empiezan igual y el resto por orden alfabético', () => {
    const rows = [{ name: 'Reus Promeses' }, { name: 'CF Reus' }, { name: 'Reus' }, { name: 'Atlètic Reus' }];
    expect(sortByQuery(rows, 'reus').map((r) => r.name)).toEqual(['Reus', 'Reus Promeses', 'Atlètic Reus', 'CF Reus']);
  });
});

describe('escudos: utilidades', () => {
  it('saca el nombre del equipo del nombre del archivo', () => {
    expect(nameFromFile('ue-rocamar_escut.png')).toBe('Ue Rocamar');
    expect(nameFromFile('CF Reus Deportiu.jpg')).toBe('CF Reus Deportiu');
    expect(nameFromFile('IMG_2034.jpeg')).toBe('');
    expect(nameFromFile('escudo.png')).toBe('');
  });

  it('recupera los escudos de plannings anteriores (el último de cada rival)', () => {
    const plan = (weekStart: string, rival: string, rivalCrest?: string) =>
      ({ weekStart, days: [{ kind: 'match', rival, rivalCrest }, { kind: 'rest' }] }) as unknown as WeeklyPlan;
    const out = pastRivalCrests([plan('2026-12-14', 'UE Rocamar', 'data:b'), plan('2026-12-07', 'ue rocamar', 'data:a'), plan('2026-12-21', 'CF Pineda')]);
    expect(out).toEqual([{ name: 'UE Rocamar', image: 'data:b' }]);
  });

  it('la huella de una imagen es estable y distingue imágenes', async () => {
    const a = await crestHash('data:image/png;base64,AAAA');
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(await crestHash('data:image/png;base64,AAAA')).toBe(a);
    expect(await crestHash('data:image/png;base64,AAAB')).not.toBe(a);
  });
});
