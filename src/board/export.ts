import type { BoardDoc } from './model';
import { aspect3D, fitCamera, project, viewSize, type Camera, type View3D } from './geometry';
import { buildScene, docFor3D, itemBounds } from './scene';
import { drawScene } from './render-canvas';
import { drawScene3D } from './render-3d';
import { playStateAt, totalDuration } from './animation';
import { t as tr } from '../i18n';

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Qué encuadra la exportación: un instante (imagen) o toda la jugada (vídeo). */
export type Span = number | 'all';

/**
 * Encuadre elegido a mano sobre la vista previa (pellizcando), relativo al
 * encuadre automático: `k` acerca (>1) o aleja (<1) y `dx`/`dy` desplazan el
 * centro (fracción del ancho y del alto). Vale para cualquier tamaño de salida.
 */
export interface Framing {
  k: number;
  dx: number;
  dy: number;
}
export const AUTO_FRAMING: Framing = { k: 1, dx: 0, dy: 0 };

/** Aplica un encuadre a una cámara de tamaño w×h (la proyección es afín en escala y desplazamiento). */
export function applyFraming(cam: Camera, w: number, h: number, f?: Framing | null): Camera {
  if (!f || (f.k === 1 && !f.dx && !f.dy)) return cam;
  return { ...cam, s: cam.s * f.k, tx: w / 2 + (cam.tx - w / 2) * f.k + f.dx * w, ty: h / 2 + (cam.ty - h / 2) * f.k + f.dy * h };
}

/** Margen alrededor de lo encuadrado (fracción del tamaño, por lado) y acercamiento máximo. */
const FRAME_PAD = 0.07;
const FRAME_MAX_ZOOM = 3;

/**
 * Caja en pantalla (con la cámara `cam`) de todo lo que se ve en la pizarra:
 * jugadores, balón, material, zonas, flechas y textos, en el instante pedido
 * o a lo largo de toda la jugada. null si la pizarra está vacía.
 */
function contentBox(doc: BoardDoc, cam: Camera, span: Span, trails: boolean): { x0: number; y0: number; x1: number; y1: number } | null {
  const d = cam.p3 ? docFor3D(doc) : doc;
  const total = totalDuration(doc.frames);
  const times: number[] = [];
  if (span === 'all' && total > 0) {
    const n = Math.max(1, Math.ceil(total / 0.2));
    for (let i = 0; i <= n; i++) times.push((total * i) / n);
  } else times.push(span === 'all' ? 0 : span);
  // En 3D cuentan también la altura de las fichas (y lo que llevan encima).
  const zs = cam.p3 ? [0, 2.2] : [0];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const time of times) {
    for (const it of buildScene(d, { state: playStateAt(doc.frames, time), trails })) {
      if (it.type === 'pitch' || it.type === 'fx' || it.opacity < 0.05) continue;
      const b = itemBounds(it);
      if (!b) continue;
      for (const [x, y] of [
        [b.x, b.y],
        [b.x + b.w, b.y],
        [b.x, b.y + b.h],
        [b.x + b.w, b.y + b.h],
      ])
        for (const z of zs) {
          const p = project(cam, x, y, z);
          x0 = Math.min(x0, p.x);
          y0 = Math.min(y0, p.y);
          x1 = Math.max(x1, p.x);
          y1 = Math.max(y1, p.y);
        }
    }
  }
  if (!isFinite(x0) || x1 - x0 < 1e-6 || y1 - y0 < 1e-6) return null;
  const m = FRAME_PAD * Math.max(x1 - x0, y1 - y0);
  return { x0: x0 - m, y0: y0 - m, x1: x1 + m, y1: y1 + m };
}

/**
 * Cámara de la exportación: se acerca a lo que hay en la pizarra (todos los
 * jugadores a la vista, durante toda la jugada si es un vídeo) en lugar de
 * enseñar el campo entero desde lejos. Nunca más lejos que la vista normal.
 */
export function exportCamera(doc: BoardDoc, w: number, h: number, view3d: View3D | null | undefined, span: Span, trails = true, framing?: Framing | null): Camera {
  return applyFraming(autoCamera(doc, w, h, view3d, span, trails), w, h, framing);
}

function autoCamera(doc: BoardDoc, w: number, h: number, view3d: View3D | null | undefined, span: Span, trails: boolean): Camera {
  const base = fitCamera(doc.pitch, w, h, 1, { x: 0, y: 0 }, view3d);
  const box = contentBox(doc, base, span, trails);
  if (!box) return base;
  const k = Math.min(FRAME_MAX_ZOOM, w / (box.x1 - box.x0), h / (box.y1 - box.y0));
  if (!(k > 1.02)) return base;
  const cx = (box.x0 + box.x1) / 2;
  const cy = (box.y0 + box.y1) / 2;
  // La proyección es afín respecto a la escala: basta escalar y recentrar.
  return { ...base, s: base.s * k, tx: w / 2 - k * (cx - base.tx), ty: h / 2 - k * (cy - base.ty) };
}

/** Cuánto más cerca está el encuadre automático que la vista entera (para poder volver a ver todo el campo). */
export function autoZoom(doc: BoardDoc, w: number, h: number, view3d: View3D | null | undefined, span: Span, trails = true): number {
  const base = fitCamera(doc.pitch, w, h, 1, { x: 0, y: 0 }, view3d);
  return autoCamera(doc, w, h, view3d, span, trails).s / base.s;
}

/** Dibuja la pizarra en un instante `t` (segundos) sobre cualquier lienzo (en 3D si se pide). */
export function renderBoard(ctx: Ctx2D, doc: BoardDoc, w: number, h: number, t: number, trails = true, view3d?: View3D | null, cam?: Camera, fast = false) {
  cam ??= fitCamera(doc.pitch, w, h, 1, { x: 0, y: 0 }, view3d);
  const items = buildScene(cam.p3 ? docFor3D(doc) : doc, { state: playStateAt(doc.frames, t), trails });
  if (cam.p3) drawScene3D(ctx, items, cam, w, h, 1, fast);
  else drawScene(ctx, items, cam, w, h, 1);
}

/**
 * Tamaño de exportación (dimensiones pares, como exigen los códecs) con la
 * proporción de lo que se encuadra, entre 4:5 y 16:9. Con `span`, la de lo que
 * hay en la pizarra; sin él, la de la vista entera.
 */
export function exportSize(doc: BoardDoc, longSide = 1280, view3d?: View3D | null, span?: Span, trails = true): { w: number; h: number } {
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  if (span !== undefined) {
    const box = contentBox(doc, fitCamera(doc.pitch, 1000, 1000, 1, { x: 0, y: 0 }, view3d), span, trails);
    if (box) {
      const a = Math.min(16 / 9, Math.max(0.8, (box.x1 - box.x0) / (box.y1 - box.y0)));
      return a >= 1 ? { w: even(longSide), h: even(longSide / a) } : { w: even(longSide * a), h: even(longSide) };
    }
  }
  const a = view3d ? aspect3D(doc.pitch, view3d) : 0;
  const r = view3d ? { w: a, h: 1 } : viewSize(doc.pitch);
  const k = longSide / Math.max(r.w, r.h);
  // Pequeño margen alrededor del campo.
  return { w: even(r.w * k * 1.04), h: even(r.h * k * 1.04) };
}

export async function exportPNG(doc: BoardDoc, t: number, trails: boolean, longSide = 1920, view3d?: View3D | null, framing?: Framing | null): Promise<Blob> {
  const { w, h } = exportSize(doc, longSide, view3d, t, trails);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  renderBoard(c.getContext('2d')!, doc, w, h, t, trails, view3d, exportCamera(doc, w, h, view3d, t, trails, framing));
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error(tr('No se pudo generar la imagen')))), 'image/png'));
}

export interface VideoResult {
  blob: Blob;
  ext: 'mp4' | 'webm';
}

export interface VideoOptions {
  fps?: number;
  speed?: number;
  trails?: boolean;
  longSide?: number;
  onProgress?: (p: number) => void;
  signal?: AbortSignal;
  /** Exportar tal como se ve en 3D. */
  view3d?: View3D | null;
  /** Encuadre elegido en la vista previa (si no, el automático: todos los jugadores). */
  framing?: Framing | null;
}

const END_HOLD = 1; // segundos finales congelados

/**
 * Exporta la animación a vídeo. Usa Mediabunny + WebCodecs (MP4/H.264 o,
 * si no está disponible, WebM/VP9) codificando fotograma a fotograma, más
 * rápido que el tiempo real. Si el navegador no tiene WebCodecs, graba el
 * lienzo en tiempo real con MediaRecorder (WebM).
 */
export async function exportVideo(doc: BoardDoc, opts: VideoOptions = {}): Promise<VideoResult> {
  const fps = opts.fps ?? 30;
  const speed = opts.speed ?? 1;
  const trails = opts.trails ?? true;
  const { w, h } = exportSize(doc, opts.longSide ?? 1280, opts.view3d, 'all', trails);
  const total = totalDuration(doc.frames);
  const length = total / speed + END_HOLD;
  const frames = Math.ceil(length * fps);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  // La cámara se fija una vez: encuadra toda la jugada y no se mueve.
  const cam = exportCamera(doc, w, h, opts.view3d, 'all', trails, opts.framing);
  const drawAt = (i: number) => renderBoard(ctx, doc, w, h, Math.min(total, (i / fps) * speed), trails, opts.view3d, cam);

  if (typeof VideoEncoder !== 'undefined') {
    const mb = await import('mediabunny');
    const mp4 = await mb.getFirstEncodableVideoCodec(['avc'], { width: w, height: h });
    const webm = mp4 ? null : await mb.getFirstEncodableVideoCodec(['vp9', 'vp8'], { width: w, height: h });
    const codec = mp4 ?? webm;
    if (codec) {
      const target = new mb.BufferTarget();
      const output = new mb.Output({ format: mp4 ? new mb.Mp4OutputFormat({ fastStart: 'in-memory' }) : new mb.WebMOutputFormat(), target });
      const source = new mb.CanvasSource(canvas, { codec, quality: mb.QUALITY_HIGH });
      output.addVideoTrack(source, { frameRate: fps });
      await output.start();
      for (let i = 0; i < frames; i++) {
        if (opts.signal?.aborted) {
          await output.cancel();
          throw new DOMException(tr('Exportación cancelada'), 'AbortError');
        }
        drawAt(i);
        await source.add(i / fps, 1 / fps);
        opts.onProgress?.((i + 1) / frames);
      }
      await output.finalize();
      return { blob: new Blob([target.buffer!], { type: mp4 ? 'video/mp4' : 'video/webm' }), ext: mp4 ? 'mp4' : 'webm' };
    }
  }
  return recordRealtime(canvas, drawAt, frames, fps, opts);
}

function recordRealtime(canvas: HTMLCanvasElement, drawAt: (i: number) => void, frames: number, fps: number, opts: VideoOptions): Promise<VideoResult> {
  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) return Promise.reject(new Error(tr('Este navegador no permite exportar vídeo')));
  const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
  const stream = canvas.captureStream(fps);
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6_000_000 } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  return new Promise((resolve, reject) => {
    rec.onstop = () => resolve({ blob: new Blob(chunks, { type: 'video/webm' }), ext: 'webm' });
    rec.onerror = () => reject(new Error(tr('Error al grabar el vídeo')));
    drawAt(0);
    rec.start();
    const t0 = performance.now();
    const loop = () => {
      if (opts.signal?.aborted) {
        rec.stop();
        reject(new DOMException(tr('Exportación cancelada'), 'AbortError'));
        return;
      }
      const i = Math.min(frames - 1, Math.floor(((performance.now() - t0) / 1000) * fps));
      drawAt(i);
      opts.onProgress?.((i + 1) / frames);
      if (i >= frames - 1) setTimeout(() => rec.stop(), 150);
      else requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}
