import type { Camera } from './geometry';
import type { Prim, SceneItem } from './scene';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
/** El texto se dibuja a escala ×100 para evitar fuentes diminutas escaladas. */
const TXT = 100;

function applyStyle(ctx: Ctx, p: Prim) {
  if (p.dash) ctx.setLineDash(p.dash);
  else ctx.setLineDash([]);
  ctx.lineCap = p.round ? 'round' : 'butt';
  ctx.lineJoin = 'round';
}

function fillStroke(ctx: Ctx, p: Prim) {
  const base = ctx.globalAlpha;
  if (p.opacity !== undefined) ctx.globalAlpha = base * p.opacity;
  if (p.fill) {
    ctx.fillStyle = p.fill;
    ctx.fill();
  }
  if (p.stroke && p.sw) {
    ctx.strokeStyle = p.stroke;
    ctx.lineWidth = p.sw;
    ctx.stroke();
  }
  ctx.globalAlpha = base;
}

export function drawPrim(ctx: Ctx, p: Prim) {
  applyStyle(ctx, p);
  switch (p.t) {
    case 'circle':
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.0001, p.r), 0, Math.PI * 2);
      fillStroke(ctx, p);
      break;
    case 'ellipse':
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, Math.max(0.0001, p.rx), Math.max(0.0001, p.ry), 0, 0, Math.PI * 2);
      fillStroke(ctx, p);
      break;
    case 'rect':
      ctx.beginPath();
      if (p.rx && 'roundRect' in ctx) ctx.roundRect(p.x, p.y, p.w, p.h, p.rx);
      else ctx.rect(p.x, p.y, p.w, p.h);
      fillStroke(ctx, p);
      break;
    case 'poly': {
      if (p.pts.length < 4) break;
      ctx.beginPath();
      ctx.moveTo(p.pts[0], p.pts[1]);
      for (let i = 2; i < p.pts.length; i += 2) ctx.lineTo(p.pts[i], p.pts[i + 1]);
      if (p.closed) ctx.closePath();
      fillStroke(ctx, p);
      break;
    }
    case 'text': {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(1 / TXT, 1 / TXT);
      ctx.font = `${p.bold ? '700' : '500'} ${p.size * TXT}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.setLineDash([]);
      if (p.opacity !== undefined) ctx.globalAlpha *= p.opacity;
      if (p.halo) {
        ctx.lineJoin = 'round';
        ctx.lineWidth = p.size * TXT * 0.22;
        ctx.strokeStyle = p.halo;
        ctx.strokeText(p.text, 0, p.size * TXT * 0.04);
      }
      ctx.fillStyle = p.fill ?? '#fff';
      ctx.fillText(p.text, 0, p.size * TXT * 0.04);
      ctx.restore();
      break;
    }
  }
}

export function applyCamera(ctx: Ctx, cam: Camera) {
  ctx.translate(cam.tx, cam.ty);
  ctx.scale(cam.s, cam.s);
  if (cam.rot) ctx.rotate((cam.rot * Math.PI) / 180);
  ctx.translate(-cam.cx, -cam.cy);
}

export function drawItem(ctx: Ctx, it: SceneItem, cam: Camera) {
  ctx.save();
  ctx.globalAlpha = it.opacity;
  if (it.upright && cam.rot) {
    ctx.translate(it.upright.x, it.upright.y);
    ctx.rotate((-cam.rot * Math.PI) / 180);
    ctx.translate(-it.upright.x, -it.upright.y);
  }
  for (const p of it.prims) drawPrim(ctx, p);
  ctx.restore();
}

/**
 * Dibuja la escena completa en un lienzo. `dpr` es la densidad de píxeles
 * (pantallas retina) y `width`/`height` el tamaño en píxeles CSS.
 */
export function drawScene(ctx: Ctx, items: SceneItem[], cam: Camera, width: number, height: number, dpr = 1) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  // Fondo de todo el lienzo: con el campo girado (45°…) las esquinas quedan fuera del campo.
  const bg = items[0]?.bg;
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.save();
  applyCamera(ctx, cam);
  for (const it of items) drawItem(ctx, it, cam);
  ctx.restore();
}
