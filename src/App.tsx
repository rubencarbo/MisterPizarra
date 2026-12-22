import { lazy, Suspense, useEffect } from 'react';
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Icon } from './ui/Icon';
import { Empty, UIProvider, useUI } from './ui/ui';
import { onWriteError } from './data/backend';
import { Login } from './pages/Login';
import { useUser } from './data/auth';
import type { StoreUser } from './data/store';
import { TeamProvider, useLoadTeam } from './state/team';
import { Setup } from './pages/Setup';
import { Today } from './pages/Today';
import { CalendarPage } from './pages/Calendar';
import { EventPage } from './pages/EventPage';
import { TeamPage } from './pages/team/TeamPage';
import { PlayerPage } from './pages/team/PlayerPage';
import { PrepPage } from './pages/prep/PrepPage';
import { ExercisePage } from './pages/prep/ExercisePage';
import { SessionPage } from './pages/prep/SessionPage';
import { MorePage, NewSeasonPage, NewTeamPage } from './pages/more/MorePage';
import { SettingsPage } from './pages/more/SettingsPage';
import { SeasonPage } from './pages/more/SeasonPage';
import { StatsPage } from './pages/more/StatsPage';
import { HistoryPage } from './pages/more/HistoryPage';
import { WeeklyPlanPage } from './pages/more/WeeklyPlanPage';
import { WeeklySessionsPage } from './pages/more/WeeklySessionsPage';
import { DataPage } from './pages/more/DataPage';
import { t } from './i18n';

// El editor gráfico se carga bajo demanda (incluye el exportador de vídeo).
const BoardEditor = lazy(() => import('./board/editor/BoardEditor'));

const NAV = [
  { to: '/', label: t('Hoy'), icon: 'today', end: true },
  { to: '/calendario', label: t('Calendario'), icon: 'calendar' },
  { to: '/equipo', label: t('Equipo'), icon: 'users' },
  { to: '/preparacion', label: t('Preparación'), icon: 'board' },
  { to: '/mas', label: t('Más'), icon: 'more' },
];

function Shell({ teamName, season }: { teamName: string; season: string }) {
  const loc = useLocation();
  const fullscreen = loc.pathname.startsWith('/pizarra/');
  if (fullscreen) {
    return (
      <Suspense fallback={<div className="empty">{t('Cargando pizarra…')}</div>}>
        <Routes>
          <Route path="/pizarra/:id" element={<BoardEditor />} />
        </Routes>
      </Suspense>
    );
  }
  return (
    <div className="app">
      <nav className="nav" aria-label={t('Navegación principal')}>
        <div className="nav-brand">
          <img src="./icon.svg" alt="" />
          <div>
            {teamName}
            <small>{season}</small>
          </div>
        </div>
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'active' : '')}>
            <Icon name={n.icon} size={22} />
            <span>{n.label}</span>
          </NavLink>
        ))}
      </nav>
      <main className="main">
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/calendario" element={<CalendarPage />} />
          <Route path="/evento/:id" element={<EventPage />} />
          <Route path="/equipo" element={<TeamPage />} />
          <Route path="/equipo/jugador/:id" element={<PlayerPage />} />
          <Route path="/preparacion" element={<PrepPage />} />
          <Route path="/preparacion/ejercicio/:id" element={<ExercisePage />} />
          <Route path="/preparacion/sesion/:id" element={<SessionPage />} />
          <Route path="/mas" element={<MorePage />} />
          <Route path="/mas/ajustes" element={<SettingsPage />} />
          <Route path="/mas/temporada" element={<SeasonPage />} />
          <Route path="/mas/temporada/nueva" element={<NewSeasonPage />} />
          <Route path="/mas/equipo/nuevo" element={<NewTeamPage />} />
          <Route path="/mas/estadisticas" element={<StatsPage />} />
          <Route path="/mas/historial" element={<HistoryPage />} />
          <Route path="/mas/plan-semanal" element={<WeeklyPlanPage />} />
          <Route path="/mas/plan-semanal/sesiones" element={<WeeklySessionsPage />} />
          <Route path="/mas/datos" element={<DataPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function Root() {
  const user = useUser();
  if (user === undefined) return <Loading />;
  if (!user) return <Login />;
  return <TeamRoot user={user} />;
}

function TeamRoot({ user }: { user: StoreUser }) {
  const r = useLoadTeam(user);
  if (!r) return <Loading />;
  if (r.state === 'empty') return <Setup />;
  if (r.state === 'no-season') {
    if (r.me.permissions.manageSettings) return <Setup existingTeam={r.team} />;
    return (
      <div className="wizard">
        <Empty icon="calendar" title={t('{name} aún no tiene temporada', { name: r.team.name })}>
          {t('Cuando el entrenador principal la configure, aparecerá aquí.')}</Empty>
      </div>
    );
  }
  return (
    <TeamProvider value={r.ctx}>
      <Shell teamName={r.ctx.team.name} season={r.ctx.season.name} />
    </TeamProvider>
  );
}

/** Avisa si el servidor rechaza un cambio que ya se había aplicado en local. */
function WriteErrors() {
  const ui = useUI();
  useEffect(
    () =>
      onWriteError((e) => {
        console.error(e);
        const code = (e as { code?: string })?.code;
        ui.toast(code === 'permission-denied' ? t('No tienes permiso para ese cambio: no se ha guardado.') : t('No se pudo guardar un cambio en la nube.'));
      }),
    [ui],
  );
  return null;
}

function Loading() {
  return (
    <div className="boot" role="status" aria-label={t('Cargando')}>
      <img src="./icon.svg" alt="" />
    </div>
  );
}

/** HOY es siempre la pantalla inicial: al abrir la app se ignora la ruta previa. */
if (typeof window !== 'undefined' && !sessionStorage.getItem('mp-opened')) {
  sessionStorage.setItem('mp-opened', '1');
  if (location.hash && location.hash !== '#/') {
    history.replaceState(null, '', location.pathname + location.search + '#/');
  }
}

export function App() {
  return (
    <UIProvider>
      <WriteErrors />
      <HashRouter>
        <Root />
      </HashRouter>
    </UIProvider>
  );
}
