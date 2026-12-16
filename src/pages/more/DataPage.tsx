import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CalendarEvent, Player } from '../../domain/types';
import { todayISO } from '../../domain/dates';
import { backend } from '../../data/backend';
import { exportTeam, importBackup, parseBackup } from '../../data/repo';
import { usePlayers, useSeasonEvents } from '../../state/data';
import { useTeam } from '../../state/team';
import { Icon } from '../../ui/Icon';
import { PageHeader, downloadBlob, slugify, useUI } from '../../ui/ui';
import { eventTitle } from '../common';

/** Botón para restaurar una copia de seguridad como equipo nuevo. */
export function ImportBackupButton({ className = 'btn' }: { className?: string }) {
  const ui = useUI();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const b = parseBackup(await f.text());
      const n = Object.values(b.data).reduce((a, rows) => a + (rows?.length ?? 0), 0);
      const ok = await ui.confirm({
        title: `¿Restaurar «${b.team.name}»?`,
        message: `Se creará como un equipo nuevo con ${n} registros. No se sobrescribe nada de lo que ya tienes.`,
        confirmLabel: 'Restaurar',
      });
      if (!ok) return;
      setBusy(true);
      await importBackup(b);
      ui.toast('Copia restaurada');
    } catch (e) {
      ui.toast(e instanceof Error ? e.message : 'No se pudo leer el archivo');
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = '';
    }
  };

  return (
    <>
      <button className={className} onClick={() => ref.current?.click()} disabled={busy}>
        <Icon name="upload" /> {busy ? 'Restaurando…' : 'Restaurar copia'}
      </button>
      <input ref={ref} type="file" accept="application/json,.json" hidden onChange={(e) => onFile(e.target.files?.[0])} />
    </>
  );
}

const icsEscape = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (m) => '\\' + m);
const icsDate = (d: string, t?: string) => d.replace(/-/g, '') + (t ? 'T' + t.replace(':', '') + '00' : '');

/** Calendario en formato iCalendar (.ics) para importarlo en otras agendas. */
export function toICS(teamName: string, events: CalendarEvent[]): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mister Pizarra//ES', `X-WR-CALNAME:${icsEscape(teamName)}`];
  for (const e of events) {
    if (e.removed) continue;
    lines.push('BEGIN:VEVENT', `UID:${e.id}@misterpizarra`, `DTSTAMP:${stamp}`);
    if (e.start) {
      lines.push(`DTSTART:${icsDate(e.date, e.start)}`, `DTEND:${icsDate(e.date, e.end ?? e.start)}`);
    } else lines.push(`DTSTART;VALUE=DATE:${icsDate(e.date)}`);
    lines.push(`SUMMARY:${icsEscape((e.type === 'match' ? 'Partido: ' : '') + eventTitle(e))}`);
    if (e.venue || e.address) lines.push(`LOCATION:${icsEscape([e.venue, e.address].filter(Boolean).join(', '))}`);
    if (e.notes) lines.push(`DESCRIPTION:${icsEscape(e.notes)}`);
    if (e.cancelled || e.match?.status === 'cancelled') lines.push('STATUS:CANCELLED');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

function rosterCSV(players: Player[]): string {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Dorsal', 'Nombre', 'Apellidos', 'Fecha de nacimiento', 'Posiciones', 'Activo']];
  for (const p of players) rows.push([String(p.number ?? ''), p.firstName, p.lastName, p.birthDate ?? '', p.positions.map((x) => x.positionId).join(' '), p.active ? 'sí' : 'no']);
  return '\ufeff' + rows.map((r) => r.map(q).join(';')).join('\r\n');
}

export function DataPage() {
  const { team, season, can } = useTeam();
  const ui = useUI();
  const nav = useNavigate();
  const events = useSeasonEvents();
  const players = usePlayers();
  const b = backend();
  const [busy, setBusy] = useState(false);

  const backup = async () => {
    setBusy(true);
    try {
      const data = await exportTeam(team);
      downloadBlob(new Blob([JSON.stringify(data)], { type: 'application/json' }), `misterpizarra-${slugify(team.name)}-${todayISO()}.json`);
      ui.toast('Copia de seguridad descargada');
    } catch (e) {
      console.error(e);
      ui.toast('No se pudo generar la copia');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <PageHeader back={() => nav('/mas')} title="Datos y copias de seguridad" />
      <section className="card stack">
        <h3>Dónde están tus datos</h3>
        {b.mode === 'cloud' ? (
          <p>
            En tu proyecto de Firebase <strong>{b.projectId}</strong>
            {b.emulator ? ' (emulador local)' : ''}, sincronizados entre tus dispositivos y con el cuerpo técnico autorizado. Este dispositivo guarda una copia
            para trabajar sin conexión; los cambios se envían al recuperar la red.
          </p>
        ) : (
          <p>
            Solo en este dispositivo (almacenamiento del navegador). Si borras los datos del navegador o cambias de dispositivo, los perderás: haz copias de
            seguridad con regularidad.
          </p>
        )}
      </section>

      <section className="card stack">
        <h3>Copia de seguridad</h3>
        <p className="muted small">Un archivo con todo el equipo: temporadas, calendario, plantilla, asistencia, ejercicios, sesiones y pizarras.</p>
        <div className="row wrap">
          <button className="btn primary" onClick={backup} disabled={busy}>
            <Icon name="download" /> Descargar copia
          </button>
          <ImportBackupButton />
        </div>
      </section>

      <section className="card stack">
        <h3>Exportar</h3>
        <div className="row wrap">
          <button
            className="btn"
            disabled={!events}
            onClick={() => downloadBlob(new Blob([toICS(team.name, events ?? [])], { type: 'text/calendar' }), `${slugify(team.name)}-${slugify(season.name)}.ics`)}
          >
            <Icon name="calendar" /> Calendario (.ics)
          </button>
          {can('viewPlayers') && (
            <button className="btn" disabled={!players} onClick={() => downloadBlob(new Blob([rosterCSV(players ?? [])], { type: 'text/csv' }), `${slugify(team.name)}-plantilla.csv`)}>
              <Icon name="users" /> Plantilla (.csv)
            </button>
          )}
        </div>
        <p className="muted small">El archivo .ics se puede importar en Google Calendar, Outlook o el calendario del móvil.</p>
      </section>

      <section className="card stack">
        <h3>Privacidad</h3>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li>Muchos jugadores son menores: guarda solo los datos necesarios y con el consentimiento de sus familias.</li>
          <li>Los datos de jugadores solo los ve el cuerpo técnico con el permiso «Consultar jugadores».</li>
          <li>La app no muestra clasificaciones ni valoraciones numéricas de los jugadores.</li>
          <li>Las fotos son opcionales y se guardan reducidas.</li>
          <li>Las copias de seguridad contienen datos personales: guárdalas en un lugar seguro.</li>
        </ul>
      </section>
    </div>
  );
}
