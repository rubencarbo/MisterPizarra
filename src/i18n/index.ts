/**
 * Idiomas de la interfaz: castellano (texto fuente) y catalán.
 *
 * Los textos se escriben en castellano dentro del código y se traducen con
 * `t('Texto')`; el diccionario catalán (ca.ts) usa ese mismo texto como clave.
 * Si falta una traducción se muestra el castellano. Las variables van entre
 * llaves: `t('Momento {n}', { n: 2 })`.
 *
 * Las constantes de módulo que se muestran en pantalla se marcan con `msg()`
 * (no traduce nada: solo permite que la prueba de cobertura las encuentre) y
 * se traducen al usarlas con `t(constante)`.
 */
import { useSyncExternalStore } from 'react';
import { CA } from './ca';

export type Lang = 'es' | 'ca';
export const LANGS: { value: Lang; label: string; short: string }[] = [
  { value: 'es', label: 'Castellano', short: 'ES' },
  { value: 'ca', label: 'Català', short: 'CA' },
];

const KEY = 'mp:lang';
const listeners = new Set<() => void>();

function detect(): Lang {
  try {
    const v = localStorage.getItem(KEY);
    if (v === '"ca"') return 'ca';
    if (v === '"es"') return 'es';
  } catch {
    // sin almacenamiento (p. ej. dentro de un iframe aislado)
  }
  const nav = typeof navigator !== 'undefined' ? navigator.languages?.[0] || navigator.language || '' : '';
  return /^ca\b/i.test(nav) ? 'ca' : 'es';
}

let current: Lang = detect();
if (typeof document !== 'undefined') document.documentElement.lang = current;

export function getLang(): Lang {
  return current;
}

/** Cambia el idioma. La app recarga la página; la demo vuelve a pintar. */
export function setLang(lang: Lang) {
  current = lang;
  try {
    localStorage.setItem(KEY, JSON.stringify(lang));
  } catch {
    // no se puede recordar: dura hasta recargar
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  listeners.forEach((l) => l());
}

export function onLangChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useLang(): Lang {
  return useSyncExternalStore(onLangChange, getLang, getLang);
}

/** Traduce un texto escrito en castellano al idioma activo. */
export function t(text: string, vars?: Record<string, string | number>): string {
  let out = current === 'ca' ? (CA[text] ?? text) : text;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
  return out;
}

let reverse: Map<string, string> | null = null;

/**
 * Para textos guardados como datos (un título o una función por defecto): si
 * es un texto de la app en cualquiera de los dos idiomas, se muestra en el
 * idioma activo. Lo que haya escrito el usuario se deja tal cual.
 */
export function tData(text: string): string {
  if (!text) return text;
  if (current === 'ca') return CA[text] ?? text;
  if (!reverse) {
    reverse = new Map();
    for (const [es, ca] of Object.entries(CA)) if (es !== ca && !reverse.has(ca)) reverse.set(ca, es);
  }
  return reverse.get(text) ?? text;
}

/** Singular o plural según `n` (la variable {n} está disponible en ambos). */
export function tn(n: number, one: string, many: string, vars?: Record<string, string | number>): string {
  return t(n === 1 ? one : many, { n, ...vars });
}

/** Marca un texto de una constante para traducirlo más tarde con t(). */
export function msg<T extends string>(text: T): T {
  return text;
}
