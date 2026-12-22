/**
 * Escudos de equipos: búsqueda por nombre y utilidades sin dependencias del
 * navegador (se prueban en Node).
 *
 * Firestore no tiene búsqueda de texto: cada escudo de la biblioteca guarda
 * los prefijos de las palabras de su nombre (`keywords`) y se consulta con
 * `array-contains` por la palabra más larga de la búsqueda; el resto de
 * palabras se filtra después en el cliente.
 */
import type { WeeklyPlan } from './types';

const MAX_PREFIX = 20;

/** Minúsculas, sin acentos ni signos. */
export function normalizeName(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñç·]+/g, ' ')
    .replace(/·/g, '')
    .trim();
}

export const nameTokens = (s: string) => normalizeName(s).split(' ').filter(Boolean);

/** Prefijos (de 2 letras en adelante) de cada palabra del nombre. */
export function crestKeywords(name: string): string[] {
  const out = new Set<string>();
  for (const tok of nameTokens(name)) {
    const w = tok.slice(0, MAX_PREFIX);
    if (w.length === 1) out.add(w);
    for (let i = 2; i <= w.length; i++) out.add(w.slice(0, i));
  }
  return [...out].slice(0, 120);
}

/** Palabra con la que se consulta Firestore: la más larga (la más selectiva). */
export function searchToken(query: string): string | null {
  const toks = nameTokens(query);
  if (!toks.length) return null;
  const best = toks.reduce((a, b) => (b.length > a.length ? b : a));
  return best.slice(0, MAX_PREFIX);
}

/** Cada palabra buscada es el principio de alguna palabra del nombre. */
export function matchesQuery(name: string, query: string): boolean {
  const q = nameTokens(query);
  if (!q.length) return true;
  const n = nameTokens(name);
  return q.every((w) => n.some((x) => x.startsWith(w)));
}

/** Primero el nombre exacto, luego los que empiezan igual y después por orden alfabético. */
export function sortByQuery<T extends { name: string }>(items: T[], query: string): T[] {
  const q = normalizeName(query);
  const rank = (s: string) => {
    const n = normalizeName(s);
    return !q ? 2 : n === q ? 0 : n.startsWith(q) ? 1 : 2;
  };
  return [...items].sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name, 'es'));
}

/** Nombre del equipo a partir del nombre del archivo («ue-rocamar_escut.png» → «Ue Rocamar»). */
export function nameFromFile(filename: string): string {
  const base = filename
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[_\-.]+/g, ' ')
    .replace(/\b(escudo|escut|logo|crest|badge)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base || /^(img|image|imagen|imatge|dsc|screenshot|captura)?\s*\d*$/i.test(base)) return '';
  // Solo se ponen mayúsculas si el nombre venía todo en minúsculas.
  return base === base.toLowerCase() ? base.replace(/(^|\s)(\p{L})/gu, (_, s: string, c: string) => s + c.toUpperCase()) : base;
}

/** Escudos de rivales que ya se usaron en plannings anteriores (el último de cada nombre). */
export function pastRivalCrests(plans: WeeklyPlan[]): { name: string; image: string }[] {
  const out = new Map<string, { name: string; image: string }>();
  const sorted = [...plans].sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  for (const p of sorted)
    for (const d of p.days)
      if (d.kind === 'match' && d.rival?.trim() && d.rivalCrest) out.set(normalizeName(d.rival), { name: d.rival.trim(), image: d.rivalCrest });
  return [...out.values()];
}

/** Huella (SHA-256, 32 caracteres hex) de una imagen, para no duplicar escudos. */
export async function crestHash(image: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const buf = await subtle.digest('SHA-256', new TextEncoder().encode(image));
    return Array.from(new Uint8Array(buf).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Sin contexto seguro (http en la red local) no hay crypto.subtle.
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < image.length; i++) {
    const c = image.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 'x' + (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}
