import { useState } from 'react';
import type { CalendarEvent, EventType, MatchStatus } from '../domain/types';
import { EVENT_TYPE_LABELS, MATCH_STATUS_LABELS } from '../domain/defaults';
import { shortDate, todayISO } from '../domain/dates';
import { editSeriesEvent, newEvent, put, saveEvent } from '../data/repo';
import type { ChangeScope } from '../domain/recurrence';
import { useTeam } from '../state/team';
import { Field, Modal, Segmented, Toggle, useUI } from '../ui/ui';
import { Icon } from '../ui/Icon';
import { t } from '../i18n';

const TYPES: EventType[] = ['training', 'match', 'tournament', 'meeting', 'special', 'custom'];

/** Resumen legible de lo que ha cambiado, para el historial del evento. */
function changeSummary(a: CalendarEvent, b: CalendarEvent): string {
  const parts: string[] = [];
  if (a.date !== b.date) parts.push(t('Fecha {v0} → {v1}', { v0: shortDate(a.date), v1: shortDate(b.date) }));
  if (a.start !== b.start || a.end !== b.end) parts.push(t('Horario {v0}–{v1} → {v2}–{v3}', { v0: a.start ?? '—', v1: a.end ?? '—', v2: b.start ?? '—', v3: b.end ?? '—' }));
  if ((a.venue ?? '') !== (b.venue ?? '')) parts.push(t('Lugar: {v0}', { v0: b.venue || 'sin indicar' }));
  if (a.match?.status !== b.match?.status && b.match) parts.push(t('Estado: {v0}', { v0: MATCH_STATUS_LABELS[b.match.status] }));
  if (a.match?.opponent !== b.match?.opponent && b.match) parts.push(t('Rival: {opponent}', { opponent: b.match.opponent }));
  if (!!a.cancelled !== !!b.cancelled) parts.push(b.cancelled ? t('Cancelado') : t('Reactivado'));
  if (a.title !== b.title && b.type !== 'match') parts.push(t('Título: {title}', { title: b.title }));
  return parts.join(' · ');
}

export function EventForm({
  event,
  initialDate,
  initialType = 'training',
  onClose,
  onSaved,
}: {
  event?: CalendarEvent;
  initialDate?: string;
  initialType?: EventType;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const ui = useUI();
  const { team, season } = useTeam();
  const [ev, setEv] = useState<CalendarEvent>(
    () =>
      event ??
      newEvent(team.id, season.id, {
        date: initialDate ?? todayISO(),
        type: initialType,
        title: EVENT_TYPE_LABELS[initialType],
        start: '18:00',
        end: initialType === 'match' ? '19:30' : '19:30',
        venue: season.venues[0],
        ...(initialType === 'match' ? { match: { opponent: '', home: true, status: 'scheduled' as MatchStatus } } : {}),
      }),
  );
  const [busy, setBusy] = useState(false);
  const isNew = !event;
  const set = (patch: Partial<CalendarEvent>) => setEv((e) => ({ ...e, ...patch }));
  const setMatch = (patch: Partial<NonNullable<CalendarEvent['match']>>) =>
    setEv((e) => ({ ...e, match: { opponent: '', home: true, status: 'scheduled', ...e.match, ...patch } }));

  const setType = (type: EventType) =>
    setEv((e) => ({
      ...e,
      type,
      title: e.title && e.title !== EVENT_TYPE_LABELS[e.type] ? e.title : EVENT_TYPE_LABELS[type],
      match: type === 'match' ? (e.match ?? { opponent: '', home: true, status: 'scheduled' }) : e.match,
    }));

  const save = async () => {
    if (ev.type === 'match' && !ev.match?.opponent.trim()) {
      ui.toast(t('Indica el rival'));
      return;
    }
    if (ev.start && ev.end && ev.end < ev.start) {
      ui.toast(t('La hora de fin es anterior a la de inicio'));
      return;
    }
    setBusy(true);
    try {
      const clean: CalendarEvent = { ...ev, title: ev.title.trim() || EVENT_TYPE_LABELS[ev.type], match: ev.type === 'match' ? ev.match : undefined };
      if (isNew) {
        await put('events', { ...clean, history: [{ at: Date.now(), summary: t('Creado') }] });
        ui.toast(t('Evento creado'));
        onSaved?.(clean.id);
        onClose();
        return;
      }
      const before = event!;
      const summary = changeSummary(before, clean);
      const slotChanged = before.start !== clean.start || before.end !== clean.end || (before.venue ?? '') !== (clean.venue ?? '');
      // Entrenamiento de una pauta: el cambio de horario o lugar puede aplicarse a más días.
      if (before.seriesId && !before.detached && slotChanged && before.date === clean.date) {
        const scope = await ui.choose<ChangeScope>({
          title: t('Aplicar el cambio a…'),
          message: `${clean.start ?? ''}–${clean.end ?? ''}${clean.venue ? ' · ' + clean.venue : ''}`,
          options: [
            { value: 'one', label: t('Solo este día'), hint: shortDate(before.date) },
            { value: 'future', label: t('Desde este día en adelante'), hint: t('Los anteriores no cambian') },
            { value: 'all', label: t('Toda la temporada'), hint: t('Excepto los días modificados a mano') },
          ],
        });
        if (!scope) {
          setBusy(false);
          return;
        }
        // Primero lo propio de este evento (notas, título, historial), después la pauta.
        const own: CalendarEvent = {
          ...clean,
          start: before.start,
          end: before.end,
          venue: before.venue,
          history: [...(clean.history ?? []), ...(summary ? [{ at: Date.now(), summary }] : [])],
        };
        await saveEvent(own);
        const r = await editSeriesEvent(own, { start: clean.start, end: clean.end, venue: clean.venue }, scope);
        ui.toast(r.count === 1 ? t('Entrenamiento actualizado') : t('{count} entrenamientos actualizados', { count: r.count }), { label: t('Deshacer'), run: () => void r.undo() });
      } else {
        const detached = before.seriesId && (slotChanged || before.date !== clean.date) ? { detached: true } : {};
        await saveEvent({ ...clean, ...detached }, summary || t('Datos actualizados'));
        ui.toast(t('Cambios guardados'));
      }
      onSaved?.(clean.id);
      onClose();
    } catch (e) {
      console.error(e);
      ui.toast(t('No se pudo guardar'));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? t('Nuevo evento') : t('Editar evento')}
      wide
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>
            {t('Cancelar')}</button>
          <button className="btn primary" onClick={save} disabled={busy}>
            <Icon name="check" /> {t('Guardar')}</button>
        </>
      }
    >
      <div className="stack">
        {isNew && (
          <Segmented<EventType> value={ev.type} onChange={setType} options={TYPES.map((t) => ({ value: t, label: EVENT_TYPE_LABELS[t] }))} ariaLabel={t('Tipo de evento')} />
        )}
        <div className="form-grid">
          {ev.type === 'match' ? (
            <>
              <Field label={t('Rival *')}>
                <input className="input" value={ev.match?.opponent ?? ''} onChange={(e) => setMatch({ opponent: e.target.value })} autoFocus={isNew} />
              </Field>
              <Field label={t('Competición')}>
                <input
                  className="input"
                  list="competitions"
                  value={ev.match?.competition ?? ''}
                  onChange={(e) => setMatch({ competition: e.target.value })}
                />
                <datalist id="competitions">
                  {season.competitions.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </Field>
              <Field label={t('Campo')}>
                <Segmented
                  value={ev.match?.home === false ? 'away' : 'home'}
                  onChange={(v) => setMatch({ home: v === 'home' })}
                  options={[
                    { value: 'home', label: t('Local') },
                    { value: 'away', label: t('Visitante') },
                  ]}
                />
              </Field>
              <Field label={t('Estado')}>
                <select className="input" value={ev.match?.status ?? 'scheduled'} onChange={(e) => setMatch({ status: e.target.value as MatchStatus })}>
                  {(Object.keys(MATCH_STATUS_LABELS) as MatchStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {MATCH_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          ) : (
            <Field label={t('Título')} className="span-all">
              <input className="input" value={ev.title} onChange={(e) => set({ title: e.target.value })} />
            </Field>
          )}
          <Field label={t('Fecha')}>
            <input className="input" type="date" value={ev.date} onChange={(e) => e.target.value && set({ date: e.target.value })} />
          </Field>
          <div className="row" style={{ gap: 8 }}>
            <Field label={t('Inicio')} className="grow">
              <input className="input" type="time" value={ev.start ?? ''} onChange={(e) => set({ start: e.target.value || undefined })} />
            </Field>
            <Field label={t('Fin')} className="grow">
              <input className="input" type="time" value={ev.end ?? ''} onChange={(e) => set({ end: e.target.value || undefined })} />
            </Field>
          </div>
          <Field label={t('Lugar')}>
            <input className="input" list="venues" value={ev.venue ?? ''} onChange={(e) => set({ venue: e.target.value || undefined })} />
            <datalist id="venues">
              {season.venues.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </Field>
          <Field label={t('Dirección')}>
            <input className="input" value={ev.address ?? ''} onChange={(e) => set({ address: e.target.value || undefined })} />
          </Field>
          <Field label={t('Notas')} className="span-all">
            <textarea className="input" rows={3} value={ev.notes ?? ''} onChange={(e) => set({ notes: e.target.value || undefined })} />
          </Field>
        </div>
        {!isNew && ev.type !== 'match' && (
          <Toggle checked={!!ev.cancelled} onChange={(v) => set({ cancelled: v || undefined })} label={t('Cancelado')} hint={t('Se mantiene en el calendario tachado, con sus datos.')} />
        )}
      </div>
    </Modal>
  );
}
