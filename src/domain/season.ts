import type { ISODate } from './types';

/**
 * Propuesta de temporada por defecto (agosto-junio). Si se crea con la
 * temporada ya empezada, comienza hoy para no generar entrenamientos pasados.
 */
export function defaultSeasonDates(today: ISODate): { name: string; start: ISODate; end: ISODate } {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const startYear = m >= 7 ? y : y - 1;
  const nominalStart = `${startYear}-08-01`;
  return {
    name: `${startYear}/${String((startYear + 1) % 100).padStart(2, '0')}`,
    start: today > nominalStart ? today : nominalStart,
    end: `${startYear + 1}-06-30`,
  };
}
