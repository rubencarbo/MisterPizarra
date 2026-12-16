import { Link, useNavigate } from 'react-router-dom';
import { capitalize, formatTimestamp, shortDate, todayISO } from '../../domain/dates';
import { useSeasonEvents } from '../../state/data';
import { useTeam } from '../../state/team';
import { Icon } from '../../ui/Icon';
import { PageHeader } from '../../ui/ui';
import { EventRow, eventTitle } from '../common';
import { t } from '../../i18n';

/** Historial: cambios en el calendario y partidos disputados. */
export function HistoryPage() {
  const { season } = useTeam();
  const nav = useNavigate();
  const events = useSeasonEvents();
  if (!events) return null;
  const today = todayISO();
  const changes = events
    .flatMap((e) => (e.history ?? []).map((h) => ({ ...h, e })))
    .sort((a, b) => b.at - a.at)
    .slice(0, 150);
  const played = events.filter((e) => e.type === 'match' && e.date <= today).reverse();

  return (
    <div className="stack">
      <PageHeader back={() => nav('/mas')} title={t('Historial')} subtitle={season.name} />
      <div className="section-title">
        <h2>{t('Partidos')}</h2>
      </div>
      {played.length ? (
        <div className="list">
          {played.map((e) => (
            <EventRow key={e.id} e={e} showDate={capitalize(shortDate(e.date))} />
          ))}
        </div>
      ) : (
        <p className="muted">{t('Aún no se ha jugado ningún partido esta temporada.')}</p>
      )}
      <div className="section-title">
        <h2>{t('Últimos cambios')}</h2>
      </div>
      {changes.length ? (
        <div className="list">
          {changes.map((c, i) => (
            <Link key={i} to={`/evento/${c.e.id}?tab=historial`} className="list-item">
              <Icon name="clock" />
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="title">
                  {eventTitle(c.e)} · {capitalize(shortDate(c.e.date))}
                </div>
                <div className="sub">
                  {c.summary} · {formatTimestamp(c.at)}
                </div>
              </div>
              <Icon name="right" />
            </Link>
          ))}
        </div>
      ) : (
        <p className="muted">{t('Sin cambios registrados.')}</p>
      )}
    </div>
  );
}
