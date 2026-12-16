import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { Attendance, AttendanceStatus, Callup, Foot, Player, PlayerPosition } from '../../domain/types';
import { ATTENDANCE_LABELS, CATEGORIES, FOOT_LABELS } from '../../domain/defaults';
import { ageOn, todayISO } from '../../domain/dates';
import { useCol, useDocument } from '../../data/hooks';
import { deletePlayer, put } from '../../data/repo';
import { useSeasonEvents } from '../../state/data';
import { useTeam } from '../../state/team';
import { Icon } from '../../ui/Icon';
import { Empty, Field, PageHeader, Segmented, Toggle, readImageFile, useUI } from '../../ui/ui';
import { Avatar, playerName } from '../common';
import { t } from '../../i18n';

/**
 * Ficha del jugador (spec 5.2): datos básicos, posiciones con roles
 * descriptivos (sin valoraciones) y resumen de asistencia de la temporada.
 */
export function PlayerPage() {
  const { id } = useParams();
  const { team, can } = useTeam();
  const doc = useDocument<Player>(can('viewPlayers') ? team.id : undefined, 'players', id);
  if (!can('viewPlayers')) return <Empty icon="lock" title={t('No tienes permiso para ver los datos de los jugadores')} />;
  if (doc === undefined) return null;
  if (doc === null)
    return (
      <Empty icon="users" title={t('Este jugador ya no existe')}>
        <Link to="/equipo" className="btn">
          {t('Volver a la plantilla')}</Link>
      </Empty>
    );
  return <PlayerForm key={doc.id} initial={doc} />;
}

function PlayerForm({ initial }: { initial: Player }) {
  const { settings, can } = useTeam();
  const ui = useUI();
  const nav = useNavigate();
  const [p, setP] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const editable = can('editPlayers');
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Player>) => {
    setP((x) => ({ ...x, ...patch }));
    setDirty(true);
  };

  // Guardado automático tras una breve pausa: no se pierde nada al salir.
  useEffect(() => {
    if (!dirty || !editable) return;
    const t = setTimeout(() => {
      void put('players', { ...p, firstName: p.firstName.trim(), lastName: p.lastName.trim(), updatedAt: Date.now() });
      setDirty(false);
    }, 600);
    return () => clearTimeout(t);
  }, [p, dirty, editable]);

  const setPosition = (i: number, patch: Partial<PlayerPosition>) => set({ positions: p.positions.map((x, j) => (i === j ? { ...x, ...patch } : x)) });
  const age = ageOn(p.birthDate, todayISO());

  const photo = async (f: File | undefined) => {
    if (!f) return;
    try {
      set({ photo: await readImageFile(f, 256) });
    } catch {
      ui.toast(t('No se pudo leer la imagen'));
    }
  };

  const del = async () => {
    const choice = await ui.choose<'inactive' | 'delete'>({
      title: t('¿Qué quieres hacer con {v0}?', { v0: playerName(p) }),
      options: [
        { value: 'inactive', label: p.active ? t('Dar de baja') : t('Reactivar'), hint: p.active ? t('Sale de la plantilla pero conserva su historial') : t('Vuelve a la plantilla') },
        { value: 'delete', label: t('Eliminar definitivamente'), hint: t('Borra también su asistencia y convocatorias'), danger: true },
      ],
    });
    if (choice === 'inactive') set({ active: !p.active });
    if (choice === 'delete') {
      const undo = await deletePlayer(p);
      nav('/equipo');
      ui.toast(t('Jugador eliminado'), { label: t('Deshacer'), run: () => void undo() });
    }
  };

  return (
    <div className="stack">
      <PageHeader
        back={() => nav('/equipo')}
        title={playerName(p) || t('Nuevo jugador')}
        subtitle={[p.number != null ? t('Dorsal {number}', { number: p.number }) : null, age != null ? t('{age} años', { age }) : null, !p.active ? t('De baja') : null].filter(Boolean).join(' · ')}
        actions={
          editable && (
            <button className="btn" onClick={del}>
              <Icon name="more" /> {t('Opciones')}</button>
          )
        }
      />
      <fieldset className="card stack" disabled={!editable} style={{ border: 0 }}>
        <div className="row" style={{ gap: 16 }}>
          <button type="button" className="avatar-btn" onClick={() => fileRef.current?.click()} aria-label={t('Cambiar foto')}>
            <Avatar p={p} size="lg" />
            <span className="small muted">{p.photo ? t('Cambiar foto') : t('Añadir foto')}</span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => photo(e.target.files?.[0])} />
          {p.photo && editable && (
            <button type="button" className="btn ghost sm" onClick={() => set({ photo: undefined })}>
              {t('Quitar foto')}</button>
          )}
        </div>
        <div className="form-grid">
          <Field label={t('Nombre')}>
            <input className="input" value={p.firstName} onChange={(e) => set({ firstName: e.target.value })} />
          </Field>
          <Field label={t('Apellidos')}>
            <input className="input" value={p.lastName} onChange={(e) => set({ lastName: e.target.value })} />
          </Field>
          <Field label={t('Dorsal')}>
            <input
              className="input"
              type="number"
              inputMode="numeric"
              min={0}
              max={99}
              value={p.number ?? ''}
              onChange={(e) => set({ number: e.target.value === '' ? undefined : Number(e.target.value) })}
            />
          </Field>
          <Field label={t('Fecha de nacimiento')}>
            <input className="input" type="date" value={p.birthDate ?? ''} onChange={(e) => set({ birthDate: e.target.value || undefined })} />
          </Field>
          <Field label={t('Pierna dominante')}>
            <Segmented<Foot | 'none'>
              value={p.foot ?? 'none'}
              onChange={(v) => set({ foot: v === 'none' ? undefined : v })}
              options={[{ value: 'none', label: '—' }, ...(Object.keys(FOOT_LABELS) as Foot[]).map((f) => ({ value: f, label: FOOT_LABELS[f] }))]}
            />
          </Field>
          <Field label={t('Categoría actual')}>
            <select className="input" value={p.currentCategory ?? ''} onChange={(e) => set({ currentCategory: e.target.value || undefined })}>
              <option value="">{t('Igual que el equipo')}</option>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label={t('Categoría de inicio en el club')}>
            <select className="input" value={p.initialCategory ?? ''} onChange={(e) => set({ initialCategory: e.target.value || undefined })}>
              <option value="">—</option>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="section-title" style={{ marginBottom: 0 }}>
          <h2>{t('Posiciones y roles')}</h2>
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          {t('Descripción del perfil del jugador, sin puntuaciones. La primera posición es la principal.')}</p>
        {p.positions.map((pos, i) => {
          const def = settings.positions.find((d) => d.id === pos.positionId);
          return (
            <div key={i} className="card flat stack tight">
              <div className="row">
                <select className="input grow" value={pos.positionId} onChange={(e) => setPosition(i, { positionId: e.target.value, roles: [] })} aria-label={t('Posición')}>
                  {settings.positions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label} ({d.short})
                    </option>
                  ))}
                </select>
                {editable && (
                  <button type="button" className="icon-btn" onClick={() => set({ positions: p.positions.filter((_, j) => j !== i) })} aria-label={t('Quitar posición')}>
                    <Icon name="trash" />
                  </button>
                )}
              </div>
              <div className="chips">
                {def?.roles.map((r) => (
                  <button
                    type="button"
                    key={r}
                    className={'chip' + (pos.roles.includes(r) ? ' on' : '')}
                    aria-pressed={pos.roles.includes(r)}
                    onClick={() => setPosition(i, { roles: pos.roles.includes(r) ? pos.roles.filter((x) => x !== r) : [...pos.roles, r] })}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        {editable && (
          <div>
            <button
              type="button"
              className="btn sm"
              onClick={() => set({ positions: [...p.positions, { positionId: settings.positions.find((d) => !p.positions.some((x) => x.positionId === d.id))?.id ?? settings.positions[0].id, roles: [] }] })}
            >
              <Icon name="plus" /> {t('Añadir posición')}</button>
          </div>
        )}

        <Field label={t('Observaciones')}>
          <textarea className="input" rows={3} value={p.notes ?? ''} onChange={(e) => set({ notes: e.target.value || undefined })} />
        </Field>
        <Toggle checked={p.active} onChange={(v) => set({ active: v })} label={t('En la plantilla')} hint={t('Desactívalo para dar de baja sin perder su historial.')} />
        {editable && <p className="muted small">{dirty ? t('Guardando…') : t('Los cambios se guardan automáticamente.')}</p>}
      </fieldset>
      <PlayerSeason player={p} />
    </div>
  );
}

function PlayerSeason({ player }: { player: Player }) {
  const { team, settings } = useTeam();
  const events = useSeasonEvents();
  const attendance = useCol<Attendance>(team.id, 'attendance', [['playerId', '==', player.id]]);
  const callups = useCol<Callup>(team.id, 'callups', [['playerId', '==', player.id]]);
  const summary = useMemo(() => {
    if (!events || !attendance || !callups) return null;
    const ids = new Set(events.map((e) => e.id));
    const trainings = new Set(events.filter((e) => e.type === 'training').map((e) => e.id));
    const att = attendance.filter((a) => trainings.has(a.eventId));
    const counts = new Map<AttendanceStatus, number>();
    for (const a of att) counts.set(a.status, (counts.get(a.status) ?? 0) + 1);
    const present = (counts.get('present') ?? 0) + (counts.get('late') ?? 0);
    const cu = callups.filter((c) => ids.has(c.eventId) && c.called);
    return { recorded: att.length, present, counts, called: cu.length, played: cu.filter((c) => c.played).length };
  }, [events, attendance, callups]);
  if (!summary || !settings.modules.stats) return null;
  return (
    <section className="card stack">
      <h3>{t('Esta temporada')}</h3>
      <dl className="kv">
        <dt>{t('Entrenamientos registrados')}</dt>
        <dd>
          {summary.recorded ? `${summary.present} de ${summary.recorded} (${Math.round((summary.present / summary.recorded) * 100)} %)` : t('Sin registros')}
        </dd>
        {[...summary.counts.entries()]
          .filter(([s]) => s !== 'present')
          .map(([s, n]) => (
            <FragmentKV key={s} k={ATTENDANCE_LABELS[s]} v={String(n)} />
          ))}
        <dt>{t('Convocatorias')}</dt>
        <dd>{summary.called}</dd>
        <dt>{t('Partidos jugados')}</dt>
        <dd>{summary.played}</dd>
      </dl>
    </section>
  );
}

function FragmentKV({ k, v }: { k: string; v: string }) {
  return (
    <>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </>
  );
}
