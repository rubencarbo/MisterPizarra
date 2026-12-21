/**
 * Exportar la pizarra. Se pregunta al usuario:
 * 1. Qué: una pizarra estática sale como imagen; una con movimiento, como
 *    vídeo (o, si se prefiere, la imagen del momento que se ve).
 * 2. Cómo: en 2D (plano) o en 3D (perspectiva).
 * 3. El encuadre: arriba se ve tal cual saldrá (el vídeo, en bucle). Empieza
 *    encuadrando a todos los jugadores; con dos dedos (o la rueda) se acerca o
 *    se aleja y arrastrando se mueve.
 * Luego se genera el archivo, se muestra y se guarda. Sirve a la app y a la
 * demo: quien lo usa decide cómo se guarda el archivo (`save`).
 */
import { useEffect, useMemo, useRef, useState, type MutableRefObject, type Ref } from 'react';
import { createPortal } from 'react-dom';
import type { BoardDoc } from '../model';
import type { BoardView } from '../view';
import { angleOrientation, fitCamera, type View3D } from '../geometry';
import { frameTime, totalDuration } from '../animation';
import { AUTO_FRAMING, applyFraming, autoZoom, exportCamera, exportPNG, exportSize, exportVideo, renderBoard, type Framing, type Span } from '../export';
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
  /** Encuadre elegido en la vista previa (relativo al automático). */
  const framing = useRef<Framing>(AUTO_FRAMING);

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
        const blob = await exportPNG(doc, time, v.trails, 1920, v3, framing.current);
        setResult({ blob, name: `${base}.png`, url: URL.createObjectURL(blob) });
      } else {
        const r = await exportVideo(doc, { speed: v.speed, trails: v.trails, view3d: v3, framing: framing.current, onProgress: setProgress, signal: abort.current.signal });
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
            <Framer
              doc={doc}
              span={kind === 'video' ? 'all' : time}
              view3d={dim === '3d' ? view3d : null}
              trails={v.trails}
              speed={v.speed || 1}
              framing={framing}
            />
            <h3>{t('¿Qué quieres exportar?')}</h3>
            {videoOk ? (
              <div className="st-choices two" role="radiogroup" aria-label={t('¿Qué quieres exportar?')}>
                <Choice ref={first} on={kind === 'video'} onPick={() => setKind('video')} icon="film" title={t('Vídeo')} sub={t('{s} segundos', { s: String(seconds).replace('.', ',') })} />
                <Choice on={kind === 'image'} onPick={() => setKind('image')} icon="image" title={t('Imagen')} sub={t('Momento {n}', { n: moment })} />
              </div>
            ) : (
              <p className="st-dialog-note">
                <Icon name="image" size={18} /> {anim ? t('Imagen del momento {n} (el vídeo no está activado)', { n: moment }) : t('Pizarra estática: se exporta como imagen')}
              </p>
            )}

            <h3>{t('¿En 2D o en 3D?')}</h3>
            <div className="st-dimseg" role="radiogroup" aria-label={t('¿En 2D o en 3D?')}>
              {(['2d', '3d'] as const).map((d) => (
                <button
                  key={d}
                  ref={!videoOk && d === '2d' ? first : undefined}
                  role="radio"
                  aria-checked={dim === d}
                  className={'st-dim' + (dim === d ? ' on' : '')}
                  onClick={() => setDim(d)}
                >
                  {d === '2d' ? t('2D · plano') : t('3D · perspectiva')}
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

const ZOOM_MAX = 5;

/**
 * Vista previa grande de lo que saldrá, con el encuadre a mano: dos dedos (o
 * la rueda del ratón) para acercar o alejar y un dedo para mover. El vídeo se
 * ve en bucle. El encuadre se guarda en `framing` (relativo al automático, que
 * enseña a todos los jugadores) y vuelve al automático al cambiar de 2D a 3D
 * o de vídeo a imagen.
 */
function Framer({ doc, span, view3d, trails, speed, framing }: { doc: BoardDoc; span: Span; view3d: View3D | null; trails: boolean; speed: number; framing: MutableRefObject<Framing> }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const [avail, setAvail] = useState(0);
  const [, rerender] = useState(0);
  const yaw = view3d?.yaw;
  const aspect = useMemo(() => {
    const s = exportSize(doc, 1000, view3d, span, trails);
    return s.w / s.h;
  }, [doc, yaw, span, trails]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setAvail(el.clientWidth));
    ro.observe(el);
    setAvail(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // Tamaño en pantalla: todo el ancho, sin pasar de ~36 % del alto de la ventana
  // (en el móvil tiene que caber todo el diálogo sin desplazarlo).
  const maxH = Math.max(160, (typeof window !== 'undefined' ? window.innerHeight : 800) * 0.36);
  const cssW = Math.max(1, Math.min(avail, maxH * aspect));
  const cssH = cssW / aspect;
  const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const pw = Math.max(2, Math.round(cssW * dpr));
  const ph = Math.max(2, Math.round(cssH * dpr));

  const cams = useMemo(
    () => ({
      auto: exportCamera(doc, pw, ph, view3d, span, trails),
      base: fitCamera(doc.pitch, pw, ph, 1, { x: 0, y: 0 }, view3d),
      kMin: Math.min(1, 1 / autoZoom(doc, pw, ph, view3d, span, trails)) * 0.85,
    }),
    [doc, yaw, span, trails, pw, ph], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Al cambiar 2D/3D o vídeo/imagen, otra vez el encuadre automático (al volver
  // de «Otra exportación» se conserva el que había).
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    framing.current = AUTO_FRAMING;
    rerender((n) => n + 1);
  }, [yaw, span]); // eslint-disable-line react-hooks/exhaustive-deps

  const gesture = useRef({ until: 0, dirty: true });
  const mark = (ms = 140) => {
    gesture.current.until = performance.now() + ms;
    gesture.current.dirty = true;
  };
  const clampF = (f: Framing): Framing => {
    const k = Math.max(cams.kMin, Math.min(ZOOM_MAX, f.k));
    const lim = 0.5 + 0.5 * k;
    return { k, dx: Math.max(-lim, Math.min(lim, f.dx)), dy: Math.max(-lim, Math.min(lim, f.dy)) };
  };
  const set = (f: Framing, ms?: number) => {
    framing.current = clampF(f);
    mark(ms);
    rerender((n) => n + 1);
  };
  /** Acerca `f` veces dejando quieto el punto (x, y) de la vista previa (píxeles CSS). */
  const zoomAt = (f: number, x: number, y: number, ms?: number) => {
    const cur = framing.current;
    const k = Math.max(cams.kMin, Math.min(ZOOM_MAX, cur.k * f));
    const g = k / cur.k;
    const px = x / cssW - 0.5;
    const py = y / cssH - 0.5;
    set({ k, dx: px * (1 - g) + cur.dx * g, dy: py * (1 - g) + cur.dy * g }, ms);
  };

  // Dibujo: el vídeo en bucle; la imagen, solo cuando cambia algo.
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = pw;
    c.height = ph;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    gesture.current.dirty = true;
    const total = totalDuration(doc.frames);
    const loop = span === 'all' && total > 0;
    const t0 = performance.now();
    let raf = 0;
    let sharp = false;
    const tick = () => {
      const now = performance.now();
      const fast = now < gesture.current.until;
      if (loop || gesture.current.dirty || (!fast && !sharp)) {
        const time = loop ? Math.min(total, (((now - t0) / 1000) * speed) % (total + speed)) : span === 'all' ? 0 : span;
        const cam = applyFraming(cams.auto, pw, ph, framing.current);
        renderBoard(ctx, doc, pw, ph, time, trails, view3d, cam, fast);
        gesture.current.dirty = false;
        sharp = !fast;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [doc, yaw, span, trails, speed, pw, ph, cams]); // eslint-disable-line react-hooks/exhaustive-deps

  // Gestos sobre la vista previa.
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; mx: number; my: number } | null>(null);
  const lastTap = useRef(0);
  const local = (e: { clientX: number; clientY: number }) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const pinchInfo = () => {
    const [a, b] = [...pts.current.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  };
  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    ref.current!.setPointerCapture?.(e.pointerId);
    pts.current.set(e.pointerId, local(e));
    if (pts.current.size === 2) pinch.current = pinchInfo();
    if (pts.current.size === 1) {
      const now = performance.now();
      // Dos toques: vuelve al encuadre automático.
      if (now - lastTap.current < 320) {
        set(AUTO_FRAMING);
        lastTap.current = 0;
      } else lastTap.current = now;
    }
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const prev = pts.current.get(e.pointerId);
    if (!prev) return;
    const p = local(e);
    pts.current.set(e.pointerId, p);
    if (pts.current.size >= 2 && pinch.current) {
      const now = pinchInfo();
      const f = now.d / Math.max(1, pinch.current.d);
      const cur = framing.current;
      // Lo que se mueve el punto medio desplaza; lo que se abren los dedos acerca.
      framing.current = { ...cur, dx: cur.dx + (now.mx - pinch.current.mx) / cssW, dy: cur.dy + (now.my - pinch.current.my) / cssH };
      zoomAt(f, now.mx, now.my);
      pinch.current = now;
    } else if (pts.current.size === 1) {
      const cur = framing.current;
      set({ ...cur, dx: cur.dx + (p.x - prev.x) / cssW, dy: cur.dy + (p.y - prev.y) / cssH });
    }
  };
  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pts.current.delete(e.pointerId);
    if (pts.current.size < 2) pinch.current = null;
  };
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = local(e);
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), p.x, p.y);
    };
    // Safari: que el pellizco no amplíe la página.
    const stop = (e: Event) => e.preventDefault();
    c.addEventListener('wheel', wheel, { passive: false });
    c.addEventListener('gesturestart', stop);
    c.addEventListener('gesturechange', stop);
    return () => {
      c.removeEventListener('wheel', wheel);
      c.removeEventListener('gesturestart', stop);
      c.removeEventListener('gesturechange', stop);
    };
  });

  // La vista entera (todo el campo), expresada como encuadre relativo al automático.
  const wholeF = useMemo<Framing>(() => {
    const k = cams.base.s / cams.auto.s;
    return clampF({ k, dx: (cams.base.tx - pw / 2 - (cams.auto.tx - pw / 2) * k) / pw, dy: (cams.base.ty - ph / 2 - (cams.auto.ty - ph / 2) * k) / ph });
  }, [cams]); // eslint-disable-line react-hooks/exhaustive-deps
  const f = framing.current;
  const near = (a: Framing, b: Framing) => Math.abs(a.k / b.k - 1) < 0.01 && Math.abs(a.dx - b.dx) < 0.005 && Math.abs(a.dy - b.dy) < 0.005;
  const isAuto = near(f, AUTO_FRAMING);
  const isWhole = near(f, wholeF);
  const whole = () => set(wholeF, 0);
  return (
    <div className="st-framer">
      <div ref={boxRef} className="st-frame-box">
        <canvas
          ref={ref}
          className="st-frame-cv"
          style={{ width: cssW, height: cssH }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          role="img"
          aria-label={t('Vista previa: así saldrá')}
        />
      </div>
      <div className="st-frame-tools">
        <button className="st-btn" onClick={() => zoomAt(1 / 1.25, cssW / 2, cssH / 2, 0)} aria-label={t('Alejar')} title={t('Alejar')}>
          <Icon name="minus" size={18} />
        </button>
        <button className="st-btn" onClick={() => zoomAt(1.25, cssW / 2, cssH / 2, 0)} aria-label={t('Acercar')} title={t('Acercar')}>
          <Icon name="plus" size={18} />
        </button>
        <span className="st-grow" />
        <div className="st-chips">
          <button className={isAuto ? 'on' : ''} aria-pressed={isAuto} onClick={() => set(AUTO_FRAMING, 0)}>
            {t('Jugadores')}
          </button>
          <button className={isWhole ? 'on' : ''} aria-pressed={isWhole} onClick={whole}>
            {t('Todo el campo')}
          </button>
        </div>
      </div>
      <p className="st-frame-hint">{t('Pellizca y arrastra: saldrá tal como lo ves.')}</p>
    </div>
  );
}
