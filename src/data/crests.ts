/**
 * Escudos del equipo y biblioteca compartida.
 *
 * Cada escudo que sube un entrenador se guarda en su equipo (colección
 * `crests`, también en modo local) y, con Firebase, en la biblioteca común
 * para que cualquier otro entrenador lo encuentre por el nombre.
 */
import type { LibraryCrest, TeamCrest } from '../domain/types';
import { crestHash } from '../domain/crests';
import { uid } from '../domain/id';
import { backend } from './backend';
import { delOp, setOp } from './store';
import { crestImages, type CrestImages } from '../ui/crestImage';

export const sharedLibrary = () => backend().crestLibrary;

/**
 * Guarda escudos en el equipo y en la biblioteca compartida. Si el equipo ya
 * tenía la misma imagen, solo se actualiza el nombre. Devuelve los escudos
 * del equipo, en el mismo orden.
 */
export async function saveCrests(teamId: string, existing: TeamCrest[], items: (CrestImages & { name: string })[]): Promise<TeamCrest[]> {
  const lib = sharedLibrary();
  const now = Date.now();
  const out: TeamCrest[] = [];
  const shared: { id: string; name: string; image: string; thumb: string }[] = [];
  for (const it of items) {
    const name = it.name.trim();
    const libraryId = await crestHash(it.image);
    const same = existing.find((c) => c.image === it.image || (c.libraryId && c.libraryId === libraryId));
    out.push(
      same
        ? { ...same, name, updatedAt: now }
        : { id: uid(), teamId, name, image: it.image, libraryId: lib ? libraryId : undefined, createdAt: now, updatedAt: now },
    );
    shared.push({ id: libraryId, name, image: it.image, thumb: it.thumb });
  }
  await backend().store.commit(out.map((row) => setOp('crests', teamId, row)));
  // La biblioteca compartida se actualiza por detrás (sin conexión, al volver la red).
  if (lib) for (const c of shared) lib.add(c).catch((e) => console.warn('Biblioteca de escudos', e));
  return out;
}

/** Copia al equipo un escudo de la biblioteca compartida. */
export async function adoptLibraryCrest(teamId: string, existing: TeamCrest[], crest: LibraryCrest): Promise<TeamCrest> {
  const had = existing.find((c) => c.libraryId === crest.id);
  if (had) return had;
  const image = await sharedLibrary()!.image(crest.id);
  if (!image) throw new Error('Escudo sin imagen');
  const now = Date.now();
  const row: TeamCrest = { id: uid(), teamId, name: crest.name, image, libraryId: crest.id, createdAt: now, updatedAt: now };
  await backend().store.commit([setOp('crests', teamId, row)]);
  return row;
}

/** Guarda un escudo que solo estaba en plannings anteriores. */
export async function adoptPastCrest(teamId: string, existing: TeamCrest[], name: string, image: string): Promise<TeamCrest> {
  const imgs = await crestImages(image, image.startsWith('data:image/jpeg'));
  // Se conserva la imagen tal cual estaba en el planning (ya era pequeña).
  const [row] = await saveCrests(teamId, existing, [{ name, image, thumb: imgs.thumb }]);
  return row;
}

export function renameCrest(crest: TeamCrest, name: string) {
  return backend().store.commit([setOp('crests', crest.teamId, { ...crest, name: name.trim(), updatedAt: Date.now() })]);
}

/** Quita un escudo del equipo (en la biblioteca compartida se queda). */
export function removeCrest(crest: TeamCrest) {
  return backend().store.commit([delOp('crests', crest.teamId, crest.id)]);
}
