import type { BoardDoc } from './model';
import { aspect3D, fitCamera, orientedSize, viewRect, type View3D } from './geometry';
import { buildScene, docFor3D } from './scene';
import { drawScene } from './render-canvas';
import { drawScene3D } from './render-3d';
import { playStateAt, totalDuration } from './animation';
import { t as tr } from '../i18n';

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Dibuja la pizarra en un instante `t` (segundos) sobre cualquier lienzo (en 3D si se pide). */
export function renderBoard(ctx: Ctx2D, doc: BoardDoc, w: number, h: number, t: number, trails = true, view3d?: View3D | null) {
  const cam = fitCamera(doc.pitch, w, h, 1, { x: 0, y: 0 }, view3d);
  const items = buildScene(cam.p3 ? docFor3D(doc) : doc, { state: playStateAt(doc.frames, t), trails });
  (cam.p3 ? drawScene3D : drawScene)(ctx, items, cam, w, h, 1);
}

/** Tamaño de exportación con la proporción de la vista (dimensiones pares, como exigen los códecs). */
export function exportSize(doc: BoardDoc, longSide = 1280, view3d?: View3D | null): { w: number; h: number } {
  const a = view3d ? aspect3D(doc.pitch, view3d) : 0;
  const r = view3d ? { w: a, h: 1 } : orientedSize(viewRect(doc.pitch), doc.pitch.orientation);
  const k = longSide / Math.max(r.w, r.h);
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  // Pequeño margen alrededor del campo.
  return { w: even(r.w * k * 1.04), h: even(r.h * k * 1.04) };
}

export async function exportPNG(doc: BoardDoc, t: number, trails: boolean, longSide = 1920, view3d?: View3D | null): Promise<Blob> {
  const { w, h } = exportSize(doc, longSide, view3d);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  renderBoard(c.getContext('2d')!, doc, w, h, t, trails, view3d);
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
  const { w, h } = exportSize(doc, opts.longSide ?? 1280, opts.view3d);
  const total = totalDuration(doc.frames);
  const length = total / speed + END_HOLD;
  const frames = Math.ceil(length * fps);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const drawAt = (i: number) => renderBoard(ctx, doc, w, h, Math.min(total, (i / fps) * speed), trails, opts.view3d);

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
