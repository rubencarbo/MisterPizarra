/**
 * Guardar la pizarra: como táctica, como ejercicio o solo la formación.
 *
 * Solo hace falta el nombre. Los detalles son opcionales y van plegados; lo
 * que se puede leer del dibujo (participantes, espacio, material) ya viene
 * escrito, y la duración se elige con un toque.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { BoardDoc } from '../src/board/model';
import { boardFacts } from '../src/board/facts';
import { Icon } from '../src/ui/Icon';
import { t } from '../src/i18n';
import type { SavedDetails, SavedKind, SavedPlay } from './saved';

export interface SaveRequest {
  kind: SavedKind;
  name: string;
  details: SavedDetails;
  /** Guardar como una nueva (aunque se esté editando una guardada). */
  asNew: boolean;
}

const DURATIONS = [10, 15, 20, 25, 30];

export function SaveDialog({
  doc,
  defaultKind,
  existing,
  onSave,
  onClose,
}: {
  doc: BoardDoc;
  defaultKind: SavedKind;
  /** La pizarra abierta ya está guardada: se puede actualizar o guardar otra. */
  existing?: SavedPlay;
  onSave: (r: SaveRequest) => Promise<void> | void;
  onClose: () => void;
}) {
  const facts = useMemo(() => boardFacts(doc), [doc]);
  const [kind, setKind] = useState<SavedKind>(existing?.kind ?? defaultKind);
  const [name, setName] = useState(existing?.name ?? doc.name ?? '');
  const prev = existing?.details ?? {};
  const [idea, setIdea] = useState(prev.idea ?? '');
  const [text, setText] = useState(prev.text ?? '');
  const [duration, setDuration] = useState<number | undefined>(prev.duration);
  const [players, setPlayers] = useState(prev.players || facts.players);
  const [space, setSpace] = useState(prev.space || facts.space);
  const [material, setMaterial] = useState(prev.material || facts.material);
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
    nameRef.current?.select();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const anim = doc.frames.length > 1;
  const sameKind = !!existing && existing.kind === kind;

  const submit = async (asNew: boolean) => {
    if (!name.trim() || busy) return;
    const details: SavedDetails =
      kind === 'ex'
        ? { idea: idea.trim() || undefined, text: text.trim() || undefined, duration, players: players.trim() || undefined, space: space.trim() || undefined, material: material.trim() || undefined }
        : kind === 'tac'
          ? { idea: idea.trim() || undefined, text: text.trim() || undefined }
          : { players: facts.players || undefined };
    setBusy(true);
    try {
      await onSave({ kind, name: name.trim(), details, asNew });
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="st-dialog-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        className="st-dialog save-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t('Guardar')}
        onSubmit={(e) => {
          e.preventDefault();
          void submit(!sameKind);
        }}
      >
        <div className="st-dialog-head">
          <h2>{t('Guardar')}</h2>
          <button type="button" className="st-btn" onClick={onClose} aria-label={t('Cerrar')}>
            <Icon name="x" />
          </button>
        </div>

        <label className="sv-field">
          <span>{t('Nombre')}</span>
          <input ref={nameRef} className="sv-input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={t('Por ejemplo: Salida por la izquierda')} required />
        </label>

        <h3>{t('¿Qué es?')}</h3>
        <div className="st-choices" role="radiogroup" aria-label={t('¿Qué es?')}>
          <KindChoice on={kind === 'tac'} pick={() => setKind('tac')} icon="board" title={t('Táctica o jugada')} sub={anim ? t('Con sus {n} momentos y flechas', { n: doc.frames.length }) : t('Tal como está, con sus flechas')} />
          <KindChoice on={kind === 'ex'} pick={() => setKind('ex')} icon="whistle" title={t('Ejercicio')} sub={t('Para tus entrenamientos')} />
          <KindChoice
            on={kind === 'form'}
            pick={() => setKind('form')}
            icon="users"
            title={t('Solo la formación')}
            sub={facts.total ? t('Dónde está cada jugador ({p}), sin flechas: para empezar otras jugadas', { p: facts.players }) : t('No hay jugadores en la pizarra')}
            disabled={!facts.total}
          />
        </div>

        {kind !== 'form' && (
          <details className="sv-more">
            <summary>
              {t('Añadir detalles')} <small>{t('(opcional)')}</small>
            </summary>
            {kind === 'ex' ? (
              <>
                <Field label={t('Objetivo')}>
                  <input className="sv-input" value={idea} onChange={(e) => setIdea(e.target.value)} placeholder={t('Por ejemplo: pase y control con presión')} />
                </Field>
                <Field label={t('Duración')}>
                  <div className="st-chips" role="radiogroup" aria-label={t('Duración')}>
                    {DURATIONS.map((m) => (
                      <button type="button" key={m} role="radio" aria-checked={duration === m} className={duration === m ? 'on' : ''} onClick={() => setDuration(duration === m ? undefined : m)}>
                        {m} min
                      </button>
                    ))}
                  </div>
                </Field>
                <p className="sv-auto">
                  <Icon name="check" size={14} /> {t('Rellenado con lo que hay dibujado: cámbialo si quieres')}
                </p>
                <div className="sv-grid">
                  <Field label={t('Participantes')}>
                    <input className="sv-input" value={players} onChange={(e) => setPlayers(e.target.value)} />
                  </Field>
                  <Field label={t('Espacio')}>
                    <input className="sv-input" value={space} onChange={(e) => setSpace(e.target.value)} />
                  </Field>
                </div>
                <Field label={t('Material')}>
                  <input className="sv-input" value={material} onChange={(e) => setMaterial(e.target.value)} />
                </Field>
                <Field label={t('Cómo se juega')}>
                  <textarea className="sv-input" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Explícalo en dos o tres frases')} />
                </Field>
              </>
            ) : (
              <>
                <Field label={t('Idea')}>
                  <textarea className="sv-input" rows={2} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder={t('Qué se busca con esta jugada')} />
                </Field>
                <Field label={t('Claves')}>
                  <textarea className="sv-input" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Una por línea')} />
                </Field>
              </>
            )}
          </details>
        )}

        <div className="st-dialog-foot">
          <button type="button" className="st-btn text" onClick={onClose}>
            {t('Cancelar')}
          </button>
          {sameKind && (
            <button type="button" className="st-btn text" onClick={() => void submit(true)} disabled={!name.trim() || busy}>
              {t('Guardar como nueva')}
            </button>
          )}
          <button type="submit" className="st-btn primary text" disabled={!name.trim() || busy}>
            <Icon name="save" size={18} /> {sameKind ? t('Guardar cambios') : t('Guardar')}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="sv-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function KindChoice({ on, pick, icon, title, sub, disabled }: { on: boolean; pick: () => void; icon: string; title: string; sub: string; disabled?: boolean }) {
  return (
    <button type="button" role="radio" aria-checked={on} className={'st-choice' + (on ? ' on' : '')} onClick={pick} disabled={disabled}>
      <Icon name={icon} size={22} />
      <span>
        <strong>{title}</strong>
        <small>{sub}</small>
      </span>
    </button>
  );
}

/** Pregunta antes de algo que no se puede deshacer (vaciar, borrar…). */
export function ConfirmDialog({
  title,
  message,
  confirm,
  onConfirm,
  onClose,
  extra,
}: {
  title: string;
  message?: string;
  confirm: string;
  onConfirm: () => void;
  onClose: () => void;
  /** Otra salida (p. ej. «Guardar antes»). */
  extra?: { label: string; run: () => void };
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="st-dialog-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="st-dialog confirm-dialog" role="alertdialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {message && <p className="confirm-msg">{message}</p>}
        <div className="st-dialog-foot">
          <button ref={ref} className="st-btn text" onClick={onClose}>
            {t('Cancelar')}
          </button>
          {extra && (
            <button className="st-btn text" onClick={extra.run}>
              <Icon name="save" size={18} /> {extra.label}
            </button>
          )}
          <button className="st-btn text danger-fill" onClick={onConfirm}>
            {confirm}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
