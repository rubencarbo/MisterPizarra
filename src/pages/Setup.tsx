import { useState } from 'react';
import type { Team, TrainingSlot } from '../domain/types';
import { CATEGORIES } from '../domain/defaults';
import { todayISO } from '../domain/dates';
import { defaultSeasonDates } from '../domain/season';
import { createSeason, createTeam } from '../data/repo';
import { Field, Toggle, useUI } from '../ui/ui';
import { Icon } from '../ui/Icon';
import { SlotEditor } from './SlotEditor';
import { ImportBackupButton } from './more/DataPage';
import { JoinTeamButton } from './JoinTeam';
import { backend } from '../data/backend';
import { uid } from '../domain/id';
import { t } from '../i18n';
import { LangSwitch } from '../ui/LangSwitch';

/**
 * Asistente de configuración inicial (spec 3.2). Solo pide lo necesario y
 * todo es modificable después.
 */
export function Setup({ existingTeam, onCancel, onDone }: { existingTeam?: Team; onCancel?: () => void; onDone?: () => void }) {
  const ui = useUI();
  const def = defaultSeasonDates(todayISO());
  const [step, setStep] = useState(existingTeam ? 1 : 0);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(existingTeam?.name ?? '');
  const [clubName, setClub] = useState(existingTeam?.clubName ?? '');
  const [category, setCategory] = useState(existingTeam?.category ?? t('Alevín'));
  const cloud = backend().mode === 'cloud';
  const [coachName, setCoach] = useState(cloud ? (backend().auth.current()?.name ?? '') : '');
  const [primary, setPrimary] = useState('#166534');
  const [secondary, setSecondary] = useState('#ffffff');
  const [seasonName, setSeasonName] = useState(def.name);
  const [startDate, setStart] = useState(def.start);
  const [endDate, setEnd] = useState(def.end);
  const [competitions, setCompetitions] = useState('');
  const [venue, setVenue] = useState('');
  const [slots, setSlots] = useState<TrainingSlot[]>([
    { id: uid(), weekday: 2, start: '18:00', end: '19:30', venue: '' },
    { id: uid(), weekday: 4, start: '18:00', end: '19:30', venue: '' },
  ]);
  const [seed, setSeed] = useState(true);

  const steps = existingTeam ? [t('Temporada'), t('Entrenamientos')] : [t('Equipo'), t('Temporada'), t('Entrenamientos'), t('Biblioteca')];
  const idx = existingTeam ? step - 1 : step;
  const last = existingTeam ? 2 : 3;

  const finish = async () => {
    if (!name.trim()) {
      setStep(0);
      ui.toast(t('El nombre del equipo es obligatorio'));
      return;
    }
    if (endDate < startDate) {
      ui.toast(t('La fecha final debe ser posterior al inicio'));
      return;
    }
    setBusy(true);
    const venues = [venue, ...slots.map((s) => s.venue)].map((v) => v.trim()).filter(Boolean);
    const fixedSlots = slots.map((s) => ({ ...s, venue: s.venue || venue }));
    try {
      if (existingTeam) {
        await createSeason(existingTeam.id, {
          name: seasonName,
          category,
          startDate,
          endDate,
          competitions: competitions.split(',').map((c) => c.trim()).filter(Boolean),
          venues: [...new Set(venues)],
          trainingSlots: fixedSlots,
        });
      } else {
        await createTeam({
          name,
          clubName,
          category,
          coachName,
          seasonName,
          startDate,
          endDate,
          competitions: competitions.split(',').map((c) => c.trim()).filter(Boolean),
          venues: [...new Set(venues)],
          slots: fixedSlots,
          primary,
          secondary,
          seedExercises: seed,
        });
      }
      onDone?.();
    } catch (e) {
      console.error(e);
      ui.toast(t('No se pudo guardar. Inténtalo de nuevo.'));
      setBusy(false);
    }
  };

  return (
    <div className="wizard">
      <div className="wizard-lang">
        <LangSwitch size="sm" />
      </div>
      <div className="wizard-hero">
        <img src="./icon.svg" alt="" />
        <h1>{existingTeam ? t('Nueva temporada') : t('Bienvenido a Mister Pizarra')}</h1>
        <p className="muted">
          {existingTeam
            ? t('Configura la temporada de {name}.', { name: existingTeam.name })
            : t('Configura tu equipo en un minuto. Todo se puede completar o cambiar más adelante.')}
        </p>
      </div>
      <div className="steps" aria-hidden>
        {steps.map((s, i) => (
          <span key={s} className={i <= idx ? 'on' : ''} />
        ))}
      </div>
      <div className="card stack">
        <h2 style={{ fontSize: 18 }}>
          {idx + 1}. {steps[idx]}
        </h2>

        {step === 0 && (
          <div className="form-grid">
            <Field label={t('Nombre del equipo *')} className="span-all">
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Ej.: Alevín A')} autoFocus />
            </Field>
            <Field label={t('Club (opcional)')}>
              <input className="input" value={clubName} onChange={(e) => setClub(e.target.value)} placeholder={t('Ej.: CD Barrio')} />
            </Field>
            <Field label={t('Categoría')}>
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label={t('Tu nombre (entrenador)')}>
              <input className="input" value={coachName} onChange={(e) => setCoach(e.target.value)} placeholder={t('Opcional')} />
            </Field>
            <Field label={t('Colores del equipo')}>
              <div className="row">
                <input className="color-input" type="color" value={primary} onChange={(e) => setPrimary(e.target.value)} aria-label={t('Color principal')} />
                <input className="color-input" type="color" value={secondary} onChange={(e) => setSecondary(e.target.value)} aria-label={t('Color secundario')} />
              </div>
            </Field>
          </div>
        )}

        {step === 1 && (
          <div className="form-grid">
            <Field label={t('Temporada')}>
              <input className="input" value={seasonName} onChange={(e) => setSeasonName(e.target.value)} />
            </Field>
            {existingTeam && (
              <Field label={t('Categoría')}>
                <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
            )}
            <Field label={t('Inicio')}>
              <input className="input" type="date" value={startDate} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Field label={t('Final')}>
              <input className="input" type="date" value={endDate} onChange={(e) => setEnd(e.target.value)} />
            </Field>
            <Field label={t('Competiciones')} hint={t('Separadas por comas')} className="span-all">
              <input className="input" value={competitions} onChange={(e) => setCompetitions(e.target.value)} placeholder={t('Liga, Copa…')} />
            </Field>
            <Field label={t('Instalación habitual')} className="span-all">
              <input className="input" value={venue} onChange={(e) => setVenue(e.target.value)} placeholder={t('Campo municipal')} />
            </Field>
          </div>
        )}

        {step === 2 && (
          <>
            <p className="muted small">
              {t('Elige los días habituales. La app generará los entrenamientos de toda la temporada; después podrás mover, cancelar o añadir sesiones sueltas.')}</p>
            <SlotEditor slots={slots} onChange={setSlots} venues={venue ? [venue] : []} />
          </>
        )}

        {step === 3 && (
          <>
            <Toggle
              checked={seed}
              onChange={setSeed}
              label={t('Añadir la biblioteca inicial de ejercicios')}
              hint={t('66 ejercicios habituales con diagrama editable (calentamiento, rondos, finalización, defensa, estrategia…). Puedes editarlos o borrarlos.')}
            />
            <p className="muted small">
              {cloud
                ? t('Tus datos se guardan en tu cuenta y se sincronizan entre tus dispositivos; también puedes trabajar sin conexión. ')
                : t('Tus datos se guardan en este dispositivo. ')}
              {t('Desde')}{' '}<strong>{t('Más → Datos y copias')}</strong> {t('puedes exportar una copia de seguridad en cualquier momento.')}</p>
          </>
        )}

        <div className="row between" style={{ marginTop: 8 }}>
          {idx > 0 ? (
            <button className="btn ghost" onClick={() => setStep(step - 1)}>
              <Icon name="left" /> {t('Atrás')}</button>
          ) : onCancel ? (
            <button className="btn ghost" onClick={onCancel}>
              {t('Cancelar')}</button>
          ) : (
            <span />
          )}
          {step < last ? (
            <button className="btn primary" onClick={() => (step === 0 && !name.trim() ? ui.toast(t('Escribe el nombre del equipo')) : setStep(step + 1))}>
              {t('Siguiente')}{' '}<Icon name="right" />
            </button>
          ) : (
            <button className="btn primary" disabled={busy} onClick={finish}>
              <Icon name="check" /> {busy ? t('Creando…') : t('Empezar')}
            </button>
          )}
        </div>
      </div>
      {!existingTeam && !onCancel && (
        <div className="stack" style={{ alignItems: 'center', marginTop: 16 }}>
          {cloud && (
            <div className="row" style={{ justifyContent: 'center' }}>
              <span className="muted small">{t('¿Te ha invitado otro entrenador?')}</span>
              <JoinTeamButton className="btn ghost" />
            </div>
          )}
          <div className="row" style={{ justifyContent: 'center' }}>
            <span className="muted small">{t('¿Ya tienes una copia de seguridad?')}</span>
            <ImportBackupButton />
          </div>
          {cloud && (
            <button className="link small" onClick={() => backend().auth.signOut()}>
              {t('Cerrar sesión (')}{backend().auth.current()?.email ?? backend().auth.current()?.name})
            </button>
          )}
        </div>
      )}
    </div>
  );
}
