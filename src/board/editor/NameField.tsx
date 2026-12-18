import { useEffect, useRef, useState, type ElementType } from 'react';
import { Icon } from '../../ui/Icon';
import { t } from '../../i18n';

/**
 * Nombre de una pizarra: se lee como un título y, al tocarlo, se cambia ahí
 * mismo. Intro o tocar fuera lo guarda; Escape lo deja como estaba.
 */
export function NameField({
  value,
  onSave,
  editable = true,
  as: Tag = 'h2',
  className = '',
}: {
  value: string;
  onSave: (name: string) => void;
  editable?: boolean;
  as?: ElementType;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const closing = useRef(false);
  const editing = draft !== null;

  useEffect(() => {
    if (!editing) return;
    closing.current = false;
    input.current?.focus();
    input.current?.select();
  }, [editing]);

  if (!editable) {
    return (
      <Tag className={'nf ' + className}>
        <span className="nf-text">{value}</span>
      </Tag>
    );
  }

  if (editing) {
    const done = (save: boolean) => {
      if (closing.current) return;
      closing.current = true;
      const name = draft.trim();
      setDraft(null);
      if (save && name && name !== value) onSave(name);
    };
    return (
      <input
        ref={input}
        className={'nf nf-input ' + className}
        value={draft}
        maxLength={80}
        enterKeyHint="done"
        aria-label={t('Nombre de la pizarra')}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => done(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') done(true);
          else if (e.key === 'Escape') done(false);
        }}
      />
    );
  }

  return (
    <Tag className={'nf ' + className}>
      <button type="button" className="nf-btn" onClick={() => setDraft(value)} title={t('Toca para cambiar el nombre')}>
        <span className="nf-text">{value}</span>
        <Icon name="edit" size={15} />
      </button>
    </Tag>
  );
}
