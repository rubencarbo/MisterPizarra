import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Complexity, ModuleToggles, PositionDef, ShortcutKey, Team, TeamSettings } from '../../domain/types';
import { CATEGORIES, COMPLEXITY_LABELS, LINE_LABELS, SHORTCUT_LABELS } from '../../domain/defaults';
import { deleteTeam, saveSettings, saveTeam } from '../../data/repo';
import { useTeam } from '../../state/team';
import { Icon } from '../../ui/Icon';
import { Field, Modal, PageHeader, Segmented, Toggle, readImageFile, useUI } from '../../ui/ui';
import { t } from '../../i18n';

const MODULE_LABELS: Record<keyof ModuleToggles, { label: string; hint: string }> = {
  attendance: { label: t('Asistencia'), hint: t('Pasar lista en entrenamientos y partidos') },
  availability: { label: t('Disponibilidad'), hint: t('Quién puede jugar cada partido') },
  callups: { label: t('Convocatorias'), hint: t('Lista de convocados por partido') },
  stats: { label: t('Estadísticas'), hint: t('Resúmenes de asistencia y resultados, sin clasificaciones') },
  reports: { label: t('Informes'), hint: t('Plan semanal imprimible') },
  observations: { label: t('Observaciones'), hint: t('Notas en fichas y sesiones') },
  boardAdvanced: { label: t('Pizarra avanzada'), hint: t('Capas, alineación, animación y exportación de vídeo') },
};

export function SettingsPage() {
  const { team, settings, can } = useTeam();
  const nav = useNavigate();
  const loc = useLocation();
  const editable = can('manageSettings');
  const [s, setS] = useState(settings);
  const first = useRef(true);

  useEffect(() => {
    if (loc.hash) document.getElementById(loc.hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [loc.hash]);

  // Los ajustes se guardan al momento.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (editable) void saveSettings(s);
  }, [s, editable]);
  const set = (patch: Partial<TeamSettings>) => setS((x) => ({ ...x, ...patch }));

  return (
    <div className="stack">
      <PageHeader back={() => nav('/mas')} title={t('Ajustes del equipo')} subtitle={editable ? t('Los cambios se guardan al momento') : t('Solo lectura: no tienes permiso para cambiar la configuración')} />
      <TeamInfo team={team} editable={editable} />

      <fieldset className="card stack" disabled={!editable} style={{ border: 0 }}>
        <h3>{t('Módulos')}</h3>
        <p className="muted small">{t('Activa solo lo que uses. Puedes cambiarlo cuando quieras sin perder datos.')}</p>
        {(Object.keys(MODULE_LABELS) as (keyof ModuleToggles)[]).map((k) => (
          <Toggle key={k} checked={s.modules[k]} onChange={(v) => set({ modules: { ...s.modules, [k]: v } })} label={MODULE_LABELS[k].label} hint={MODULE_LABELS[k].hint} />
        ))}
      </fieldset>

      <fieldset className="card stack" disabled={!editable} style={{ border: 0 }}>
        <h3>{t('Nivel de detalle')}</h3>
        <Field label={t('Fichas de ejercicio')} hint={t('Campos visibles por defecto. Siempre puedes ver más desde cada ficha.')}>
          <Segmented<Complexity>
            value={s.exerciseComplexity}
            onChange={(v) => set({ exerciseComplexity: v })}
            options={(Object.keys(COMPLEXITY_LABELS) as Complexity[]).map((k) => ({ value: k, label: COMPLEXITY_LABELS[k] }))}
          />
        </Field>
        <Field label={t('Pizarra')} hint={t('Herramientas visibles en el editor gráfico.')}>
          <Segmented<Complexity>
            value={s.boardComplexity}
            onChange={(v) => set({ boardComplexity: v })}
            options={(Object.keys(COMPLEXITY_LABELS) as Complexity[]).map((k) => ({ value: k, label: COMPLEXITY_LABELS[k] }))}
          />
        </Field>
      </fieldset>

      <fieldset className="card stack" disabled={!editable} style={{ border: 0 }} id="accesos">
        <h3>{t('Accesos rápidos de HOY')}</h3>
        <div className="chips">
          {(Object.keys(SHORTCUT_LABELS) as ShortcutKey[]).map((k) => {
            const on = s.shortcuts.includes(k);
            return (
              <button
                type="button"
                key={k}
                className={'chip' + (on ? ' on' : '')}
                aria-pressed={on}
                onClick={() => set({ shortcuts: on ? s.shortcuts.filter((x) => x !== k) : [...s.shortcuts, k] })}
              >
                {SHORTCUT_LABELS[k]}
              </button>
            );
          })}
        </div>
      </fieldset>

      <ListEditor title={t('Categorías de ejercicios')} items={s.exerciseCategories} onChange={(exerciseCategories) => set({ exerciseCategories })} editable={editable} />
      <ListEditor title={t('Motivos de ausencia')} items={s.absenceReasons} onChange={(absenceReasons) => set({ absenceReasons })} editable={editable} />
      <PositionsEditor positions={s.positions} onChange={(positions) => set({ positions })} editable={editable} />
      <DangerZone />
    </div>
  );
}

function TeamInfo({ team, editable }: { team: Team; editable: boolean }) {
  const ui = useUI();
  const [draft, setT] = useState(team);
  const fileRef = useRef<HTMLInputElement>(null);
  const changed = JSON.stringify(draft) !== JSON.stringify(team);
  const set = (patch: Partial<Team>) => setT((x) => ({ ...x, ...patch }));

  const save = async () => {
    if (!draft.name.trim()) {
      ui.toast(t('El nombre es obligatorio'));
      return;
    }
    await saveTeam({ ...draft, name: draft.name.trim() });
    ui.toast(t('Datos del equipo guardados'));
  };

  return (
    <fieldset className="card stack" disabled={!editable} style={{ border: 0 }}>
      <h3>{t('Equipo')}</h3>
      <div className="row" style={{ gap: 14 }}>
        <button type="button" className="avatar-btn" onClick={() => fileRef.current?.click()} aria-label={t('Cambiar escudo')}>
          <span className="avatar lg" style={{ background: draft.colors.primary, color: draft.colors.secondary }}>
            {draft.crest ? <img src={draft.crest} alt="" /> : draft.name.slice(0, 1)}
          </span>
          <span className="small muted">{t('Escudo')}</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) set({ crest: await readImageFile(f, 256) });
          }}
        />
        <div className="form-grid grow">
          <Field label={t('Nombre')}>
            <input className="input" value={draft.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label={t('Club')}>
            <input className="input" value={draft.clubName ?? ''} onChange={(e) => set({ clubName: e.target.value || undefined })} />
          </Field>
          <Field label={t('Categoría')}>
            <select className="input" value={draft.category} onChange={(e) => set({ category: e.target.value })}>
              {[...new Set([...CATEGORIES, draft.category])].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label={t('Colores')}>
            <div className="row">
              <input className="color-input" type="color" value={draft.colors.primary} onChange={(e) => set({ colors: { ...draft.colors, primary: e.target.value } })} aria-label={t('Color principal')} />
              <input className="color-input" type="color" value={draft.colors.secondary} onChange={(e) => set({ colors: { ...draft.colors, secondary: e.target.value } })} aria-label={t('Color secundario')} />
            </div>
          </Field>
        </div>
      </div>
      {editable && changed && (
        <div className="row">
          <button className="btn primary" onClick={save}>
            <Icon name="check" /> {t('Guardar datos del equipo')}</button>
          <button className="btn ghost" onClick={() => setT(team)}>
            {t('Descartar')}</button>
        </div>
      )}
    </fieldset>
  );
}

function ListEditor({ title, items, onChange, editable }: { title: string; items: string[]; onChange: (v: string[]) => void; editable: boolean }) {
  const [value, setValue] = useState('');
  const add = () => {
    const v = value.trim();
    if (v && !items.includes(v)) onChange([...items, v]);
    setValue('');
  };
  return (
    <fieldset className="card stack" disabled={!editable} style={{ border: 0 }}>
      <h3>{title}</h3>
      <div className="chips">
        {items.map((i) => (
          <span key={i} className="chip">
            {i}
            {editable && (
              <button type="button" className="chip-x" onClick={() => onChange(items.filter((x) => x !== i))} aria-label={t('Quitar {i}', { i })}>
                <Icon name="x" size={14} />
              </button>
            )}
          </span>
        ))}
      </div>
      {editable && (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <input className="input grow" value={value} onChange={(e) => setValue(e.target.value)} placeholder={t('Añadir…')} aria-label={t('Añadir a {title}', { title })} />
          <button className="btn" type="submit">
            <Icon name="plus" />
          </button>
        </form>
      )}
    </fieldset>
  );
}

function PositionsEditor({ positions, onChange, editable }: { positions: PositionDef[]; onChange: (p: PositionDef[]) => void; editable: boolean }) {
  const [editing, setEditing] = useState<PositionDef | null>(null);
  return (
    <fieldset className="card stack" disabled={!editable} style={{ border: 0 }}>
      <h3>{t('Posiciones y roles')}</h3>
      <p className="muted small">{t('Los roles describen el perfil del jugador en cada posición (sin puntuaciones).')}</p>
      <div className="list">
        {positions.map((p) => (
          <button type="button" key={p.id} className="list-item" onClick={() => setEditing(p)}>
            <span className="num-badge">{p.short}</span>
            <div className="grow">
              <div className="title">{p.label}</div>
              <div className="sub">{p.roles.join(', ') || t('Sin roles')}</div>
            </div>
            <Icon name="edit" />
          </button>
        ))}
      </div>
      {editable && (
        <div>
          <button
            type="button"
            className="btn sm"
            onClick={() => setEditing({ id: `custom-${Date.now().toString(36)}`, label: '', short: '', line: 'mid', roles: [], custom: true })}
          >
            <Icon name="plus" /> {t('Añadir posición')}</button>
        </div>
      )}
      {editing && (
        <PositionModal
          pos={editing}
          onClose={() => setEditing(null)}
          onSave={(p) => {
            onChange(positions.some((x) => x.id === p.id) ? positions.map((x) => (x.id === p.id ? p : x)) : [...positions, p]);
            setEditing(null);
          }}
          onDelete={
            editing.custom && positions.some((x) => x.id === editing.id)
              ? () => {
                  onChange(positions.filter((x) => x.id !== editing.id));
                  setEditing(null);
                }
              : undefined
          }
        />
      )}
    </fieldset>
  );
}

function PositionModal({ pos, onClose, onSave, onDelete }: { pos: PositionDef; onClose: () => void; onSave: (p: PositionDef) => void; onDelete?: () => void }) {
  const [p, setP] = useState(pos);
  const [role, setRole] = useState('');
  return (
    <Modal
      open
      onClose={onClose}
      title={pos.label || t('Nueva posición')}
      footer={
        <>
          {onDelete && (
            <button className="btn danger" onClick={onDelete}>
              <Icon name="trash" /> {t('Eliminar')}</button>
          )}
          <span className="grow" />
          <button className="btn ghost" onClick={onClose}>
            {t('Cancelar')}</button>
          <button className="btn primary" disabled={!p.label.trim() || !p.short.trim()} onClick={() => onSave({ ...p, label: p.label.trim(), short: p.short.trim().toUpperCase() })}>
            <Icon name="check" /> {t('Guardar')}</button>
        </>
      }
    >
      <div className="stack">
        <div className="form-grid">
          <Field label={t('Nombre')}>
            <input className="input" value={p.label} onChange={(e) => setP({ ...p, label: e.target.value })} />
          </Field>
          <Field label={t('Abreviatura')}>
            <input className="input" value={p.short} maxLength={4} onChange={(e) => setP({ ...p, short: e.target.value })} />
          </Field>
          <Field label={t('Línea')}>
            <select className="input" value={p.line} onChange={(e) => setP({ ...p, line: e.target.value as PositionDef['line'] })}>
              {(Object.keys(LINE_LABELS) as PositionDef['line'][]).map((l) => (
                <option key={l} value={l}>
                  {LINE_LABELS[l]}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label={t('Roles')}>
          <div className="chips">
            {p.roles.map((r) => (
              <span key={r} className="chip">
                {r}
                <button type="button" className="chip-x" onClick={() => setP({ ...p, roles: p.roles.filter((x) => x !== r) })} aria-label={t('Quitar {r}', { r })}>
                  <Icon name="x" size={14} />
                </button>
              </span>
            ))}
          </div>
        </Field>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            const v = role.trim();
            if (v && !p.roles.includes(v)) setP({ ...p, roles: [...p.roles, v] });
            setRole('');
          }}
        >
          <input className="input grow" value={role} onChange={(e) => setRole(e.target.value)} placeholder={t('Nuevo rol')} aria-label={t('Nuevo rol')} />
          <button className="btn" type="submit">
            <Icon name="plus" />
          </button>
        </form>
      </div>
    </Modal>
  );
}

function DangerZone() {
  const { team, me } = useTeam();
  const ui = useUI();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  if (!me.isOwner) return null;

  const del = async () => {
    setBusy(true);
    try {
      await deleteTeam(team.id);
      ui.toast(t('Equipo eliminado'));
    } catch (e) {
      console.error(e);
      ui.toast(t('No se pudo eliminar el equipo'));
      setBusy(false);
    }
  };

  return (
    <section className="card stack danger-zone">
      <h3>{t('Eliminar el equipo')}</h3>
      <p className="muted small">{t('Borra el equipo y todos sus datos para todo el cuerpo técnico. Haz antes una copia de seguridad si quieres conservarlos.')}</p>
      <div>
        <button className="btn danger" onClick={() => setOpen(true)}>
          <Icon name="trash" /> {t('Eliminar equipo…')}</button>
      </div>
      {open && (
        <Modal
          open
          onClose={() => setOpen(false)}
          title={t('Eliminar el equipo')}
          footer={
            <>
              <button className="btn ghost" onClick={() => setOpen(false)}>
                {t('Cancelar')}</button>
              <button className="btn danger" disabled={text.trim() !== team.name || busy} onClick={del}>
                {busy ? t('Eliminando…') : t('Eliminar definitivamente')}
              </button>
            </>
          }
        >
          <Field label={t('Escribe «{name}» para confirmar', { name: team.name })}>
            <input className="input" value={text} onChange={(e) => setText(e.target.value)} autoFocus />
          </Field>
        </Modal>
      )}
    </section>
  );
}
