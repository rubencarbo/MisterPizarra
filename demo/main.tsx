import './demo.css';
import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { BoardDoc } from '../src/board/model';
import type { BoardView } from '../src/board/view';
import { boardToSVG } from '../src/board/render-svg';
import { viewSize } from '../src/board/geometry';
import { BoardStudio } from '../src/board/editor/BoardStudio';
import { ExportDialog, downloadFile, type SaveFile } from '../src/board/editor/ExportDialog';
import { NameField } from '../src/board/editor/NameField';
import { Icon } from '../src/ui/Icon';
import { PREDEFINED } from '../src/domain/predefined';
import { buildPredefined } from '../src/domain/buildPredefined';
import { TACTICS } from '../src/domain/tacticTemplates';
import { newBoard } from '../src/board/factory';
import { keepOnlyFrame } from '../src/board/ops';
import { localizeExercise, localizeTactic } from '../src/domain/localize';
import { LANGS, msg, setLang, t, tn, useLang, type Lang } from '../src/i18n';
import { deletePlay, savePlay, useSaved, type SavedKind, type SavedPlay } from './saved';
import { ConfirmDialog, SaveDialog, type SaveRequest } from './SaveDialog';

interface Item {
  kind: 'ex' | 'tac' | 'blank' | 'mine';
  key: string;
  name: string;
  cats: string[];
  search: string;
  make: () => BoardDoc;
  thumb: string;
  facts: [string, string][];
  sections: [string, string | string[] | undefined][];
  /** Lo que el usuario ha guardado (pestaña «Guardadas»). */
  saved?: SavedPlay;
}

const KIND_LABEL: Record<SavedKind, string> = { tac: msg('Táctica'), ex: msg('Ejercicio'), form: msg('Formación') };

/** Lo guardado, como un elemento más de la biblioteca. */
function savedItem(p: SavedPlay): Item {
  const d = p.details;
  const kind = t(KIND_LABEL[p.kind]);
  const facts: [string, string][] = [[t('Tipo'), kind]];
  if (p.doc.frames.length > 1) facts.push([t('Momentos'), String(p.doc.frames.length)]);
  if (d.duration) facts.push([t('Duración'), `${d.duration} min`]);
  if (d.players) facts.push([t('Participantes'), d.players]);
  if (d.space) facts.push([t('Espacio'), d.space]);
  if (d.material) facts.push([t('Material'), d.material]);
  const lines = (x?: string) => x?.split('\n').map((l) => l.trim()).filter(Boolean);
  const sections: Item['sections'] =
    p.kind === 'ex'
      ? [
          [t('Objetivo'), d.idea],
          [t('Cómo se juega'), d.text],
        ]
      : p.kind === 'tac'
        ? [
            [t('Idea'), d.idea],
            [t('Claves'), lines(d.text)],
          ]
        : [];
  return {
    kind: 'mine',
    key: 'mine:' + p.id,
    name: p.name,
    cats: [kind],
    search: [p.name, d.idea, d.text, d.material, kind].join(' ').toLowerCase(),
    make: () => structuredClone(p.doc),
    thumb: boardToSVG(p.doc, p.doc.frames.length - 1, 168),
    facts,
    sections,
    saved: p,
  };
}

/** Solo la formación: dónde está cada jugador en el momento que se ve, sin flechas ni movimiento. */
function formationDoc(doc: BoardDoc, frameIndex: number): BoardDoc {
  const one = keepOnlyFrame(doc, frameIndex);
  return { ...one, objects: one.objects.filter((o) => o.type === 'player') };
}

const TEAM = 'demo';

const BLANK = 'blank';

function blankItem(): Item {
  return {
    kind: 'blank',
    key: BLANK,
    name: t('Pizarra en blanco'),
    cats: [],
    search: '',
    make: () => newBoard(TEAM, 'tactic', t('Pizarra en blanco')),
    thumb: '',
    facts: [[t('Tipo'), t('Pizarra en blanco')]],
    sections: [
      [
        t('Cómo empezar'),
        [
          t('Elige qué parte del campo se ve con el botón «Campo»; el botón de arriba a la izquierda lo gira.'),
          t('Toca jugadores, balón y material en la barra de abajo para añadirlos (o arrástralos a su sitio).'),
          t('Elige «Con movimiento» si quieres una jugada animada, o déjala «Estática» (una sola imagen).'),
          t('Despliega «Flechas» y arrastra desde los jugadores: con movimiento, cada pase, conducción o carrera mueve sus fichas. El «?» lo explica paso a paso.'),
        ],
      ],
    ],
  };
}

function buildItems(): Item[] {
  const items: Item[] = [blankItem()];
  for (const raw of TACTICS) {
    const x = localizeTactic(raw);
    const doc = raw.build(TEAM);
    items.push({
      kind: 'tac',
      key: x.key,
      name: x.name,
      cats: [t('Táctica')],
      search: `${x.name} ${x.summary}`.toLowerCase(),
      make: () => raw.build(TEAM),
      thumb: boardToSVG(doc, doc.frames.length - 1, 168),
      facts: [
        [t('Tipo'), t('Recurso táctico')],
        [t('Momentos'), String(doc.frames.length)],
      ],
      sections: [
        [t('Idea'), x.summary],
        [t('Claves'), x.points],
      ],
    });
  }
  for (const raw of PREDEFINED) {
    const p = localizeExercise(raw);
    const built = buildPredefined(TEAM, p);
    const cats = p.categories;
    items.push({
      kind: 'ex',
      key: p.key,
      name: p.name,
      cats,
      search: [p.name, p.description, p.objectives, p.material, cats.join(' ')].join(' ').toLowerCase(),
      make: () => buildPredefined(TEAM, p).board!,
      thumb: boardToSVG(built.board!, built.board!.frames.length - 1, 168),
      facts: [
        [t('Duración'), `${p.duration} min`],
        [t('Participantes'), p.players],
        [t('Espacio'), p.space],
        [t('Material'), p.material],
      ],
      sections: [
        [t('Objetivo'), p.objectives],
        [t('Organización'), p.organization],
        [t('Desarrollo'), p.development],
        [t('Reglas'), p.rules],
        [t('Puntos de corrección'), p.coachingPoints],
        [t('Para simplificar'), p.easier],
        [t('Para aumentar la dificultad'), p.harder],
      ],
    });
  }
  return items;
}

/**
 * En pantallas estrechas el alto del campo sigue su proporción para no dejar
 * hueco vacío. Al editar, se reserva sitio para la barra de arriba, los
 * momentos y la barra de fichas: todo cabe en la pantalla del móvil.
 */
function useBoardHeight(doc: BoardDoc | undefined, editing: boolean): number | undefined {
  const [h, setH] = useState<number>();
  // Alto de las barras de la pizarra (cambia al editar, al desplegar las flechas…):
  // al editar en el móvil, el campo ocupa lo que dejan libre.
  const [chrome, setChrome] = useState(0);
  useEffect(() => {
    const studio = document.querySelector('.demo-studio .studio');
    const stage = studio?.querySelector('.st-stage');
    if (!studio || !stage) return;
    const measure = () => setChrome(Math.round(studio.getBoundingClientRect().height - stage.getBoundingClientRect().height));
    const ro = new ResizeObserver(measure);
    ro.observe(studio);
    measure();
    return () => ro.disconnect();
  }, []);
  const anim = (doc?.frames.length ?? 1) > 1;
  useEffect(() => {
    const calc = () => {
      if (!doc || window.innerWidth >= 760) return setH(undefined);
      const sz = viewSize(doc.pitch);
      const w = Math.min(window.innerWidth, 1600) - 24;
      const ideal = w * (sz.h / sz.w) * 1.08 + 16;
      const room = editing ? window.innerHeight - Math.max(chrome, anim ? 268 : 224) - 12 : window.innerHeight * 0.7;
      setH(Math.round(Math.max(220, Math.min(ideal, room))));
    };
    calc();
    window.addEventListener('resize', calc);
    return () => window.removeEventListener('resize', calc);
  }, [doc, editing, anim, chrome]);
  return h;
}

/** Al empezar a editar en el móvil, la pizarra ocupa la pantalla (con sus barras a mano). */
function showStudio() {
  if (window.innerWidth >= 760) return;
  requestAnimationFrame(() => document.querySelector('.demo-studio')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

// En Claude, la página no puede descargar archivos por sí misma: lo hace la
// capacidad «downloads», que pide confirmación al usuario. Fuera de Claude,
// descarga normal del navegador.
type Downloads = { save: (r: { filename: string; data: Blob }) => Promise<{ status: string }> };
const claudeApi = (window as unknown as { claude?: { use?: (name: string) => Promise<unknown> } }).claude;
let downloads: Downloads | null | undefined;
if (claudeApi?.use) claudeApi.use('downloads').then((d) => (downloads = (d as Downloads | null) ?? null), () => (downloads = null));

const saveFile: SaveFile = async (blob, filename) => {
  if (!claudeApi?.use) return downloadFile(blob, filename);
  if (downloads === undefined) return { ok: false, message: t('Preparando la descarga; vuelve a intentarlo en unos segundos') };
  if (!downloads) return { ok: false, message: t('En esta vista no se puede descargar el archivo') };
  try {
    await downloads.save({ filename, data: blob });
    return { ok: true };
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'declined') return { ok: false, declined: true };
    if (code === 'rate_limited') return { ok: false, message: t('Espera un momento y vuelve a intentarlo') };
    if (code === 'host_unavailable') return { ok: false, message: t('Esta app no puede guardar archivos: abre la pizarra en un navegador o en el ordenador') };
    return { ok: false, message: t('No se ha podido guardar el archivo') };
  }
};

function Demo() {
  const lang = useLang();
  const builtIn = useMemo(() => buildItems(), [lang]);
  const saved = useSaved();
  const savedItems = useMemo(() => (saved.list ?? []).map(savedItem), [saved.list, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const items = useMemo(() => [...builtIn, ...savedItems], [builtIn, savedItems]);
  const docs = useRef(new Map<string, BoardDoc>());
  // Cómo estaba cada pizarra al abrirla o al guardarla: si no ha cambiado, se
  // puede vaciar o restablecer sin preguntar.
  const clean = useRef(new Map<string, BoardDoc>());
  const viewRef = useRef<BoardView | null>(null);
  // Pruebas automáticas (solo con ?debug en la dirección): acceso a la pizarra.
  if (location.search.includes('debug')) (window as unknown as { __view?: () => BoardView | null }).__view = () => viewRef.current;
  const [tab, setTab] = useState<'ex' | 'tac' | 'mine'>('tac');
  const [cat, setCat] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [currentKey, setCurrentKey] = useState('salida-de-tres');
  const [editing, setEditing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [saving, setSaving] = useState<null | { then?: () => void }>(null);
  const [asking, setAsking] = useState<null | { title: string; message?: string; confirm: string; run: () => void; save?: boolean }>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const [, setTick] = useState(0);
  const say = (text: string) => {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  };

  const current = items.find((i) => i.key === currentKey) ?? items[0];
  const getDoc = (it: Item) => {
    if (!docs.current.has(it.key)) {
      const d = it.make();
      docs.current.set(it.key, d);
      clean.current.set(it.key, d);
    }
    return docs.current.get(it.key)!;
  };
  const doc = viewRef.current?.doc ?? getDoc(current);
  const boardH = useBoardHeight(doc, editing);

  // Al cambiar de idioma se rehacen los diagramas (nombres y textos traducidos).
  const firstLang = useRef(lang);
  useEffect(() => {
    if (lang === firstLang.current) return;
    firstLang.current = lang;
    docs.current.clear();
    clean.current.clear();
    viewRef.current?.setDoc(getDoc(current));
    setTick((x) => x + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const select = (it: Item) => {
    setCurrentKey(it.key);
    const v = viewRef.current;
    if (!v) return;
    v.setDoc(getDoc(it));
    if (!editing && v.doc.frames.length > 1) setTimeout(() => v.play(), 350);
    if (window.innerWidth < 1180) document.querySelector('.stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const startBlank = () => {
    docs.current.delete(BLANK);
    clean.current.delete(BLANK);
    setCurrentKey(BLANK);
    const blank = items.find((i) => i.key === BLANK)!;
    viewRef.current?.setDoc(getDoc(blank));
    setEditing(true);
    if (window.innerWidth < 760) showStudio();
    else if (window.innerWidth < 1180) document.querySelector('.stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const rename = (name: string) => viewRef.current?.mutate((d) => ({ ...d, name }));

  const doReset = (it: Item = current) => {
    setAsking(null);
    docs.current.delete(it.key);
    clean.current.delete(it.key);
    setCurrentKey(it.key);
    viewRef.current?.setDoc(getDoc(it));
    setTick((x) => x + 1);
  };
  // Vaciar o restablecer: si hay cambios sin guardar, antes se pregunta.
  const reset = () => {
    const d = viewRef.current?.doc ?? doc;
    const unsaved = d !== clean.current.get(current.key) && (current.kind !== 'blank' || d.objects.length > 0);
    if (!unsaved) return doReset();
    const blank = current.kind === 'blank';
    const it = current;
    setAsking({
      title: blank ? t('¿Vaciar la pizarra?') : current.kind === 'mine' ? t('¿Volver a como lo guardaste?') : t('¿Volver al diagrama original?'),
      message: t('Lo que no hayas guardado se perderá.'),
      confirm: blank ? t('Vaciar') : t('Restablecer'),
      run: () => doReset(it),
      save: true,
    });
  };

  const defaultKind: SavedKind = current.kind === 'ex' ? 'ex' : current.saved?.kind ?? 'tac';
  const save = async (r: SaveRequest) => {
    const v = viewRef.current;
    if (!v) return;
    const existing = current.saved && !r.asNew ? current.saved : undefined;
    const id = existing?.id ?? crypto.randomUUID();
    const base = r.kind === 'form' ? formationDoc(v.doc, v.frameIndex) : v.doc;
    const stored: BoardDoc = { ...base, name: r.name, thumbnail: undefined };
    const play: SavedPlay = { id, kind: r.kind, name: r.name, doc: structuredClone(stored), details: r.details, savedAt: Date.now() };
    try {
      await savePlay(play);
    } catch {
      say(t('No se ha podido guardar. Vuelve a intentarlo.'));
      return;
    }
    const then = saving?.then;
    setSaving(null);
    if (r.kind === 'form') {
      // La formación se guarda aparte: la pizarra que se ve sigue igual.
      say(t('Formación guardada en «Guardadas»'));
    } else {
      // Lo que se ve es ya lo guardado: el nombre y la pizarra quedan como en «Guardadas».
      const key = 'mine:' + id;
      if (v.doc.name !== r.name) v.mutate((d) => ({ ...d, name: r.name }));
      docs.current.set(key, v.doc);
      clean.current.set(key, v.doc);
      // El elemento de antes (ejemplo o pizarra en blanco) ya no tiene nada sin guardar.
      if (current.key !== key) {
        docs.current.delete(current.key);
        clean.current.delete(current.key);
      }
      setCurrentKey(key);
      say(existing ? t('Cambios guardados') : t('Guardada en «Guardadas»'));
    }
    setTab('mine');
    then?.();
  };

  const removeSaved = (it: Item) =>
    setAsking({
      title: t('¿Borrar «{name}»?', { name: it.name }),
      message: t('Se borra de «Guardadas». No se puede deshacer.'),
      confirm: t('Borrar'),
      run: async () => {
        setAsking(null);
        try {
          await deletePlay(it.saved!.id);
        } catch {
          say(t('No se ha podido borrar. Vuelve a intentarlo.'));
          return;
        }
        docs.current.delete(it.key);
        clean.current.delete(it.key);
        if (it.key === current.key) {
          // Lo que se ve se queda como pizarra sin guardar.
          const d = viewRef.current?.doc;
          if (d) docs.current.set(BLANK, d);
          setCurrentKey(BLANK);
        }
        say(t('Borrada'));
      },
    });

  const allCats = useMemo(() => [...new Set(items.filter((i) => i.kind === 'ex').flatMap((i) => i.cats))], [items]);
  const q = query.trim().toLowerCase();
  const list = items.filter((i) => i.kind === tab && (tab !== 'ex' || !cat || i.cats.includes(cat)) && (!q || i.search.includes(q)));
  const frames = doc.frames.length;

  return (
    <>
      <header className="top">
        <div className="brand">
          <svg viewBox="0 0 64 64" width="22" height="22" aria-hidden="true">
            <rect width="64" height="64" rx="14" fill="#facc15" />
            <rect x="9" y="14" width="46" height="36" rx="3" fill="none" stroke="#0f3d22" strokeWidth="4" />
            <line x1="32" y1="14" x2="32" y2="50" stroke="#0f3d22" strokeWidth="4" />
            <circle cx="32" cy="32" r="6" fill="none" stroke="#0f3d22" strokeWidth="4" />
          </svg>
          <h1>{t('Pizarra táctica')}</h1>
          <span className="sub">{t('Mister Pizarra · demostración')}</span>
        </div>
        <div className="mode" role="radiogroup" aria-label={t('Idioma')}>
          {LANGS.map((l) => (
            <button key={l.value} role="radio" aria-checked={lang === l.value} className={lang === l.value ? 'on' : ''} onClick={() => setLang(l.value as Lang)} title={l.label}>
              {l.short}
            </button>
          ))}
        </div>
      </header>

      <div className="wrap">
        <section className="stage" aria-label={t('Pizarra')}>
          <div className="stage-head">
            <div className="grow title-line">
              <NameField value={doc.name || current.name} onSave={rename} />
              <span className="meta tag">
                {current.cats[0] && <span className="meta-cat">{current.cats[0]} · </span>}
                {frames > 1 ? tn(frames, '{n} momento', '{n} momentos') : t('Estática')}
              </span>
            </div>
            <div className="stage-actions">
              <button className="btn primary export" onClick={() => setExporting(true)} title={t('Exportar imagen o vídeo')} aria-label={t('Exportar')}>
                <Icon name="download" size={18} /> <span className="lbl">{t('Exportar')}</span>
              </button>
              <button className="btn save" onClick={() => setSaving({})} title={t('Guardar la jugada, el ejercicio o la formación')}>
                <Icon name="save" size={18} /> {t('Guardar')}
              </button>
              {current.kind !== 'blank' && (
                <button className="btn" onClick={startBlank}>
                  <span aria-hidden="true">+</span> <span className="lbl-long">{t('Pizarra en blanco')}</span>
                  <span className="lbl-short">{t('Nueva')}</span>
                </button>
              )}
              <button className="btn ghost" onClick={() => reset()} title={current.kind === 'blank' ? t('Vaciar la pizarra') : t('Volver al diagrama original')}>
                {current.kind === 'blank' ? t('Vaciar') : t('Restablecer')}
              </button>
            </div>
          </div>
          <div className="demo-studio" style={boardH ? ({ '--board-h': `${boardH}px` } as React.CSSProperties) : undefined}>
            <BoardStudio
              initial={doc}
              editing={editing}
              onEditingChange={(e) => {
                setEditing(e);
                setTick((x) => x + 1);
                if (e) showStudio();
              }}
              onCommit={(d) => {
                docs.current.set(current.key, d);
                setTick((x) => x + 1);
              }}
              viewRef={viewRef}
              level="intermediate"
              touchScroll
            />
          </div>
          {exporting && viewRef.current && <ExportDialog v={viewRef.current} save={saveFile} onClose={() => setExporting(false)} />}
          {saving && viewRef.current && <SaveDialog doc={viewRef.current.doc} defaultKind={defaultKind} existing={current.saved} onSave={save} onClose={() => setSaving(null)} />}
          {asking && (
            <ConfirmDialog
              title={asking.title}
              message={asking.message}
              confirm={asking.confirm}
              onConfirm={asking.run}
              onClose={() => setAsking(null)}
              extra={asking.save ? { label: t('Guardar antes'), run: () => (setSaving({ then: asking.run }), setAsking(null)) } : undefined}
            />
          )}
          <div className={'demo-toast' + (toast ? ' on' : '')} role="status" aria-live="polite">
            {toast}
          </div>
        </section>

        <aside className="lib" aria-label={t('Biblioteca')}>
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'ex'} className={tab === 'ex' ? 'on' : ''} onClick={() => setTab('ex')}>
              {t('Ejercicios')} <b>{items.filter((i) => i.kind === 'ex').length}</b>
            </button>
            <button role="tab" aria-selected={tab === 'tac'} className={tab === 'tac' ? 'on' : ''} onClick={() => setTab('tac')}>
              {t('Tácticas')} <b>{items.filter((i) => i.kind === 'tac').length}</b>
            </button>
            <button role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}>
              {t('Guardadas')} <b>{savedItems.length}</b>
            </button>
          </div>
          <label className="search">
            <span className="sr">{t('Buscar')}</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Buscar ejercicio, material, objetivo…')} autoComplete="off" />
          </label>
          {tab === 'ex' && (
            <div className="cats">
              <button className={!cat ? 'on' : ''} onClick={() => setCat(null)}>
                {t('Todas')}
              </button>
              {allCats.map((c) => (
                <button key={c} className={c === cat ? 'on' : ''} onClick={() => setCat(c)}>
                  {c}
                </button>
              ))}
            </div>
          )}
          {tab === 'mine' && saved.where && (
            <p className="mine-note">
              {saved.where === 'claude'
                ? t('Solo tú ves lo que guardas aquí.')
                : saved.where === 'browser'
                  ? t('Se guarda en este navegador.')
                  : t('En este navegador no se puede guardar: se perderá al cerrar la página.')}
            </p>
          )}
          <ul className="list">
            {list.length ? (
              list.map((i) => (
                <li key={i.key} className={i.saved ? 'mine' : undefined}>
                  <button className={'item' + (i.key === current.key ? ' on' : '')} aria-current={i.key === current.key} onClick={() => select(i)}>
                    <span className="th" dangerouslySetInnerHTML={{ __html: i.thumb }} />
                    <span>
                      <strong>{i.name}</strong>
                      <small>{i.cats.join(' · ')}</small>
                    </span>
                  </button>
                  {i.saved && (
                    <button className="del" onClick={() => removeSaved(i)} aria-label={t('Borrar «{name}»', { name: i.name })} title={t('Borrar')}>
                      <Icon name="trash" size={18} />
                    </button>
                  )}
                </li>
              ))
            ) : tab === 'mine' ? (
              <li className="empty">
                {saved.list === null
                  ? saved.slow
                    ? t('No se puede cargar ahora; vuelve a intentarlo más tarde.')
                    : t('Cargando…')
                  : q
                    ? t('No hay resultados con ese filtro.')
                    : t('Aún no has guardado nada. Crea o cambia una pizarra y pulsa «Guardar».')}
              </li>
            ) : (
              <li className="empty">{t('No hay resultados con ese filtro.')}</li>
            )}
          </ul>
        </aside>

        <aside className="info" aria-label={t('Ficha')}>
          <h3>{current.name}</h3>
          {/* La explicación, plegada: se abre si se quiere leer. */}
          <details className="explain" key={current.key}>
            <summary>{current.kind === 'ex' || current.saved?.kind === 'ex' ? t('Ver la explicación del ejercicio') : current.kind === 'blank' ? t('Cómo empezar') : t('Ver la explicación')}</summary>
            <div className="facts">
              {current.facts.map(([k, val]) => (
                <div key={k} className="fact">
                  <span>{k}</span>
                  <b>{val}</b>
                </div>
              ))}
            </div>
            {current.sections.map(([title, body]) =>
              body && body.length ? (
                <div key={title} className="sec">
                  <h4>{title}</h4>
                  {Array.isArray(body) ? (
                    <ul>
                      {body.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>{body}</p>
                  )}
                </div>
              ) : null,
            )}
          </details>
          <details className="howto">
            <summary>{t('Cómo se usa la pizarra')}</summary>
            <ul>
              <li>
                <b>{t('Ver:')}</b> {t('elige un ejercicio o una táctica y pulsa reproducir.')}
              </li>
              <li>
                <b>{t('Ampliar y mover el campo:')}</b> {t('con dos dedos (pellizca para ampliar). Un solo dedo no mueve el campo. Con ratón: Ctrl + rueda.')}
              </li>
              <li>
                <b>{t('Desde cero:')}</b> {t('pulsa «+ Pizarra en blanco» y añade jugadores, balón y material.')}
              </li>
              <li>
                <b>{t('Editar:')}</b> {t('pulsa «Editar». Toca una ficha de la barra de abajo para añadirla (o arrástrala a su sitio); para moverlas, púlsalas y arrástralas. Toca el nombre de la pizarra para cambiarlo.')}
              </li>
              <li>
                <b>{t('Opciones de una ficha:')}</b> {t('un toque la selecciona; si la dejas pulsada (o clic derecho) aparecen encima sus opciones: dorsal, color, duplicar, borrar…')}
              </li>
              <li>
                <b>{t('Girar el campo:')}</b> {t('el botón de arriba a la izquierda lo gira de 90° en 90° (vertical u horizontal, hacia un lado o el otro).')}
              </li>
              <li>
                <b>{t('Vista 3D:')}</b> {t('elige «2D | 3D» debajo del campo para verlo en perspectiva, con las fichas en relieve; en 3D, el botón de girar mueve la cámara alrededor del campo. Es para ver y reproducir: al pulsar «Editar» se pasa al plano (2D) y, con «Listo», vuelve el 3D.')}
              </li>
              <li>
                <b>{t('Jugadores y porteros:')}</b> {t('rojo, azul y comodín (amarillo), y «Portero» (el del rojo y, si ya está, el del azul, en forma de hexágono). Deja pulsada una ficha de equipo de la barra para cambiar su color o ponerle rayas: se queda para tus pizarras nuevas.')}
              </li>
              <li>
                <b>{t('Flechas:')}</b> {t('toca «Flechas» para desplegar Pase, Conducción, Carrera y Tiro, y arrastra desde el jugador. Con movimiento, cada flecha mueve sus fichas al momento siguiente; si sigues desde quien recibe, la jugada avanza sola. El «?» lo explica con ejemplos.')}
              </li>
              <li>
                <b>{t('Guardar:')}</b> {t('pulsa «Guardar» y ponle un nombre; elige si es una táctica, un ejercicio o solo la formación (dónde está cada jugador, para empezar otras jugadas). Los detalles son opcionales. Lo encontrarás en «Guardadas».')}
              </li>
              <li>
                <b>{t('Exportar:')}</b> {t('pulsa «Exportar». Si la pizarra es estática se crea una imagen; si tiene movimiento, un vídeo (o la imagen del momento que ves). Antes eliges si la quieres en 2D o en 3D, con una vista previa de cada una.')}
              </li>
              <li>
                <b>{t('Animar:')}</b> {t('al editar, justo debajo del campo, elige «Con movimiento» y dibuja flechas. También puedes ir a un momento y arrastrar las fichas a su nuevo sitio. Pulsa reproducir para verlo.')}
              </li>
            </ul>
          </details>
        </aside>
      </div>
      <footer className="foot">{t('Ejercicios y jugadas de ejemplo de la biblioteca inicial de la app; todo es editable. Lo que quieras conservar, guárdalo con «Guardar».')}</footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Demo />
  </StrictMode>,
);
