import type { BoardDoc } from './model';
import { fitCamera, viewSize, type Camera } from './geometry';
import { buildScene, type Prim, type SceneItem } from './scene';
import { frameState } from './animation';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v: number) => (Math.round(v * 100) / 100).toString();

function style(p: Prim): string {
  const a: string[] = [];
  a.push(`fill="${p.fill ? esc(p.fill) : 'none'}"`);
  if (p.stroke && p.sw) {
    a.push(`stroke="${esc(p.stroke)}" stroke-width="${n(p.sw)}"`);
    a.push(`stroke-linecap="${p.round ? 'round' : 'butt'}" stroke-linejoin="round"`);
    if (p.dash) a.push(`stroke-dasharray="${p.dash.map(n).join(' ')}"`);
  }
  if (p.opacity !== undefined && p.opacity < 1) a.push(`opacity="${n(p.opacity)}"`);
  return a.join(' ');
}

function prim(p: Prim): string {
  switch (p.t) {
    case 'circle':
      return `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(p.r)}" ${style(p)}/>`;
    case 'ellipse':
      return `<ellipse cx="${n(p.x)}" cy="${n(p.y)}" rx="${n(p.rx)}" ry="${n(p.ry)}" ${style(p)}/>`;
    case 'rect':
      return `<rect x="${n(p.x)}" y="${n(p.y)}" width="${n(p.w)}" height="${n(p.h)}"${p.rx ? ` rx="${n(p.rx)}"` : ''} ${style(p)}/>`;
    case 'poly': {
      if (p.pts.length < 4) return '';
      const pts = [];
      for (let i = 0; i < p.pts.length; i += 2) pts.push(`${n(p.pts[i])},${n(p.pts[i + 1])}`);
      return p.closed ? `<polygon points="${pts.join(' ')}" ${style(p)}/>` : `<polyline points="${pts.join(' ')}" ${style(p)}/>`;
    }
    case 'text': {
      const halo = p.halo ? ` stroke="${esc(p.halo)}" stroke-width="${n(p.size * 0.22)}" paint-order="stroke" stroke-linejoin="round"` : '';
      return `<text x="${n(p.x)}" y="${n(p.y + p.size * 0.04)}" font-size="${n(p.size)}" font-weight="${p.bold ? 700 : 500}" text-anchor="middle" dominant-baseline="central" fill="${esc(p.fill ?? '#fff')}"${halo}>${esc(p.text)}</text>`;
    }
  }
}

function item(it: SceneItem, cam: Camera): string {
  const body = it.prims.map(prim).join('');
  const op = it.opacity < 1 ? ` opacity="${n(it.opacity)}"` : '';
  const tr = it.upright && cam.rot ? ` transform="rotate(${-cam.rot} ${n(it.upright.x)} ${n(it.upright.y)})"` : '';
  return `<g${op}${tr}>${body}</g>`;
}

export function itemsToSVG(items: SceneItem[], cam: Camera, width: number, height: number): string {
  const tr = `translate(${n(cam.tx)} ${n(cam.ty)}) scale(${cam.s}) rotate(${cam.rot}) translate(${n(-cam.cx)} ${n(-cam.cy)})`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(width)} ${n(height)}" width="${n(width)}" height="${n(height)}" ` +
    `font-family="system-ui, -apple-system, Segoe UI, Roboto, sans-serif">` +
    (items[0]?.bg ? `<rect width="${n(width)}" height="${n(height)}" fill="${items[0].bg}"/>` : '') +
    `<g transform="${tr}">${items.map((it) => item(it, cam)).join('')}</g></svg>`
  );
}

/** SVG estático del documento en un momento dado (miniaturas, impresión). */
export function boardToSVG(doc: BoardDoc, frameIndex = 0, width = 480): string {
  const o = viewSize(doc.pitch);
  const height = Math.round((width * o.h) / o.w);
  const cam = fitCamera(doc.pitch, width, height);
  const items = buildScene(doc, { state: frameState(frameIndex) });
  return itemsToSVG(items, cam, width, height);
}

export function svgDataUrl(svg: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
