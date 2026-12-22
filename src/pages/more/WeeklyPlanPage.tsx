import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { PlanDay, PlanDayKind, PlanLayout, TeamCrest, WeeklyPlan } from '../../domain/types';
import { pastRivalCrests } from '../../domain/crests';
import { addDaysISO, capitalize, fmt, todayISO, toISO, weekStart, weekTitle } from '../../domain/dates';
import {
  PLAN_ACCENTS,
  PLAN_SOFTS,
  copyTrainingToAll,
  initials,
  nearestPlan,
  planFromCalendar,
  planFromPrevious,
  planSuggestions,
  rivalCrests,
  rivalKey,
} from '../../domain/weeklyPlan';
import { useCol } from '../../data/hooks';
import { put } from '../../data/repo';
import { useSeasonEvents } from '../../state/data';
import { useTeam } from '../../state/team';
import { Icon } from '../../ui/Icon';
import { Field, PageHeader, Segmented, downloadBlob, readImageFile, slugify, useUI } from '../../ui/ui';
import { getLang, t } from '../../i18n';
import { POSTER_SIZE, canvasBlob, drawPoster, loadPosterAssets, renderPoster } from './planning/poster';
import { jpegToPdf } from './planning/pdf';
import { CrestPicker, type PickedCrest } from './planning/CrestPicker';

const KINDS: { value: PlanDayKind; label: string }[] = [
  { value: 'rest', label: t('Descanso') },
  { value: 'training', label: t('Entreno') },
  { value: 'match', label: t('Partido') },
];

/**
 * Planning semanal: el cartel que el entrenador envía cada semana por
 * WhatsApp a jugadores y familias (JPG o PDF).
 *
 * Se rellena con un formulario; lo de una semana sirve de punto de partida
 * para la siguiente (horarios, lugares, convocatorias; las sesiones y la
 * jornada avanzan solas). La primera vez se rellena con el calendario.
 */
export function WeeklyPlanPage() {
  const { team, season, can } = useTeam();
  const nav = useNavigate();
  const ui = useUI();
  const plans = useCol<WeeklyPlan>(team.id, 'plans');
  const teamCrests = useCol<TeamCrest>(team.id, 'crests');
  const events = useSeasonEvents();
  const [week, setWeek] = useState(() => weekStart(todayISO()));
  const [draft, setDraft] = useState<WeeklyPlan | null>(null);
  const [saving, setSaving] = useState<'idle' | 'pending' | 'saved'>('idle');
  const [busy, setBusy] = useState<string | null>(null);
  const canEdit = can('editEvents');

  const stored = plans?.find((p) => p.id === week);
  const derived = useMemo(() => {
    if (!plans || !events || stored) return undefined;
    const prev = nearestPlan(plans, week);
    if (prev) return { plan: planFromPrevious(prev, week, events), from: prev.weekStart };
    const base = {
      teamId: team.id,
      weekStart: week,
      teamName: team.name,
      subtitle: /^\d/.test(season.name) ? `Temporada ${season.name}` : season.name,
      lang: getLang(),
      competition: season.competitions[0],
    };
    return { plan: planFromCalendar(base, events, season.trainingSlots), from: null };
  }, [plans, events, stored, week, team.id, team.name, season]);

  const plan = draft?.id === week ? draft : (stored ?? derived?.plan);

  // Guardado automático (medio segundo después del último cambio).
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<WeeklyPlan | null>(null);
  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const p = pending.current;
    pending.current = null;
    if (!p) return;
    try {
      await put('plans', p);
      setSaving('saved');
    } catch {
      ui.toast(t('No se pudo guardar el planning'));
    }
  }, [ui]);
  useEffect(() => () => void flush(), [flush]);

  const update = (fn: (p: WeeklyPlan) => WeeklyPlan) => {
    if (!plan || !canEdit) return;
    const next = { ...fn(plan), updatedAt: Date.now() };
    setDraft(next);
    pending.current = next;
    setSaving('pending');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 500);
  };
  const setDay = (i: number, patch: Partial<PlanDay>) => update((p) => ({ ...p, days: p.days.map((d, k) => (k === i ? { ...d, ...patch } : d)) }));

  const goWeek = async (w: string) => {
    await flush();
    setDraft(null);
    setSaving('idle');
    setWeek(weekStart(w));
  };

  const sugg = useMemo(() => planSuggestions(plans ?? []), [plans]);
  // Escudo por nombre del rival: los guardados por el equipo y los de plannings anteriores.
  const crests = useMemo(() => {
    const m = rivalCrests(plans ?? []);
    for (const c of teamCrests ?? []) m.set(rivalKey(c.name), c.image);
    return m;
  }, [plans, teamCrests]);
  const past = useMemo(() => pastRivalCrests(plans ?? []), [plans]);
  const rivals = useMemo(() => [...new Set([...(teamCrests ?? []).map((c) => c.name), ...sugg.rivals])].sort((a, b) => a.localeCompare(b, 'es')), [teamCrests, sugg.rivals]);
  const venues = useMemo(() => [...new Set([...season.venues, ...sugg.venues])], [season.venues, sugg.venues]);
  const competitions = useMemo(() => [...new Set([...season.competitions, ...sugg.competitions])], [season.competitions, sugg.competitions]);

  if (!plan) return null;
  const updated = toISO(new Date(stored || draft ? plan.updatedAt : Date.now()));
  const fileBase = `planning-${slugify(plan.teamName || team.name)}-${plan.weekStart}`;

  const makeJpeg = async () => {
    const c = await renderPoster(plan, team.crest, updated, 2);
    return { canvas: c, blob: await canvasBlob(c, 'image/jpeg', 0.92) };
  };

  const run = async (what: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(what);
    try {
      await flush();
      await fn();
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') ui.toast(t('No se pudo crear el archivo'));
    } finally {
      setBusy(null);
    }
  };

  const share = () =>
    run('share', async () => {
      const { blob } = await makeJpeg();
      const file = new File([blob], `${fileBase}.jpg`, { type: 'image/jpeg' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${plan.teamName} · ${weekTitle(plan.weekStart)}` });
      } else {
        downloadBlob(file, file.name);
        ui.toast(t('Imagen descargada: ya puedes enviarla por WhatsApp'));
      }
    });
  const downloadJpg = () =>
    run('jpg', async () => {
      const { blob } = await makeJpeg();
      downloadBlob(blob, `${fileBase}.jpg`);
    });
  const downloadPdf = () =>
    run('pdf', async () => {
      const { canvas, blob } = await makeJpeg();
      const pdf = jpegToPdf(new Uint8Array(await blob.arrayBuffer()), canvas.width, canvas.height);
      downloadBlob(pdf, `${fileBase}.pdf`);
    });

  const refillFromCalendar = async () => {
    if (!events) return;
    const ok = await ui.confirm({
      title: t('¿Rellenar con el calendario?'),
      message: t('Los días de esta semana se cambiarán por los entrenos y partidos del calendario.'),
      confirmLabel: t('Rellenar'),
    });
    if (!ok) return;
    const fresh = planFromCalendar({ teamId: team.id, weekStart: week, teamName: plan.teamName, lang: plan.lang, competition: season.competitions[0] }, events, season.trainingSlots);
    // Se conservan convocatorias, lugares y escudos que ya estaban puestos ese día.
    update((p) => ({ ...p, days: fresh.days.map((d, i) => (d.kind === p.days[i].kind ? { ...p.days[i], ...stripEmpty(d) } : d)) }));
  };

  const clubCrest = team.crest;
  const crestSrc = plan.crest || clubCrest;

  return (
    <div className="stack planner-page">
      <PageHeader back={() => nav('/mas')} title={t('Planning semanal')} subtitle={t('Para enviar por WhatsApp a jugadores y familias')} />

      <div className="cal-toolbar planner-week">
        <button className="icon-btn" onClick={() => goWeek(addDaysISO(week, -7))} aria-label={t('Semana anterior')}>
          <Icon name="left" />
        </button>
        <h2>{weekTitle(week)}</h2>
        <button className="icon-btn" onClick={() => goWeek(addDaysISO(week, 7))} aria-label={t('Semana siguiente')}>
          <Icon name="right" />
        </button>
        {week !== weekStart(todayISO()) && (
          <button className="btn sm" onClick={() => goWeek(todayISO())}>
            {t('Esta semana')}
          </button>
        )}
        <span className={'planner-saved' + (saving === 'pending' ? ' busy' : '')} aria-live="polite">
          {saving !== 'idle' && <Icon name={saving === 'pending' ? 'clock' : 'check'} size={15} />}
          <span>{saving === 'pending' ? t('Guardando…') : saving === 'saved' ? t('Guardado') : ''}</span>
        </span>
      </div>

      {!stored && derived && !(draft?.id === week) && (
        <p className="planner-note">
          <Icon name="info" size={16} />
          {derived.from
            ? t('Datos copiados del planning del {d}. Revisa el rival y lo que cambie esta semana.', { d: weekTitle(derived.from) })
            : t('Rellenado con el calendario y los días de entreno de la temporada. Revisa y completa los datos.')}
        </p>
      )}

      <div className="planner">
        <section className="planner-preview">
          <div className="card flat planner-canvas-card">
            <PosterPreview plan={plan} clubCrest={clubCrest} updated={updated} />
          </div>
          <div className="planner-actions">
            <button className="btn primary" onClick={share} disabled={!!busy}>
              <Icon name="share" /> {busy === 'share' ? t('Preparando…') : t('Compartir')}
            </button>
            <button className="btn" onClick={downloadJpg} disabled={!!busy}>
              <Icon name="image" /> {busy === 'jpg' ? t('Preparando…') : 'JPG'}
            </button>
            <button className="btn" onClick={downloadPdf} disabled={!!busy}>
              <Icon name="download" /> {busy === 'pdf' ? t('Preparando…') : 'PDF'}
            </button>
          </div>
          <fieldset className="planner-style" disabled={!canEdit}>
            <div className="planner-style-row">
              <span className="field-label">{t('Formato')}</span>
              <Segmented<PlanLayout>
                size="sm"
                value={plan.layout}
                onChange={(layout) => update((p) => ({ ...p, layout }))}
                options={[
                  { value: 'horizontal', label: t('Horizontal') },
                  { value: 'list', label: t('Lista') },
                ]}
              />
            </div>
            <div className="planner-style-row">
              <span className="field-label">{t('Color principal')}</span>
              <Swatches value={plan.accent} options={PLAN_ACCENTS} onChange={(accent) => update((p) => ({ ...p, accent }))} label={t('Color principal')} />
            </div>
            <div className="planner-style-row">
              <span className="field-label">{t('Fondo del partido')}</span>
              <Swatches value={plan.soft} options={PLAN_SOFTS} onChange={(soft) => update((p) => ({ ...p, soft }))} label={t('Fondo del partido')} />
            </div>
            <div className="planner-style-row">
              <span className="field-label">{t('Idioma del cartel')}</span>
              <Segmented<'ca' | 'es'>
                size="sm"
                value={plan.lang}
                onChange={(lang) => update((p) => ({ ...p, lang }))}
                options={[
                  { value: 'ca', label: 'Català' },
                  { value: 'es', label: 'Castellano' },
                ]}
              />
            </div>
          </fieldset>
        </section>

        <fieldset className="planner-form stack" disabled={!canEdit}>
          {!canEdit && <p className="small muted">{t('Puedes descargarlo y compartirlo, pero no cambiar los datos.')}</p>}

          <section className="card">
            <h3>{t('Equipo')}</h3>
            <div className="planner-team">
              <div className="planner-crest" aria-hidden>
                {crestSrc ? <img src={crestSrc} alt="" /> : <span>{initials(plan.teamName || team.name)}</span>}
              </div>
              <div className="stack tight grow">
                <Field label={t('Nombre del equipo')}>
                  <input className="input" value={plan.teamName} onChange={(e) => update((p) => ({ ...p, teamName: e.target.value }))} />
                </Field>
                <Field label={t('Texto bajo el nombre')}>
                  <input className="input" value={plan.subtitle ?? ''} placeholder={season.name} onChange={(e) => update((p) => ({ ...p, subtitle: e.target.value || undefined }))} />
                </Field>
              </div>
            </div>
            <div className="row wrap planner-crest-actions">
              <ImageButton label={crestSrc ? t('Cambiar escudo') : t('Subir escudo')} onImage={(crest) => update((p) => ({ ...p, crest }))} />
              {plan.crest && (
                <button type="button" className="btn sm ghost" onClick={() => update((p) => ({ ...p, crest: undefined }))}>
                  {clubCrest ? t('Usar el del club') : t('Quitar escudo')}
                </button>
              )}
            </div>
            {!clubCrest && !plan.crest && <p className="field-hint">{t('Si pones el escudo en Ajustes del equipo, saldrá siempre.')}</p>}
          </section>

          <div className="section-title">
            <h2>{t('Días')}</h2>
            <button type="button" className="btn sm ghost" onClick={refillFromCalendar}>
              <Icon name="calendar" size={16} /> {t('Rellenar con el calendario')}
            </button>
          </div>

          {plan.days.map((d, i) => (
            <DayEditor
              key={i}
              index={i}
              date={addDaysISO(plan.weekStart, i)}
              day={d}
              plan={plan}
              onChange={(patch) => setDay(i, patch)}
              onCopyToAll={() => update((p) => copyTrainingToAll(p, i))}
              crests={crests}
              teamCrests={teamCrests ?? []}
              past={past}
              venues={venues}
              competitions={competitions}
              rivals={rivals}
              travel={sugg.travel}
            />
          ))}

          <section className="card">
            <Field label={t('Nota para todos (opcional)')}>
              <textarea
                className="input"
                rows={2}
                value={plan.notes ?? ''}
                placeholder={t('Ej.: el sábado hay foto de equipo; traed la equipación blanca.')}
                onChange={(e) => update((p) => ({ ...p, notes: e.target.value || undefined }))}
              />
            </Field>
          </section>

          <Link to="/mas/plan-semanal/sesiones" className="list-item card flat">
            <span className="ev-icon ev-meeting" aria-hidden>
              <Icon name="printer" />
            </span>
            <div className="grow">
              <div className="title">{t('Sesiones de la semana')}</div>
              <div className="sub">{t('Para el cuerpo técnico: sesiones y ejercicios, para imprimir')}</div>
            </div>
            <Icon name="right" />
          </Link>
        </fieldset>
      </div>
    </div>
  );
}

function stripEmpty(d: PlanDay): Partial<PlanDay> {
  return Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined && v !== '')) as Partial<PlanDay>;
}

// ---------------------------------------------------------------------------
// Un día
// ---------------------------------------------------------------------------

function DayEditor({
  index,
  date,
  day,
  plan,
  onChange,
  onCopyToAll,
  crests,
  teamCrests,
  past,
  venues,
  competitions,
  rivals,
  travel,
}: {
  index: number;
  date: string;
  day: PlanDay;
  plan: WeeklyPlan;
  onChange: (patch: Partial<PlanDay>) => void;
  onCopyToAll: () => void;
  crests: Map<string, string>;
  teamCrests: TeamCrest[];
  past: PickedCrest[];
  venues: string[];
  competitions: string[];
  rivals: string[];
  travel: string[];
}) {
  const id = `pd${index}`;
  const [picking, setPicking] = useState(false);
  const title = capitalize(fmt(date, "EEEE d"));
  const trainings = plan.days.filter((d) => d.kind === 'training').length;
  const text = (k: keyof PlanDay) => ({
    value: (day[k] as string | undefined) ?? '',
    onChange: (e: ChangeEvent<HTMLInputElement>) => onChange({ [k]: e.target.value || undefined }),
  });

  const setKind = (kind: PlanDayKind) => {
    const patch: Partial<PlanDay> = { kind };
    // Un entreno nuevo copia el horario de otro entreno de la semana.
    if (kind === 'training' && !day.start && !day.end) {
      const other = plan.days.find((d) => d.kind === 'training' && d.start);
      if (other) Object.assign(patch, { start: other.start, end: other.end, meet: other.meet, venue: other.venue });
    }
    if (kind === 'match') {
      if (day.home === undefined) patch.home = true;
      if (!day.competition && competitions[0]) patch.competition = competitions[0];
      if (day.kind === 'training') Object.assign(patch, { start: undefined, end: undefined, meet: undefined, venue: undefined });
    }
    if (kind === 'training' && day.kind === 'match') Object.assign(patch, { start: undefined, meet: undefined, venue: undefined });
    onChange(patch);
  };

  const setRival = (v: string) => {
    const old = crests.get(rivalKey(day.rival ?? ''));
    const found = crests.get(rivalKey(v));
    let rivalCrest = day.rivalCrest;
    if (found && (!rivalCrest || rivalCrest === old)) rivalCrest = found;
    else if (!found && rivalCrest && rivalCrest === old) rivalCrest = undefined;
    onChange({ rival: v || undefined, rivalCrest });
  };

  return (
    <section className={`card plan-day-card k-${day.kind}`} aria-labelledby={`${id}-t`}>
      <div className="plan-day-head">
        <h3 id={`${id}-t`}>{title}</h3>
        <Segmented<PlanDayKind> size="sm" value={day.kind} options={KINDS} onChange={setKind} ariaLabel={title} />
      </div>

      {day.kind === 'rest' && (
        <div className="plan-grid">
          <Field label={t('Nota (opcional)')} className="wide">
            <input className="input" {...text('note')} placeholder={t('Ej.: festivo')} />
          </Field>
        </div>
      )}

      {day.kind === 'training' && (
        <>
          <div className="plan-grid">
            <Field label={t('Inicio')}>
              <input className="input" type="time" {...text('start')} />
            </Field>
            <Field label={t('Fin')}>
              <input className="input" type="time" {...text('end')} />
            </Field>
            <Field label={t('Convocatoria')}>
              <input className="input" type="time" {...text('meet')} />
            </Field>
            <Field label={t('Sesión')}>
              <input className="input" inputMode="numeric" {...text('session')} placeholder="43" />
            </Field>
            <Field label={t('Lugar')} className="wide">
              <input className="input" list="plan-venues" {...text('venue')} placeholder={t('Ej.: Campo anexo')} />
            </Field>
            <Field label={t('Nota (opcional)')} className="wide">
              <input className="input" {...text('note')} />
            </Field>
          </div>
          {trainings > 1 && (
            <button type="button" className="btn sm ghost plan-copy" onClick={onCopyToAll}>
              <Icon name="copy" size={16} /> {t('Mismo horario y lugar en los demás entrenos')}
            </button>
          )}
        </>
      )}

      {day.kind === 'match' && (
        <div className="plan-grid">
          <div className="plan-rival wide">
            <button type="button" className="planner-crest rival" onClick={() => setPicking(true)} aria-label={day.rivalCrest ? t('Cambiar escudo') : t('Elegir escudo')}>
              {day.rivalCrest ? <img src={day.rivalCrest} alt="" /> : <span>{day.rival ? initials(day.rival) : '?'}</span>}
            </button>
            <Field label={t('Rival')} className="grow">
              <input className="input" list="plan-rivals" value={day.rival ?? ''} onChange={(e) => setRival(e.target.value)} placeholder={t('Nombre del rival')} />
            </Field>
          </div>
          <div className="row wrap wide plan-rival-actions">
            <button type="button" className="btn sm" onClick={() => setPicking(true)}>
              <Icon name="image" size={16} /> {day.rivalCrest ? t('Cambiar escudo') : t('Elegir escudo')}
            </button>
            {day.rivalCrest && (
              <button type="button" className="btn sm ghost" onClick={() => onChange({ rivalCrest: undefined })}>
                {t('Quitar escudo')}
              </button>
            )}
          </div>
          <CrestPicker
            open={picking}
            onClose={() => setPicking(false)}
            teamId={plan.teamId}
            crests={teamCrests}
            past={past}
            initialQuery={day.rival ?? ''}
            current={day.rivalCrest}
            onPick={(c) => onChange({ rivalCrest: c.image, rival: day.rival?.trim() ? day.rival : c.name })}
          />
          <Field label={t('Hora del partido')}>
            <input className="input" type="time" {...text('start')} />
          </Field>
          <Field label={t('Convocatoria')}>
            <input className="input" type="time" {...text('meet')} />
          </Field>
          <Field label={t('Campo')}>
            <Segmented<'home' | 'away'>
              size="sm"
              value={day.home === false ? 'away' : 'home'}
              onChange={(v) => onChange({ home: v === 'home' })}
              options={[
                { value: 'home', label: t('Local') },
                { value: 'away', label: t('Visitante') },
              ]}
            />
          </Field>
          <Field label={t('Competición')}>
            <input className="input" list="plan-competitions" {...text('competition')} placeholder={t('Liga')} />
          </Field>
          <Field label={t('Jornada')}>
            <input className="input" inputMode="numeric" {...text('round')} placeholder="12" />
          </Field>
          <Field label={t('Lugar')} className="wide">
            <input className="input" list="plan-venues" {...text('venue')} placeholder={t('Ej.: Campo Municipal')} />
          </Field>
          <Field label={t('Desplazamiento (opcional)')} className="wide">
            <input className="input" list="plan-travel" {...text('travel')} placeholder={t('Ej.: viaje en coches')} />
          </Field>
          <Field label={t('Nota (opcional)')} className="wide">
            <input className="input" {...text('note')} />
          </Field>
        </div>
      )}

      {index === 0 && (
        <>
          <datalist id="plan-venues">
            {venues.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
          <datalist id="plan-rivals">
            {rivals.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
          <datalist id="plan-competitions">
            {competitions.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
          <datalist id="plan-travel">
            {travel.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Piezas
// ---------------------------------------------------------------------------

function ImageButton({ label, onImage }: { label: string; onImage: (dataUrl: string) => void }) {
  const ui = useUI();
  return (
    <label className="btn sm">
      <Icon name="upload" size={16} /> {label}
      <input
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            onImage(await readImageFile(f, 240));
          } catch {
            ui.toast(t('No se pudo leer la imagen'));
          }
        }}
      />
    </label>
  );
}

function Swatches({ value, options, onChange, label }: { value: string; options: readonly string[]; onChange: (v: string) => void; label: string }) {
  return (
    <div className="swatches" role="radiogroup" aria-label={label}>
      {options.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={c === value}
          aria-label={c}
          className={'swatch' + (c === value ? ' on' : '')}
          style={{ background: c }}
          onClick={() => onChange(c)}
        />
      ))}
    </div>
  );
}

/** Vista previa: el mismo dibujo que el JPG, a la resolución de la pantalla. */
function PosterPreview({ plan, clubCrest, updated }: { plan: WeeklyPlan; clubCrest?: string; updated: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const { w, h } = POSTER_SIZE[plan.layout];

  useEffect(() => {
    let alive = true;
    let frame = 0;
    const draw = async () => {
      const assets = await loadPosterAssets(plan, clubCrest);
      if (!alive) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const c = ref.current;
        if (!c) return;
        const scale = (Math.max(1, c.clientWidth) * Math.min(2, window.devicePixelRatio || 1)) / w;
        c.width = Math.round(w * scale);
        c.height = Math.round(h * scale);
        const ctx = c.getContext('2d')!;
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        drawPoster(ctx, { plan, assets, updated });
        setReady(true);
      });
    };
    void draw();
    const ro = new ResizeObserver(() => void draw());
    if (ref.current) ro.observe(ref.current);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [plan, clubCrest, updated, w, h]);

  return (
    <canvas
      ref={ref}
      className={'planner-canvas' + (ready ? '' : ' loading')}
      style={{ aspectRatio: `${w} / ${h}` }}
      role="img"
      aria-label={t('Vista previa del planning')}
    />
  );
}
