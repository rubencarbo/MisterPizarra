import { useEffect, useMemo, useRef, useState } from 'react';
import type { LibraryCrest, TeamCrest } from '../../../domain/types';
import { matchesQuery, nameFromFile, normalizeName, sortByQuery } from '../../../domain/crests';
import { adoptLibraryCrest, adoptPastCrest, removeCrest, renameCrest, saveCrests, sharedLibrary } from '../../../data/crests';
import { put } from '../../../data/repo';
import { crestImagesFromFile, type CrestImages } from '../../../ui/crestImage';
import { Icon } from '../../../ui/Icon';
import { Modal, useUI } from '../../../ui/ui';
import { t } from '../../../i18n';

export interface PickedCrest {
  name: string;
  image: string;
}

interface MineItem {
  key: string;
  name: string;
  image: string;
  crest?: TeamCrest;
}

interface Pending extends CrestImages {
  key: string;
  name: string;
}

/**
 * Ventana para elegir el escudo del rival: los escudos del equipo, los de
 * plannings anteriores y, con Firebase, la biblioteca que comparten todos los
 * entrenadores. Desde aquí se suben escudos nuevos (varios a la vez).
 */
export function CrestPicker({
  open,
  onClose,
  teamId,
  crests,
  past,
  initialQuery,
  current,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  teamId: string;
  crests: TeamCrest[];
  past: PickedCrest[];
  initialQuery: string;
  current?: string;
  onPick: (c: PickedCrest) => void;
}) {
  const ui = useUI();
  const lib = sharedLibrary();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState<Pending[] | null>(null);
  const [remote, setRemote] = useState<{ q: string; rows: LibraryCrest[] | null; state: 'loading' | 'ok' | 'error' }>({ q: '', rows: null, state: 'loading' });
  const [busy, setBusy] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQ(initialQuery.trim());
    setEditing(false);
    setPending(null);
    setBusy(null);
  }, [open, initialQuery]);

  // Biblioteca compartida: se consulta 300 ms después de dejar de escribir.
  useEffect(() => {
    if (!open || !lib || pending) return;
    let alive = true;
    setRemote((r) => ({ q, rows: r.q === q ? r.rows : null, state: 'loading' }));
    const timer = setTimeout(() => {
      lib.search(q).then(
        (rows) => alive && setRemote({ q, rows, state: 'ok' }),
        () => alive && setRemote({ q, rows: null, state: 'error' }),
      );
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [open, lib, q, pending]);

  const mine = useMemo(() => {
    const items: MineItem[] = crests.map((c) => ({ key: c.id, name: c.name, image: c.image, crest: c }));
    const names = new Set(crests.map((c) => normalizeName(c.name)));
    const images = new Set(crests.map((c) => c.image));
    for (const p of past)
      if (!names.has(normalizeName(p.name)) && !images.has(p.image)) items.push({ key: `past:${p.name}`, name: p.name, image: p.image });
    return items;
  }, [crests, past]);
  const shownMine = sortByQuery(
    mine.filter((m) => matchesQuery(m.name, q)),
    q,
  );
  const inTeam = new Set(crests.map((c) => c.libraryId).filter(Boolean));
  const shownRemote = (remote.rows ?? []).filter((c) => !inTeam.has(c.id));

  const pick = (c: PickedCrest) => {
    onPick(c);
    onClose();
  };

  const pickMine = (m: MineItem) => {
    if (editing) return;
    // Un escudo de un planning antiguo pasa a estar guardado (y compartido).
    if (!m.crest) void adoptPastCrest(teamId, crests, m.name, m.image).catch(() => undefined);
    pick({ name: m.name, image: m.image });
  };

  const pickRemote = async (c: LibraryCrest) => {
    if (busy) return;
    setBusy(c.id);
    try {
      const row = await adoptLibraryCrest(teamId, crests, c);
      pick({ name: row.name, image: row.image });
    } catch {
      ui.toast(t('No se pudo descargar el escudo. Comprueba la conexión.'));
    } finally {
      setBusy(null);
    }
  };

  const chooseFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = [...files].filter((f) => f.type.startsWith('image/'));
    const out: Pending[] = [];
    for (const f of list) {
      try {
        const imgs = await crestImagesFromFile(f);
        const fromName = nameFromFile(f.name);
        out.push({ ...imgs, key: `${f.name}-${out.length}`, name: fromName || (list.length === 1 ? q : '') });
      } catch {
        ui.toast(t('No se pudo leer la imagen «{name}»', { name: f.name }));
      }
    }
    if (out.length) setPending(out);
  };

  const savePending = async () => {
    if (!pending || busy) return;
    if (pending.some((p) => !p.name.trim())) {
      ui.toast(t('Escribe el nombre de cada equipo'));
      return;
    }
    setBusy('save');
    try {
      const saved = await saveCrests(teamId, crests, pending);
      if (saved.length === 1) pick({ name: saved[0].name, image: saved[0].image });
      else {
        setPending(null);
        setQ('');
        ui.toast(t('{n} escudos guardados', { n: saved.length }));
      }
    } catch {
      ui.toast(t('No se pudieron guardar los escudos'));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (c: TeamCrest) => {
    await removeCrest(c);
    ui.toast(t('Escudo quitado de tu lista'), { label: t('Deshacer'), run: () => void put('crests', c) });
  };

  const footer = pending ? (
    <>
      <button type="button" className="btn ghost" onClick={() => setPending(null)} disabled={busy === 'save'}>
        {t('Cancelar')}
      </button>
      <button type="button" className="btn primary" onClick={savePending} disabled={busy === 'save'}>
        {pending.length === 1 ? t('Guardar y usar') : t('Guardar {n} escudos', { n: pending.length })}
      </button>
    </>
  ) : (
    <>
      {crests.length > 0 && (
        <button type="button" className="btn ghost" onClick={() => setEditing((v) => !v)} aria-pressed={editing}>
          {editing ? t('Hecho') : t('Editar')}
        </button>
      )}
      <button type="button" className="btn primary" onClick={() => file.current?.click()}>
        <Icon name="upload" size={18} /> {t('Subir escudos')}
      </button>
    </>
  );

  return (
    <Modal open={open} onClose={onClose} title={t('Escudo del rival')} footer={footer} wide>
      <input
        ref={file}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = e.target.files;
          void chooseFiles(files).finally(() => (e.target.value = ''));
        }}
      />

      {pending ? (
        <div className="crest-review">
          <p className="crest-review-title">{pending.length === 1 ? t('¿De qué equipo es este escudo?') : t('¿De qué equipo es cada escudo?')}</p>
          {pending.map((p, i) => (
            <div key={p.key} className="crest-review-row">
              <span className="crest-img">
                <img src={p.image} alt="" />
              </span>
              <input
                className="input grow"
                value={p.name}
                placeholder={t('Nombre del equipo')}
                aria-label={t('Nombre del equipo')}
                autoFocus={i === 0}
                onChange={(e) => setPending(pending.map((x) => (x.key === p.key ? { ...x, name: e.target.value } : x)))}
              />
              {pending.length > 1 && (
                <button type="button" className="icon-btn" aria-label={t('Quitar')} onClick={() => setPending(pending.filter((x) => x.key !== p.key))}>
                  <Icon name="x" />
                </button>
              )}
            </div>
          ))}
          <p className="hint">
            {lib
              ? t('Se guardan en tu equipo y en la biblioteca compartida, para que otros entrenadores también puedan usarlos.')
              : t('Se guardan en tu equipo para las próximas semanas.')}
          </p>
        </div>
      ) : (
        <>
          <label className="crest-search">
            <Icon name="search" size={18} />
            <input
              className="input"
              type="search"
              value={q}
              placeholder={t('Buscar por nombre del equipo')}
              aria-label={t('Buscar por nombre del equipo')}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>

          <section className="crest-section" aria-label={t('Tus escudos')}>
            <h3>
              {t('Tus escudos')} {mine.length > 0 && <span className="muted">{mine.length}</span>}
            </h3>
            {mine.length === 0 ? (
              <p className="hint">{t('Sube los escudos de los equipos de tu liga y los tendrás siempre a mano.')}</p>
            ) : shownMine.length === 0 ? (
              <p className="hint">{t('Ninguno de tus escudos coincide con «{q}».', { q })}</p>
            ) : (
              <div className="crest-grid">
                {shownMine.map((m) =>
                  editing && m.crest ? (
                    <div key={m.key} className="crest-tile editing">
                      <span className="crest-img">
                        <img src={m.image} alt="" />
                      </span>
                      <input
                        className="input sm"
                        defaultValue={m.name}
                        aria-label={t('Nombre del equipo')}
                        onBlur={(e) => {
                          const v = e.target.value.trim();
                          if (v && v !== m.name) void renameCrest(m.crest!, v);
                        }}
                      />
                      <button type="button" className="crest-remove" aria-label={t('Quitar «{name}»', { name: m.name })} onClick={() => void remove(m.crest!)}>
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  ) : (
                    <button key={m.key} type="button" className={'crest-tile' + (m.image === current ? ' on' : '')} onClick={() => pickMine(m)} disabled={editing}>
                      <span className="crest-img">
                        <img src={m.image} alt="" />
                      </span>
                      <span className="crest-name">{m.name}</span>
                      {m.image === current && (
                        <span className="crest-check" aria-hidden>
                          <Icon name="check" size={14} />
                        </span>
                      )}
                    </button>
                  ),
                )}
              </div>
            )}
          </section>

          {lib && !editing && (
            <section className="crest-section" aria-label={t('Biblioteca compartida')}>
              <h3>{t('Biblioteca compartida')}</h3>
              <p className="hint">{q.trim() ? t('Escudos que han subido otros entrenadores.') : t('Los últimos escudos que han subido otros entrenadores. Escribe un nombre para buscar.')}</p>
              {remote.state === 'error' ? (
                <p className="hint">{t('No se pudo consultar la biblioteca. Comprueba la conexión.')}</p>
              ) : remote.rows === null ? (
                <p className="hint">{t('Buscando…')}</p>
              ) : shownRemote.length === 0 ? (
                <p className="hint">{q.trim() ? t('Nadie ha subido todavía «{q}». Súbelo tú y quedará para todos.', { q: q.trim() }) : t('Todavía no hay escudos.')}</p>
              ) : (
                <div className="crest-grid">
                  {shownRemote.map((c) => (
                    <button key={c.id} type="button" className={'crest-tile' + (busy === c.id ? ' busy' : '')} onClick={() => void pickRemote(c)} disabled={!!busy}>
                      <span className="crest-img">
                        <img src={c.thumb} alt="" />
                      </span>
                      <span className="crest-name">{c.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </Modal>
  );
}
