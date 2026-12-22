import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { BoardDoc } from '../../board/model';
import { addDaysISO, capitalize, formatMinutes, longDate, todayISO, weekDays, weekStart, weekTitle } from '../../domain/dates';
import { EVENT_TYPE_LABELS, MATCH_STATUS_LABELS } from '../../domain/defaults';
import { useCol } from '../../data/hooks';
import { sessionMinutes } from '../../data/repo';
import { byId, useExercises, useSeasonEvents, useSessions } from '../../state/data';
import { useTeam } from '../../state/team';
import { Icon } from '../../ui/Icon';
import { PageHeader, Toggle } from '../../ui/ui';
import { Thumb, eventTitle, isCancelled, timeRange } from '../common';
import { t } from '../../i18n';

/**
 * Sesiones de la semana para el cuerpo técnico (spec 10): eventos con sus
 * sesiones y diagramas. «Imprimir» permite guardarlo como PDF desde el
 * navegador. El cartel para jugadores y familias es el Planning semanal.
 */
export function WeeklySessionsPage() {
  const { team, season } = useTeam();
  const nav = useNavigate();
  const events = useSeasonEvents();
  const sessions = useSessions();
  const exercises = useExercises();
  const boards = useCol<BoardDoc>(team.id, 'boards', [['kind', '==', 'exercise']]);
  const [start, setStart] = useState(() => weekStart(todayISO()));
  const [diagrams, setDiagrams] = useState(true);
  const exById = useMemo(() => byId(exercises), [exercises]);
  const thumbs = useMemo(() => new Map((boards ?? []).map((b) => [b.id, b.thumbnail])), [boards]);
  if (!events || !sessions) return null;
  const days = weekDays(start);

  return (
    <div className="stack weekly">
      <PageHeader
        back={() => nav('/mas')}
        title={t('Sesiones de la semana')}
        subtitle={`${team.name} · ${season.name}`}
        actions={
          <button className="btn primary no-print" onClick={() => window.print()}>
            <Icon name="printer" /> {t('Imprimir / PDF')}</button>
        }
      />
      <div className="cal-toolbar no-print">
        <button className="icon-btn" onClick={() => setStart(addDaysISO(start, -7))} aria-label={t('Semana anterior')}>
          <Icon name="left" />
        </button>
        <button className="btn sm" onClick={() => setStart(weekStart(todayISO()))}>
          {t('Esta semana')}</button>
        <button className="icon-btn" onClick={() => setStart(addDaysISO(start, 7))} aria-label={t('Semana siguiente')}>
          <Icon name="right" />
        </button>
        <h2>{weekTitle(start)}</h2>
        <Toggle checked={diagrams} onChange={setDiagrams} label={t('Incluir diagramas')} />
      </div>
      <h2 className="print-only">
        {team.name} · {weekTitle(start)}
      </h2>
      {days.map((d) => {
        const evs = events.filter((e) => e.date === d);
        if (!evs.length) return null;
        return (
          <section key={d} className="card plan-day">
            <h3>{capitalize(longDate(d))}</h3>
            {evs.map((e) => {
              const ss = sessions.filter((s) => s.eventId === e.id);
              return (
                <div key={e.id} className="plan-event">
                  <div className="row between wrap">
                    <strong style={isCancelled(e) ? { textDecoration: 'line-through' } : undefined}>
                      {EVENT_TYPE_LABELS[e.type]}: {eventTitle(e)}
                    </strong>
                    <span className="muted">
                      {timeRange(e)}
                      {e.venue ? ` · ${e.venue}` : ''}
                    </span>
                  </div>
                  {e.match && (
                    <div className="small muted">
                      {e.match.home ? t('Local') : t('Visitante')}
                      {e.match.competition ? ` · ${e.match.competition}` : ''} · {MATCH_STATUS_LABELS[e.match.status]}
                    </div>
                  )}
                  {e.notes && <p className="small pre">{e.notes}</p>}
                  {ss.map((s) => (
                    <div key={s.id} className="plan-session">
                      <div className="small">
                        <strong>{s.title}</strong> · {formatMinutes(sessionMinutes(s))}
                        {s.objectives ? ` · ${s.objectives}` : ''}
                      </div>
                      <ol className="plan-blocks">
                        {s.blocks.map((b) => {
                          const ex = b.exerciseId ? exById.get(b.exerciseId) : undefined;
                          return (
                            <li key={b.id}>
                              {diagrams && ex?.boardId && <Thumb svg={thumbs.get(ex.boardId)} className="ex-thumb plan-thumb" />}
                              <div>
                                <strong>{b.title}</strong> · {b.duration} {t('min')}{ex?.description && <div className="small muted">{ex.description}</div>}
                                {b.notes && <div className="small">{b.notes}</div>}
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  ))}
                  {e.type === 'training' && !ss.length && <p className="small muted">{t('Sesión sin preparar.')}</p>}
                </div>
              );
            })}
          </section>
        );
      })}
      {!days.some((d) => events.some((e) => e.date === d)) && <p className="muted">{t('No hay eventos esta semana.')}</p>}
    </div>
  );
}
