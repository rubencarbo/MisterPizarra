import { useState, type FormEvent } from 'react';
import { backend } from '../data/backend';
import { Field, useUI } from '../ui/ui';
import { Icon } from '../ui/Icon';
import { t } from '../i18n';
import { LangSwitch } from '../ui/LangSwitch';

const AUTH_ERRORS: Record<string, string> = {
  'auth/invalid-email': t('El correo no es válido.'),
  'auth/invalid-credential': t('Correo o contraseña incorrectos.'),
  'auth/wrong-password': t('Correo o contraseña incorrectos.'),
  'auth/user-not-found': t('No hay ninguna cuenta con ese correo.'),
  'auth/email-already-in-use': t('Ya existe una cuenta con ese correo. Entra con ella.'),
  'auth/weak-password': t('La contraseña debe tener al menos 6 caracteres.'),
  'auth/too-many-requests': t('Demasiados intentos. Espera unos minutos.'),
  'auth/network-request-failed': t('Sin conexión. Para entrar la primera vez hace falta internet.'),
  'auth/popup-closed-by-user': t('Se cerró la ventana de Google antes de terminar.'),
  'auth/operation-not-allowed': t('Este método de acceso no está activado en el proyecto de Firebase.'),
};

export function authMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  return AUTH_ERRORS[code] ?? t('No se pudo completar. Inténtalo de nuevo.');
}

/**
 * Acceso con cuenta (backend Firebase). La sesión se recuerda en el
 * dispositivo, así que solo se pide la primera vez; después la app funciona
 * también sin conexión.
 */
export function Login() {
  const ui = useUI();
  const auth = backend().auth;
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      console.warn(e);
      setError(authMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(() => (mode === 'in' ? auth.signInEmail(email, password) : auth.signUpEmail(name, email, password)));
  };

  const reset = () => {
    if (!email.trim()) {
      setError(t('Escribe tu correo y vuelve a pulsar «¿Olvidaste la contraseña?».'));
      return;
    }
    run(async () => {
      await auth.resetPassword(email);
      ui.toast(t('Te hemos enviado un correo para restablecer la contraseña'));
    });
  };

  return (
    <div className="wizard login">
      <div className="wizard-lang">
        <LangSwitch size="sm" />
      </div>
      <div className="wizard-hero">
        <img src="./icon.svg" alt="" />
        <h1>Mister Pizarra</h1>
        <p className="muted">{t('Planifica entrenamientos, partidos y tácticas. Tus datos se sincronizan entre tus dispositivos y con tu cuerpo técnico.')}</p>
      </div>
      <div className="card stack">
        <button className="btn block" disabled={busy} onClick={() => run(auth.signInGoogle)}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
          </svg>
          {t('Continuar con Google')}</button>
        <div className="divider-text">
          <span>{t('o con tu correo')}</span>
        </div>
        <form className="stack" onSubmit={submit}>
          {mode === 'up' && (
            <Field label={t('Tu nombre')}>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
            </Field>
          )}
          <Field label={t('Correo electrónico')}>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </Field>
          <Field label={t('Contraseña')} hint={mode === 'up' ? t('Al menos 6 caracteres') : undefined}>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
              minLength={6}
              required
            />
          </Field>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="btn primary block" type="submit" disabled={busy}>
            <Icon name="check" /> {mode === 'in' ? t('Entrar') : t('Crear cuenta')}
          </button>
        </form>
        <div className="row between small">
          <button className="link" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
            {mode === 'in' ? t('Crear una cuenta nueva') : t('Ya tengo cuenta')}
          </button>
          {mode === 'in' && (
            <button className="link" onClick={reset}>
              {t('¿Olvidaste la contraseña?')}</button>
          )}
        </div>
      </div>
      <p className="muted small center" style={{ marginTop: 16 }}>
        {t('Los datos de los jugadores solo los ve el cuerpo técnico del equipo con permiso para ello.')}</p>
    </div>
  );
}
