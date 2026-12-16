import { getLang, LANGS, setLang, t, type Lang } from '../i18n';
import { Segmented } from './ui';

/**
 * Selector de idioma ES / CA. La app vuelve a cargarse para que todos los
 * textos (también los de las constantes y los formatos de fecha) cambien a la vez.
 */
export function LangSwitch({ size }: { size?: 'sm' }) {
  const change = (v: Lang) => {
    if (v === getLang()) return;
    setLang(v);
    location.reload();
  };
  return (
    <Segmented
      value={getLang()}
      size={size}
      ariaLabel={t('Idioma')}
      options={LANGS.map((l) => ({ value: l.value, label: l.short, title: l.label }))}
      onChange={change}
    />
  );
}
