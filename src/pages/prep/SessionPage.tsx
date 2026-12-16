import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { Exercise, Session, SessionBlock, TrainingStatus } from '../../domain/types';
import { TRAINING_STATUS_LABELS } from '../../domain/defaults';
import { capitalize, formatMinutes, longDate, minutesBetween } from '../../domain/dates';
import type { BoardDoc } from '../../board/model';
import { useCol, useDocument } from '../../data/hooks';
import { duplicateSession, put, remove, sessionMinutes, uid } from '../../data/repo';
import { byId, useExercises, useSeasonEvents } from '../../state/data';
import { useTeam } from '../../state/team';
import { Icon } from '../../ui/Icon';
import { Empty, Field, Modal, PageHeader, Segmented, Toggle, useUI } from '../../ui/ui';
import { Thumb, eventTitle } from '../common';
import { matchesExercise } from './PrepPage';
import { t } from '../../i18n';

export function SessionPage() {
  const { id } = useParams();
  const { team } = useTeam();
  const s = useDocument<Session>(team.id, 'sessions', id);
  if (s === undefined) return null;
  if (s === null)
    return (
      <Empty icon="board" title={t('Esta sesión ya no existe')}>
        <Link to="/preparacion" className="btn">
          {t('Volver')}</Link>
      </Empty>
    );
  return <SessionEditor key={s.id} initial={s} />;
}

function SessionEditor({ initial }: { initial: Session }) {
  const { team, can } = useTeam();
  const ui = useUI();
  const nav = useNavigate();
  const exercises = useExercises();
  const events = useSeasonEvents();
  const boards = useCol<BoardDoc>(team.id, 'boards', [['kind', '==', 'exercise']]);
  const [s, setS] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [picking, setPicking] = useState(false);
  const editable = can('editSessions');
  const set = (patch: Partial<Session>) => {
    setS((x) => ({ ...x, ...patch }));
    setDirty(true);
  };

  useEffect(() => {
    if (!dirty || !editable) return;
    const t = setTimeout(() => {
      void put('sessions', { ...s, updatedAt: Date.now() });
      setDirty(false);
    }, 500);
    return () => clearTimeout(t);
  }, [s, dirty, editable]);

  const exById = useMemo(() => byId(exercises), [exercises]);
  const thumbs = useMemo(() => new Map((boards ?? []).map((b) => [b.id, b.thumbnail])), [boards]);
  const ev = s.eventId ? events?.find((e) => e.id === s.eventId) : undefined;
  const total = sessionMinutes(s);
  const available = ev ? minutesBetween(ev.start, ev.end) : undefined;
  const trainings = (events ?? []).filter((e) => e.type === 'training');

  const setBlock = (id: string, patch: Partial<SessionBlock>) => set({ blocks: s.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)) });
  const moveBlock = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= s.blocks.length) return;
    const blocks = s.blocks.slice();
    [blocks[i], blocks[j]] = [blocks[j], blocks[i]];
    set({ blocks });
  };

  const setStatus = (status: TrainingStatus) => {
    const firstDone = (status === 'done' || status === 'partial') && !s.plannedSnapshot;
    set({ status, plannedSnapshot: firstDone ? structuredClone(s.blocks) : s.plannedSnapshot });
  };

  const addExercises = (list: Exercise[]) => {
    set({ blocks: [...s.blocks, ...list.map((e) => ({ id: uid(), exerciseId: e.id, title: e.name, duration: e.duration ?? 10 }))] });
    setPicking(false);
  };

  const more = async () => {
    const choice = await ui.choose<'dup' | 'tpl' | 'del'>({
      title: s.title,
      options: [
        { value: 'dup', label: t('Duplicar'), hint: t('Copia sin fecha ni entrenamiento vinculado') },
        { value: 'tpl', label: s.isTemplate ? t('Dejar de usar como plantilla') : t('Guardar como plantilla'), hint: t('Las plantillas se reutilizan en otros entrenamientos') },
        { value: 'del', label: t('Eliminar sesión'), danger: true },
      ],
    });
    if (choice === 'dup') {
      const copy = await duplicateSession(s, { title: t('{name} (copia)', { name: s.title }), date: undefined });
      nav(`/preparacion/sesion/${copy.id}`);
    }
    if (choice === 'tpl') set({ isTemplate: !s.isTemplate });
    if (choice === 'del') {
      await remove('sessions', team.id, s.id);
      nav('/preparacion');
      ui.toast(t('Sesión eliminada'), { label: t('Deshacer'), run: () => void put('sessions', s) });
    }
  };

  return (
    <div className="stack session-page">
      <PageHeader
        back={() => (history.length > 1 ? nav(-1) : nav('/preparacion'))}
        title={s.title || t('Sesión')}
        subtitle={[s.date ? capitalize(longDate(s.date)) : t('Sin fecha'), ev ? eventTitle(ev) : null, s.isTemplate ? t('Plantilla') : null].filter(Boolean).join(' · ')}
        actions={
          <div className="row no-print">
            <button className="btn" onClick={() => window.print()} aria-label={t('Imprimir o guardar en PDF')}>
              <Icon name="printer" />
            </button>
            {editable && (
              <button className="btn" onClick={more} aria-label={t('Más opciones')}>
                <Icon name="more" />
              </button>
            )}
          </div>
        }
      />
      <fieldset className="card stack no-print" disabled={!editable} style={{ border: 0 }}>
        <div className="form-grid">
          <Field label={t('Título')} className="span-all">
            <input className="input" value={s.title} onChange={(e) => set({ title: e.target.value })} />
          </Field>
          <Field label={t('Fecha')}>
            <input className="input" type="date" value={s.date ?? ''} onChange={(e) => set({ date: e.target.value || undefined })} />
          </Field>
          <Field label={t('Entrenamiento')}>
            <select
              className="input"
              value={s.eventId ?? ''}
              onChange={(e) => {
                const target = trainings.find((t) => t.id === e.target.value);
                set({ eventId: target?.id, date: target?.date ?? s.date });
              }}
            >
              <option value="">{t('Sin vincular')}</option>
              {trainings
                .filter((t) => !s.date || Math.abs(new Date(t.date).getTime() - new Date(s.date).getTime()) < 21 * 86_400_000 || t.id === s.eventId)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {capitalize(longDate(t.date))}
                    {t.start ? ` · ${t.start}` : ''}
                  </option>
                ))}
            </select>
          </Field>
          <Field label={t('Objetivos')} className="span-all">
            <textarea className="input" rows={2} value={s.objectives ?? ''} onChange={(e) => set({ objectives: e.target.value || undefined })} />
          </Field>
        </div>
      </fieldset>

      <div className="print-only">
        {s.objectives && (
          <p>
            <strong>{t('Objetivos:')}</strong> {s.objectives}
          </p>
        )}
      </div>

      <div className="list">
        {s.blocks.map((b, i) => {
          const ex = b.exerciseId ? exById.get(b.exerciseId) : undefined;
          return (
            <div key={b.id} className={'block' + (b.done ? ' done' : '')}>
              <span className="num-badge">{i + 1}</span>
              {ex ? (
                <Link to={`/preparacion/ejercicio/${ex.id}`} className="thumb" aria-label={t('Abrir {name}', { name: ex.name })}>
                  <Thumb svg={ex.boardId ? thumbs.get(ex.boardId) : undefined} className="ex-thumb mini" />
                </Link>
              ) : (
                <span className="thumb none" aria-hidden />
              )}
              <div className="grow stack tight" style={{ minWidth: 0 }}>
                <input className="input title" value={b.title} disabled={!editable} onChange={(e) => setBlock(b.id, { title: e.target.value })} aria-label={t('Título del bloque')} />
                <input
                  className="input sm"
                  value={b.notes ?? ''}
                  disabled={!editable}
                  placeholder={t('Notas del bloque')}
                  onChange={(e) => setBlock(b.id, { notes: e.target.value || undefined })}
                  aria-label={t('Notas del bloque')}
                />
              </div>
              <label className="dur">
                <input
                  className="input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={b.duration}
                  disabled={!editable}
                  onChange={(e) => setBlock(b.id, { duration: Math.max(0, Number(e.target.value) || 0) })}
                  aria-label={t('Minutos')}
                />
                <span className="small muted">{t('min')}</span>
              </label>
              {editable && (
                <div className="block-actions no-print">
                  {(s.status === 'done' || s.status === 'partial') && (
                    <button className={'icon-btn' + (b.done ? ' on' : '')} onClick={() => setBlock(b.id, { done: !b.done })} aria-label={t('Realizado')} aria-pressed={!!b.done}>
                      <Icon name="check" />
                    </button>
                  )}
                  <button className="icon-btn" onClick={() => moveBlock(i, -1)} disabled={i === 0} aria-label={t('Subir')}>
                    <Icon name="up" />
                  </button>
                  <button className="icon-btn" onClick={() => moveBlock(i, 1)} disabled={i === s.blocks.length - 1} aria-label={t('Bajar')}>
                    <Icon name="down" />
                  </button>
                  <button className="icon-btn" onClick={() => set({ blocks: s.blocks.filter((x) => x.id !== b.id) })} aria-label={t('Quitar bloque')}>
                    <Icon name="trash" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
        <div className="total-bar">
          <span>{t('Total')}</span>
          <span>
            {formatMinutes(total)}
            {available ? ` de ${formatMinutes(available)}` : ''}
          </span>
        </div>
      </div>
      {available !== undefined && total > available && <p className="form-error">{t('La sesión dura más que el entrenamiento (')}{formatMinutes(total - available)} {t('de más).')}</p>}
      {editable && (
        <div className="row wrap no-print">
          <button className="btn primary" onClick={() => setPicking(true)}>
            <Icon name="list" /> {t('Añadir de la biblioteca')}</button>
          <button className="btn" onClick={() => set({ blocks: [...s.blocks, { id: uid(), title: t('Bloque libre'), duration: 10 }] })}>
            <Icon name="plus" /> {t('Bloque libre')}</button>
        </div>
      )}

      <section className="card stack no-print">
        <h3>{t('Después del entrenamiento')}</h3>
        <Segmented<TrainingStatus>
          value={s.status}
          onChange={(v) => editable && setStatus(v)}
          options={(Object.keys(TRAINING_STATUS_LABELS) as TrainingStatus[]).map((k) => ({ value: k, label: TRAINING_STATUS_LABELS[k] }))}
        />
        <Field label={t('Observaciones de la sesión')}>
          <textarea className="input" rows={3} value={s.postNotes ?? ''} disabled={!editable} onChange={(e) => set({ postNotes: e.target.value || undefined })} />
        </Field>
        {s.plannedSnapshot && JSON.stringify(s.plannedSnapshot.map((b) => [b.title, b.duration])) !== JSON.stringify(s.blocks.map((b) => [b.title, b.duration])) && (
          <details>
            <summary>{t('Ver lo planificado inicialmente')}</summary>
            <ol className="small">
              {s.plannedSnapshot.map((b) => (
                <li key={b.id}>
                  {b.title} · {b.duration} {t('min')}</li>
              ))}
            </ol>
          </details>
        )}
        <Toggle checked={!!s.isTemplate} onChange={(v) => editable && set({ isTemplate: v })} label={t('Usar como plantilla')} />
        {editable && <p className="muted small">{dirty ? t('Guardando…') : t('Los cambios se guardan automáticamente.')}</p>}
      </section>
      {picking && exercises && <ExercisePicker exercises={exercises} thumbs={thumbs} onPick={addExercises} onClose={() => setPicking(false)} />}
    </div>
  );
}

function ExercisePicker({
  exercises,
  thumbs,
  onPick,
  onClose,
}: {
  exercises: Exercise[];
  thumbs: Map<string, string | undefined>;
  onPick: (e: Exercise[]) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const list = exercises.filter((e) => matchesExercise(e, q)).slice(0, 80);
  const toggle = (id: string) => setSel((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Añadir ejercicios')}
      wide
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>
            {t('Cancelar')}</button>
          <button className="btn primary" disabled={!sel.length} onClick={() => onPick(sel.map((id) => exercises.find((e) => e.id === id)!))}>
            <Icon name="plus" /> {t('Añadir')}{' '}{sel.length || ''}
          </button>
        </>
      }
    >
      <div className="stack">
        <label className="searchbar">
          <Icon name="search" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Buscar ejercicio')} autoFocus aria-label={t('Buscar ejercicio')} />
        </label>
        <div className="list">
          {list.map((e) => (
            <button key={e.id} className="list-item" onClick={() => toggle(e.id)} aria-pressed={sel.includes(e.id)}>
              <Thumb svg={e.boardId ? thumbs.get(e.boardId) : undefined} className="ex-thumb mini" />
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="title">{e.name}</div>
                <div className="sub">
                  {e.categories.join(' · ')}
                  {e.duration ? t(' · {duration} min', { duration: e.duration }) : ''}
                </div>
              </div>
              {sel.includes(e.id) ? <span className="badge green">{sel.indexOf(e.id) + 1}</span> : <Icon name="plus" />}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
