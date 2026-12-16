import { Link, useNavigate } from 'react-router-dom';
import type { CalendarEvent, Callup, ShortcutKey } from '../domain/types';
import { EVENT_TYPE_LABELS, SHORTCUT_LABELS } from '../domain/defaults';
import { addDaysISO, capitalize, longDate, shortDate, todayISO } from '../domain/dates';
import { useCol } from '../data/hooks';
import { useSeasonEvents, useSessions } from '../state/data';
import { useTeam } from '../state/team';
import { Icon } from '../ui/Icon';
import { useUI } from '../ui/ui';
import { EventRow, eventTitle, isCancelled, timeRange } from './common';
import { createSession } from './actions';
import { t } from '../i18n';

const SHORTCUT_ICONS: Record<ShortcutKey, string> = {
  newSession: 'plus',
  library: 'list',
  board: 'board',
  attendance: 'check',
  calendar: 'calendar',
  roster: 'users',
  weeklyPlan: 'printer',
  stats: 'stats',
};

/**
 * HOY: lo que toca hoy y lo inmediato. Es siempre la primera pantalla
 * (spec 4.1), sin ruido: actividad del día, próximos días y pendientes.
 */
export function Today() {
  const { team, settings, can } = useTeam();
  const nav = useNavigate();
  const ui = useUI();
  const events = useSeasonEvents();
  const sessions = useSessions();
  const today = todayISO();
  if (!events || !sessions) return null;

  const todays = events.filter((e) => e.date === today);
  const main = todays.find((e) => !isCancelled(e)) ?? todays[0];
  const rest = todays.filter((e) => e !== main);
  const next = events.find((e) => e.date > today && !isCancelled(e));
  const week = events.filter((e) => e.date > today && e.date <= addDaysISO(today, 7));
  const sessionOf = (e: CalendarEvent) => sessions.find((s) => s.eventId === e.id);

  const prepare = async (e: CalendarEvent) => {
    const existing = sessionOf(e);
    nav(`/preparacion/sesion/${existing ? existing.id : await createSession(team.id, e)}`);
  };

  // Pendientes (spec 4.1): sesiones sin preparar, resultados sin registrar.
  const tasks: { key: string; text: string; to?: string; run?: () => void }[] = [];
  if (can('editSessions'))
    for (const e of events.filter((x) => x.type === 'training' && !isCancelled(x) && x.date >= today && x.date <= addDaysISO(today, 6)))
      if (!sessionOf(e)) tasks.push({ key: 's' + e.id, text: t('Preparar la sesión del {v0}', { v0: e.date === today ? t('día de hoy') : longDate(e.date) }), run: () => prepare(e) });
  if (can('editEvents'))
    for (const e of events.filter((x) => x.type === 'match' && x.date < today && x.match && x.match.status !== 'finished' && x.match.status !== 'cancelled'))
      tasks.push({ key: 'r' + e.id, text: t('Registrar el resultado contra {opponent} ({v1})', { opponent: e.match!.opponent, v1: shortDate(e.date) }), to: `/evento/${e.id}?tab=partido` });

  const nextMatch = events.find((e) => e.type === 'match' && e.date >= today && e.date <= addDaysISO(today, 7) && !isCancelled(e));
  const attendanceTarget = main?.type === 'training' ? main : events.find((e) => e.type === 'training' && e.date >= today && !isCancelled(e));

  const shortcutTo = (k: ShortcutKey): string | (() => void) => {
    switch (k) {
      case 'newSession':
        return async () => nav(`/preparacion/sesion/${await createSession(team.id)}`);
      case 'library':
        return '/preparacion?tab=ejercicios';
      case 'board':
        return '/preparacion?tab=tacticas';
      case 'attendance':
        return attendanceTarget ? `/evento/${attendanceTarget.id}?tab=asistencia` : () => ui.toast(t('No hay entrenamientos próximos'));
      case 'calendar':
        return '/calendario';
      case 'roster':
        return '/equipo';
      case 'weeklyPlan':
        return '/mas/plan-semanal';
      case 'stats':
        return '/mas/estadisticas';
    }
  };

  return (
    <div className="stack" style={{ gap: 0 }}>
      <section className="today-hero" aria-label={t('Hoy')}>
        <div className="date">{capitalize(longDate(today))}</div>
        {main ? (
          <>
            <h1 style={isCancelled(main) ? { textDecoration: 'line-through' } : undefined}>
              {main.type === 'match' ? t('Partido: {v0}', { v0: eventTitle(main) }) : eventTitle(main)}
            </h1>
            <div className="meta">
              <span>
                <Icon name={main.type === 'match' ? 'trophy' : 'whistle'} size={16} /> {EVENT_TYPE_LABELS[main.type]}
              </span>
              {timeRange(main) && (
                <span>
                  <Icon name="clock" size={16} /> {timeRange(main)}
                </span>
              )}
              {main.venue && (
                <span>
                  <Icon name="pin" size={16} /> {main.venue}
                </span>
              )}
              {isCancelled(main) && <span>{t('Cancelado')}</span>}
            </div>
            <div className="actions">
              {main.type === 'training' && can('editSessions') && (
                <button className="btn primary" onClick={() => prepare(main)}>
                  <Icon name="board" /> {sessionOf(main) ? t('Ver sesión') : t('Preparar sesión')}
                </button>
              )}
              {main.type === 'training' && settings.modules.attendance && can('manageAttendance') && (
                <Link className="btn" to={`/evento/${main.id}?tab=asistencia`}>
                  <Icon name="check" /> {t('Pasar lista')}</Link>
              )}
              {main.type === 'match' && settings.modules.callups && can('manageCallups') && (
                <Link className="btn primary" to={`/evento/${main.id}?tab=convocatoria`}>
                  <Icon name="users" /> {t('Convocatoria')}</Link>
              )}
              {main.type === 'match' && can('editEvents') && (
                <Link className="btn" to={`/evento/${main.id}?tab=partido`}>
                  <Icon name="trophy" /> {t('Resultado')}</Link>
              )}
              <Link className="btn" to={`/evento/${main.id}`}>
                {t('Ver detalle')}</Link>
            </div>
          </>
        ) : (
          <>
            <h1>{t('Hoy no hay actividad')}</h1>
            {next ? (
              <div className="meta">
                <span>
                  {t('Próximo:')}{' '}{eventTitle(next)} · {capitalize(longDate(next.date))}
                  {next.start && ` · ${next.start}`}
                </span>
              </div>
            ) : (
              <div className="meta">
                <span>{t('No hay más eventos en esta temporada.')}</span>
              </div>
            )}
            <div className="actions">
              {next && (
                <Link className="btn primary" to={`/evento/${next.id}`}>
                  {t('Ver el próximo')}</Link>
              )}
              <Link className="btn" to="/calendario">
                <Icon name="calendar" /> {t('Calendario')}</Link>
            </div>
          </>
        )}
      </section>

      {rest.length > 0 && (
        <>
          <div className="section-title">
            <h2>{t('También hoy')}</h2>
          </div>
          <div className="list">
            {rest.map((e) => (
              <EventRow key={e.id} e={e} />
            ))}
          </div>
        </>
      )}

      {(tasks.length > 0 || nextMatch) && (
        <>
          <div className="section-title">
            <h2>{t('Pendiente')}</h2>
          </div>
          <div className="list">
            {nextMatch && settings.modules.callups && can('manageCallups') && <CallupTask e={nextMatch} />}
            {tasks.map((t) =>
              t.to ? (
                <Link key={t.key} to={t.to} className="list-item task">
                  <span className="ico">
                    <Icon name="info" size={18} />
                  </span>
                  <span className="grow">{t.text}</span>
                  <Icon name="right" />
                </Link>
              ) : (
                <button key={t.key} className="list-item task" onClick={t.run}>
                  <span className="ico">
                    <Icon name="board" size={18} />
                  </span>
                  <span className="grow">{t.text}</span>
                  <Icon name="right" />
                </button>
              ),
            )}
          </div>
        </>
      )}

      <div className="section-title">
        <h2>{t('Próximos 7 días')}</h2>
        <Link to="/calendario" className="btn ghost sm">
          {t('Calendario')}{' '}<Icon name="right" />
        </Link>
      </div>
      {week.length ? (
        <div className="list">
          {week.map((e) => (
            <EventRow key={e.id} e={e} showDate={capitalize(shortDate(e.date))} />
          ))}
        </div>
      ) : (
        <p className="muted">{t('Nada programado esta semana.')}</p>
      )}

      {settings.shortcuts.length > 0 && (
        <>
          <div className="section-title">
            <h2>{t('Accesos rápidos')}</h2>
            <Link to="/mas/ajustes#accesos" className="btn ghost sm">
              {t('Personalizar')}</Link>
          </div>
          <div className="shortcuts">
            {settings.shortcuts.map((k) => {
              const to = shortcutTo(k);
              const body = (
                <>
                  <Icon name={SHORTCUT_ICONS[k]} size={22} />
                  {SHORTCUT_LABELS[k]}
                </>
              );
              return typeof to === 'string' ? (
                <Link key={k} to={to} className="shortcut">
                  {body}
                </Link>
              ) : (
                <button key={k} className="shortcut" onClick={to}>
                  {body}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/** Aviso de convocatoria pendiente para el próximo partido. */
function CallupTask({ e }: { e: CalendarEvent }) {
  const { team } = useTeam();
  const callups = useCol<Callup>(team.id, 'callups', [['eventId', '==', e.id]]);
  if (!callups || callups.some((c) => c.called)) return null;
  return (
    <Link to={`/evento/${e.id}?tab=convocatoria`} className="list-item task">
      <span className="ico">
        <Icon name="users" size={18} />
      </span>
      <span className="grow">
        {t('Hacer la convocatoria contra')}{' '}{e.match?.opponent} ({shortDate(e.date)})
      </span>
      <Icon name="right" />
    </Link>
  );
}
