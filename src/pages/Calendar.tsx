import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { CalendarEvent } from '../domain/types';
import {
  addDaysISO,
  addMonthsISO,
  capitalize,
  fromISO,
  longDate,
  monthGrid,
  monthTitle,
  todayISO,
  WEEKDAY_ABBR,
  weekDays,
  weekStart,
  weekTitle,
} from '../domain/dates';
import { useSeasonEvents } from '../state/data';
import { useTeam } from '../state/team';
import { Icon } from '../ui/Icon';
import { PageHeader, Segmented } from '../ui/ui';
import { EventChip, EventRow, eventTitle, isCancelled } from './common';
import { EventForm } from './EventForm';
import { t } from '../i18n';

type View = 'week' | 'month';

/**
 * Calendario: vista semanal (lunes a domingo) por defecto y vista mensual
 * (spec 4.2). El botón «Hoy» vuelve siempre al día actual.
 */
export function CalendarPage() {
  const { season, can } = useTeam();
  const events = useSeasonEvents();
  const [params, setParams] = useSearchParams();
  const today = todayISO();
  const view: View = params.get('v') === 'month' ? 'month' : 'week';
  const anchor = params.get('d') ?? today;
  const selected = params.get('sel') ?? (view === 'month' ? anchor : undefined);
  const [creating, setCreating] = useState<string | null>(null);

  const go = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };
  const move = (dir: -1 | 1) => go({ d: view === 'week' ? addDaysISO(anchor, 7 * dir) : addMonthsISO(anchor, dir), sel: undefined });

  const byDate = new Map<string, CalendarEvent[]>();
  for (const e of events ?? []) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);

  const outOfSeason = anchor < season.startDate || anchor > season.endDate;

  return (
    <div>
      <PageHeader
        title={t('Calendario')}
        subtitle={season.name}
        actions={
          can('editEvents') && (
            <button className="btn primary" onClick={() => setCreating(selected ?? (anchor === today || view === 'week' ? today : anchor))}>
              <Icon name="plus" /> {t('Nuevo')}</button>
          )
        }
      />
      <div className="cal-toolbar">
        <button className="icon-btn" onClick={() => move(-1)} aria-label={view === 'week' ? t('Semana anterior') : t('Mes anterior')}>
          <Icon name="left" />
        </button>
        <button className="btn sm" onClick={() => go({ d: today, sel: view === 'month' ? today : undefined })}>
          {t('Hoy')}</button>
        <button className="icon-btn" onClick={() => move(1)} aria-label={view === 'week' ? t('Semana siguiente') : t('Mes siguiente')}>
          <Icon name="right" />
        </button>
        <h2>{view === 'week' ? weekTitle(anchor) : capitalize(monthTitle(anchor))}</h2>
        <Segmented<View>
          value={view}
          onChange={(v) => go({ v: v === 'month' ? 'month' : undefined, sel: undefined })}
          options={[
            { value: 'week', label: t('Semana') },
            { value: 'month', label: t('Mes') },
          ]}
          ariaLabel={t('Vista')}
        />
      </div>
      {outOfSeason && <p className="muted small">{t('Estas fechas están fuera de la temporada')}{' '}{season.name}.</p>}

      {view === 'week' ? (
        <div className="week">
          {weekDays(weekStart(anchor)).map((d, i) => {
            const evs = byDate.get(d) ?? [];
            return (
              <div key={d} className={'day' + (d === today ? ' today' : d < today ? ' past' : '')}>
                <div className="day-head">
                  <span className="dow">{WEEKDAY_ABBR[i]}</span>
                  <span className="num">{fromISO(d).getDate()}</span>
                </div>
                <div className="day-events">
                  {evs.length ? evs.map((e) => <EventChip key={e.id} e={e} />) : <span className="day-free">{t('Libre')}</span>}
                  {can('editEvents') && (
                    <button className="btn ghost sm day-add" onClick={() => setCreating(d)} aria-label={t('Añadir evento el {v0}', { v0: longDate(d) })}>
                      <Icon name="plus" size={16} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <div className="month" role="grid" aria-label={monthTitle(anchor)}>
            {WEEKDAY_ABBR.map((d) => (
              <div key={d} className="dow">
                {d}
              </div>
            ))}
            {monthGrid(anchor).map((d) => {
              const evs = byDate.get(d) ?? [];
              const out = d.slice(0, 7) !== anchor.slice(0, 7);
              return (
                <button
                  key={d}
                  className={'mcell' + (out ? ' out' : '') + (d === today ? ' today' : '') + (d === selected ? ' sel' : '')}
                  onClick={() => go({ sel: d })}
                  aria-label={`${longDate(d)}: ${evs.length ? evs.map(eventTitle).join(', ') : 'libre'}`}
                >
                  <span className="n">{fromISO(d).getDate()}</span>
                  {evs.slice(0, 2).map((e) => (
                    <span key={e.id} className={`lbl ev-${e.type}`} style={isCancelled(e) ? { textDecoration: 'line-through' } : undefined}>
                      {e.start ? e.start + ' ' : ''}
                      {eventTitle(e)}
                    </span>
                  ))}
                  {evs.length > 2 && <span className="muted">+{evs.length - 2}</span>}
                </button>
              );
            })}
          </div>
          {selected && (
            <>
              <div className="section-title">
                <h2>{capitalize(longDate(selected))}</h2>
                {can('editEvents') && (
                  <button className="btn ghost sm" onClick={() => setCreating(selected)}>
                    <Icon name="plus" /> {t('Añadir')}</button>
                )}
              </div>
              {(byDate.get(selected) ?? []).length ? (
                <div className="list">
                  {byDate.get(selected)!.map((e) => (
                    <EventRow key={e.id} e={e} />
                  ))}
                </div>
              ) : (
                <p className="muted">{t('Día libre.')}</p>
              )}
            </>
          )}
        </>
      )}
      {creating && <EventForm initialDate={creating} onClose={() => setCreating(null)} />}
    </div>
  );
}
