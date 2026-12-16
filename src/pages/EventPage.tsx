import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type {
  Attendance,
  AttendanceStatus,
  Availability,
  AvailabilityStatus,
  CalendarEvent,
  Callup,
  Player,
  Session,
  TrainingStatus,
} from '../domain/types';
import {
  ATTENDANCE_LABELS,
  ATTENDANCE_SHORT,
  AVAILABILITY_LABELS,
  AVAILABILITY_SHORT,
  EVENT_TYPE_LABELS,
  MATCH_STATUS_LABELS,
  TRAINING_STATUS_LABELS,
} from '../domain/defaults';
import { capitalize, formatMinutes, formatTimestamp, longDate, minutesBetween } from '../domain/dates';
import { useDocument } from '../data/hooks';
import { deleteEvent, duplicateSession, put, saveEvent, sessionMinutes } from '../data/repo';
import { useEventRows, usePlayers, useSessions, useTacticBoards } from '../state/data';
import { useTeam } from '../state/team';
import { Icon } from '../ui/Icon';
import { Empty, Field, Modal, PageHeader, Segmented, Tabs, useUI } from '../ui/ui';
import { Avatar, EventIcon, MatchBadge, Thumb, eventTitle, isCancelled, playerName, timeRange } from './common';
import { EventForm } from './EventForm';
import { createSession } from './actions';
import { t } from '../i18n';

type Tab = 'resumen' | 'sesion' | 'asistencia' | 'convocatoria' | 'partido' | 'historial';

export function EventPage() {
  const { id } = useParams();
  const { team, settings } = useTeam();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const ev = useDocument<CalendarEvent>(team.id, 'events', id);
  if (ev === undefined) return null;
  if (ev === null || ev.removed)
    return (
      <Empty icon="calendar" title={t('Este evento ya no existe')}>
        <Link to="/calendario" className="btn">
          {t('Ir al calendario')}</Link>
      </Empty>
    );

  const tabs: { value: Tab; label: string }[] = [{ value: 'resumen', label: t('Resumen') }];
  if (ev.type === 'training') tabs.push({ value: 'sesion', label: t('Sesión') });
  if (ev.type === 'match' && settings.modules.callups) tabs.push({ value: 'convocatoria', label: t('Convocatoria') });
  if (settings.modules.attendance && ev.type !== 'meeting') tabs.push({ value: 'asistencia', label: t('Asistencia') });
  if (ev.type === 'match') tabs.push({ value: 'partido', label: t('Partido') });
  tabs.push({ value: 'historial', label: t('Historial') });
  const wanted = params.get('tab') as Tab | null;
  const tab = tabs.some((t) => t.value === wanted) ? wanted! : 'resumen';

  return (
    <div>
      <PageHeader
        back={() => (history.length > 1 ? nav(-1) : nav('/calendario'))}
        title={
          <span className="row" style={{ gap: 10 }}>
            <EventIcon e={ev} />
            <span style={isCancelled(ev) ? { textDecoration: 'line-through' } : undefined}>{ev.type === 'match' ? t('Partido: {v0}', { v0: eventTitle(ev) }) : eventTitle(ev)}</span>
          </span>
        }
        subtitle={`${capitalize(longDate(ev.date))}${timeRange(ev) ? ' · ' + timeRange(ev) : ''}${ev.venue ? ' · ' + ev.venue : ''}`}
        actions={ev.type === 'match' && ev.match && <MatchBadge e={ev} />}
      />
      <Tabs value={tab} tabs={tabs} onChange={(t) => setParams(t === 'resumen' ? {} : { tab: t }, { replace: true })} />
      {tab === 'resumen' && <Summary ev={ev} />}
      {tab === 'sesion' && <SessionTab ev={ev} />}
      {tab === 'asistencia' && <AttendanceTab ev={ev} />}
      {tab === 'convocatoria' && <CallupTab ev={ev} />}
      {tab === 'partido' && <MatchTab ev={ev} />}
      {tab === 'historial' && <HistoryTab ev={ev} />}
    </div>
  );
}

// ---------------------------------------------------------------------------

function Summary({ ev }: { ev: CalendarEvent }) {
  const { can } = useTeam();
  const ui = useUI();
  const nav = useNavigate();
  const [editing, setEditing] = useState(false);
  const minutes = minutesBetween(ev.start, ev.end);

  const remove = async () => {
    const ok = await ui.confirm({
      title: t('¿Eliminar este evento?'),
      message: t('Se eliminarán también su asistencia, disponibilidad y convocatoria. Las sesiones se conservan sin vincular.'),
      confirmLabel: t('Eliminar'),
      danger: true,
    });
    if (!ok) return;
    const undo = await deleteEvent(ev);
    nav('/calendario');
    ui.toast(t('Evento eliminado'), { label: t('Deshacer'), run: () => void undo() });
  };

  const toggleCancel = async () => {
    if (ev.type === 'match') {
      const status = ev.match!.status === 'cancelled' ? 'scheduled' : 'cancelled';
      await saveEvent({ ...ev, match: { ...ev.match!, status } }, t('Estado: {v0}', { v0: MATCH_STATUS_LABELS[status] }));
    } else {
      await saveEvent({ ...ev, cancelled: !ev.cancelled || undefined, detached: ev.seriesId ? true : ev.detached }, ev.cancelled ? t('Reactivado') : t('Cancelado'));
    }
  };

  return (
    <div className="stack">
      <div className="card">
        <dl className="kv">
          <dt>{t('Tipo')}</dt>
          <dd>{EVENT_TYPE_LABELS[ev.type]}</dd>
          <dt>{t('Fecha')}</dt>
          <dd>{capitalize(longDate(ev.date))}</dd>
          {timeRange(ev) && (
            <>
              <dt>{t('Horario')}</dt>
              <dd>
                {timeRange(ev)}
                {minutes ? ` (${formatMinutes(minutes)})` : ''}
              </dd>
            </>
          )}
          {ev.venue && (
            <>
              <dt>{t('Lugar')}</dt>
              <dd>{ev.venue}</dd>
            </>
          )}
          {ev.address && (
            <>
              <dt>{t('Dirección')}</dt>
              <dd>
                <a href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(ev.address)}`} target="_blank" rel="noreferrer">
                  {ev.address}
                </a>
              </dd>
            </>
          )}
          {ev.match && (
            <>
              <dt>{t('Rival')}</dt>
              <dd>
                {ev.match.opponent} ({ev.match.home ? 'local' : 'visitante'})
              </dd>
              {ev.match.competition && (
                <>
                  <dt>{t('Competición')}</dt>
                  <dd>{ev.match.competition}</dd>
                </>
              )}
              <dt>{t('Estado')}</dt>
              <dd>{MATCH_STATUS_LABELS[ev.match.status]}</dd>
            </>
          )}
          {ev.type === 'training' && (
            <>
              <dt>{t('Estado')}</dt>
              <dd>{ev.cancelled ? t('Cancelado') : TRAINING_STATUS_LABELS[ev.trainingStatus ?? 'planned']}</dd>
            </>
          )}
          {ev.seriesId && (
            <>
              <dt>{t('Origen')}</dt>
              <dd>{ev.detached ? t('Entrenamiento habitual (modificado este día)') : t('Entrenamiento habitual de la temporada')}</dd>
            </>
          )}
        </dl>
        {ev.notes && <p className="pre" style={{ marginTop: 12 }}>{ev.notes}</p>}
      </div>
      {can('editEvents') && (
        <div className="row wrap">
          <button className="btn" onClick={() => setEditing(true)}>
            <Icon name="edit" /> {t('Editar')}</button>
          <button className="btn" onClick={toggleCancel}>
            <Icon name={isCancelled(ev) ? 'undo' : 'x'} /> {isCancelled(ev) ? t('Reactivar') : t('Cancelar')}
          </button>
          <button className="btn danger" onClick={remove}>
            <Icon name="trash" /> {t('Eliminar')}</button>
        </div>
      )}
      {editing && <EventForm event={ev} onClose={() => setEditing(false)} />}
    </div>
  );
}

// ---------------------------------------------------------------------------

function SessionTab({ ev }: { ev: CalendarEvent }) {
  const { team, can } = useTeam();
  const nav = useNavigate();
  const ui = useUI();
  const sessions = useSessions();
  const [picking, setPicking] = useState(false);
  if (!sessions) return null;
  const linked = sessions.filter((s) => s.eventId === ev.id);
  const reusable = sessions.filter((s) => s.eventId !== ev.id);

  const setStatus = (trainingStatus: TrainingStatus) => saveEvent({ ...ev, trainingStatus }, t('Estado: {v0}', { v0: TRAINING_STATUS_LABELS[trainingStatus] }));

  const reuse = async (s: Session) => {
    const copy = await duplicateSession(s, { eventId: ev.id, date: ev.date, title: s.title });
    setPicking(false);
    ui.toast(t('Sesión copiada para este entrenamiento'));
    nav(`/preparacion/sesion/${copy.id}`);
  };

  return (
    <div className="stack">
      {can('editEvents') && (
        <Field label={t('¿Se realizó?')}>
          <Segmented<TrainingStatus>
            value={ev.trainingStatus ?? 'planned'}
            onChange={setStatus}
            options={(Object.keys(TRAINING_STATUS_LABELS) as TrainingStatus[]).map((s) => ({ value: s, label: TRAINING_STATUS_LABELS[s] }))}
          />
        </Field>
      )}
      {linked.length ? (
        linked.map((s) => (
          <Link key={s.id} to={`/preparacion/sesion/${s.id}`} className="card card-link stack tight">
            <div className="row between">
              <h3>{s.title}</h3>
              <span className="badge green">{formatMinutes(sessionMinutes(s))}</span>
            </div>
            {s.objectives && <p className="muted small">{s.objectives}</p>}
            <ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
              {s.blocks.map((b) => (
                <li key={b.id}>
                  {b.title} · {b.duration} {t('min')}</li>
              ))}
            </ol>
          </Link>
        ))
      ) : (
        <Empty icon="board" title={t('Este entrenamiento aún no tiene sesión')}>
          {can('editSessions') && (
            <div className="row wrap" style={{ justifyContent: 'center' }}>
              <button className="btn primary" onClick={async () => nav(`/preparacion/sesion/${await createSession(team.id, ev)}`)}>
                <Icon name="plus" /> {t('Crear sesión')}</button>
              {reusable.length > 0 && (
                <button className="btn" onClick={() => setPicking(true)}>
                  <Icon name="copy" /> {t('Reutilizar una anterior')}</button>
              )}
            </div>
          )}
        </Empty>
      )}
      {picking && (
        <Modal open onClose={() => setPicking(false)} title={t('Reutilizar una sesión')}>
          <div className="list">
            {reusable.slice(0, 40).map((s) => (
              <button key={s.id} className="list-item" onClick={() => reuse(s)}>
                <div className="grow">
                  <div className="title">
                    {s.isTemplate && <span className="badge blue">{t('Plantilla')}</span>} {s.title}
                  </div>
                  <div className="sub">
                    {s.date ? capitalize(longDate(s.date)) + ' · ' : ''}
                    {s.blocks.length} {t('bloques ·')}{' '}{formatMinutes(sessionMinutes(s))}
                  </div>
                </div>
                <Icon name="copy" />
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

/** Jugadores del evento: activos de la plantilla, o los convocados en partidos. */
function useEventPlayers(ev: CalendarEvent, callups: Callup[] | undefined): Player[] | undefined {
  const players = usePlayers();
  return useMemo(() => {
    if (!players) return undefined;
    const active = players.filter((p) => p.active);
    if (ev.type !== 'match' || !callups?.some((c) => c.called)) return active;
    const called = new Set(callups.filter((c) => c.called).map((c) => c.playerId));
    return players.filter((p) => called.has(p.id));
  }, [players, callups, ev.type]);
}

const ATT_ORDER: AttendanceStatus[] = ['present', 'absent', 'late', 'injured', 'justified'];

function AttendanceTab({ ev }: { ev: CalendarEvent }) {
  const { team, settings, can } = useTeam();
  const ui = useUI();
  const { attendance, callups } = useEventRows(ev.id);
  const players = useEventPlayers(ev, callups);
  if (!can('viewPlayers')) return <Empty icon="lock" title={t('No tienes permiso para ver los datos de los jugadores')} />;
  if (!players || !attendance) return null;
  if (!players.length)
    return (
      <Empty icon="users" title={t('Aún no hay jugadores')}>
        <Link to="/equipo" className="btn">
          {t('Añadir jugadores')}</Link>
      </Empty>
    );
  const editable = can('manageAttendance');
  const byPlayer = new Map(attendance.map((a) => [a.playerId, a]));

  const set = (p: Player, status: AttendanceStatus, reason?: string) => {
    const prev = byPlayer.get(p.id);
    const row: Attendance = {
      eventId: ev.id,
      playerId: p.id,
      teamId: team.id,
      date: ev.date,
      status,
      reason: status === 'absent' || status === 'justified' || status === 'injured' ? (reason ?? prev?.reason) : undefined,
      note: prev?.note,
      updatedAt: Date.now(),
    };
    return put('attendance', row);
  };

  const allPresent = async () => {
    const pending = players.filter((p) => !byPlayer.has(p.id));
    await Promise.all(pending.map((p) => set(p, 'present')));
    ui.toast(t('{length} marcados como presentes', { length: pending.length }));
  };

  const counts = ATT_ORDER.map((s) => [s, attendance.filter((a) => a.status === s && players.some((p) => p.id === a.playerId)).length] as const);

  return (
    <div className="stack">
      <div className="row wrap between">
        <div className="chips">
          {counts.map(([s, n]) => (
            <span key={s} className="chip">
              {ATTENDANCE_SHORT[s]} {ATTENDANCE_LABELS[s]}: {n}
            </span>
          ))}
          <span className="chip">{t('Sin marcar:')}{' '}{players.filter((p) => !byPlayer.has(p.id)).length}</span>
        </div>
        {editable && (
          <button className="btn sm" onClick={allPresent}>
            <Icon name="check" /> {t('Resto presentes')}</button>
        )}
      </div>
      <p className="muted small">{t('El registro de asistencia es opcional: marca solo lo que te resulte útil.')}</p>
      <div className="list">
        {players.map((p) => {
          const a = byPlayer.get(p.id);
          return (
            <div key={p.id} className="player-row wrap-row">
              <Avatar p={p} />
              <div className="grow" style={{ minWidth: 120 }}>
                <div className="title">
                  {p.number != null && <span className="muted">{p.number} · </span>}
                  {playerName(p)}
                </div>
                {a && (a.status === 'absent' || a.status === 'justified' || a.status === 'injured') && (
                  <select
                    className="input sm"
                    value={a.reason ?? ''}
                    disabled={!editable}
                    onChange={(e) => set(p, a.status, e.target.value || undefined)}
                    aria-label={t('Motivo de {v0}', { v0: playerName(p) })}
                  >
                    <option value="">{t('Motivo…')}</option>
                    {settings.absenceReasons.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="status-set" role="radiogroup" aria-label={t('Asistencia de {v0}', { v0: playerName(p) })}>
                {ATT_ORDER.map((s) => (
                  <button
                    key={s}
                    className={`status-btn st-${s}${a?.status === s ? ' on' : ''}`}
                    role="radio"
                    aria-checked={a?.status === s}
                    title={ATTENDANCE_LABELS[s]}
                    aria-label={ATTENDANCE_LABELS[s]}
                    disabled={!editable}
                    onClick={() => set(p, s)}
                  >
                    {ATTENDANCE_SHORT[s]}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

const AV_ORDER: AvailabilityStatus[] = ['available', 'doubt', 'unavailable'];

function CallupTab({ ev }: { ev: CalendarEvent }) {
  const { team, settings, can } = useTeam();
  const ui = useUI();
  const players = usePlayers();
  const { availability, callups } = useEventRows(ev.id);
  if (!can('viewPlayers')) return <Empty icon="lock" title={t('No tienes permiso para ver los datos de los jugadores')} />;
  if (!players || !availability || !callups) return null;
  const active = players.filter((p) => p.active || callups.some((c) => c.playerId === p.id && c.called));
  const av = new Map(availability.map((a) => [a.playerId, a]));
  const cu = new Map(callups.map((c) => [c.playerId, c]));
  const called = active.filter((p) => cu.get(p.id)?.called);
  const editCallups = can('manageCallups');
  const editAvail = can('manageCallups') || can('manageAttendance');
  const finished = ev.match?.status === 'finished';

  const setAvail = (p: Player, status: AvailabilityStatus) => {
    const row: Availability = { eventId: ev.id, playerId: p.id, teamId: team.id, status, note: av.get(p.id)?.note, updatedAt: Date.now() };
    return put('availability', row);
  };

  const toggleCalled = (p: Player) => {
    const prev = cu.get(p.id);
    const now = Date.now();
    const next = !prev?.called;
    const row: Callup = {
      eventId: ev.id,
      playerId: p.id,
      teamId: team.id,
      called: next,
      note: prev?.note,
      played: next ? prev?.played : undefined,
      history: [...(prev?.history ?? []), { at: now, called: next }],
      updatedAt: now,
    };
    return put('callups', row);
  };

  const togglePlayed = (p: Player) => {
    const prev = cu.get(p.id);
    if (!prev) return;
    return put('callups', { ...prev, played: !prev.played, updatedAt: Date.now() });
  };

  const share = async () => {
    const text = [
      t('Convocatoria · {v0}', { v0: eventTitle(ev) }),
      `${capitalize(longDate(ev.date))}${ev.start ? ' · ' + ev.start : ''}${ev.venue ? ' · ' + ev.venue : ''}`,
      '',
      ...called.map((p) => `${p.number != null ? p.number + '. ' : '· '}${playerName(p)}`),
    ].join('\n');
    try {
      if (navigator.share) await navigator.share({ title: t('Convocatoria'), text });
      else {
        await navigator.clipboard.writeText(text);
        ui.toast(t('Convocatoria copiada'));
      }
    } catch {
      // compartir cancelado
    }
  };

  return (
    <div className="stack">
      <div className="row wrap between">
        <div className="chips">
          <span className="chip on">{t('Convocados:')}{' '}{called.length}</span>
          {settings.modules.availability &&
            AV_ORDER.map((s) => (
              <span key={s} className="chip">
                {AVAILABILITY_SHORT[s]} {AVAILABILITY_LABELS[s]}: {availability.filter((a) => a.status === s).length}
              </span>
            ))}
        </div>
        {called.length > 0 && (
          <button className="btn sm" onClick={share}>
            <Icon name="share" /> {t('Compartir lista')}</button>
        )}
      </div>
      {!active.length && <Empty icon="users" title={t('Aún no hay jugadores en la plantilla')} />}
      <div className="list">
        {active.map((p) => {
          const a = av.get(p.id);
          const c = cu.get(p.id);
          return (
            <div key={p.id} className="player-row wrap-row">
              <Avatar p={p} />
              <div className="grow" style={{ minWidth: 120 }}>
                <div className="title">
                  {p.number != null && <span className="muted">{p.number} · </span>}
                  {playerName(p)}
                </div>
                {c?.called && finished && <span className="muted small">{c.played ? t('Participó') : t('No participó')}</span>}
              </div>
              {settings.modules.availability && (
                <div className="status-set" role="radiogroup" aria-label={t('Disponibilidad de {v0}', { v0: playerName(p) })}>
                  {AV_ORDER.map((s) => (
                    <button
                      key={s}
                      className={`status-btn st-${s}${a?.status === s ? ' on' : ''}`}
                      role="radio"
                      aria-checked={a?.status === s}
                      aria-label={AVAILABILITY_LABELS[s]}
                      title={AVAILABILITY_LABELS[s]}
                      disabled={!editAvail}
                      onClick={() => setAvail(p, s)}
                    >
                      {AVAILABILITY_SHORT[s]}
                    </button>
                  ))}
                </div>
              )}
              {finished && c?.called ? (
                <button className={'btn sm' + (c.played ? ' primary' : '')} disabled={!editCallups} onClick={() => togglePlayed(p)} aria-pressed={!!c.played}>
                  {t('Jugó')}</button>
              ) : (
                <button className={'btn sm' + (c?.called ? ' primary' : '')} disabled={!editCallups} onClick={() => toggleCalled(p)} aria-pressed={!!c?.called}>
                  {c?.called ? <Icon name="check" /> : <Icon name="plus" />} {c?.called ? t('Convocado') : t('Convocar')}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function MatchTab({ ev }: { ev: CalendarEvent }) {
  const { can } = useTeam();
  const ui = useUI();
  const boards = useTacticBoards();
  const m = ev.match!;
  const [gf, setGf] = useState(m.goalsFor?.toString() ?? '');
  const [ga, setGa] = useState(m.goalsAgainst?.toString() ?? '');
  const [report, setReport] = useState(m.report ?? '');
  const [formation, setFormation] = useState(m.formation ?? '');
  const [lineup, setLineup] = useState(m.lineupNotes ?? '');
  const editable = can('editEvents');
  const linked = (boards ?? []).filter((b) => m.boardIds?.includes(b.id));

  const save = async () => {
    const goalsFor = gf === '' ? undefined : Math.max(0, Number(gf));
    const goalsAgainst = ga === '' ? undefined : Math.max(0, Number(ga));
    const hasResult = goalsFor !== undefined && goalsAgainst !== undefined;
    const status = hasResult ? 'finished' : m.status;
    await saveEvent(
      { ...ev, match: { ...m, goalsFor, goalsAgainst, report: report || undefined, formation: formation || undefined, lineupNotes: lineup || undefined, status } },
      hasResult && (m.goalsFor !== goalsFor || m.goalsAgainst !== goalsAgainst) ? t('Resultado {goalsFor}–{goalsAgainst}', { goalsFor, goalsAgainst }) : undefined,
    );
    ui.toast(t('Guardado'));
  };

  const toggleBoard = (id: string) => {
    const ids = new Set(m.boardIds ?? []);
    if (ids.has(id)) ids.delete(id);
    else ids.add(id);
    return saveEvent({ ...ev, match: { ...m, boardIds: [...ids] } });
  };

  return (
    <div className="stack">
      <div className="card stack">
        <h3>{t('Resultado')}</h3>
        <div className="row" style={{ gap: 12 }}>
          <Field label={t('Nosotros')}>
            <input className="input score" type="number" inputMode="numeric" min={0} value={gf} disabled={!editable} onChange={(e) => setGf(e.target.value)} />
          </Field>
          <span style={{ fontSize: 22, fontWeight: 800, paddingTop: 18 }}>–</span>
          <Field label={m.opponent || t('Rival')}>
            <input className="input score" type="number" inputMode="numeric" min={0} value={ga} disabled={!editable} onChange={(e) => setGa(e.target.value)} />
          </Field>
        </div>
        <div className="form-grid">
          <Field label={t('Sistema / planteamiento')}>
            <input className="input" value={formation} disabled={!editable} onChange={(e) => setFormation(e.target.value)} placeholder="1-4-3-3, 1-3-2-1…" />
          </Field>
          <Field label={t('Alineación prevista')} className="span-all">
            <textarea className="input" rows={2} value={lineup} disabled={!editable} onChange={(e) => setLineup(e.target.value)} />
          </Field>
          <Field label={t('Observaciones del partido')} className="span-all">
            <textarea className="input" rows={4} value={report} disabled={!editable} onChange={(e) => setReport(e.target.value)} />
          </Field>
        </div>
        {editable && (
          <div>
            <button className="btn primary" onClick={save}>
              <Icon name="check" /> {t('Guardar')}</button>
          </div>
        )}
      </div>
      <div className="section-title">
        <h2>{t('Recursos tácticos del partido')}</h2>
      </div>
      {linked.length > 0 && (
        <div className="list">
          {linked.map((b) => (
            <Link key={b.id} to={`/pizarra/${b.id}`} className="list-item">
              <Thumb svg={b.thumbnail} className="ex-thumb mini" />
              <span className="grow title">{b.name}</span>
              <Icon name="right" />
            </Link>
          ))}
        </div>
      )}
      {editable && boards && boards.length > 0 && (
        <details className="card flat">
          <summary>{t('Vincular pizarras')}</summary>
          <div className="chips" style={{ marginTop: 10 }}>
            {boards.map((b) => (
              <button key={b.id} className={'chip' + (m.boardIds?.includes(b.id) ? ' on' : '')} onClick={() => toggleBoard(b.id)}>
                {b.name}
              </button>
            ))}
          </div>
        </details>
      )}
      {!linked.length && !boards?.length && <p className="muted">{t('Crea pizarras tácticas en Preparación → Tácticas para vincularlas al partido.')}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------

function HistoryTab({ ev }: { ev: CalendarEvent }) {
  const items = [...(ev.history ?? [])].reverse();
  if (!items.length) return <p className="muted">{t('Sin cambios registrados.')}</p>;
  return (
    <div className="list">
      {items.map((h, i) => (
        <div key={i} className="list-item">
          <Icon name="clock" />
          <div className="grow">
            <div className="title">{h.summary}</div>
            <div className="sub">{formatTimestamp(h.at)}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
