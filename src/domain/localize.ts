/**
 * Contenido de la biblioteca inicial en el idioma activo. Los textos fuente
 * están en castellano (predefined.ts, tacticTemplates.ts); el catalán está en
 * i18n/ca-content.ts, por clave. Las categorías se traducen con t().
 */
import { getLang, t } from '../i18n';
import { CA_EXERCISES, CA_TACTICS } from '../i18n/ca-content';
import type { PredefinedExercise } from './predefined';
import type { TacticTemplate } from './tacticTemplates';

export function localizeExercise(p: PredefinedExercise): PredefinedExercise {
  const categories = p.categories.map((c) => t(c));
  const ca = getLang() === 'ca' ? CA_EXERCISES[p.key] : undefined;
  return ca ? { ...p, ...ca, categories } : { ...p, categories };
}

export function localizeTactic(x: TacticTemplate): TacticTemplate {
  const ca = getLang() === 'ca' ? CA_TACTICS[x.key] : undefined;
  return { ...x, name: t(x.name), summary: ca?.summary ?? x.summary, points: ca?.points ?? x.points };
}
