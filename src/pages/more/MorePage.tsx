import { Link, useNavigate } from 'react-router-dom';
import { backend } from '../../data/backend';
import { switchSeason, switchTeam } from '../../data/repo';
import { useTeam } from '../../state/team';
import { Icon } from '../../ui/Icon';
import { PageHeader, useUI } from '../../ui/ui';
import { JoinTeamButton } from '../JoinTeam';
import { Setup } from '../Setup';

const ITEMS = [
  { to: '/mas/ajustes', icon: 'settings', label: 'Ajustes del equipo', hint: 'Módulos, accesos rápidos, categorías, posiciones', perm: null },
  { to: '/mas/temporada', icon: 'calendar', label: 'Temporada', hint: 'Fechas, días de entrenamiento y temporadas anteriores', perm: null },
  { to: '/mas/plan-semanal', icon: 'printer', label: 'Plan semanal', hint: 'Imprimir o guardar en PDF', perm: null },
  { to: '/mas/estadisticas', icon: 'stats', label: 'Estadísticas', hint: 'Asistencia, convocatorias y resultados', perm: 'viewStats' },
  { to: '/mas/historial', icon: 'clock', label: 'Historial', hint: 'Cambios en el calendario y resultados', perm: null },
  { to: '/mas/datos', icon: 'archive', label: 'Datos y copias de seguridad', hint: 'Exportar, importar y privacidad', perm: null },
] as const;

export function MorePage() {
  const { team, teams, season, seasons, me, can } = useTeam();
  const ui = useUI();
  const nav = useNavigate();
  const b = backend();
  const user = b.auth.current();

  const leave = async () => {
    if (!(await ui.confirm({ title: `¿Salir de ${team.name}?`, message: 'Dejarás de ver sus datos. Para volver necesitarás una nueva invitación.', confirmLabel: 'Salir', danger: true })))
      return;
    try {
      await b.invites!.leave(team.id);
      ui.toast('Has salido del equipo');
    } catch {
      ui.toast('No se pudo completar');
    }
  };

  return (
    <div className="stack">
      <PageHeader title="Más" subtitle={`${team.name} · ${season.name}`} />
      <div className="list">
        {ITEMS.filter((i) => !i.perm || can(i.perm)).map((i) => (
          <Link key={i.to} to={i.to} className="list-item">
            <span className="ev-icon ev-meeting" aria-hidden>
              <Icon name={i.icon} />
            </span>
            <div className="grow">
              <div className="title">{i.label}</div>
              <div className="sub">{i.hint}</div>
            </div>
            <Icon name="right" />
          </Link>
        ))}
      </div>

      {(teams.length > 1 || seasons.length > 1) && (
        <>
          <div className="section-title">
            <h2>Cambiar de equipo o temporada</h2>
          </div>
          <div className="card stack">
            {teams.length > 1 && (
              <label className="field">
                <span className="field-label">Equipo</span>
                <select className="input" value={team.id} onChange={(e) => switchTeam(e.target.value)}>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {t.clubName ? ` · ${t.clubName}` : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {seasons.length > 1 && (
              <label className="field">
                <span className="field-label">Temporada</span>
                <select className="input" value={season.id} onChange={(e) => switchSeason(team.id, e.target.value)}>
                  {seasons.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {s.archived ? ' (archivada)' : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </>
      )}

      <div className="section-title">
        <h2>Otros equipos</h2>
      </div>
      <div className="row wrap">
        <button className="btn" onClick={() => nav('/mas/equipo/nuevo')}>
          <Icon name="plus" /> Crear otro equipo
        </button>
        <JoinTeamButton />
      </div>

      <div className="section-title">
        <h2>Cuenta</h2>
      </div>
      <div className="card stack">
        {b.mode === 'cloud' ? (
          <>
            <dl className="kv">
              <dt>Sesión</dt>
              <dd>{user?.email ?? user?.name}</dd>
              <dt>Función</dt>
              <dd>
                {me.role}
                {me.isOwner ? ' · propietario del equipo' : ''}
              </dd>
              <dt>Datos</dt>
              <dd>Sincronizados con Firebase{b.emulator ? ' (emulador local)' : ''}. Disponibles sin conexión en este dispositivo.</dd>
            </dl>
            <div className="row wrap">
              <button className="btn" onClick={() => b.auth.signOut()}>
                Cerrar sesión
              </button>
              {!me.isOwner && (
                <button className="btn danger" onClick={leave}>
                  Salir de este equipo
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="muted">
            Modo local: los datos se guardan solo en este dispositivo. Haz copias de seguridad desde <Link to="/mas/datos">Datos y copias</Link>. Para
            sincronizar varios dispositivos y compartir con tu cuerpo técnico, configura Firebase (ver documentación del proyecto).
          </p>
        )}
      </div>
      <p className="muted small center">Mister Pizarra · software libre, sin costes obligatorios</p>
    </div>
  );
}

export function NewTeamPage() {
  const nav = useNavigate();
  return <Setup onCancel={() => nav('/mas')} onDone={() => nav('/')} />;
}

export function NewSeasonPage() {
  const { team } = useTeam();
  const nav = useNavigate();
  return <Setup existingTeam={team} onCancel={() => nav('/mas/temporada')} onDone={() => nav('/')} />;
}
