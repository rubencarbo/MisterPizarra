/**
 * Exportar la pizarra. Se pregunta al usuario:
 * 1. Qué: una pizarra estática sale como imagen; una con movimiento, como
 *    vídeo (o, si se prefiere, la imagen del momento que se ve).
 * 2. Cómo: en 2D (plano) o en 3D (perspectiva), con una vista previa de cada una.
 * Luego se genera el archivo, se muestra y se guarda. Sirve a la app y a la
 * demo: quien lo usa decide cómo se guarda el archivo (`save`).
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react';
import { createPortal } from 'react-dom';
import type { BoardDoc } from '../model';
import type { BoardView } from '../view';
import { angleOrientation, type View3D } from '../geometry';
import { frameTime, totalDuration } from '../animation';
import { exportPNG, exportSize, exportVideo, renderBoard } from '../export';
import { Icon } from '../../ui/Icon';
import { t } from '../../i18n';
import './studio.css';

/** Resultado de guardar: guardado, el usuario dijo que no, o aquí no se puede (con explicación). */
export type SaveOutcome = { ok: true } | { ok: false; declined?: boolean; message?: string };
export type SaveFile = (blob: Blob, filename: string) => Promise<SaveOutcome>;

/** Guardado normal del navegador (enlace de descarga). */
export const downloadFile: SaveFile = async (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { ok: true };
};

type Kind = 'video' | 'image';
type Dim = '2d' | '3d';

interface Props {
  v: BoardView;
  onClose: () => void;
  /** Se puede exportar vídeo (en la app puede estar desactivado). */
  allowVideo?: boolean;
  /** Cómo se guarda el archivo (por defecto, descarga del navegador). */
  save?: SaveFile;
  /** Ofrecer «Compartir» si el navegador lo permite. */
  share?: boolean;
}

function slug(s: string): string {
  return (
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase() || 'pizarra'
  );
}

const mb = (n: number) => (n / 1024 / 1024).toFixed(1).replace('.', ',');

export function ExportDialog({ v, onClose, allowVideo = true, save = downloadFile, share = false }: Props) {
  // Lo que se exporta es la pizarra tal como se ve ahora (con su giro).
  const doc = useMemo<BoardDoc>(() => {
    const a = v.angle;
    return { ...v.doc, pitch: { ...v.doc.pitch, angle: a, orientation: angleOrientation(a) } };
  }, [v]);
  const anim = doc.frames.length > 1;
  const videoOk = anim && allowVideo;
  const time = v.playing ? v.time : frameTime(doc.frames, v.frameIndex);
  const moment = v.frameIndex + 1;
  const view3d: View3D = { yaw: v.view3d?.yaw ?? v.lastYaw };

  const [kind, setKind] = useState<Kind>(videoOk ? 'video' : 'image');
  const [dim, setDim] = useState<Dim>(v.view3d ? '3d' : '2d');
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SaveOutcome | null>(null);
  const abort = useRef<AbortController | null>(null);
  const first = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    v.pause();
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      abort.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result]);

  const close = () => {
    abort.current?.abort();
    onClose();
  };

  const seconds = Math.round((totalDuration(doc.frames) / (v.speed || 1) + 1) * 10) / 10;
  const base = slug(doc.name) + (kind === 'image' && anim ? `-momento-${moment}` : '') + (dim === '3d' ? '-3d' : '');

  const create = async () => {
    setError(null);
    setSaved(null);
    const v3 = dim === '3d' ? view3d : null;
    abort.current = new AbortController();
    setProgress(0);
    try {
      if (kind === 'image') {
        const blob = await exportPNG(doc, time, v.trails, 1920, v3);
        setResult({ blob, name: `${base}.png`, url: URL.createObjectURL(blob) });
      } else {
        const r = await exportVideo(doc, { speed: v.speed, trails: v.trails, view3d: v3, onProgress: setProgress, signal: abort.current.signal });
        setResult({ blob: r.blob, name: `${base}.${r.ext}`, url: URL.createObjectURL(r.blob) });
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message || (kind === 'video' ? t('No se pudo exportar el vídeo') : t('No se pudo generar la imagen')));
    } finally {
      setProgress(null);
    }
  };

  const doSave = async () => {
    if (!result) return;
    try {
      setSaved(await save(result.blob, result.name));
    } catch (e) {
      setSaved({ ok: false, message: (e as Error).message });
    }
  };

  const file = result ? new File([result.blob], result.name, { type: result.blob.type }) : null;
  const canShare = share && !!file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  const working = progress !== null;

  return createPortal(
    <div className="st-dialog-back" onMouseDown={(e) => e.target === e.currentTarget && !working && close()}>
      <div className="st-dialog" role="dialog" aria-modal="true" aria-label={t('Exportar')}>
        <div className="st-dialog-head">
          <h2>{result ? (result.name.endsWith('.png') ? t('Imagen lista') : t('Vídeo listo')) : t('Exportar')}</h2>
          <button className="st-btn" onClick={close} aria-label={t('Cerrar')}>
            <Icon name="x" />
          </button>
        </div>

        {!result && !working && (
          <>
            <h3>{t('¿Qué quieres exportar?')}</h3>
            {videoOk ? (
              <div className="st-choices" role="radiogroup" aria-label={t('¿Qué quieres exportar?')}>
                <Choice ref={first} on={kind === 'video'} onPick={() => setKind('video')} icon="film" title={t('Vídeo')} sub={t('La jugada con movimiento · {n} momentos · {s} s', { n: doc.frames.length, s: String(seconds).replace('.', ',') })} />
                <Choice on={kind === 'image'} onPick={() => setKind('image')} icon="image" title={t('Imagen')} sub={t('Solo el momento {n}, tal como se ve', { n: moment })} />
              </div>
            ) : (
              <p className="st-dialog-note">
                <Icon name="image" size={18} /> {anim ? t('Imagen del momento {n} (el vídeo no está activado)', { n: moment }) : t('Pizarra estática: se exporta como imagen')}
              </p>
            )}

            <h3>{t('¿En 2D o en 3D?')}</h3>
            <div className="st-choices two" role="radiogroup" aria-label={t('¿En 2D o en 3D?')}>
              {(['2d', '3d'] as const).map((d) => (
                <button
                  key={d}
                  ref={!videoOk && d === '2d' ? first : undefined}
                  role="radio"
                  aria-checked={dim === d}
                  className={'st-choice st-dim' + (dim === d ? ' on' : '')}
                  onClick={() => setDim(d)}
                >
                  <Preview doc={doc} time={time} trails={v.trails} view3d={d === '3d' ? view3d : null} />
                  <strong>{d === '2d' ? t('2D · plano') : t('3D · perspectiva')}</strong>
                </button>
              ))}
            </div>

            {error && (
              <p className="st-dialog-error" role="alert">
                {error}
              </p>
            )}
            <div className="st-dialog-foot">
              <button className="st-btn text" onClick={close}>
                {t('Cancelar')}
              </button>
              <button className="st-btn primary text" onClick={create}>
                <Icon name={kind === 'video' ? 'film' : 'image'} size={18} /> {kind === 'video' ? t('Crear vídeo') : t('Crear imagen')}
              </button>
            </div>
          </>
        )}

        {working && (
          <div className="st-dialog-work" role="status" aria-live="polite">
            <p>{kind === 'video' ? t('Creando el vídeo… {p} %', { p: Math.round((progress ?? 0) * 100) }) : t('Creando la imagen…')}</p>
            <div className="st-dialog-bar">
              <span style={{ width: `${Math.max(3, (progress ?? 0) * 100)}%` }} />
            </div>
            <div className="st-dialog-foot">
              <button className="st-btn text" onClick={() => abort.current?.abort()}>
                {t('Cancelar')}
              </button>
            </div>
          </div>
        )}

        {result && (
          <>
            <div className="st-dialog-result">
              {result.name.endsWith('.png') ? (
                <img src={result.url} alt={doc.name} />
              ) : (
                <video src={result.url} autoPlay loop muted playsInline controls aria-label={doc.name} />
              )}
            </div>
            <p className="st-dialog-file">
              <strong>{result.name}</strong> · {mb(result.blob.size)} MB
            </p>
            {saved && (
              <p className={saved.ok ? 'st-dialog-ok' : 'st-dialog-error'} role="status">
                {saved.ok ? (
                  <>
                    <Icon name="check" size={16} /> {t('Archivo guardado')}
                  </>
                ) : saved.declined ? (
                  t('No se ha guardado')
                ) : (
                  saved.message ?? t('No se ha podido guardar el archivo')
                )}
              </p>
            )}
            <div className="st-dialog-foot">
              <button className="st-btn text" onClick={() => (setResult(null), setSaved(null))}>
                {t('Otra exportación')}
              </button>
              {canShare && file && (
                <button className="st-btn text" onClick={() => navigator.share({ files: [file], title: doc.name }).catch(() => undefined)}>
                  <Icon name="share" size={18} /> {t('Compartir')}
                </button>
              )}
              <button className="st-btn primary text" onClick={doSave}>
                <Icon name="download" size={18} /> {t('Descargar')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

const Choice = ({ ref, on, onPick, icon, title, sub }: { ref?: Ref<HTMLButtonElement>; on: boolean; onPick: () => void; icon: string; title: string; sub: string }) => (
  <button ref={ref} role="radio" aria-checked={on} className={'st-choice' + (on ? ' on' : '')} onClick={onPick}>
    <Icon name={icon} size={22} />
    <span>
      <strong>{title}</strong>
      <small>{sub}</small>
    </span>
  </button>
);

/** Vista previa pequeña de cómo saldrá (2D o 3D). */
function Preview({ doc, time, trails, view3d }: { doc: BoardDoc; time: number; trails: boolean; view3d: View3D | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const size = exportSize(doc, 360, view3d);
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const k = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(size.w * k);
    c.height = Math.round(size.h * k);
    const ctx = c.getContext('2d');
    if (ctx) renderBoard(ctx, doc, c.width, c.height, time, trails, view3d);
  }, [doc, time, trails, view3d?.yaw, size.w, size.h]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className="st-preview" aria-hidden />;
}
