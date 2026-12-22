import { Link, useNavigate } from 'react-router-dom';
import { backend } from '../../data/backend';
import { switchSeason, switchTeam } from '../../data/repo';
import { useTeam } from '../../state/team';
import { Icon } from '../../ui/Icon';
import { PageHeader, useUI } from '../../ui/ui';
import { JoinTeamButton } from '../JoinTeam';
import { Setup } from '../Setup';
import { t, tData } from '../../i18n';
import { LangSwitch } from '../../ui/LangSwitch';

const ITEMS = [
  { to: '/mas/ajustes', icon: 'settings', label: t('Ajustes del equipo'), hint: t('Módulos, accesos rápidos, categorías, posiciones'), perm: null },
  { to: '/mas/temporada', icon: 'calendar', label: t('Temporada'), hint: t('Fechas, días de entrenamiento y temporadas anteriores'), perm: null },
  { to: '/mas/plan-semanal', icon: 'image', label: t('Planning semanal'), hint: t('Cartel para WhatsApp en JPG o PDF'), perm: null },
  { to: '/mas/plan-semanal/sesiones', icon: 'printer', label: t('Sesiones de la semana'), hint: t('Imprimir o guardar en PDF'), perm: null },
  { to: '/mas/estadisticas', icon: 'stats', label: t('Estadísticas'), hint: t('Asistencia, convocatorias y resultados'), perm: 'viewStats' },
  { to: '/mas/historial', icon: 'clock', label: t('Historial'), hint: t('Cambios en el calendario y resultados'), perm: null },
  { to: '/mas/datos', icon: 'archive', label: t('Datos y copias de seguridad'), hint: t('Exportar, importar y privacidad'), perm: null },
] as const;

export function MorePage() {
  const { team, teams, season, seasons, me, can } = useTeam();
  const ui = useUI();
  const nav = useNavigate();
  const b = backend();
  const user = b.auth.current();

  const leave = async () => {
    if (!(await ui.confirm({ title: t('¿Salir de {name}?', { name: team.name }), message: t('Dejarás de ver sus datos. Para volver necesitarás una nueva invitación.'), confirmLabel: t('Salir'), danger: true })))
      return;
    try {
      await b.invites!.leave(team.id);
      ui.toast(t('Has salido del equipo'));
    } catch {
      ui.toast(t('No se pudo completar'));
    }
  };

  return (
    <div className="stack">
      <PageHeader title={t('Más')} subtitle={`${team.name} · ${season.name}`} />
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
            <h2>{t('Cambiar de equipo o temporada')}</h2>
          </div>
          <div className="card stack">
            {teams.length > 1 && (
              <label className="field">
                <span className="field-label">{t('Equipo')}</span>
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
                <span className="field-label">{t('Temporada')}</span>
                <select className="input" value={season.id} onChange={(e) => switchSeason(team.id, e.target.value)}>
                  {seasons.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {s.archived ? t(' (archivada)') : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </>
      )}

      <div className="section-title">
        <h2>{t('Otros equipos')}</h2>
      </div>
      <div className="row wrap">
        <button className="btn" onClick={() => nav('/mas/equipo/nuevo')}>
          <Icon name="plus" /> {t('Crear otro equipo')}</button>
        <JoinTeamButton />
      </div>

      <div className="section-title">
        <h2>{t('Idioma')}</h2>
      </div>
      <div className="card row between wrap">
        <span>{t('Idioma de la aplicación')}</span>
        <LangSwitch />
      </div>

      <div className="section-title">
        <h2>{t('Cuenta')}</h2>
      </div>
      <div className="card stack">
        {b.mode === 'cloud' ? (
          <>
            <dl className="kv">
              <dt>{t('Sesión')}</dt>
              <dd>{user?.email ?? user?.name}</dd>
              <dt>{t('Función')}</dt>
              <dd>
                {tData(me.role)}
                {me.isOwner ? t(' · propietario del equipo') : ''}
              </dd>
              <dt>{t('Datos')}</dt>
              <dd>{t('Sincronizados con Firebase')}{b.emulator ? t(' (emulador local)') : ''}{t('. Disponibles sin conexión en este dispositivo.')}</dd>
            </dl>
            <div className="row wrap">
              <button className="btn" onClick={() => b.auth.signOut()}>
                {t('Cerrar sesión')}</button>
              {!me.isOwner && (
                <button className="btn danger" onClick={leave}>
                  {t('Salir de este equipo')}</button>
              )}
            </div>
          </>
        ) : (
          <p className="muted">
            {t('Modo local: los datos se guardan solo en este dispositivo. Haz copias de seguridad desde')}{' '}<Link to="/mas/datos">{t('Datos y copias')}</Link>{t('. Para sincronizar varios dispositivos y compartir con tu cuerpo técnico, configura Firebase (ver documentación del proyecto).')}</p>
        )}
      </div>
      <p className="muted small center">{t('Mister Pizarra · software libre, sin costes obligatorios')}</p>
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
