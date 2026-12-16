import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { Invite, Player, PositionDef, StaffMember, StaffPermissions } from '../../domain/types';
import { LINE_LABELS, PERMISSION_LABELS, permissionsFor, STAFF_ROLES } from '../../domain/defaults';
import { formatTimestamp } from '../../domain/dates';
import { backend } from '../../data/backend';
import { newPlayer, put, remove, removeMember, saveStaff, uid } from '../../data/repo';
import { usePlayers, useStaff } from '../../state/data';
import { useTeam } from '../../state/team';
import { Icon } from '../../ui/Icon';
import { Empty, Field, Modal, PageHeader, Tabs, Toggle, useUI } from '../../ui/ui';
import { Avatar, playerName } from '../common';
import { t, tData } from '../../i18n';

type Tab = 'plantilla' | 'staff';

export function TeamPage() {
  const { team } = useTeam();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'staff' ? 'staff' : 'plantilla';
  return (
    <div>
      <PageHeader title={t('Equipo')} subtitle={`${team.name}${team.clubName ? ' · ' + team.clubName : ''} · ${team.category}`} />
      <Tabs<Tab>
        value={tab}
        onChange={(t) => setParams(t === 'plantilla' ? {} : { tab: t }, { replace: true })}
        tabs={[
          { value: 'plantilla', label: t('Plantilla') },
          { value: 'staff', label: t('Cuerpo técnico') },
        ]}
      />
      {tab === 'plantilla' ? <Roster /> : <StaffTab />}
    </div>
  );
}

// ---------------------------------------------------------------------------

function mainLine(p: Player, positions: PositionDef[]): PositionDef['line'] | 'none' {
  const first = p.positions[0];
  return positions.find((d) => d.id === first?.positionId)?.line ?? 'none';
}

function Roster() {
  const { team, settings, can } = useTeam();
  const players = usePlayers();
  const nav = useNavigate();
  const [showInactive, setShowInactive] = useState(false);
  const [adding, setAdding] = useState(false);
  if (!can('viewPlayers')) return <Empty icon="lock" title={t('No tienes permiso para ver los datos de los jugadores')} />;
  if (!players) return null;
  const list = players.filter((p) => p.active || showInactive);
  const groups = (['gk', 'def', 'mid', 'att', 'none'] as const)
    .map((line) => ({ line, items: list.filter((p) => mainLine(p, settings.positions) === line) }))
    .filter((g) => g.items.length);
  const inactive = players.filter((p) => !p.active).length;

  return (
    <div className="stack">
      <div className="row wrap between">
        <span className="muted">
          {players.filter((p) => p.active).length} {t('jugadores en la plantilla')}{inactive > 0 && t(' · {inactive} de baja', { inactive })}
        </span>
        <div className="row">
          {inactive > 0 && (
            <button className="btn ghost sm" onClick={() => setShowInactive(!showInactive)}>
              {showInactive ? t('Ocultar bajas') : t('Ver bajas')}
            </button>
          )}
          {can('editPlayers') && (
            <button className="btn primary" onClick={() => setAdding(true)}>
              <Icon name="plus" /> {t('Añadir jugador')}</button>
          )}
        </div>
      </div>
      {!players.length && (
        <Empty icon="users" title={t('Aún no hay jugadores')}>
          {t('Añade la plantilla para usar asistencia, convocatorias y estadísticas.')}</Empty>
      )}
      {groups.map((g) => (
        <section key={g.line}>
          <div className="section-title">
            <h2>{g.line === 'none' ? t('Sin posición') : LINE_LABELS[g.line]}</h2>
          </div>
          <div className="list">
            {g.items.map((p) => {
              const pos = p.positions
                .map((x) => settings.positions.find((d) => d.id === x.positionId))
                .filter(Boolean)
                .map((d) => d!.short)
                .join(' / ');
              const roles = p.positions.flatMap((x) => x.roles).join(', ');
              return (
                <Link key={p.id} to={`/equipo/jugador/${p.id}`} className="list-item" style={p.active ? undefined : { opacity: 0.6 }}>
                  <Avatar p={p} />
                  <span className="num-badge">{p.number ?? '–'}</span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="title">{playerName(p) || t('Sin nombre')}</div>
                    <div className="sub">
                      {pos || t('Posición sin definir')}
                      {roles && ` · ${roles}`}
                      {!p.active && t(' · De baja')}
                    </div>
                  </div>
                  <Icon name="right" />
                </Link>
              );
            })}
          </div>
        </section>
      ))}
      {adding && (
        <QuickAddPlayer
          onClose={() => setAdding(false)}
          onAdded={(id, open) => {
            if (open) nav(`/equipo/jugador/${id}`);
          }}
          teamId={team.id}
          numbers={new Set(players.filter((p) => p.active && p.number != null).map((p) => p.number!))}
        />
      )}
    </div>
  );
}

function QuickAddPlayer({ teamId, numbers, onClose, onAdded }: { teamId: string; numbers: Set<number>; onClose: () => void; onAdded: (id: string, open: boolean) => void }) {
  const ui = useUI();
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [num, setNum] = useState('');
  const [count, setCount] = useState(0);

  const add = async (open: boolean) => {
    if (!first.trim()) {
      ui.toast(t('Escribe al menos el nombre'));
      return;
    }
    const n = num === '' ? undefined : Number(num);
    if (n !== undefined && numbers.has(n) && !(await ui.confirm({ title: t('El dorsal {n} ya está asignado', { n }), message: t('¿Quieres usarlo igualmente?'), confirmLabel: t('Usarlo') })))
      return;
    const p = newPlayer(teamId, { firstName: first.trim(), lastName: last.trim(), number: n });
    await put('players', p);
    if (n !== undefined) numbers.add(n);
    setCount((c) => c + 1);
    setFirst('');
    setLast('');
    setNum('');
    onAdded(p.id, open);
    if (open) onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t('Añadir jugador')}
      footer={
        <>
          <button className="btn ghost" onClick={() => add(true)}>
            {t('Guardar y abrir ficha')}</button>
          <button className="btn primary" onClick={() => add(false)}>
            <Icon name="plus" /> {t('Guardar y añadir otro')}</button>
        </>
      }
    >
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          void add(false);
        }}
      >
        <Field label={t('Nombre *')}>
          <input className="input" value={first} onChange={(e) => setFirst(e.target.value)} autoFocus />
        </Field>
        <Field label={t('Apellidos')}>
          <input className="input" value={last} onChange={(e) => setLast(e.target.value)} />
        </Field>
        <Field label={t('Dorsal')}>
          <input className="input" type="number" inputMode="numeric" min={0} max={99} value={num} onChange={(e) => setNum(e.target.value)} />
        </Field>
        <button type="submit" hidden />
      </form>
      {count > 0 && <p className="muted small">{count} {t('añadidos. Completa posición, fecha de nacimiento y foto desde su ficha.')}</p>}
    </Modal>
  );
}

// ---------------------------------------------------------------------------

function StaffTab() {
  const { team, can, me } = useTeam();
  const staff = useStaff();
  const ui = useUI();
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [inviteFor, setInviteFor] = useState<StaffMember | null>(null);
  const cloud = backend().mode === 'cloud';
  const manage = can('manageSettings');
  if (!staff) return null;
  const members = Object.entries(team.members ?? {});
  const accountOf = (s: StaffMember) => members.find(([, m]) => m.staffId === s.id);

  const create = () =>
    setEditing({ id: uid(), teamId: team.id, name: '', role: t('Segundo entrenador'), permissions: permissionsFor(t('Segundo entrenador')), createdAt: Date.now() });

  const revokeAccess = async (memberUid: string, name: string) => {
    if (!(await ui.confirm({ title: t('¿Quitar el acceso de {name}?', { name }), message: t('Dejará de ver los datos del equipo. Su ficha se conserva.'), confirmLabel: t('Quitar acceso'), danger: true })))
      return;
    try {
      await removeMember(team, memberUid);
      ui.toast(t('Acceso retirado'));
    } catch {
      ui.toast(t('No se pudo retirar el acceso'));
    }
  };

  return (
    <div className="stack">
      <div className="row between wrap">
        <span className="muted">{t('Los permisos dependen de la función de cada persona y se pueden ajustar.')}</span>
        {manage && (
          <button className="btn primary" onClick={create}>
            <Icon name="plus" /> {t('Añadir miembro')}</button>
        )}
      </div>
      <div className="list">
        {staff.map((s) => {
          const account = accountOf(s);
          return (
            <div key={s.id} className="list-item wrap-row">
              <span className="avatar">{s.name.slice(0, 1).toUpperCase() || '?'}</span>
              <div className="grow" style={{ minWidth: 150 }}>
                <div className="title">
                  {s.name} {s.isHeadCoach && <span className="badge green">{t('Principal')}</span>}
                </div>
                <div className="sub">
                  {tData(s.role)}
                  {s.email && ` · ${s.email}`}
                  {s.phone && ` · ${s.phone}`}
                </div>
                {cloud && (
                  <div className="sub">
                    {account ? (
                      <>
                        <Icon name="check" size={14} /> {t('Usa la app')}{account[0] === team.ownerUid ? t(' (propietario)') : ''}
                        {account[0] === me.uid ? t(' · tú') : ''}
                      </>
                    ) : (
                      t('Sin acceso a la app')
                    )}
                  </div>
                )}
              </div>
              {manage && cloud && !account && (
                <button className="btn sm" onClick={() => setInviteFor(s)}>
                  <Icon name="share" /> {t('Invitar')}</button>
              )}
              {manage && cloud && account && account[0] !== team.ownerUid && account[0] !== me.uid && (
                <button className="btn sm ghost" onClick={() => revokeAccess(account[0], s.name)}>
                  {t('Quitar acceso')}</button>
              )}
              {manage && (
                <button className="icon-btn" onClick={() => setEditing(s)} aria-label={t('Editar {name}', { name: s.name })}>
                  <Icon name="edit" />
                </button>
              )}
            </div>
          );
        })}
      </div>
      {cloud && <MembersWithoutRecord />}
      {cloud && manage && <PendingInvites />}
      {editing && <StaffForm member={editing} isNew={!staff.some((s) => s.id === editing.id)} onClose={() => setEditing(null)} />}
      {inviteFor && <InviteModal staff={inviteFor} onClose={() => setInviteFor(null)} />}
    </div>
  );
}

/** Cuentas con acceso que no tienen ficha (p. ej. si se borró la ficha). */
function MembersWithoutRecord() {
  const { team } = useTeam();
  const staff = useStaff();
  const loose = Object.entries(team.members ?? {}).filter(([, m]) => !m.staffId || !staff?.some((s) => s.id === m.staffId));
  if (!loose.length) return null;
  return (
    <>
      <div className="section-title">
        <h2>{t('Otras cuentas con acceso')}</h2>
      </div>
      <div className="list">
        {loose.map(([u, m]) => (
          <div key={u} className="list-item">
            <span className="avatar">{m.name.slice(0, 1).toUpperCase()}</span>
            <div className="grow">
              <div className="title">{m.name}</div>
              <div className="sub">
                {tData(m.role)}
                {m.email && ` · ${m.email}`}
                {u === team.ownerUid && t(' · propietario')}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function PendingInvites() {
  const { team } = useTeam();
  const ui = useUI();
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    backend()
      .invites!.listForTeam(team.id)
      .then((r) => setInvites(r.filter((i) => i.expiresAt > Date.now())))
      .catch(() => setInvites([]));
  }, [team.id, tick, team.memberUids?.length]);
  if (!invites?.length) return null;
  return (
    <>
      <div className="section-title">
        <h2>{t('Invitaciones vigentes')}</h2>
      </div>
      <div className="list">
        {invites.map((i) => (
          <div key={i.code} className="list-item">
            <span className="mono">{i.code}</span>
            <div className="grow">
              <div className="sub">
                {tData(i.role)} {t('· caduca')}{' '}{formatTimestamp(i.expiresAt)}
              </div>
            </div>
            <button
              className="btn sm ghost"
              onClick={async () => {
                await backend().invites!.revoke(i.code);
                ui.toast(t('Invitación anulada'));
                setTick((t) => t + 1);
              }}
            >
              {t('Anular')}</button>
          </div>
        ))}
      </div>
    </>
  );
}

function InviteModal({ staff, onClose }: { staff: StaffMember; onClose: () => void }) {
  const { team } = useTeam();
  const ui = useUI();
  const [invite, setInvite] = useState<Invite | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    backend()
      .invites!.create(team, staff.role, staff.permissions, staff.id)
      .then(setInvite)
      .catch((e) => {
        console.warn(e);
        setError(t('No se pudo crear la invitación. Revisa la conexión.'));
      });
  }, [team, staff]);

  const url = `${location.origin}${location.pathname}`;
  const text = invite
    ? t('Te invito a {name} en Mister Pizarra como {role}.\n1. Entra en {url}\n2. Inicia sesión\n3. Pulsa «Tengo un código de invitación» y escribe: {code}', { name: team.name, role: staff.role, url, code: invite.code })
    : '';

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: t('Invitación a Mister Pizarra'), text });
      else {
        await navigator.clipboard.writeText(text);
        ui.toast(t('Invitación copiada'));
      }
    } catch {
      // cancelado
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t('Invitar a {name}', { name: staff.name })}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>
            {t('Cerrar')}</button>
          <button className="btn primary" onClick={share} disabled={!invite}>
            <Icon name="share" /> {t('Compartir')}</button>
        </>
      }
    >
      <div className="stack">
        {error && <p className="form-error">{error}</p>}
        {!invite && !error && <p className="muted">{t('Creando invitación…')}</p>}
        {invite && (
          <>
            <p>
              {t('Comparte este código con')}{' '}{staff.name}{t('. Al usarlo entrará como')}{' '}<strong>{tData(staff.role)}</strong> {t('con los permisos de su ficha.')}</p>
            <div className="invite-code center">{invite.code}</div>
            <p className="muted small">{t('Caduca en 7 días. Puedes anularlo cuando quieras desde esta pantalla.')}</p>
          </>
        )}
      </div>
    </Modal>
  );
}

function StaffForm({ member, isNew, onClose }: { member: StaffMember; isNew: boolean; onClose: () => void }) {
  const { team } = useTeam();
  const ui = useUI();
  const [s, setS] = useState(member);
  const set = (patch: Partial<StaffMember>) => setS((x) => ({ ...x, ...patch }));
  const roles = STAFF_ROLES.includes(s.role) ? STAFF_ROLES : [...STAFF_ROLES, s.role];

  const save = async () => {
    if (!s.name.trim()) {
      ui.toast(t('Escribe el nombre'));
      return;
    }
    await saveStaff({ ...s, name: s.name.trim() }, team);
    ui.toast(isNew ? t('Miembro añadido') : t('Cambios guardados'));
    onClose();
  };

  const del = async () => {
    if (!(await ui.confirm({ title: t('¿Eliminar a {name}?', { name: s.name }), message: t('Se elimina su ficha. Si usa la app, quítale también el acceso.'), confirmLabel: t('Eliminar'), danger: true })))
      return;
    await remove('staff', team.id, s.id);
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? t('Nuevo miembro del cuerpo técnico') : s.name}
      wide
      footer={
        <>
          {!isNew && !s.isHeadCoach && (
            <button className="btn danger" onClick={del}>
              <Icon name="trash" /> {t('Eliminar')}</button>
          )}
          <span className="grow" />
          <button className="btn ghost" onClick={onClose}>
            {t('Cancelar')}</button>
          <button className="btn primary" onClick={save}>
            <Icon name="check" /> {t('Guardar')}</button>
        </>
      }
    >
      <div className="stack">
        <div className="form-grid">
          <Field label={t('Nombre *')}>
            <input className="input" value={s.name} onChange={(e) => set({ name: e.target.value })} autoFocus={isNew} />
          </Field>
          <Field label={t('Función')}>
            <select
              className="input"
              value={s.role}
              disabled={s.isHeadCoach}
              onChange={(e) => set({ role: e.target.value, permissions: permissionsFor(e.target.value) })}
            >
              {roles.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
          <Field label={t('Correo')}>
            <input className="input" type="email" value={s.email ?? ''} onChange={(e) => set({ email: e.target.value || undefined })} />
          </Field>
          <Field label={t('Teléfono')}>
            <input className="input" type="tel" value={s.phone ?? ''} onChange={(e) => set({ phone: e.target.value || undefined })} />
          </Field>
        </div>
        <div className="section-title" style={{ marginTop: 6 }}>
          <h2>{t('Permisos')}</h2>
        </div>
        {s.isHeadCoach ? (
          <p className="muted">{t('El entrenador principal tiene todos los permisos.')}</p>
        ) : (
          <div className="perm-grid">
            {(Object.keys(PERMISSION_LABELS) as (keyof StaffPermissions)[]).map((k) => (
              <Toggle key={k} checked={s.permissions[k]} onChange={(v) => set({ permissions: { ...s.permissions, [k]: v } })} label={PERMISSION_LABELS[k]} />
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
