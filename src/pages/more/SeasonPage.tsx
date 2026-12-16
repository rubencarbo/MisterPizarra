import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CalendarEvent, Season, TrainingSlot } from '../../domain/types';
import { capitalize, longDate, shortDate, todayISO, WEEKDAY_NAMES } from '../../domain/dates';
import { editSeriesEvent, put, removeSlot, saveSeasonAndSync, switchSeason, uid } from '../../data/repo';
import { useSeasonEvents } from '../../state/data';
import { useTeam } from '../../state/team';
import { Icon } from '../../ui/Icon';
import { Field, Modal, PageHeader, Segmented, useUI } from '../../ui/ui';

/**
 * Temporada: fechas, competiciones, instalaciones y días de entrenamiento.
 * Los cambios de horario piden siempre su alcance (desde hoy o toda la
 * temporada) y nunca duplican entrenamientos.
 */
export function SeasonPage() {
  const { season, seasons, team, can } = useTeam();
  const nav = useNavigate();
  const ui = useUI();
  const events = useSeasonEvents();
  const editable = can('manageSettings');
  const [s, setS] = useState(season);
  const [slotEdit, setSlotEdit] = useState<{ slot: TrainingSlot; isNew: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const changed = JSON.stringify({ ...s, trainingSlots: null }) !== JSON.stringify({ ...season, trainingSlots: null });

  const saveInfo = async () => {
    if (s.endDate < s.startDate) {
      ui.toast('La fecha final debe ser posterior al inicio');
      return;
    }
    setBusy(true);
    const r = await saveSeasonAndSync({ ...s, trainingSlots: season.trainingSlots });
    setBusy(false);
    const parts = [r.created && `${r.created} entrenamientos nuevos`, r.removed && `${r.removed} fuera de fechas eliminados`].filter(Boolean);
    ui.toast(parts.length ? `Temporada guardada · ${parts.join(' · ')}` : 'Temporada guardada');
  };

  const removeSlotAsk = async (slot: TrainingSlot) => {
    const today = todayISO();
    const from = today > season.startDate ? today : season.startDate;
    const ok = await ui.confirm({
      title: `¿Dejar de entrenar los ${WEEKDAY_NAMES[slot.weekday - 1]}?`,
      message: `Se eliminan los entrenamientos de ese día desde el ${shortDate(from)}. Los que tengan sesión o asistencia se conservan como sueltos.`,
      confirmLabel: 'Quitar día',
      danger: true,
    });
    if (!ok) return;
    const r = await removeSlot(season, slot.id, from);
    setS((x) => ({ ...x, trainingSlots: r.season.trainingSlots }));
    ui.toast(`${r.remove.length} entrenamientos eliminados${r.put.length ? ` · ${r.put.length} conservados` : ''}`);
  };

  const archive = async () => {
    await put('seasons', { ...season, archived: !season.archived });
    ui.toast(season.archived ? 'Temporada reactivada' : 'Temporada archivada');
  };

  const active = season.trainingSlots.filter((sl) => !sl.validUntil || sl.validUntil >= todayISO());
  const past = season.trainingSlots.filter((sl) => sl.validUntil && sl.validUntil < todayISO());

  return (
    <div className="stack">
      <PageHeader
        back={() => nav('/mas')}
        title="Temporada"
        subtitle={`${season.name}${season.archived ? ' · archivada' : ''}`}
        actions={
          editable && (
            <button className="btn" onClick={() => nav('/mas/temporada/nueva')}>
              <Icon name="plus" /> Nueva temporada
            </button>
          )
        }
      />
      <fieldset className="card stack" disabled={!editable} style={{ border: 0 }}>
        <div className="form-grid">
          <Field label="Nombre">
            <input className="input" value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} />
          </Field>
          <Field label="Categoría">
            <input className="input" value={s.category} onChange={(e) => setS({ ...s, category: e.target.value })} />
          </Field>
          <Field label="Inicio">
            <input className="input" type="date" value={s.startDate} onChange={(e) => e.target.value && setS({ ...s, startDate: e.target.value })} />
          </Field>
          <Field label="Final">
            <input className="input" type="date" value={s.endDate} onChange={(e) => e.target.value && setS({ ...s, endDate: e.target.value })} />
          </Field>
          <Field label="Competiciones" hint="Separadas por comas" className="span-all">
            <input
              className="input"
              value={s.competitions.join(', ')}
              onChange={(e) => setS({ ...s, competitions: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })}
            />
          </Field>
          <Field label="Instalaciones" hint="Separadas por comas" className="span-all">
            <input className="input" value={s.venues.join(', ')} onChange={(e) => setS({ ...s, venues: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} />
          </Field>
        </div>
        {editable && changed && (
          <div className="row">
            <button className="btn primary" onClick={saveInfo} disabled={busy}>
              <Icon name="check" /> Guardar
            </button>
            <button className="btn ghost" onClick={() => setS(season)}>
              Descartar
            </button>
          </div>
        )}
      </fieldset>

      <div className="section-title">
        <h2>Días de entrenamiento</h2>
        {editable && (
          <button
            className="btn sm"
            onClick={() =>
              setSlotEdit({
                isNew: true,
                slot: { id: uid(), weekday: 1, start: '18:00', end: '19:30', venue: season.venues[0] ?? '', validFrom: todayISO() > season.startDate ? todayISO() : undefined },
              })
            }
          >
            <Icon name="plus" /> Añadir día
          </button>
        )}
      </div>
      <div className="list">
        {active.map((sl) => (
          <div key={sl.id} className="list-item">
            <span className="num-badge">{capitalize(WEEKDAY_NAMES[sl.weekday - 1]).slice(0, 3)}</span>
            <div className="grow">
              <div className="title">
                {capitalize(WEEKDAY_NAMES[sl.weekday - 1])} · {sl.start}–{sl.end}
              </div>
              <div className="sub">
                {sl.venue || 'Sin instalación'}
                {sl.validFrom && sl.validFrom > season.startDate && ` · desde el ${shortDate(sl.validFrom)}`}
                {sl.validUntil && ` · hasta el ${shortDate(sl.validUntil)}`}
              </div>
            </div>
            {editable && (
              <>
                <button className="icon-btn" onClick={() => setSlotEdit({ slot: sl, isNew: false })} aria-label="Cambiar horario o lugar">
                  <Icon name="edit" />
                </button>
                <button className="icon-btn" onClick={() => removeSlotAsk(sl)} aria-label="Quitar día">
                  <Icon name="trash" />
                </button>
              </>
            )}
          </div>
        ))}
        {!active.length && <div className="list-item muted">No hay días habituales de entrenamiento.</div>}
      </div>
      {past.length > 0 && (
        <details>
          <summary className="muted">Horarios anteriores ({past.length})</summary>
          <ul className="small">
            {past.map((sl) => (
              <li key={sl.id}>
                {capitalize(WEEKDAY_NAMES[sl.weekday - 1])} {sl.start}–{sl.end} · {sl.venue} · hasta el {shortDate(sl.validUntil!)}
              </li>
            ))}
          </ul>
        </details>
      )}

      {seasons.length > 1 && (
        <>
          <div className="section-title">
            <h2>Temporadas</h2>
          </div>
          <div className="list">
            {seasons.map((x) => (
              <button key={x.id} className="list-item" onClick={() => switchSeason(team.id, x.id)} aria-current={x.id === season.id}>
                <div className="grow">
                  <div className="title">
                    {x.name} {x.id === season.id && <span className="badge green">Activa</span>} {x.archived && <span className="badge">Archivada</span>}
                  </div>
                  <div className="sub">
                    {shortDate(x.startDate)} – {shortDate(x.endDate)} · {x.category}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </>
      )}
      {editable && (
        <div>
          <button className="btn ghost" onClick={archive}>
            <Icon name="archive" /> {season.archived ? 'Reactivar temporada' : 'Archivar temporada'}
          </button>
        </div>
      )}
      {slotEdit && events && (
        <SlotModal
          season={season}
          events={events}
          slot={slotEdit.slot}
          isNew={slotEdit.isNew}
          onClose={() => setSlotEdit(null)}
          onSaved={(ns) => setS((x) => ({ ...x, trainingSlots: ns.trainingSlots }))}
        />
      )}
    </div>
  );
}

function SlotModal({
  season,
  events,
  slot,
  isNew,
  onClose,
  onSaved,
}: {
  season: Season;
  events: CalendarEvent[];
  slot: TrainingSlot;
  isNew: boolean;
  onClose: () => void;
  onSaved: (s: Season) => void;
}) {
  const ui = useUI();
  const [x, setX] = useState(slot);
  const [scope, setScope] = useState<'future' | 'all'>('future');
  const [busy, setBusy] = useState(false);
  const today = todayISO();

  const save = async () => {
    if (x.end < x.start) {
      ui.toast('La hora de fin es anterior a la de inicio');
      return;
    }
    setBusy(true);
    try {
      if (isNew) {
        const ns: Season = { ...season, trainingSlots: [...season.trainingSlots, x] };
        const r = await saveSeasonAndSync(ns);
        onSaved(ns);
        ui.toast(`${r.created} entrenamientos añadidos al calendario`);
      } else {
        // Se usa el primer entrenamiento afectado como referencia del cambio.
        const series = events.filter((e) => e.seriesId === slot.id && !e.removed).sort((a, b) => a.date.localeCompare(b.date));
        const ref = scope === 'all' ? series[0] : series.find((e) => (e.seriesDate ?? e.date) >= today);
        if (!ref) {
          ui.toast('No hay entrenamientos de ese día a partir de hoy');
          setBusy(false);
          return;
        }
        const r = await editSeriesEvent(ref, { start: x.start, end: x.end, venue: x.venue }, scope);
        ui.toast(`${r.count} entrenamientos actualizados`, { label: 'Deshacer', run: () => void r.undo() });
      }
      onClose();
    } catch (e) {
      console.error(e);
      ui.toast('No se pudo guardar');
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? 'Nuevo día de entrenamiento' : `${capitalize(WEEKDAY_NAMES[slot.weekday - 1])}: cambiar horario o lugar`}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn primary" onClick={save} disabled={busy}>
            <Icon name="check" /> Guardar
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="form-grid">
          {isNew && (
            <Field label="Día">
              <select className="input" value={x.weekday} onChange={(e) => setX({ ...x, weekday: Number(e.target.value) })}>
                {WEEKDAY_NAMES.map((d, i) => (
                  <option key={d} value={i + 1}>
                    {capitalize(d)}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Inicio">
            <input className="input" type="time" value={x.start} onChange={(e) => setX({ ...x, start: e.target.value })} />
          </Field>
          <Field label="Fin">
            <input className="input" type="time" value={x.end} onChange={(e) => setX({ ...x, end: e.target.value })} />
          </Field>
          <Field label="Instalación">
            <input className="input" list="season-venues" value={x.venue} onChange={(e) => setX({ ...x, venue: e.target.value })} />
            <datalist id="season-venues">
              {season.venues.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </Field>
          {isNew && (
            <Field label="Desde">
              <input className="input" type="date" value={x.validFrom ?? season.startDate} onChange={(e) => setX({ ...x, validFrom: e.target.value || undefined })} />
            </Field>
          )}
        </div>
        {!isNew && (
          <Field label="Aplicar el cambio">
            <Segmented
              value={scope}
              onChange={setScope}
              options={[
                { value: 'future', label: `Desde hoy (${capitalize(longDate(today))})` },
                { value: 'all', label: 'Toda la temporada' },
              ]}
            />
          </Field>
        )}
        <p className="muted small">Los entrenamientos modificados a mano no cambian. Nunca se crean duplicados.</p>
      </div>
    </Modal>
  );
}
