/**
 * Prepara la imagen de un escudo: quita el margen transparente (para que todos
 * se vean del mismo tamaño en el cartel), la reduce a 240 px y crea una
 * miniatura de 128 px para la biblioteca compartida.
 */
const MAX = 240;
const THUMB = 128;

export interface CrestImages {
  image: string;
  thumb: string;
}

async function load(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

/** Recorte del contenido visible (píxeles no transparentes). */
function opaqueBox(img: HTMLImageElement): { x: number; y: number; w: number; h: number } {
  const full = { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
  const k = Math.min(1, 512 / Math.max(full.w, full.h));
  const w = Math.max(1, Math.round(full.w * k));
  const h = Math.max(1, Math.round(full.h * k));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (data[(y * w + x) * 4 + 3] > 12) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return full;
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02);
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  x1 = Math.min(w - 1, x1 + pad);
  y1 = Math.min(h - 1, y1 + pad);
  return { x: x0 / k, y: y0 / k, w: (x1 - x0 + 1) / k, h: (y1 - y0 + 1) / k };
}

function draw(img: HTMLImageElement, box: { x: number; y: number; w: number; h: number }, max: number, bg?: string): HTMLCanvasElement {
  const k = Math.min(1, max / Math.max(box.w, box.h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(box.w * k));
  c.height = Math.max(1, Math.round(box.h * k));
  const ctx = c.getContext('2d')!;
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, box.x, box.y, box.w, box.h, 0, 0, c.width, c.height);
  return c;
}

/** A partir de un dataURL o una URL de objeto. `jpeg`: la fuente no tiene transparencia. */
export async function crestImages(src: string, jpeg = false): Promise<CrestImages> {
  const img = await load(src);
  const box = jpeg ? { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight } : opaqueBox(img);
  let image = jpeg ? draw(img, box, MAX, '#ffffff').toDataURL('image/jpeg', 0.9) : draw(img, box, MAX).toDataURL('image/png');
  // Una foto guardada como PNG puede pesar demasiado.
  if (image.length > 300_000) image = draw(img, box, MAX, '#ffffff').toDataURL('image/jpeg', 0.88);
  const thumb = draw(img, box, THUMB, '#ffffff').toDataURL('image/jpeg', 0.82);
  return { image, thumb };
}

export async function crestImagesFromFile(file: File): Promise<CrestImages> {
  const url = URL.createObjectURL(file);
  try {
    return await crestImages(url, file.type === 'image/jpeg');
  } finally {
    URL.revokeObjectURL(url);
  }
}
