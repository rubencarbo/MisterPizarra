import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { Exercise } from '../../domain/types';
import { capitalize, formatMinutes, longDate, todayISO } from '../../domain/dates';
import { TACTICS } from '../../domain/tacticTemplates';
import { boardToSVG } from '../../board/render-svg';
import type { BoardDoc } from '../../board/model';
import { useCol } from '../../data/hooks';
import { newExercise, put, seedPredefinedExercises, sessionMinutes } from '../../data/repo';
import { useExercises, useSeasonEvents, useSessions, useTacticBoards } from '../../state/data';
import { useTeam } from '../../state/team';
import { Icon } from '../../ui/Icon';
import { Empty, Modal, PageHeader, Tabs, useUI } from '../../ui/ui';
import { Thumb, eventTitle } from '../common';
import { createSession, createTacticBoard } from '../actions';
import { t } from '../../i18n';
import { localizeTactic } from '../../domain/localize';

type Tab = 'sesiones' | 'ejercicios' | 'tacticas';

export function PrepPage() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab: Tab = raw === 'ejercicios' || raw === 'tacticas' ? raw : 'sesiones';
  return (
    <div>
      <PageHeader title={t('Preparación')} subtitle={t('Sesiones, biblioteca de ejercicios y pizarras tácticas')} />
      <Tabs<Tab>
        value={tab}
        onChange={(v) => setParams(v === 'sesiones' ? {} : { tab: v }, { replace: true })}
        tabs={[
          { value: 'sesiones', label: t('Sesiones') },
          { value: 'ejercicios', label: t('Ejercicios') },
          { value: 'tacticas', label: t('Tácticas') },
        ]}
      />
      {tab === 'sesiones' && <SessionsTab />}
      {tab === 'ejercicios' && <ExercisesTab />}
      {tab === 'tacticas' && <TacticsTab />}
    </div>
  );
}

// ---------------------------------------------------------------------------

function SessionsTab() {
  const { team, can } = useTeam();
  const nav = useNavigate();
  const sessions = useSessions();
  const events = useSeasonEvents();
  const [filter, setFilter] = useState<'all' | 'templates'>('all');
  if (!sessions || !events) return null;
  const evById = new Map(events.map((e) => [e.id, e]));
  const today = todayISO();
  const list = sessions.filter((s) => (filter === 'templates' ? s.isTemplate : true));
  const upcoming = list.filter((s) => !s.isTemplate && (s.date ?? '') >= today).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
  const others = list.filter((s) => !upcoming.includes(s));

  const row = (s: (typeof sessions)[number]) => {
    const ev = s.eventId ? evById.get(s.eventId) : undefined;
    return (
      <Link key={s.id} to={`/preparacion/sesion/${s.id}`} className="list-item">
        <span className="ev-icon ev-training" aria-hidden>
          <Icon name="board" />
        </span>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="title">
            {s.isTemplate && <span className="badge blue">{t('Plantilla')}</span>} {s.title}
          </div>
          <div className="sub">
            {s.date ? capitalize(longDate(s.date)) : t('Sin fecha')}
            {ev ? ` · ${eventTitle(ev)}` : ''} · {s.blocks.length} {t('bloques ·')}{' '}{formatMinutes(sessionMinutes(s))}
            {s.status === 'done' && t(' · Realizada')}
          </div>
        </div>
        <Icon name="right" />
      </Link>
    );
  };

  return (
    <div className="stack">
      <div className="row between wrap">
        <div className="chips">
          <button className={'chip' + (filter === 'all' ? ' on' : '')} onClick={() => setFilter('all')}>
            {t('Todas')}</button>
          <button className={'chip' + (filter === 'templates' ? ' on' : '')} onClick={() => setFilter('templates')}>
            {t('Plantillas')}</button>
        </div>
        {can('editSessions') && (
          <button className="btn primary" onClick={async () => nav(`/preparacion/sesion/${await createSession(team.id)}`)}>
            <Icon name="plus" /> {t('Nueva sesión')}</button>
        )}
      </div>
      {!list.length && (
        <Empty icon="board" title={filter === 'templates' ? t('No hay plantillas') : t('Aún no hay sesiones')}>
          {filter === 'templates'
            ? t('Marca una sesión como plantilla para reutilizarla en otros entrenamientos.')
            : t('Crea una sesión desde aquí o desde un entrenamiento del calendario.')}
        </Empty>
      )}
      {upcoming.length > 0 && (
        <>
          <div className="section-title">
            <h2>{t('Próximas')}</h2>
          </div>
          <div className="list">{upcoming.map(row)}</div>
        </>
      )}
      {others.length > 0 && (
        <>
          <div className="section-title">
            <h2>{filter === 'templates' ? t('Plantillas') : t('Anteriores y sin fecha')}</h2>
          </div>
          <div className="list">{others.map(row)}</div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

export function matchesExercise(e: Exercise, q: string): boolean {
  if (!q) return true;
  const hay = norm([e.name, e.description, e.objectives, e.material, e.categories.join(' '), e.organization].filter(Boolean).join(' '));
  return norm(q)
    .split(/\s+/)
    .every((w) => hay.includes(w));
}

function ExercisesTab() {
  const { team, settings, can } = useTeam();
  const nav = useNavigate();
  const ui = useUI();
  const exercises = useExercises();
  const thumbs = useExerciseThumbs();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [fav, setFav] = useState(false);
  const cats = useMemo(() => {
    const present = new Set((exercises ?? []).flatMap((e) => e.categories));
    return [...settings.exerciseCategories.filter((c) => present.has(c)), ...[...present].filter((c) => !settings.exerciseCategories.includes(c))];
  }, [exercises, settings.exerciseCategories]);
  if (!exercises) return null;
  const list = exercises.filter((e) => matchesExercise(e, q) && (!cat || e.categories.includes(cat)) && (!fav || e.favorite));

  const create = async () => {
    const ex = newExercise(team.id, { name: t('Nuevo ejercicio'), categories: cat ? [cat] : [] });
    await put('exercises', ex);
    nav(`/preparacion/ejercicio/${ex.id}?nuevo=1`);
  };

  const seed = async () => {
    const n = await seedPredefinedExercises(team.id);
    ui.toast(n ? t('{n} ejercicios añadidos', { n }) : t('La biblioteca inicial ya está completa'));
  };

  return (
    <div className="stack">
      <div className="row wrap">
        <label className="searchbar">
          <Icon name="search" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Buscar por nombre, objetivo, material…')} aria-label={t('Buscar ejercicios')} />
          {q && (
            <button className="icon-btn" onClick={() => setQ('')} aria-label={t('Borrar búsqueda')}>
              <Icon name="x" />
            </button>
          )}
        </label>
        {can('editExercises') && (
          <button className="btn primary" onClick={create}>
            <Icon name="plus" /> {t('Nuevo ejercicio')}</button>
        )}
      </div>
      <div className="chips scroll" role="group" aria-label={t('Filtrar por categoría')}>
        <button className={'chip' + (fav ? ' on' : '')} onClick={() => setFav(!fav)} aria-pressed={fav}>
          <Icon name="star" size={14} /> {t('Favoritos')}</button>
        <button className={'chip' + (!cat ? ' on' : '')} onClick={() => setCat(null)}>
          {t('Todas')}</button>
        {cats.map((c) => (
          <button key={c} className={'chip' + (cat === c ? ' on' : '')} onClick={() => setCat(cat === c ? null : c)}>
            {c}
          </button>
        ))}
      </div>
      <p className="muted small">{list.length === exercises.length ? t('{n} ejercicios', { n: exercises.length }) : t('{length} de {length1} ejercicios', { length: list.length, length1: exercises.length })}</p>
      {!exercises.length && (
        <Empty icon="list" title={t('La biblioteca está vacía')}>
          {can('editExercises') && (
            <button className="btn" onClick={seed}>
              <Icon name="download" /> {t('Añadir los 66 ejercicios iniciales')}</button>
          )}
        </Empty>
      )}
      <div className="grid">
        {list.map((e) => (
          <Link key={e.id} to={`/preparacion/ejercicio/${e.id}`} className="card ex-card">
            <Thumb svg={e.boardId ? thumbs.get(e.boardId) : undefined} />
            <div className="ex-body">
              <h3>
                {e.favorite && <Icon name="star" size={14} />} {e.name || t('Sin nombre')}
              </h3>
              <div className="ex-meta">
                {e.categories.slice(0, 2).map((c) => (
                  <span key={c} className="badge">
                    {c}
                  </span>
                ))}
                {e.duration ? <span className="badge green">{e.duration} {t('min')}</span> : null}
              </div>
              {e.objectives && <p className="muted small clamp-2">{e.objectives}</p>}
            </div>
          </Link>
        ))}
      </div>
      {exercises.length > 0 && can('editExercises') && (
        <p className="muted small center">
          {t('¿Echas de menos alguno de la biblioteca inicial?')}{' '}
          <button className="link" onClick={seed}>
            {t('Recuperar los que falten')}</button>
        </p>
      )}
    </div>
  );
}

/** Miniaturas de los diagramas de ejercicio, por id de pizarra. */
function useExerciseThumbs(): Map<string, string | undefined> {
  const { team } = useTeam();
  const rows = useCol<BoardDoc>(team.id, 'boards', [['kind', '==', 'exercise']]);
  return useMemo(() => new Map((rows ?? []).map((b) => [b.id, b.thumbnail])), [rows]);
}


// ---------------------------------------------------------------------------

function TacticsTab() {
  const { team, can } = useTeam();
  const nav = useNavigate();
  const ui = useUI();
  const boards = useTacticBoards();
  const [templates, setTemplates] = useState(false);
  if (!boards) return null;

  const fromTemplate = async (key: string) => {
    const tpl = TACTICS.find((x) => x.key === key)!;
    const doc = tpl.build(team.id);
    doc.thumbnail = boardToSVG(doc, 0, 360);
    await put('boards', doc);
    setTemplates(false);
    ui.toast(t('Pizarra creada a partir de la plantilla'));
    nav(`/pizarra/${doc.id}`);
  };

  return (
    <div className="stack">
      {can('editTactics') && (
        <div className="row wrap">
          <button className="btn primary" onClick={async () => nav(`/pizarra/${await createTacticBoard(team.id)}`)}>
            <Icon name="plus" /> {t('Pizarra en blanco')}</button>
          <button className="btn" onClick={() => setTemplates(true)}>
            <Icon name="copy" /> {t('Desde una plantilla')}</button>
        </div>
      )}
      {!boards.length && (
        <Empty icon="board" title={t('Aún no hay pizarras tácticas')}>
          {t('Dibuja jugadas, sistemas, estrategia o planes de partido. Se pueden animar por momentos y exportar como imagen o vídeo.')}</Empty>
      )}
      <div className="grid">
        {boards.map((b) => (
          <Link key={b.id} to={`/pizarra/${b.id}`} className="card ex-card">
            <Thumb svg={b.thumbnail} />
            <div className="ex-body">
              <h3>{b.name}</h3>
              <div className="ex-meta">
                {b.frames.length > 1 && <span className="badge blue">{t('Animada ·')}{' '}{b.frames.length} {t('momentos')}</span>}
                <span className="muted small">{t('Editada')}{' '}{longDate(new Date(b.updatedAt).toISOString().slice(0, 10))}</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
      {templates && (
        <Modal open onClose={() => setTemplates(false)} title={t('Plantillas tácticas')} wide>
          <div className="list">
            {TACTICS.map(localizeTactic).map((tpl) => (
              <button key={tpl.key} className="list-item" onClick={() => fromTemplate(tpl.key)}>
                <div className="grow">
                  <div className="title">{tpl.name}</div>
                  <div className="sub">{tpl.summary}</div>
                </div>
                <Icon name="plus" />
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
