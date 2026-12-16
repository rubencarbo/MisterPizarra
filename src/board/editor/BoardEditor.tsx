import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { BoardDoc, BoardObject, EquipmentKind, EquipmentObj, LineKind, LineObj, PitchSettings, PlayerObj, TeamSide, TextObj, ZoneObj } from '../model';
import { BoardView, type Tool } from '../view';
import { VIEW_LABELS } from '../geometry';
import { EQUIPMENT_LABELS, LINE_KIND_LABELS, DEFAULT_TEAM_COLORS } from '../scene';
import { PALETTE } from '../factory';
import { boardToSVG } from '../render-svg';
import { frameTime } from '../animation';
import {
  alignObjects,
  clearKeyframe,
  distributeObjects,
  groupObjects,
  reorder,
  setVisibility,
  ungroupObjects,
  updateFrame,
  visibilityMode,
  type Visibility,
} from '../ops';
import { exportPNG, exportVideo } from '../export';
import type { Complexity, Exercise } from '../../domain/types';
import { COMPLEXITY_RANK } from '../../domain/defaults';
import { useDocument } from '../../data/hooks';
import { put, remove } from '../../data/repo';
import { getPref, setPref } from '../../data/prefs';
import { useTeam } from '../../state/team';
import { Icon } from '../../ui/Icon';
import { Empty, Field, Modal, Segmented, Toggle, downloadBlob, slugify, useUI } from '../../ui/ui';

interface ToolDef {
  t: Tool;
  label: string;
  icon: string;
  level: Complexity;
}

const TOOLS: ToolDef[] = [
  { t: 'select', label: 'Mover', icon: 'pointer', level: 'basic' },
  { t: 'pan', label: 'Desplazar', icon: 'hand', level: 'intermediate' },
  { t: 'player:A', label: 'Equipo A', icon: 'user', level: 'basic' },
  { t: 'player:B', label: 'Equipo B', icon: 'users', level: 'basic' },
  { t: 'gk:A', label: 'Portero A', icon: 'user', level: 'intermediate' },
  { t: 'gk:B', label: 'Portero B', icon: 'users', level: 'advanced' },
  { t: 'player:C', label: 'Comodín', icon: 'user', level: 'intermediate' },
  { t: 'ball', label: 'Balón', icon: 'ball', level: 'basic' },
  { t: 'eq:cone', label: 'Cono', icon: 'cone', level: 'basic' },
  { t: 'eq:pole', label: 'Pica', icon: 'pole', level: 'intermediate' },
  { t: 'eq:hoop', label: 'Aro', icon: 'hoop', level: 'intermediate' },
  { t: 'eq:minigoal', label: 'Miniportería', icon: 'minigoal', level: 'basic' },
  { t: 'eq:goal', label: 'Portería', icon: 'goal', level: 'intermediate' },
  { t: 'eq:flag', label: 'Bandera', icon: 'flag', level: 'advanced' },
  { t: 'eq:ladder', label: 'Escalera', icon: 'ladder', level: 'advanced' },
  { t: 'eq:mannequin', label: 'Maniquí', icon: 'mannequin', level: 'advanced' },
  { t: 'eq:hurdle', label: 'Valla', icon: 'hurdle', level: 'advanced' },
  { t: 'line:pass', label: 'Pase', icon: 'arrow', level: 'basic' },
  { t: 'line:dribble', label: 'Conducción', icon: 'arrow', level: 'basic' },
  { t: 'line:run', label: 'Desplaz.', icon: 'arrow', level: 'basic' },
  { t: 'line:unmark', label: 'Desmarque', icon: 'arrow', level: 'intermediate' },
  { t: 'line:shot', label: 'Tiro', icon: 'arrow', level: 'intermediate' },
  { t: 'line:press', label: 'Presión', icon: 'arrow', level: 'intermediate' },
  { t: 'line:defensive', label: 'Defensivo', icon: 'arrow', level: 'advanced' },
  { t: 'line:reference', label: 'Referencia', icon: 'minus', level: 'advanced' },
  { t: 'zone:rect', label: 'Zona', icon: 'zone', level: 'intermediate' },
  { t: 'zone:ellipse', label: 'Óvalo', icon: 'ellipse', level: 'advanced' },
  { t: 'draw', label: 'Mano alzada', icon: 'pencil', level: 'basic' },
  { t: 'text', label: 'Texto', icon: 'text', level: 'basic' },
  { t: 'erase', label: 'Borrar', icon: 'eraser', level: 'basic' },
];

const SAVE_DELAY = 900;
const draftKey = (id: string) => `draft:board:${id}`;

export default function BoardEditor() {
  const { id } = useParams();
  const { team } = useTeam();
  const doc = useDocument<BoardDoc>(team.id, 'boards', id);
  if (doc === undefined) return <div className="empty">Cargando pizarra…</div>;
  if (doc === null)
    return (
      <Empty icon="board" title="Esta pizarra ya no existe">
        <Link to="/preparacion?tab=tacticas" className="btn">
          Volver
        </Link>
      </Empty>
    );
  return <Editor key={doc.id} initial={doc} remote={doc} />;
}

type SaveState = 'saved' | 'pending' | 'saving';

function Editor({ initial, remote }: { initial: BoardDoc; remote: BoardDoc }) {
  const { team, settings, can } = useTeam();
  const ui = useUI();
  const nav = useNavigate();
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<BoardView | null>(null);
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const canEdit = initial.kind === 'exercise' ? can('editExercises') : can('editTactics');
  const [editing, setEditing] = useState(() => canEdit && initial.objects.length === 0);
  const [save, setSave] = useState<SaveState>('saved');
  const [pitchOpen, setPitchOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const pending = useRef<BoardDoc | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const lastWritten = useRef(initial.updatedAt);
  const level = COMPLEXITY_RANK[settings.boardComplexity];
  const advanced = settings.modules.boardAdvanced;
  const exercise = useDocument<Exercise>(team.id, 'exercises', initial.exerciseId);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const d = pending.current;
    if (!d) return;
    pending.current = null;
    const now = Date.now();
    lastWritten.current = now;
    setSave('saving');
    put('boards', { ...d, thumbnail: boardToSVG(d, 0, 360), updatedAt: now })
      .then(() => {
        setPref(draftKey(d.id), undefined);
        setSave(pending.current ? 'pending' : 'saved');
      })
      .catch(() => setSave('pending'));
  }, []);

  // Crear la vista una sola vez.
  useEffect(() => {
    const draft = getPref<{ doc: BoardDoc; at: number }>(draftKey(initial.id));
    const v = new BoardView(hostRef.current!, initial, {
      editable: editing,
      onCommit: (d) => {
        pending.current = d;
        setPref(draftKey(d.id), { doc: d, at: Date.now() });
        setSave('pending');
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(flush, SAVE_DELAY);
      },
    });
    viewRef.current = v;
    const unsub = v.subscribe(rerender);
    rerender();
    // Recuperación: cambios locales que no llegaron a guardarse (cierre inesperado).
    if (draft && draft.at > initial.updatedAt && canEdit) {
      void ui.confirm({ title: 'Hay cambios sin guardar de la última vez', message: '¿Quieres recuperarlos?', confirmLabel: 'Recuperar' }).then((ok) => {
        if (ok) {
          v.setDoc(draft.doc, false);
          pending.current = draft.doc;
          flush();
        } else setPref(draftKey(initial.id), undefined);
      });
    }
    if (!editing && initial.frames.length > 1) setTimeout(() => v.play(), 400);
    const onHide = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      unsub();
      flush();
      v.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cambios llegados desde otro dispositivo o miembro del cuerpo técnico.
  useEffect(() => {
    const v = viewRef.current;
    if (!v || pending.current || remote.updatedAt <= lastWritten.current) return;
    lastWritten.current = remote.updatedAt;
    v.setDoc(remote, false);
  }, [remote]);

  useEffect(() => {
    viewRef.current?.setEditable(editing);
    if (editing) viewRef.current?.pause();
  }, [editing]);

  // Atajos de teclado.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, select, textarea') || document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      if (el instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return;
      if (viewRef.current?.handleKey(e)) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const v = viewRef.current;
  const doc = v?.doc ?? initial;
  const back = () => {
    flush();
    if (history.length > 1) nav(-1);
    else nav(initial.kind === 'exercise' && initial.exerciseId ? `/preparacion/ejercicio/${initial.exerciseId}` : '/preparacion?tab=tacticas');
  };

  const removeBoard = async () => {
    if (!(await ui.confirm({ title: `¿Eliminar «${doc.name}»?`, confirmLabel: 'Eliminar', danger: true }))) return;
    pending.current = null;
    window.clearTimeout(timer.current);
    await remove('boards', team.id, doc.id);
    if (exercise) await put('exercises', { ...exercise, boardId: undefined, updatedAt: Date.now() });
    setPref(draftKey(doc.id), undefined);
    nav(-1);
    ui.toast('Pizarra eliminada', { label: 'Deshacer', run: () => void put('boards', doc) });
  };

  const duplicate = async () => {
    flush();
    const now = Date.now();
    const copy: BoardDoc = { ...structuredClone(doc), id: crypto.randomUUID(), name: `${doc.name} (copia)`, kind: 'tactic', exerciseId: undefined, createdAt: now, updatedAt: now };
    copy.thumbnail = boardToSVG(copy, 0, 360);
    await put('boards', copy);
    nav(`/pizarra/${copy.id}`, { replace: true });
    ui.toast('Copia creada en Tácticas');
  };

  const tools = TOOLS.filter((t) => COMPLEXITY_RANK[t.level] <= level);

  return (
    <div className={'editor' + (editing ? ' editing' : '')}>
      <header className="ed-head">
        <button className="icon-btn" onClick={back} aria-label="Volver">
          <Icon name="left" />
        </button>
        {editing ? (
          <input
            className="ed-name"
            value={doc.name}
            onChange={(e) => v?.mutate((d) => ({ ...d, name: e.target.value }))}
            aria-label="Nombre de la pizarra"
          />
        ) : (
          <h1 className="ed-title">{doc.name}</h1>
        )}
        <span className={'ed-save ' + save} aria-live="polite">
          {save === 'saved' ? (navigator.onLine ? 'Guardado' : 'Guardado en el dispositivo') : 'Guardando…'}
        </span>
        <div className="ed-head-actions">
          {canEdit && (
            <Segmented
              size="sm"
              value={editing ? 'edit' : 'view'}
              onChange={(m) => setEditing(m === 'edit')}
              options={[
                { value: 'view', label: 'Ver' },
                { value: 'edit', label: 'Editar' },
              ]}
              ariaLabel="Modo"
            />
          )}
          <button className="icon-btn" onClick={() => setExportOpen(true)} aria-label="Exportar imagen o vídeo" title="Exportar">
            <Icon name="download" />
          </button>
          {editing && (
            <button className="icon-btn" onClick={() => setPitchOpen(true)} aria-label="Campo y apariencia" title="Campo y apariencia">
              <Icon name="settings" />
            </button>
          )}
          {canEdit && (
            <MoreMenu
              items={[
                { label: 'Duplicar como táctica', icon: 'copy', run: duplicate },
                ...(initial.kind === 'tactic' ? [{ label: 'Eliminar pizarra', icon: 'trash', run: removeBoard, danger: true }] : []),
              ]}
            />
          )}
        </div>
      </header>

      {editing && v && <Toolbar v={v} tools={tools} level={level} />}
      {editing && v && <Inspector v={v} level={level} advanced={advanced} />}

      <div className="ed-stage">
        <div ref={hostRef} className="ed-board" />
        {editing && v && doc.objects.length === 0 && (
          <div className="ed-hint" aria-hidden>
            Elige una herramienta y toca el campo para colocar jugadores, material o líneas.
          </div>
        )}
      </div>

      {v && <Timeline v={v} editing={editing} level={level} advanced={advanced} />}

      {pitchOpen && v && <PitchModal v={v} onClose={() => setPitchOpen(false)} />}
      {exportOpen && v && <ExportModal v={v} video={advanced} onClose={() => setExportOpen(false)} />}
    </div>
  );
}

// ---------------------------------------------------------------------------

function MoreMenu({ items }: { items: { label: string; icon: string; run: () => void; danger?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="ed-menu">
      <button className="icon-btn" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} aria-label="Más opciones">
        <Icon name="more" />
      </button>
      {open && (
        <>
          <div className="ed-menu-backdrop" onClick={() => setOpen(false)} />
          <div className="ed-menu-list" role="menu">
            {items.map((i) => (
              <button
                key={i.label}
                role="menuitem"
                className={i.danger ? 'danger' : ''}
                onClick={() => {
                  setOpen(false);
                  i.run();
                }}
              >
                <Icon name={i.icon} /> {i.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Toolbar({ v, tools, level }: { v: BoardView; tools: ToolDef[]; level: number }) {
  const sel = v.selection.length;
  const applyColor = (c: string) => {
    v.setStyle({ color: c });
    v.updateSelected((o) =>
      o.type === 'line' || o.type === 'freehand' || o.type === 'text' ? { ...o, color: c } : o.type === 'zone' ? { ...o, fill: c, stroke: c } : o.type === 'equipment' ? { ...o, color: c } : o,
    );
  };
  return (
    <div className="ed-toolbar" role="toolbar" aria-label="Herramientas">
      {tools.map((t) => (
        <button key={t.t} className={'tool' + (v.tool === t.t ? ' on' : '')} aria-pressed={v.tool === t.t} onClick={() => v.setTool(t.t)} title={t.label}>
          <Icon name={t.icon} />
          <span>{t.label}</span>
        </button>
      ))}
      <span className="sep" />
      <button className="tool" onClick={() => v.undo()} disabled={!v.canUndo} title="Deshacer (Ctrl+Z)">
        <Icon name="undo" />
        <span>Deshacer</span>
      </button>
      <button className="tool" onClick={() => v.redo()} disabled={!v.canRedo} title="Rehacer (Ctrl+Y)">
        <Icon name="redo" />
        <span>Rehacer</span>
      </button>
      <button className="tool" onClick={() => v.duplicateSelection()} disabled={!sel} title="Duplicar (Ctrl+D)">
        <Icon name="copy" />
        <span>Duplicar</span>
      </button>
      <button className="tool" onClick={() => v.deleteSelection()} disabled={!sel} title="Eliminar (Supr)">
        <Icon name="trash" />
        <span>Eliminar</span>
      </button>
      <span className="sep" />
      <div className="swatches" role="group" aria-label="Color">
        {PALETTE.map((c) => (
          <button key={c} className={'sw' + (v.style.color === c ? ' on' : '')} style={{ background: c }} onClick={() => applyColor(c)} aria-label={`Color ${c}`} />
        ))}
      </div>
      {level >= 1 && (v.tool === 'draw' || v.tool.startsWith('line:')) && (
        <>
          <span className="sep" />
          <Segmented
            size="sm"
            value={v.style.dash}
            onChange={(dash) => v.setStyle({ dash })}
            options={[
              { value: 'solid', label: 'Continua' },
              { value: 'dashed', label: 'Discont.' },
              { value: 'dotted', label: 'Puntos' },
            ]}
          />
          {v.tool === 'draw' && (
            <button className={'tool' + (v.style.arrow ? ' on' : '')} aria-pressed={v.style.arrow} onClick={() => v.setStyle({ arrow: !v.style.arrow })}>
              <Icon name="arrow" />
              <span>Flecha</span>
            </button>
          )}
        </>
      )}
    </div>
  );
}

function Inspector({ v, level, advanced }: { v: BoardView; level: number; advanced: boolean }) {
  const sel = v.selected;
  if (!sel.length) return null;
  const doc = v.doc;
  const fi = v.frameIndex;
  const ids = v.selection;
  const rot = doc.pitch.orientation === 'vertical' ? -90 : 0;

  if (sel.length > 1) {
    const grouped = sel.every((o) => o.groupId && o.groupId === sel[0].groupId);
    return (
      <div className="ed-inspector">
        <span className="muted">{sel.length} seleccionados</span>
        <button className="btn sm" onClick={() => v.mutate((d) => (grouped ? ungroupObjects(d, ids) : groupObjects(d, ids)))}>
          <Icon name={grouped ? 'ungroup' : 'group'} /> {grouped ? 'Desagrupar' : 'Agrupar'}
        </button>
        {advanced && level >= 1 && (
          <div className="ed-group" role="group" aria-label="Alinear">
            {(
              [
                ['left', 'alignl', 'Izquierda'],
                ['hcenter', 'alignc', 'Centro'],
                ['right', 'alignr', 'Derecha'],
                ['top', 'alignt', 'Arriba'],
                ['vmiddle', 'alignm', 'Medio'],
                ['bottom', 'alignb', 'Abajo'],
              ] as const
            ).map(([m, icon, label]) => (
              <button key={m} className="icon-btn" title={`Alinear: ${label}`} aria-label={`Alinear: ${label}`} onClick={() => v.mutate((d) => alignObjects(d, ids, m, fi, rot))}>
                <Icon name={icon} />
              </button>
            ))}
            {level >= 2 && (
              <>
                <button className="icon-btn" title="Repartir en horizontal" aria-label="Repartir en horizontal" onClick={() => v.mutate((d) => distributeObjects(d, ids, 'h', fi, rot))}>
                  <Icon name="disth" />
                </button>
                <button className="icon-btn" title="Repartir en vertical" aria-label="Repartir en vertical" onClick={() => v.mutate((d) => distributeObjects(d, ids, 'v', fi, rot))}>
                  <Icon name="distv" />
                </button>
              </>
            )}
          </div>
        )}
        <LockAndOrder v={v} objs={sel} level={advanced ? level : 0} />
      </div>
    );
  }

  const o = sel[0];
  return (
    <div className="ed-inspector">
      <ObjectFields key={o.id + o.type} v={v} o={o} />
      {doc.frames.length > 1 && <FrameVisibility v={v} o={o} />}
      {fi > 0 && 'kf' in o && o.kf?.[doc.frames[fi].id] && (
        <button className="btn sm ghost" onClick={() => v.mutate((d) => clearKeyframe(d, [o.id], fi))} title="Vuelve a la posición del momento anterior">
          Quitar movimiento en este momento
        </button>
      )}
      <LockAndOrder v={v} objs={[o]} level={advanced ? level : 0} />
    </div>
  );
}

function ObjectFields({ v, o }: { v: BoardView; o: BoardObject }) {
  if (o.type === 'player') {
    const p = o as PlayerObj;
    return (
      <>
        <label>
          Dorsal <input value={p.label} maxLength={3} size={3} onChange={(e) => v.update<PlayerObj>(p.id, { label: e.target.value })} />
        </label>
        <label>
          Nombre <input value={p.caption ?? ''} placeholder="opcional" onChange={(e) => v.update<PlayerObj>(p.id, { caption: e.target.value || undefined })} />
        </label>
        <label>
          Equipo
          <select value={p.team} onChange={(e) => v.update<PlayerObj>(p.id, { team: e.target.value as TeamSide })}>
            <option value="A">A</option>
            <option value="B">B</option>
            <option value="C">Comodín</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={!!p.goalkeeper} onChange={(e) => v.update<PlayerObj>(p.id, { goalkeeper: e.target.checked || undefined })} /> Portero
        </label>
      </>
    );
  }
  if (o.type === 'text') {
    const t = o as TextObj;
    return (
      <>
        <label>
          Texto <input value={t.text} onChange={(e) => v.update<TextObj>(t.id, { text: e.target.value || ' ' })} />
        </label>
        <label>
          Tamaño
          <input type="range" min={1.2} max={6} step={0.2} value={t.size} onChange={(e) => v.update<TextObj>(t.id, { size: Number(e.target.value) })} />
        </label>
        <label className="check">
          <input type="checkbox" checked={!!t.background} onChange={(e) => v.update<TextObj>(t.id, { background: e.target.checked ? 'rgba(0,0,0,0.55)' : undefined })} /> Fondo
        </label>
      </>
    );
  }
  if (o.type === 'line') {
    const l = o as LineObj;
    return (
      <>
        <label>
          Tipo
          <select value={l.kind} onChange={(e) => v.update<LineObj>(l.id, { kind: e.target.value as LineKind })}>
            {Object.entries(LINE_KIND_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={l.arrowEnd} onChange={(e) => v.update<LineObj>(l.id, { arrowEnd: e.target.checked })} /> Flecha
        </label>
        {l.control && (
          <button className="btn sm ghost" onClick={() => v.update<LineObj>(l.id, { control: undefined })}>
            Enderezar
          </button>
        )}
        <span className="muted small">Arrastra el punto central para curvarla.</span>
      </>
    );
  }
  if (o.type === 'zone') {
    const z = o as ZoneObj;
    return (
      <>
        <label>
          Etiqueta <input value={z.label ?? ''} placeholder="opcional" onChange={(e) => v.update<ZoneObj>(z.id, { label: e.target.value || undefined })} />
        </label>
        <label>
          Opacidad
          <input type="range" min={0.05} max={0.8} step={0.05} value={z.opacity} onChange={(e) => v.update<ZoneObj>(z.id, { opacity: Number(e.target.value) })} />
        </label>
        <label className="check">
          <input type="checkbox" checked={z.dashed} onChange={(e) => v.update<ZoneObj>(z.id, { dashed: e.target.checked })} /> Borde discontinuo
        </label>
      </>
    );
  }
  if (o.type === 'equipment') {
    const q = o as EquipmentObj;
    return (
      <>
        <label>
          Material
          <select value={q.kind} onChange={(e) => v.update<EquipmentObj>(q.id, { kind: e.target.value as EquipmentKind })}>
            {Object.entries(EQUIPMENT_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Giro
          <input type="range" min={0} max={345} step={15} value={q.rotation ?? 0} onChange={(e) => v.update<EquipmentObj>(q.id, { rotation: Number(e.target.value) })} />
        </label>
      </>
    );
  }
  return <span className="muted small">{o.type === 'ball' ? 'Balón' : 'Trazo'}: arrastra para moverlo.</span>;
}

function FrameVisibility({ v, o }: { v: BoardView; o: BoardObject }) {
  const mode = visibilityMode(v.doc, o);
  return (
    <label>
      Visible
      <select value={mode} onChange={(e) => v.mutate((d) => setVisibility(d, [o.id], e.target.value as Visibility, v.frameIndex))}>
        <option value="all">En todos los momentos</option>
        <option value="from">Desde este momento</option>
        <option value="only">Solo en este momento</option>
        {mode === 'custom' && <option value="custom">Personalizado</option>}
      </select>
    </label>
  );
}

function LockAndOrder({ v, objs, level }: { v: BoardView; objs: BoardObject[]; level: number }) {
  const ids = objs.map((o) => o.id);
  const locked = objs.every((o) => o.locked);
  return (
    <>
      {level >= 1 && (
        <div className="ed-group" role="group" aria-label="Orden">
          <button className="icon-btn" title="Traer al frente" aria-label="Traer al frente" onClick={() => v.mutate((d) => reorder(d, ids, 'front'))}>
            <Icon name="front" />
          </button>
          <button className="icon-btn" title="Enviar al fondo" aria-label="Enviar al fondo" onClick={() => v.mutate((d) => reorder(d, ids, 'back'))}>
            <Icon name="back" />
          </button>
        </div>
      )}
      <button className="btn sm ghost" onClick={() => v.updateSelected((o) => ({ ...o, locked: !locked || undefined }))} aria-pressed={locked}>
        <Icon name={locked ? 'unlock' : 'lock'} /> {locked ? 'Desbloquear' : 'Bloquear'}
      </button>
    </>
  );
}

// ---------------------------------------------------------------------------

function Timeline({ v, editing, level, advanced }: { v: BoardView; editing: boolean; level: number; advanced: boolean }) {
  const progRef = useRef<HTMLSpanElement>(null);
  const doc = v.doc;
  const anim = doc.frames.length > 1;
  const frame = doc.frames[v.frameIndex];

  // Barra de progreso fluida sin re-renderizar React en cada fotograma.
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const total = v.duration;
      if (progRef.current) progRef.current.style.width = total ? `${Math.min(100, (v.time / total) * 100)}%` : '0%';
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [v]);

  return (
    <footer className="ed-timeline">
      <div className="ed-row" hidden={!anim}>
        <button className="ib" onClick={() => v.restart()} disabled={!anim} aria-label="Desde el principio">
          <Icon name="restart" />
        </button>
        <button className="ib" onClick={() => v.setFrame(v.frameIndex - 1)} disabled={v.frameIndex === 0} aria-label="Momento anterior">
          <Icon name="stepback" />
        </button>
        <button className="ib big" onClick={() => v.toggle()} disabled={!anim} aria-label={v.playing ? 'Pausar' : 'Reproducir'}>
          <Icon name={v.playing ? 'pause' : 'play'} />
        </button>
        <button className="ib" onClick={() => v.setFrame(v.frameIndex + 1)} disabled={v.frameIndex >= doc.frames.length - 1} aria-label="Momento siguiente">
          <Icon name="stepfwd" />
        </button>
        <div
          className="progress"
          role="slider"
          aria-label="Posición de la animación"
          aria-valuemin={0}
          aria-valuemax={doc.frames.length}
          aria-valuenow={v.frameIndex + 1}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const t = ((e.clientX - r.left) / r.width) * v.duration;
            let idx = 0;
            for (let i = 0; i < doc.frames.length; i++) if (frameTime(doc.frames, i) <= t) idx = i;
            v.setFrame(idx);
          }}
        >
          <span ref={progRef} />
        </div>
        <Segmented
          size="sm"
          value={String(v.speed)}
          onChange={(s) => v.setSpeed(Number(s))}
          options={[
            { value: '0.5', label: '0,5×' },
            { value: '1', label: '1×' },
            { value: '2', label: '2×' },
          ]}
          ariaLabel="Velocidad"
        />
      </div>
      <div className="ed-row">
        <span className="muted small">{anim || editing ? 'Momentos' : 'Imagen fija'}</span>
        <div className="frames" hidden={!anim && !editing}>
          {doc.frames.map((f, i) => (
            <button key={f.id} className={'frame' + (i === v.frameIndex ? ' on' : '')} onClick={() => v.setFrame(i)} aria-label={`Momento ${i + 1}`} aria-current={i === v.frameIndex}>
              {i + 1}
            </button>
          ))}
          {editing && advanced && (
            <>
              <button className="frame add" onClick={() => v.addFrame()} title="Añadir un momento después del actual">
                <Icon name="plus" size={16} /> Momento
              </button>
              {doc.frames.length > 1 && (
                <button className="frame" onClick={() => v.deleteFrame()} title="Eliminar el momento actual" aria-label="Eliminar el momento actual">
                  <Icon name="trash" size={16} />
                </button>
              )}
            </>
          )}
        </div>
        <button
          className={'chip' + (v.trails ? ' on' : '')}
          aria-pressed={v.trails}
          onClick={() => {
            v.trails = !v.trails;
            v.invalidate();
            v.setSpeed(v.speed);
          }}
        >
          Estelas
        </button>
        <div className="ed-group">
          <button className="icon-btn" onClick={() => v.zoomBy(0.8)} aria-label="Alejar">
            <Icon name="zoomout" />
          </button>
          <button className="icon-btn" onClick={() => v.fit()} aria-label="Encajar">
            <Icon name="fit" />
          </button>
          <button className="icon-btn" onClick={() => v.zoomBy(1.25)} aria-label="Acercar">
            <Icon name="zoomin" />
          </button>
        </div>
      </div>
      {editing && anim && v.frameIndex > 0 && level >= 1 && frame && (
        <div className="ed-row small">
          <label>
            Transición
            <input
              type="number"
              min={0.2}
              max={10}
              step={0.1}
              value={frame.duration}
              onChange={(e) => v.mutate((d) => updateFrame(d, v.frameIndex, { duration: Math.max(0.2, Number(e.target.value) || 0.2) }))}
            />
            s
          </label>
          <label>
            Pausa
            <input
              type="number"
              min={0}
              max={10}
              step={0.1}
              value={frame.hold}
              onChange={(e) => v.mutate((d) => updateFrame(d, v.frameIndex, { hold: Math.max(0, Number(e.target.value) || 0) }))}
            />
            s
          </label>
          <input
            className="grow"
            value={frame.note ?? ''}
            placeholder="Nota de este momento (opcional)"
            onChange={(e) => v.mutate((d) => updateFrame(d, v.frameIndex, { note: e.target.value || undefined }))}
            aria-label="Nota del momento"
          />
        </div>
      )}
      {editing && advanced && !anim && <p className="muted small ed-tip">Para animar: añade un momento y mueve las fichas a su nueva posición.</p>}
      {!editing && frame?.note && <p className="ed-note">{frame.note}</p>}
    </footer>
  );
}

// ---------------------------------------------------------------------------

function PitchModal({ v, onClose }: { v: BoardView; onClose: () => void }) {
  const p = v.doc.pitch;
  const set = (patch: Partial<PitchSettings>) => {
    v.mutate((d) => ({ ...d, pitch: { ...d.pitch, ...patch } }));
    v.fit();
  };
  const colors = v.doc.teamColors ?? DEFAULT_TEAM_COLORS;
  return (
    <Modal open onClose={onClose} title="Campo y apariencia" wide>
      <div className="stack">
        <div className="form-grid">
          <Field label="Vista">
            <select className="input" value={p.view} onChange={(e) => set({ view: e.target.value as PitchSettings['view'] })}>
              {Object.entries(VIEW_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Orientación">
            <Segmented
              value={p.orientation}
              onChange={(orientation) => set({ orientation })}
              options={[
                { value: 'horizontal', label: 'Horizontal' },
                { value: 'vertical', label: 'Vertical' },
              ]}
            />
          </Field>
          {p.view === 'free' && (
            <Field label="Tamaño del espacio (m)">
              <div className="row">
                <input className="input" type="number" min={5} max={105} value={p.freeSize.w} onChange={(e) => set({ freeSize: { ...p.freeSize, w: Number(e.target.value) || 5 } })} aria-label="Largo" />
                ×
                <input className="input" type="number" min={5} max={68} value={p.freeSize.h} onChange={(e) => set({ freeSize: { ...p.freeSize, h: Number(e.target.value) || 5 } })} aria-label="Ancho" />
              </div>
            </Field>
          )}
          <Field label="Aspecto">
            <select className="input" value={p.theme} onChange={(e) => set({ theme: e.target.value as PitchSettings['theme'] })}>
              <option value="grass">Césped</option>
              <option value="light">Claro (imprimir)</option>
              <option value="dark">Pizarra oscura</option>
            </select>
          </Field>
          <Field label="Tamaño de las fichas">
            <input type="range" min={0.6} max={1.8} step={0.1} value={p.tokenScale} onChange={(e) => set({ tokenScale: Number(e.target.value) })} />
          </Field>
        </div>
        <Toggle checked={p.markings} onChange={(markings) => set({ markings })} label="Líneas del campo" />
        <Toggle checked={p.stripes} onChange={(stripes) => set({ stripes })} label="Franjas de césped" />
        <Toggle checked={p.grid} onChange={(grid) => set({ grid })} label="Cuadrícula" />
        <Toggle checked={p.snap} onChange={(snap) => set({ snap })} label="Ajustar a la cuadrícula" hint="Las fichas se colocan en los cruces de la cuadrícula." />
        <Field label="Colores de los equipos">
          <div className="row">
            {(['A', 'B', 'C'] as const).map((k) => (
              <label key={k} className="row small" style={{ gap: 4 }}>
                {k === 'C' ? 'Comodín' : k}
                <input
                  className="color-input"
                  type="color"
                  value={colors[k]}
                  onChange={(e) => v.mutate((d) => ({ ...d, teamColors: { ...(d.teamColors ?? DEFAULT_TEAM_COLORS), [k]: e.target.value } }))}
                />
              </label>
            ))}
          </div>
        </Field>
      </div>
    </Modal>
  );
}

function ExportModal({ v, video: allowVideo, onClose }: { v: BoardView; video: boolean; onClose: () => void }) {
  const ui = useUI();
  const doc = v.doc;
  const anim = doc.frames.length > 1;
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const base = slugify(doc.name);

  useEffect(() => () => abort.current?.abort(), []);

  const png = async () => {
    const t = v.playing ? v.time : frameTime(doc.frames, v.frameIndex);
    const blob = await exportPNG(doc, t, v.trails);
    setResult({ blob, name: `${base}${anim ? `-momento-${v.frameIndex + 1}` : ''}.png` });
  };

  const video = async () => {
    abort.current = new AbortController();
    setProgress(0);
    try {
      const r = await exportVideo(doc, { speed: v.speed, trails: v.trails, onProgress: setProgress, signal: abort.current.signal });
      setResult({ blob: r.blob, name: `${base}.${r.ext}` });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') ui.toast((e as Error).message || 'No se pudo exportar el vídeo');
    } finally {
      setProgress(null);
    }
  };

  const file = result ? new File([result.blob], result.name, { type: result.blob.type }) : null;
  const canShare = !!file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });

  return (
    <Modal open onClose={onClose} title="Exportar">
      <div className="stack">
        {!result && progress === null && (
          <>
            <button className="choice" onClick={png}>
              <strong>
                <Icon name="image" /> Imagen PNG
              </strong>
              <span>{anim ? `Momento ${v.frameIndex + 1} tal como se ve ahora` : 'Alta resolución, lista para compartir o imprimir'}</span>
            </button>
            {allowVideo && (
            <button className="choice" onClick={video} disabled={!anim}>
              <strong>
                <Icon name="film" /> Vídeo de la animación
              </strong>
              <span>{anim ? `MP4 (o WebM si el navegador no admite MP4) · velocidad ${v.speed}×${v.trails ? ' · con estelas' : ''}` : 'Añade momentos para crear una animación'}</span>
            </button>
            )}
          </>
        )}
        {progress !== null && (
          <div className="stack">
            <p>Generando vídeo… {Math.round(progress * 100)} %</p>
            <div className="bar">
              <span style={{ width: `${progress * 100}%`, background: 'var(--brand)' }} />
            </div>
            <button className="btn" onClick={() => abort.current?.abort()}>
              Cancelar
            </button>
          </div>
        )}
        {result && file && (
          <div className="stack">
            <p>
              <strong>{result.name}</strong> · {(result.blob.size / 1024 / 1024).toFixed(1)} MB
            </p>
            <div className="row wrap">
              <button className="btn primary" onClick={() => downloadBlob(result.blob, result.name)}>
                <Icon name="download" /> Descargar
              </button>
              {canShare && (
                <button className="btn" onClick={() => navigator.share({ files: [file], title: doc.name }).catch(() => undefined)}>
                  <Icon name="share" /> Compartir
                </button>
              )}
              <button className="btn ghost" onClick={() => setResult(null)}>
                Otra exportación
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
