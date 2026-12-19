/**
 * Operaciones puras sobre el documento de pizarra. Cada operación devuelve un
 * documento nuevo (inmutable), lo que permite deshacer/rehacer guardando
 * referencias a estados anteriores.
 */
import { uid } from '../domain/id';
import type { Anchor, BoardDoc, BoardObject, PlacedObject, Pt } from './model';
import { isPlaced } from './model';
import { posAtFrame, frameState, firstFrameIndex, inFrame, isAction } from './animation';
import { resolveAnchor } from './scene';
import { newFrame } from './factory';
import { rotate } from './geometry';

export function getObj(doc: BoardDoc, id: string): BoardObject | undefined {
  return doc.objects.find((o) => o.id === id);
}

export function touch(doc: BoardDoc, objects: BoardObject[]): BoardDoc {
  return { ...doc, objects, updatedAt: Date.now() };
}

export function updateObject<T extends BoardObject>(doc: BoardDoc, id: string, patch: Partial<T>): BoardDoc {
  return touch(
    doc,
    doc.objects.map((o) => (o.id === id ? ({ ...o, ...patch } as BoardObject) : o)),
  );
}

export function updateObjects(doc: BoardDoc, ids: string[], fn: (o: BoardObject) => BoardObject): BoardDoc {
  const set = new Set(ids);
  return touch(
    doc,
    doc.objects.map((o) => (set.has(o.id) ? fn(o) : o)),
  );
}

export function addObjects(doc: BoardDoc, objs: BoardObject[]): BoardDoc {
  return touch(doc, [...doc.objects, ...objs]);
}

/** Fija la posición de un objeto en un momento (base si es el primero). */
export function withPosition<T extends PlacedObject>(o: T, doc: BoardDoc, frameIndex: number, pt: Pt): T {
  if (frameIndex <= 0) return { ...o, x: pt.x, y: pt.y };
  const f = doc.frames[frameIndex];
  return { ...o, kf: { ...(o.kf ?? {}), [f.id]: { x: pt.x, y: pt.y } } };
}

/**
 * Desplaza objetos a partir del estado `base` (inicio del arrastre), de modo
 * que el movimiento no acumula errores. Los extremos de línea anclados se
 * mueven con su objeto automáticamente.
 */
export function moveFrom(base: BoardDoc, ids: string[], d: Pt, frameIndex: number): BoardDoc {
  const set = new Set(ids);
  const objects = base.objects.map((o) => {
    if (!set.has(o.id) || o.locked) return o;
    if (isPlaced(o)) {
      const p = posAtFrame(o, base.frames, frameIndex);
      return withPosition(o, base, frameIndex, { x: p.x + d.x, y: p.y + d.y });
    }
    switch (o.type) {
      case 'zone':
        return { ...o, x: o.x + d.x, y: o.y + d.y };
      case 'freehand':
        return { ...o, points: o.points.map((v, i) => v + (i % 2 === 0 ? d.x : d.y)) };
      case 'line': {
        const mv = (a: Anchor): Anchor => (a.objectId ? a : { ...a, x: a.x + d.x, y: a.y + d.y });
        return {
          ...o,
          from: mv(o.from),
          to: mv(o.to),
          control: o.control ? { x: o.control.x + d.x, y: o.control.y + d.y } : undefined,
        };
      }
    }
    return o;
  });
  return touch(base, objects);
}

/** Elimina objetos; las líneas ancladas a ellos pasan a tener extremo libre. */
export function deleteObjects(doc: BoardDoc, ids: string[]): BoardDoc {
  const set = new Set(ids);
  const st = frameState(0);
  // Al quitar una flecha de movimiento se deshace el movimiento que hacía.
  for (const o of doc.objects) {
    if (!set.has(o.id) || o.type !== 'line' || !o.drives?.length) continue;
    const fi = firstFrameIndex(o, doc.frames);
    if (fi >= 0 && fi + 1 < doc.frames.length) doc = clearKeyframe(doc, o.drives.filter((id) => !set.has(id)), fi + 1);
  }
  const objects = doc.objects
    .filter((o) => !set.has(o.id))
    .map((o) => {
      if (o.type !== 'line') return o;
      const fix = (a: Anchor): Anchor => {
        if (!a.objectId || !set.has(a.objectId)) return a;
        const r = resolveAnchor(doc, a, st);
        return { x: r.pt.x, y: r.pt.y };
      };
      return { ...o, from: fix(o.from), to: fix(o.to) };
    });
  return touch(doc, objects);
}

/** Duplica objetos (con desplazamiento). Devuelve el documento y los nuevos ids. */
export function duplicateObjects(doc: BoardDoc, ids: string[], offset: Pt): { doc: BoardDoc; ids: string[] } {
  const src = doc.objects.filter((o) => ids.includes(o.id));
  const { objects, newIds } = cloneObjects(src, offset);
  return { doc: addObjects(doc, objects), ids: newIds };
}

export function cloneObjects(src: BoardObject[], offset: Pt): { objects: BoardObject[]; newIds: string[] } {
  const idMap = new Map<string, string>();
  const groupMap = new Map<string, string>();
  for (const o of src) idMap.set(o.id, uid());
  const shiftAnchor = (a: Anchor): Anchor =>
    a.objectId && idMap.has(a.objectId) ? { ...a, objectId: idMap.get(a.objectId) } : { x: a.x + offset.x, y: a.y + offset.y };
  const objects = src.map((o): BoardObject => {
    const id = idMap.get(o.id)!;
    let groupId = o.groupId;
    if (groupId) {
      if (!groupMap.has(groupId)) groupMap.set(groupId, uid());
      groupId = groupMap.get(groupId);
    }
    const base = { ...o, id, groupId, locked: false };
    if (isPlaced(o)) {
      const kf = o.kf ? Object.fromEntries(Object.entries(o.kf).map(([k, v]) => [k, { x: v.x + offset.x, y: v.y + offset.y }])) : undefined;
      return { ...(base as PlacedObject), x: o.x + offset.x, y: o.y + offset.y, kf };
    }
    switch (o.type) {
      case 'zone':
        return { ...o, id, groupId, locked: false, x: o.x + offset.x, y: o.y + offset.y };
      case 'freehand':
        return { ...o, id, groupId, locked: false, points: o.points.map((v, i) => v + (i % 2 === 0 ? offset.x : offset.y)) };
      case 'line':
        return {
          ...o,
          id,
          groupId,
          locked: false,
          from: shiftAnchor(o.from),
          to: shiftAnchor(o.to),
          control: o.control ? { x: o.control.x + offset.x, y: o.control.y + offset.y } : undefined,
          // La copia de una flecha solo se dibuja: el movimiento es de la original.
          drives: undefined,
        };
    }
    return base as BoardObject;
  });
  return { objects, newIds: objects.map((o) => o.id) };
}

/** Amplía una selección con todos los miembros de sus grupos. */
export function expandGroups(doc: BoardDoc, ids: string[]): string[] {
  const groups = new Set(doc.objects.filter((o) => ids.includes(o.id) && o.groupId).map((o) => o.groupId));
  if (!groups.size) return ids;
  const out = new Set(ids);
  for (const o of doc.objects) if (o.groupId && groups.has(o.groupId)) out.add(o.id);
  return [...out];
}

export function groupObjects(doc: BoardDoc, ids: string[]): BoardDoc {
  if (ids.length < 2) return doc;
  const g = uid();
  return updateObjects(doc, ids, (o) => ({ ...o, groupId: g }));
}

export function ungroupObjects(doc: BoardDoc, ids: string[]): BoardDoc {
  return updateObjects(doc, ids, (o) => ({ ...o, groupId: undefined }));
}

export type ZOrder = 'front' | 'back' | 'forward' | 'backward';

export function reorder(doc: BoardDoc, ids: string[], mode: ZOrder): BoardDoc {
  const set = new Set(ids);
  const sel = doc.objects.filter((o) => set.has(o.id));
  const rest = doc.objects.filter((o) => !set.has(o.id));
  if (mode === 'front') return touch(doc, [...rest, ...sel]);
  if (mode === 'back') return touch(doc, [...sel, ...rest]);
  const arr = [...doc.objects];
  if (mode === 'forward') {
    for (let i = arr.length - 2; i >= 0; i--) {
      if (set.has(arr[i].id) && !set.has(arr[i + 1].id)) [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
    }
  } else {
    for (let i = 1; i < arr.length; i++) {
      if (set.has(arr[i].id) && !set.has(arr[i - 1].id)) [arr[i], arr[i - 1]] = [arr[i - 1], arr[i]];
    }
  }
  return touch(doc, arr);
}

// ---------------------------------------------------------------------------
// Momentos (fotogramas clave)
// ---------------------------------------------------------------------------

/** Inserta un momento tras `afterIndex`. Hereda posiciones y visibilidad. */
export function insertFrame(doc: BoardDoc, afterIndex: number): { doc: BoardDoc; index: number } {
  const f = newFrame();
  const prev = doc.frames[afterIndex];
  const frames = [...doc.frames.slice(0, afterIndex + 1), f, ...doc.frames.slice(afterIndex + 1)];
  const objects = doc.objects.map((o) => {
    // Las flechas de acción (pase, conducción…) no pasan al momento nuevo.
    if (isAction(o)) return o.frames ? o : ({ ...o, frames: doc.frames.slice(0, 1).map((x) => x.id) } as BoardObject);
    if (o.frames && prev && o.frames.includes(prev.id)) return { ...o, frames: [...o.frames, f.id] } as BoardObject;
    return o;
  });
  return { doc: { ...doc, frames, objects, updatedAt: Date.now() }, index: afterIndex + 1 };
}

export function removeFrame(doc: BoardDoc, index: number): BoardDoc {
  if (doc.frames.length <= 1) return doc;
  const f = doc.frames[index];
  let frames = doc.frames.filter((_, i) => i !== index);
  if (index === 0) frames = [{ ...frames[0], duration: 0 }, ...frames.slice(1)];
  const nextId = index === 0 ? doc.frames[1].id : undefined;
  const objects = doc.objects
    // Las acciones de ese momento se van con él.
    .filter((o) => !(isAction(o) && firstFrameIndex(o, doc.frames) === index))
    .map((o): BoardObject => {
      let out: BoardObject = o;
      if (isPlaced(o)) {
        let base = { x: o.x, y: o.y };
        const kf = { ...(o.kf ?? {}) };
        // Si se elimina el primero, el siguiente pasa a ser la base.
        if (nextId && kf[nextId]) {
          base = kf[nextId];
          delete kf[nextId];
        }
        delete kf[f.id];
        out = { ...o, ...base, kf: Object.keys(kf).length ? kf : undefined };
      }
      if (out.frames) out = { ...out, frames: out.frames.filter((id) => id !== f.id) };
      return out;
    })
    // Objetos que solo existían en ese momento desaparecen.
    .filter((o) => !o.frames || o.frames.length > 0);
  return { ...doc, frames, objects, updatedAt: Date.now() };
}

/**
 * Convierte la pizarra en estática: queda una sola imagen con la posición de
 * cada objeto en el momento `index` (los que no se ven en él desaparecen).
 */
export function keepOnlyFrame(doc: BoardDoc, index: number): BoardDoc {
  const keep = doc.frames[index];
  if (!keep) return doc;
  const objects = doc.objects
    .filter((o) => inFrame(o, doc.frames, index))
    .map((o): BoardObject => {
      let out: BoardObject = { ...o, frames: undefined };
      // En una imagen fija las flechas solo se dibujan (al volver a «con
      // movimiento» se convierten otra vez en movimiento).
      if (out.type === 'line') out = { ...out, drives: undefined };
      if (isPlaced(o)) {
        const p = posAtFrame(o, doc.frames, index);
        out = { ...out, x: p.x, y: p.y, kf: undefined } as BoardObject;
      }
      return out;
    });
  return { ...doc, frames: [{ ...doc.frames[0], duration: 0, note: keep.note }], objects, updatedAt: Date.now() };
}

export function updateFrame(doc: BoardDoc, index: number, patch: Partial<BoardDoc['frames'][number]>): BoardDoc {
  return { ...doc, frames: doc.frames.map((f, i) => (i === index ? { ...f, ...patch } : f)), updatedAt: Date.now() };
}

/** Restablece la posición de un objeto en un momento (vuelve a heredar). */
export function clearKeyframe(doc: BoardDoc, ids: string[], index: number): BoardDoc {
  if (index <= 0) return doc;
  const fid = doc.frames[index].id;
  return updateObjects(doc, ids, (o) => {
    if (!isPlaced(o) || !o.kf?.[fid]) return o;
    const kf = { ...o.kf };
    delete kf[fid];
    return { ...o, kf: Object.keys(kf).length ? kf : undefined } as BoardObject;
  });
}

export type Visibility = 'all' | 'only' | 'from';

export function setVisibility(doc: BoardDoc, ids: string[], mode: Visibility, index: number): BoardDoc {
  const fids = doc.frames.map((f) => f.id);
  return updateObjects(doc, ids, (o) => {
    if (mode === 'all') return { ...o, frames: undefined };
    if (mode === 'only') return { ...o, frames: [fids[index]] };
    return { ...o, frames: fids.slice(index) };
  });
}

export function visibilityMode(doc: BoardDoc, o: BoardObject): Visibility | 'custom' {
  if (!o.frames) return 'all';
  const fids = doc.frames.map((f) => f.id);
  if (o.frames.length === 1) return 'only';
  const first = fids.findIndex((id) => o.frames!.includes(id));
  const tail = fids.slice(first);
  if (tail.length === o.frames.length && tail.every((id) => o.frames!.includes(id))) return 'from';
  return 'custom';
}

// ---------------------------------------------------------------------------
// Alinear y distribuir (en ejes de pantalla)
// ---------------------------------------------------------------------------

export type AlignMode = 'left' | 'hcenter' | 'right' | 'top' | 'vmiddle' | 'bottom';

/** Convierte a ejes de pantalla (sin escala) y de vuelta, según el giro del campo. */
const toScr = (p: Pt, rot: number): Pt => rotate(p, rot);
const fromScr = (p: Pt, rot: number): Pt => rotate(p, -rot);

export function alignObjects(doc: BoardDoc, ids: string[], mode: AlignMode, frameIndex: number, rot: number): BoardDoc {
  const placed = doc.objects.filter((o): o is PlacedObject => ids.includes(o.id) && isPlaced(o) && !o.locked);
  if (placed.length < 2) return doc;
  const pts = placed.map((o) => toScr(posAtFrame(o, doc.frames, frameIndex), rot));
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const target =
    mode === 'left' ? Math.min(...xs)
    : mode === 'right' ? Math.max(...xs)
    : mode === 'hcenter' ? (Math.min(...xs) + Math.max(...xs)) / 2
    : mode === 'top' ? Math.min(...ys)
    : mode === 'bottom' ? Math.max(...ys)
    : (Math.min(...ys) + Math.max(...ys)) / 2;
  const horizontal = mode === 'left' || mode === 'right' || mode === 'hcenter';
  const map = new Map<string, Pt>();
  placed.forEach((o, i) => {
    const p = horizontal ? { x: target, y: pts[i].y } : { x: pts[i].x, y: target };
    map.set(o.id, fromScr(p, rot));
  });
  return touch(
    doc,
    doc.objects.map((o) => (map.has(o.id) && isPlaced(o) ? withPosition(o, doc, frameIndex, map.get(o.id)!) : o)),
  );
}

export function distributeObjects(doc: BoardDoc, ids: string[], axis: 'h' | 'v', frameIndex: number, rot: number): BoardDoc {
  const placed = doc.objects.filter((o): o is PlacedObject => ids.includes(o.id) && isPlaced(o) && !o.locked);
  if (placed.length < 3) return doc;
  const withPts = placed.map((o) => ({ o, p: toScr(posAtFrame(o, doc.frames, frameIndex), rot) }));
  withPts.sort((a, b) => (axis === 'h' ? a.p.x - b.p.x : a.p.y - b.p.y));
  const first = withPts[0].p;
  const last = withPts[withPts.length - 1].p;
  const map = new Map<string, Pt>();
  withPts.forEach(({ o, p }, i) => {
    const t = i / (withPts.length - 1);
    const q = axis === 'h' ? { x: first.x + (last.x - first.x) * t, y: p.y } : { x: p.x, y: first.y + (last.y - first.y) * t };
    map.set(o.id, fromScr(q, rot));
  });
  return touch(
    doc,
    doc.objects.map((o) => (map.has(o.id) && isPlaced(o) ? withPosition(o, doc, frameIndex, map.get(o.id)!) : o)),
  );
}
