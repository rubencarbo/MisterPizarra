import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { BoardDoc } from '../model';
import type { BoardView } from '../view';
import { boardToSVG } from '../render-svg';
import { frameTime } from '../animation';
import { exportPNG, exportVideo } from '../export';
import type { Exercise } from '../../domain/types';
import { useDocument } from '../../data/hooks';
import { put, remove } from '../../data/repo';
import { getPref, setPref } from '../../data/prefs';
import { useTeam } from '../../state/team';
import { Icon } from '../../ui/Icon';
import { Empty, Modal, downloadBlob, slugify, useUI } from '../../ui/ui';
import { t } from '../../i18n';
import { BoardStudio } from './BoardStudio';

const SAVE_DELAY = 900;
const draftKey = (id: string) => `draft:board:${id}`;

export default function BoardEditor() {
  const { id } = useParams();
  const { team } = useTeam();
  const doc = useDocument<BoardDoc>(team.id, 'boards', id);
  if (doc === undefined) return <div className="empty">{t('Cargando pizarra…')}</div>;
  if (doc === null)
    return (
      <Empty icon="board" title={t('Esta pizarra ya no existe')}>
        <Link to="/preparacion?tab=tacticas" className="btn">
          {t('Volver')}
        </Link>
      </Empty>
    );
  return <Editor key={doc.id} initial={doc} remote={doc} />;
}

type SaveState = 'saved' | 'pending' | 'saving';

function Editor({ initial, remote }: { initial: BoardDoc; remote: BoardDoc }) {
  const { team, settings, can } = useTeam();
  const ui = useUI();
  const nav = useNavigate();
  const viewRef = useRef<BoardView | null>(null);
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const canEdit = initial.kind === 'exercise' ? can('editExercises') : can('editTactics');
  const [editing, setEditing] = useState(() => canEdit && initial.objects.length === 0);
  const [save, setSave] = useState<SaveState>('saved');
  const [exportOpen, setExportOpen] = useState(false);
  const pending = useRef<BoardDoc | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const lastWritten = useRef(initial.updatedAt);
  const exercise = useDocument<Exercise>(team.id, 'exercises', initial.exerciseId);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const d = pending.current;
    if (!d) return;
    pending.current = null;
    const now = Date.now();
    lastWritten.current = now;
    setSave('saving');
    put('boards', { ...d, thumbnail: boardToSVG(d, 0, 360), updatedAt: now })
      .then(() => {
        setPref(draftKey(d.id), undefined);
        setSave(pending.current ? 'pending' : 'saved');
      })
      .catch(() => setSave('pending'));
  }, []);

  const onCommit = useCallback(
    (d: BoardDoc) => {
      pending.current = d;
      setPref(draftKey(d.id), { doc: d, at: Date.now() });
      setSave('pending');
      rerender();
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, SAVE_DELAY);
    },
    [flush],
  );

  // Recuperación de cambios que no llegaron a guardarse, y guardado al salir.
  useEffect(() => {
    const draft = getPref<{ doc: BoardDoc; at: number }>(draftKey(initial.id));
    if (draft && draft.at > initial.updatedAt && canEdit) {
      void ui.confirm({ title: t('Hay cambios sin guardar de la última vez'), message: t('¿Quieres recuperarlos?'), confirmLabel: t('Recuperar') }).then((ok) => {
        if (ok && viewRef.current) {
          viewRef.current.setDoc(draft.doc, false);
          pending.current = draft.doc;
          flush();
        } else setPref(draftKey(initial.id), undefined);
      });
    }
    const onHide = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cambios llegados desde otro dispositivo o miembro del cuerpo técnico.
  useEffect(() => {
    const v = viewRef.current;
    if (!v || pending.current || remote.updatedAt <= lastWritten.current) return;
    lastWritten.current = remote.updatedAt;
    v.setDoc(remote, false);
  }, [remote]);

  const v = viewRef.current;
  const doc = v?.doc ?? initial;

  const back = () => {
    flush();
    if (history.length > 1) nav(-1);
    else nav(initial.kind === 'exercise' && initial.exerciseId ? `/preparacion/ejercicio/${initial.exerciseId}` : '/preparacion?tab=tacticas');
  };

  const rename = (name: string) => v?.mutate((d) => ({ ...d, name }));

  const removeBoard = async () => {
    if (!(await ui.confirm({ title: t('¿Eliminar «{name}»?', { name: doc.name }), confirmLabel: t('Eliminar'), danger: true }))) return;
    pending.current = null;
    window.clearTimeout(timer.current);
    await remove('boards', team.id, doc.id);
    if (exercise) await put('exercises', { ...exercise, boardId: undefined, updatedAt: Date.now() });
    setPref(draftKey(doc.id), undefined);
    nav(-1);
    ui.toast(t('Pizarra eliminada'), { label: t('Deshacer'), run: () => void put('boards', doc) });
  };

  const duplicate = async () => {
    flush();
    const now = Date.now();
    const copy: BoardDoc = { ...structuredClone(doc), id: crypto.randomUUID(), name: t('{name} (copia)', { name: doc.name }), kind: 'tactic', exerciseId: undefined, createdAt: now, updatedAt: now };
    copy.thumbnail = boardToSVG(copy, 0, 360);
    await put('boards', copy);
    nav(`/pizarra/${copy.id}`, { replace: true });
    ui.toast(t('Copia creada en Tácticas'));
  };

  return (
    <div className={'editor' + (editing ? ' editing' : '')}>
      <header className="ed-head">
        <button className="icon-btn" onClick={back} aria-label={t('Volver')}>
          <Icon name="left" />
        </button>
        {editing ? (
          <input className="ed-name" value={doc.name} onChange={(e) => rename(e.target.value)} aria-label={t('Nombre de la pizarra')} />
        ) : (
          <h1 className="ed-title">{doc.name}</h1>
        )}
        <span className={'ed-save ' + save} aria-live="polite">
          {save === 'saved' ? (navigator.onLine ? t('Guardado') : t('Guardado en el dispositivo')) : t('Guardando…')}
        </span>
        <div className="ed-head-actions">
          <button className="icon-btn" onClick={() => setExportOpen(true)} aria-label={t('Exportar imagen o vídeo')} title={t('Exportar')}>
            <Icon name="download" />
          </button>
          {canEdit && (
            <MoreMenu
              items={[
                { label: t('Duplicar como táctica'), icon: 'copy', run: duplicate },
                ...(initial.kind === 'tactic' ? [{ label: t('Eliminar pizarra'), icon: 'trash', run: removeBoard, danger: true }] : []),
              ]}
            />
          )}
        </div>
      </header>

      <BoardStudio
        className="ed-studio"
        initial={initial}
        editing={editing}
        onEditingChange={setEditing}
        canEdit={canEdit}
        onCommit={onCommit}
        viewRef={viewRef}
        level={settings.boardComplexity}
        animation={settings.modules.boardAdvanced}
      />

      {exportOpen && v && <ExportModal v={v} video={settings.modules.boardAdvanced} onClose={() => setExportOpen(false)} />}
    </div>
  );
}

// ---------------------------------------------------------------------------

function MoreMenu({ items }: { items: { label: string; icon: string; run: () => void; danger?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="ed-menu">
      <button className="icon-btn" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} aria-label={t('Más opciones')}>
        <Icon name="more" />
      </button>
      {open && (
        <>
          <div className="ed-menu-backdrop" onClick={() => setOpen(false)} />
          <div className="ed-menu-list" role="menu">
            {items.map((i) => (
              <button
                key={i.label}
                role="menuitem"
                className={i.danger ? 'danger' : ''}
                onClick={() => {
                  setOpen(false);
                  i.run();
                }}
              >
                <Icon name={i.icon} /> {i.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ExportModal({ v, video: allowVideo, onClose }: { v: BoardView; video: boolean; onClose: () => void }) {
  const ui = useUI();
  const doc = v.doc;
  const anim = doc.frames.length > 1;
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const base = slugify(doc.name);

  useEffect(() => () => abort.current?.abort(), []);

  const png = async () => {
    const time = v.playing ? v.time : frameTime(doc.frames, v.frameIndex);
    const blob = await exportPNG(doc, time, v.trails, 1920, v.view3d);
    setResult({ blob, name: `${base}${anim ? `-${v.frameIndex + 1}` : ''}.png` });
  };

  const video = async () => {
    abort.current = new AbortController();
    setProgress(0);
    try {
      const r = await exportVideo(doc, { speed: v.speed, trails: v.trails, view3d: v.view3d, onProgress: setProgress, signal: abort.current.signal });
      setResult({ blob: r.blob, name: `${base}.${r.ext}` });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') ui.toast((e as Error).message || t('No se pudo exportar el vídeo'));
    } finally {
      setProgress(null);
    }
  };

  const file = result ? new File([result.blob], result.name, { type: result.blob.type }) : null;
  const canShare = !!file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });

  return (
    <Modal open onClose={onClose} title={t('Exportar')}>
      <div className="stack">
        {!result && progress === null && (
          <>
            <button className="choice" onClick={png}>
              <strong>
                <Icon name="image" /> {t('Imagen PNG')}
              </strong>
              <span>{anim ? t('Momento {n} tal como se ve ahora', { n: v.frameIndex + 1 }) : t('Alta resolución, lista para compartir o imprimir')}</span>
            </button>
            {allowVideo && (
              <button className="choice" onClick={video} disabled={!anim}>
                <strong>
                  <Icon name="film" /> {t('Vídeo de la animación')}
                </strong>
                <span>{anim ? t('MP4 (o WebM si el navegador no admite MP4) · velocidad {s}×', { s: v.speed }) : t('Añade momentos para crear una animación')}</span>
              </button>
            )}
          </>
        )}
        {progress !== null && (
          <div className="stack">
            <p>{t('Generando vídeo… {p} %', { p: Math.round(progress * 100) })}</p>
            <div className="bar">
              <span style={{ width: `${progress * 100}%`, background: 'var(--brand)' }} />
            </div>
            <button className="btn" onClick={() => abort.current?.abort()}>
              {t('Cancelar')}
            </button>
          </div>
        )}
        {result && file && (
          <div className="stack">
            <p>
              <strong>{result.name}</strong> · {(result.blob.size / 1024 / 1024).toFixed(1)} MB
            </p>
            <div className="row wrap">
              <button className="btn primary" onClick={() => downloadBlob(result.blob, result.name)}>
                <Icon name="download" /> {t('Descargar')}
              </button>
              {canShare && (
                <button className="btn" onClick={() => navigator.share({ files: [file], title: doc.name }).catch(() => undefined)}>
                  <Icon name="share" /> {t('Compartir')}
                </button>
              )}
              <button className="btn ghost" onClick={() => setResult(null)}>
                {t('Otra exportación')}
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
