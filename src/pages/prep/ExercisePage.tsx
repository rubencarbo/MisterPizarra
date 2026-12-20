import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { Complexity, Exercise, Session } from '../../domain/types';
import { COMPLEXITY_LABELS, COMPLEXITY_RANK, EXERCISE_FIELDS } from '../../domain/defaults';
import { capitalize, longDate, todayISO } from '../../domain/dates';
import { newBoard } from '../../board/factory';
import { boardToSVG } from '../../board/render-svg';
import { boardFacts } from '../../board/facts';
import { useDocument } from '../../data/hooks';
import { deleteExercise, duplicateExercise, put, uid } from '../../data/repo';
import { useBoard, useSessions } from '../../state/data';
import { useTeam } from '../../state/team';
import { Icon } from '../../ui/Icon';
import { Empty, Field, Modal, PageHeader, Segmented, useUI } from '../../ui/ui';
import { Thumb } from '../common';
import { t } from '../../i18n';

export function ExercisePage() {
  const { id } = useParams();
  const { team } = useTeam();
  const ex = useDocument<Exercise>(team.id, 'exercises', id);
  if (ex === undefined) return null;
  if (ex === null)
    return (
      <Empty icon="list" title={t('Este ejercicio ya no existe')}>
        <Link to="/preparacion?tab=ejercicios" className="btn">
          {t('Volver a la biblioteca')}</Link>
      </Empty>
    );
  return <ExerciseForm key={ex.id} initial={ex} />;
}

type FieldKey = keyof Exercise;

function ExerciseForm({ initial }: { initial: Exercise }) {
  const { team, settings, can } = useTeam();
  const ui = useUI();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [ex, setEx] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [level, setLevel] = useState<Complexity>(settings.exerciseComplexity);
  const [adding, setAdding] = useState(false);
  const board = useBoard(ex.boardId);
  const editable = can('editExercises');
  const set = (patch: Partial<Exercise>) => {
    setEx((x) => ({ ...x, ...patch }));
    setDirty(true);
  };

  useEffect(() => {
    if (!dirty || !editable) return;
    const t = setTimeout(() => {
      void put('exercises', { ...ex, updatedAt: Date.now() });
      setDirty(false);
    }, 600);
    return () => clearTimeout(t);
  }, [ex, dirty, editable]);

  // Lo que ya está dibujado (jugadores, espacio, material) no hace falta escribirlo.
  const facts = board ? boardFacts(board) : null;
  const canFill = editable && !!facts && facts.total > 0 && (!ex.players || !ex.space || (!ex.material && !!facts.material) || ex.minPlayers == null);
  const fill = () =>
    facts &&
    set({
      players: ex.players || facts.players || undefined,
      space: ex.space || facts.space || undefined,
      material: ex.material || facts.material || undefined,
      minPlayers: ex.minPlayers ?? facts.total,
      maxPlayers: ex.maxPlayers ?? facts.total,
    });

  const visible = EXERCISE_FIELDS.filter((f) => COMPLEXITY_RANK[f.level] <= COMPLEXITY_RANK[level] || !!ex[f.key as FieldKey] || settings.exerciseExtraFields.includes(f.key));
  const categories = [...new Set([...settings.exerciseCategories, ...ex.categories])];

  const openDiagram = async () => {
    if (ex.boardId && board) {
      nav(`/pizarra/${ex.boardId}`);
      return;
    }
    const b = newBoard(team.id, 'exercise', ex.name || t('Diagrama'));
    b.exerciseId = ex.id;
    b.thumbnail = boardToSVG(b, 0, 360);
    await put('boards', b);
    await put('exercises', { ...ex, boardId: b.id, updatedAt: Date.now() });
    nav(`/pizarra/${b.id}`);
  };

  const more = async () => {
    const choice = await ui.choose<'dup' | 'del'>({
      title: ex.name,
      options: [
        { value: 'dup', label: t('Duplicar'), hint: t('Copia el ejercicio y su diagrama para crear una variante') },
        { value: 'del', label: t('Eliminar'), hint: t('Las sesiones que lo usan conservan el bloque con su título'), danger: true },
      ],
    });
    if (choice === 'dup') {
      const copy = await duplicateExercise(ex);
      ui.toast(t('Ejercicio duplicado'));
      nav(`/preparacion/ejercicio/${copy.id}`);
    }
    if (choice === 'del') {
      const undo = await deleteExercise(ex);
      nav('/preparacion?tab=ejercicios');
      ui.toast(t('Ejercicio eliminado'), { label: t('Deshacer'), run: () => void undo() });
    }
  };

  return (
    <div className="stack">
      <PageHeader
        back={() => nav('/preparacion?tab=ejercicios')}
        title={ex.name || t('Ejercicio sin nombre')}
        subtitle={ex.predefinedKey ? t('De la biblioteca inicial · editable') : ex.categories.join(' · ')}
        actions={
          <>
            <button className={'icon-btn' + (ex.favorite ? ' on' : '')} onClick={() => set({ favorite: !ex.favorite })} aria-pressed={!!ex.favorite} aria-label={t('Favorito')} disabled={!editable}>
              <Icon name="star" />
            </button>
            {can('editSessions') && (
              <button className="btn" onClick={() => setAdding(true)}>
                <Icon name="plus" /> {t('A una sesión')}</button>
            )}
            {editable && (
              <button className="btn" onClick={more} aria-label={t('Más opciones')}>
                <Icon name="more" />
              </button>
            )}
          </>
        }
      />
      <div className="ex-layout">
        <section className="stack">
          <button className="diagram-btn" onClick={openDiagram} disabled={!editable && !ex.boardId}>
            <Thumb svg={board?.thumbnail} />
            <span className="btn sm">
              <Icon name={editable ? 'edit' : 'eye'} /> {ex.boardId ? (editable ? t('Abrir diagrama') : t('Ver diagrama')) : t('Dibujar diagrama')}
              {board && board.frames.length > 1 ? t(' · {length} momentos', { length: board.frames.length }) : ''}
            </span>
          </button>
        </section>
        <fieldset className="card stack" disabled={!editable} style={{ border: 0 }}>
          <div className="form-grid">
            <Field label={t('Nombre')} className="span-all">
              <input className="input" value={ex.name} onChange={(e) => set({ name: e.target.value })} autoFocus={params.has('nuevo')} onFocus={(e) => params.has('nuevo') && e.target.select()} />
            </Field>
            <Field label={t('Duración (min)')}>
              <input
                className="input"
                type="number"
                inputMode="numeric"
                min={0}
                value={ex.duration ?? ''}
                onChange={(e) => set({ duration: e.target.value === '' ? undefined : Number(e.target.value) })}
              />
            </Field>
            <Field label={t('Jugadores (mín.–máx.)')}>
              <div className="row">
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={ex.minPlayers ?? ''}
                  onChange={(e) => set({ minPlayers: e.target.value === '' ? undefined : Number(e.target.value) })}
                  aria-label={t('Mínimo de jugadores')}
                />
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={ex.maxPlayers ?? ''}
                  onChange={(e) => set({ maxPlayers: e.target.value === '' ? undefined : Number(e.target.value) })}
                  aria-label={t('Máximo de jugadores')}
                />
              </div>
            </Field>
          </div>
          <Field label={t('Categorías')}>
            <div className="chips">
              {categories.map((c) => (
                <button
                  type="button"
                  key={c}
                  className={'chip' + (ex.categories.includes(c) ? ' on' : '')}
                  aria-pressed={ex.categories.includes(c)}
                  onClick={() => set({ categories: ex.categories.includes(c) ? ex.categories.filter((x) => x !== c) : [...ex.categories, c] })}
                >
                  {c}
                </button>
              ))}
            </div>
          </Field>
          {canFill && (
            <button type="button" className="btn sm" onClick={fill} style={{ alignSelf: 'flex-start' }}>
              <Icon name="board" /> {t('Rellenar con lo que hay en el diagrama')}
            </button>
          )}
          <p className="muted small">{t('Solo el nombre es necesario: el resto de la ficha es opcional.')}</p>
          <div className="row between wrap">
            <span className="muted small">{t('Nivel de detalle de la ficha')}</span>
            <Segmented<Complexity>
              size="sm"
              value={level}
              onChange={setLevel}
              options={(Object.keys(COMPLEXITY_LABELS) as Complexity[]).map((k) => ({ value: k, label: COMPLEXITY_LABELS[k] }))}
            />
          </div>
          {visible.map((f) => (
            <Field key={f.key} label={f.label}>
              {f.multiline ? (
                <textarea className="input" rows={f.key === 'description' ? 2 : 3} value={(ex[f.key as FieldKey] as string) ?? ''} onChange={(e) => set({ [f.key]: e.target.value || undefined })} />
              ) : (
                <input
                  className="input"
                  type={f.key === 'videoUrl' ? 'url' : 'text'}
                  value={(ex[f.key as FieldKey] as string) ?? ''}
                  onChange={(e) => set({ [f.key]: e.target.value || undefined })}
                />
              )}
            </Field>
          ))}
          {ex.videoUrl && /^https?:\/\//.test(ex.videoUrl) && (
            <a href={ex.videoUrl} target="_blank" rel="noreferrer" className="btn sm" style={{ alignSelf: 'flex-start' }}>
              <Icon name="film" /> {t('Abrir vídeo')}</a>
          )}
          {editable && <p className="muted small">{dirty ? t('Guardando…') : t('Los cambios se guardan automáticamente.')}</p>}
        </fieldset>
      </div>
      {adding && <AddToSession exercise={ex} onClose={() => setAdding(false)} />}
    </div>
  );
}

function AddToSession({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  const sessions = useSessions();
  const ui = useUI();
  const nav = useNavigate();
  const today = todayISO();
  const list = (sessions ?? []).filter((s) => s.isTemplate || !s.date || s.date >= today);

  const add = async (s: Session) => {
    await put('sessions', {
      ...s,
      blocks: [...s.blocks, { id: uid(), exerciseId: exercise.id, title: exercise.name, duration: exercise.duration ?? 10 }],
      updatedAt: Date.now(),
    });
    onClose();
    ui.toast(t('Añadido a «{title}»', { title: s.title }), { label: t('Abrir'), run: () => nav(`/preparacion/sesion/${s.id}`) });
  };

  return (
    <Modal open onClose={onClose} title={t('Añadir a una sesión')}>
      {list.length ? (
        <div className="list">
          {list.map((s) => (
            <button key={s.id} className="list-item" onClick={() => add(s)}>
              <div className="grow">
                <div className="title">{s.title}</div>
                <div className="sub">
                  {s.date ? capitalize(longDate(s.date)) : s.isTemplate ? t('Plantilla') : t('Sin fecha')} · {s.blocks.length} {t('bloques')}</div>
              </div>
              <Icon name="plus" />
            </button>
          ))}
        </div>
      ) : (
        <p className="muted">{t('No hay sesiones próximas. Crea una desde Preparación o desde un entrenamiento.')}</p>
      )}
    </Modal>
  );
}
