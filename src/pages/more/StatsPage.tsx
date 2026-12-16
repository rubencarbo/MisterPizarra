import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Attendance, Callup } from '../../domain/types';
import { todayISO } from '../../domain/dates';
import { useCol } from '../../data/hooks';
import { usePlayers, useSeasonEvents } from '../../state/data';
import { useTeam } from '../../state/team';
import { Empty, PageHeader } from '../../ui/ui';
import { isCancelled, playerName } from '../common';
import { t } from '../../i18n';

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/**
 * Estadísticas de seguimiento (spec 9): asistencia, convocatorias y
 * resultados. Sin clasificaciones ni comparativas entre jugadores: la tabla
 * se ordena por dorsal, nunca por rendimiento.
 */
export function StatsPage() {
  const { team, settings, can } = useTeam();
  const nav = useNavigate();
  const events = useSeasonEvents();
  const players = usePlayers();
  const tid = can('viewPlayers') ? team.id : undefined;
  const attendance = useCol<Attendance>(tid, 'attendance');
  const callups = useCol<Callup>(tid, 'callups');
  const today = todayISO();

  const data = useMemo(() => {
    if (!events) return null;
    const past = events.filter((e) => e.date <= today);
    const trainings = past.filter((e) => e.type === 'training');
    const matches = past.filter((e) => e.type === 'match' && e.match);
    const finished = matches.filter((m) => m.match!.status === 'finished' && m.match!.goalsFor != null && m.match!.goalsAgainst != null);
    const w = finished.filter((m) => m.match!.goalsFor! > m.match!.goalsAgainst!).length;
    const d = finished.filter((m) => m.match!.goalsFor === m.match!.goalsAgainst).length;
    const gf = finished.reduce((a, m) => a + m.match!.goalsFor!, 0);
    const ga = finished.reduce((a, m) => a + m.match!.goalsAgainst!, 0);
    const ids = new Set(events.map((e) => e.id));
    const trainingIds = new Set(trainings.map((e) => e.id));
    const perPlayer = new Map<string, { rec: number; present: number; late: number; called: number; played: number }>();
    const row = (id: string) => perPlayer.get(id) ?? perPlayer.set(id, { rec: 0, present: 0, late: 0, called: 0, played: 0 }).get(id)!;
    for (const a of attendance ?? []) {
      if (!trainingIds.has(a.eventId)) continue;
      const r = row(a.playerId);
      r.rec++;
      if (a.status === 'present') r.present++;
      if (a.status === 'late') r.late++;
    }
    for (const c of callups ?? []) {
      if (!ids.has(c.eventId) || !c.called) continue;
      const r = row(c.playerId);
      r.called++;
      if (c.played) r.played++;
    }
    return {
      trainings: trainings.length,
      trainingsDone: trainings.filter((e) => e.trainingStatus === 'done' || e.trainingStatus === 'partial').length,
      trainingsCancelled: trainings.filter(isCancelled).length,
      matches: matches.length,
      finished: finished.length,
      w,
      d,
      l: finished.length - w - d,
      gf,
      ga,
      perPlayer,
    };
  }, [events, attendance, callups, today]);

  if (!settings.modules.stats) return <Empty icon="stats" title={t('El módulo de estadísticas está desactivado')} />;
  if (!data) return null;

  return (
    <div className="stack">
      <PageHeader back={() => nav('/mas')} title={t('Estadísticas')} subtitle={t('Hasta hoy, en la temporada activa')} />
      <div className="stat-grid">
        <Stat label={t('Entrenamientos')} value={data.trainings} hint={t('{n} cancelados', { n: data.trainingsCancelled })} />
        <Stat label={t('Partidos')} value={data.matches} hint={t('{finished} con resultado', { finished: data.finished })} />
        <Stat label={t('Victorias · empates · derrotas')} value={`${data.w} · ${data.d} · ${data.l}`} />
        <Stat label={t('Goles a favor · en contra')} value={`${data.gf} · ${data.ga}`} />
      </div>

      {can('viewPlayers') && players && (
        <>
          <div className="section-title">
            <h2>{t('Seguimiento por jugador')}</h2>
          </div>
          <p className="muted small">{t('Ordenado por dorsal. La asistencia se calcula sobre los entrenamientos en los que se pasó lista.')}</p>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('Jugador')}</th>
                  <th className="num">{t('Asistencia')}</th>
                  <th className="num">{t('Retrasos')}</th>
                  <th className="num">{t('Convocatorias')}</th>
                  <th className="num">{t('Partidos jugados')}</th>
                </tr>
              </thead>
              <tbody>
                {players
                  .filter((p) => p.active)
                  .map((p) => {
                    const r = data.perPlayer.get(p.id);
                    const attended = (r?.present ?? 0) + (r?.late ?? 0);
                    return (
                      <tr key={p.id}>
                        <td>
                          {p.number != null && <span className="muted">{p.number} · </span>}
                          {playerName(p)}
                        </td>
                        <td className="num">{r?.rec ? `${attended}/${r.rec} (${pct(attended, r.rec)} %)` : '—'}</td>
                        <td className="num">{r?.late ?? 0}</td>
                        <td className="num">{r?.called ?? 0}</td>
                        <td className="num">{r?.played ?? 0}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="card stat">
      <span className="muted small">{label}</span>
      <strong>{value}</strong>
      {hint && <span className="muted small">{hint}</span>}
    </div>
  );
}
