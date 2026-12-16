import { useState } from 'react';
import type { Invite } from '../domain/types';
import { backend } from '../data/backend';
import { ACTIVE_TEAM, setPref } from '../data/prefs';
import { Field, Modal, useUI } from '../ui/ui';
import { Icon } from '../ui/Icon';
import { t, tData } from '../i18n';

/** Unirse al equipo de otro entrenador con un código de invitación. */
export function JoinTeamButton({ className = 'btn' }: { className?: string }) {
  const [open, setOpen] = useState(false);
  if (!backend().invites) return null;
  return (
    <>
      <button className={className} onClick={() => setOpen(true)}>
        <Icon name="users" /> {t('Tengo un código de invitación')}</button>
      {open && <JoinTeamModal onClose={() => setOpen(false)} />}
    </>
  );
}

function JoinTeamModal({ onClose }: { onClose: () => void }) {
  const ui = useUI();
  const { invites, auth } = backend();
  const user = auth.current();
  const [code, setCode] = useState('');
  const [name, setName] = useState(user?.name ?? '');
  const [invite, setInvite] = useState<Invite | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const check = async () => {
    setBusy(true);
    setError('');
    try {
      const inv = await invites!.get(code);
      if (!inv) setError(t('No existe ninguna invitación con ese código.'));
      else if (inv.expiresAt < Date.now()) setError(t('La invitación ha caducado. Pide un código nuevo.'));
      else setInvite(inv);
    } catch {
      setError(t('No se pudo comprobar el código. Revisa la conexión.'));
    } finally {
      setBusy(false);
    }
  };

  const join = async () => {
    if (!invite) return;
    setBusy(true);
    setError('');
    try {
      await invites!.join(invite, { name: name.trim() || user?.name || t('Miembro'), email: user?.email });
      setPref(ACTIVE_TEAM, invite.teamId);
      ui.toast(t('Te has unido a {teamName}', { teamName: invite.teamName }));
      onClose();
    } catch (e) {
      console.warn(e);
      setError(t('No se pudo completar. Puede que ya formes parte del equipo o que la invitación ya no sea válida.'));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t('Unirse a un equipo')}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>
            {t('Cancelar')}</button>
          {invite ? (
            <button className="btn primary" onClick={join} disabled={busy}>
              <Icon name="check" /> {t('Unirme')}</button>
          ) : (
            <button className="btn primary" onClick={check} disabled={busy || code.trim().length < 8}>
              {t('Comprobar')}</button>
          )}
        </>
      }
    >
      <div className="stack">
        {!invite ? (
          <Field label={t('Código de invitación')} hint={t('Te lo da el entrenador desde Equipo → Cuerpo técnico')}>
            <input
              className="input mono"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              maxLength={12}
              autoFocus
              autoCapitalize="characters"
            />
          </Field>
        ) : (
          <>
            <p>
              {t('Vas a unirte a')}{' '}<strong>{invite.teamName}</strong> {t('como')}{' '}<strong>{tData(invite.role)}</strong>.
            </p>
            <Field label={t('Tu nombre en el equipo')}>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
          </>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
