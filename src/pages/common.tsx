import { Link } from 'react-router-dom';
import type { CalendarEvent, Player } from '../domain/types';
import { EVENT_TYPE_ICON, EVENT_TYPE_LABELS, MATCH_STATUS_LABELS } from '../domain/defaults';
import { Icon } from '../ui/Icon';
import { svgDataUrl } from '../board/render-svg';
import { t, tData } from '../i18n';

export function eventTitle(e: CalendarEvent): string {
  if (e.type === 'match' && e.match) return `${e.match.home ? '' : '@ '}${e.match.opponent || t('Rival por definir')}`;
  return e.title ? tData(e.title) : EVENT_TYPE_LABELS[e.type];
}

export function timeRange(e: Pick<CalendarEvent, 'start' | 'end'>): string {
  if (e.start && e.end) return `${e.start}–${e.end}`;
  return e.start ?? '';
}

export function isCancelled(e: CalendarEvent): boolean {
  return !!e.cancelled || e.match?.status === 'cancelled' || e.trainingStatus === 'cancelled';
}

export function EventIcon({ e }: { e: CalendarEvent }) {
  return (
    <span className={`ev-icon ev-${e.type}`} aria-hidden>
      <Icon name={EVENT_TYPE_ICON[e.type]} />
    </span>
  );
}

export function EventChip({ e }: { e: CalendarEvent }) {
  return (
    <Link to={`/evento/${e.id}`} className={`ev-chip ev-${e.type}${isCancelled(e) ? ' cancelled' : ''}`}>
      <strong>{eventTitle(e)}</strong>
      <span className="t">
        {EVENT_TYPE_LABELS[e.type]}
        {timeRange(e) && ` · ${timeRange(e)}`}
      </span>
    </Link>
  );
}

export function EventRow({ e, showDate }: { e: CalendarEvent; showDate?: string }) {
  return (
    <Link to={`/evento/${e.id}`} className="list-item">
      <EventIcon e={e} />
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="title" style={isCancelled(e) ? { textDecoration: 'line-through' } : undefined}>
          {eventTitle(e)}
        </div>
        <div className="sub">
          {showDate && `${showDate} · `}
          {EVENT_TYPE_LABELS[e.type]}
          {timeRange(e) && ` · ${timeRange(e)}`}
          {e.venue && ` · ${e.venue}`}
        </div>
      </div>
      {e.type === 'match' && e.match && <MatchBadge e={e} />}
      <Icon name="right" />
    </Link>
  );
}

export function MatchBadge({ e }: { e: CalendarEvent }) {
  const m = e.match!;
  if (m.status === 'finished' && m.goalsFor !== undefined && m.goalsAgainst !== undefined) {
    const cls = m.goalsFor > m.goalsAgainst ? 'green' : m.goalsFor < m.goalsAgainst ? 'red' : 'amber';
    return (
      <span className={'badge ' + cls}>
        {m.goalsFor}–{m.goalsAgainst}
      </span>
    );
  }
  const cls = m.status === 'confirmed' ? 'green' : m.status === 'cancelled' ? 'red' : m.status === 'modified' ? 'amber' : 'blue';
  return <span className={'badge ' + cls}>{MATCH_STATUS_LABELS[m.status]}</span>;
}

export function sortEvents(a: CalendarEvent, b: CalendarEvent): number {
  return a.date.localeCompare(b.date) || (a.start ?? '99').localeCompare(b.start ?? '99');
}

export function playerName(p: Player): string {
  return `${p.firstName} ${p.lastName}`.trim();
}

export function initials(p: Player): string {
  return ((p.firstName[0] ?? '') + (p.lastName[0] ?? '')).toUpperCase() || '?';
}

export function Avatar({ p, size }: { p: Player; size?: 'lg' }) {
  return (
    <span className={'avatar' + (size ? ' ' + size : '')} aria-hidden>
      {p.photo ? <img src={p.photo} alt="" /> : initials(p)}
    </span>
  );
}

export function sortPlayers(a: Player, b: Player): number {
  return (a.number ?? 999) - (b.number ?? 999) || a.firstName.localeCompare(b.firstName);
}

/** Miniatura de una pizarra (SVG guardado con la pizarra). */
export function Thumb({ svg, className = 'ex-thumb' }: { svg?: string; className?: string }) {
  return (
    <span className={className + (svg ? '' : ' none')} aria-hidden>
      {svg ? <img src={svgDataUrl(svg)} alt="" loading="lazy" /> : <Icon name="board" />}
    </span>
  );
}
