import type { TrainingSlot } from '../domain/types';
import { WEEKDAY_ABBR, WEEKDAY_SHORT } from '../domain/dates';
import { uid } from '../domain/id';
import { Icon } from '../ui/Icon';
import { t } from '../i18n';

/** Edición de los días/horarios habituales de entrenamiento. */
export function SlotEditor({ slots, onChange, venues }: { slots: TrainingSlot[]; onChange: (s: TrainingSlot[]) => void; venues: string[] }) {
  const toggleDay = (wd: number) => {
    const has = slots.some((s) => s.weekday === wd);
    if (has) onChange(slots.filter((s) => s.weekday !== wd));
    else {
      const ref = slots[slots.length - 1];
      onChange(
        [...slots, { id: uid(), weekday: wd, start: ref?.start ?? '18:00', end: ref?.end ?? '19:30', venue: ref?.venue ?? venues[0] ?? '' }].sort(
          (a, b) => a.weekday - b.weekday,
        ),
      );
    }
  };
  const update = (id: string, patch: Partial<TrainingSlot>) => onChange(slots.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  return (
    <div className="stack">
      <div className="weekday-pick" role="group" aria-label={t('Días de entrenamiento')}>
        {WEEKDAY_SHORT.map((d, i) => (
          <button
            key={d}
            type="button"
            className={slots.some((s) => s.weekday === i + 1) ? 'on' : ''}
            aria-pressed={slots.some((s) => s.weekday === i + 1)}
            title={WEEKDAY_ABBR[i]}
            onClick={() => toggleDay(i + 1)}
          >
            {d}
          </button>
        ))}
      </div>
      {slots.map((s) => (
        <div className="slot-row" key={s.id}>
          <label className="field">
            <span className="field-label">{t('Día')}</span>
            <select className="input" value={s.weekday} onChange={(e) => update(s.id, { weekday: Number(e.target.value) })}>
              {WEEKDAY_ABBR.map((d, i) => (
                <option key={d} value={i + 1}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">{t('Inicio')}</span>
            <input className="input" type="time" value={s.start} onChange={(e) => update(s.id, { start: e.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">{t('Fin')}</span>
            <input className="input" type="time" value={s.end} onChange={(e) => update(s.id, { end: e.target.value })} />
          </label>
          <label className="field venue">
            <span className="field-label">{t('Instalación')}</span>
            <input className="input" list="venues-list" value={s.venue} onChange={(e) => update(s.id, { venue: e.target.value })} placeholder={t('Campo municipal')} />
          </label>
          <button type="button" className="icon-btn" aria-label={t('Quitar día')} onClick={() => onChange(slots.filter((x) => x.id !== s.id))}>
            <Icon name="trash" />
          </button>
        </div>
      ))}
      <datalist id="venues-list">
        {venues.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
    </div>
  );
}
