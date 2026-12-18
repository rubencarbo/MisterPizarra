/**
 * BoardStudio: pizarra con modo ver y modo editar, pensada para el dedo.
 *
 * - El campo no se mueve con un dedo: con dos dedos se desplaza y se amplía.
 * - Editar: un toque en una ficha de la barra inferior la añade en un sitio
 *   coherente del campo (rojos en su campo, azules en el contrario, balón al
 *   centro…); también se puede arrastrar hasta su sitio. Se mueven pulsando y
 *   arrastrando, y las flechas se dibujan eligiendo el tipo y arrastrando.
 * - Un toque selecciona; dos toques abren encima una barra con sus opciones.
 * - Arriba a la izquierda, un botón gira el campo (horizontal / vertical) y,
 *   debajo, otro pasa a la vista 3D (en 3D, girar mueve la cámara). El 3D es
 *   solo para ver y reproducir: al editar se vuelve al plano.
 * - Los avisos van en una franja entre el campo y la barra, nunca encima.
 *
 * Lo usan la app (editor de pizarras) y la demostración publicada.
 */
import { useEffect, useLayoutEffect, useReducer, useRef, useState, type MutableRefObject } from 'react';
import { createPortal } from 'react-dom';
import type { BoardDoc, BoardObject, EquipmentObj, LineObj, PitchSettings, PlayerObj, Pt, TeamSide, TextObj } from '../model';
import { BoardView, type PlaceKind, type Tool } from '../view';
import { clearKeyframe, groupObjects, reorder, ungroupObjects } from '../ops';
import { DEFAULT_TEAM_COLORS, LINE_KIND_DEFAULTS } from '../scene';
import { VIEW_LABELS } from '../geometry';
import type { Complexity } from '../../domain/types';
import { Icon } from '../../ui/Icon';
import { msg, t, tn } from '../../i18n';
import { COMPLEXITY_ORDER, DRAW_HINTS, LINE_CHOICES, MAIN_BAR, MORE_GROUPS, PaletteIcon, teamName, type PaletteItem } from './palette';
import './studio.css';

export interface BoardStudioProps {
  /** Documento inicial (después, el anfitrión usa `view.setDoc`). */
  initial: BoardDoc;
  editing: boolean;
  onEditingChange?: (editing: boolean) => void;
  canEdit?: boolean;
  onCommit?: (doc: BoardDoc) => void;
  viewRef?: MutableRefObject<BoardView | null>;
  /** Nivel de la pizarra: decide qué hay en «Más». */
  level?: Complexity;
  /** Permitir crear animaciones (momentos). */
  animation?: boolean;
  /** Con un dedo se hace scroll de la página en modo ver. */
  touchScroll?: boolean;
  autoplay?: boolean;
  className?: string;
}

/** Los avisos («toca dos veces…», «para moverlo…») se muestran pocas veces: luego ya se sabe. */
let menuHints = 0;
let addHints = 0;
const finePointer = () => typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;

/** Texto de ayuda mientras hay una herramienta elegida. */
function armedHint(tool: Tool): string {
  if (tool.startsWith('line:')) return DRAW_HINTS[tool.slice(5)] ?? msg('Arrastra sobre el campo');
  if (tool === 'draw') return DRAW_HINTS.draw;
  if (tool === 'zone:rect' || tool === 'zone:ellipse') return msg('Arrastra sobre el campo para marcar la zona');
  if (tool === 'text') return msg('Toca donde quieras escribir');
  if (tool === 'erase') return msg('Toca lo que quieras borrar');
  return msg('Toca en el campo donde quieras ponerlo');
}

const COLORS = ['#ffffff', '#111827', '#facc15', '#f97316', '#ef4444', '#3b82f6', '#22c55e'];
const SPEEDS = [1, 2, 0.5];

export function BoardStudio({
  initial,
  editing,
  onEditingChange,
  canEdit = true,
  onCommit,
  viewRef,
  level = 'intermediate',
  animation = true,
  touchScroll = false,
  autoplay = true,
  className,
}: BoardStudioProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;
  const [view, setView] = useState<BoardView | null>(null);
  const [, force] = useReducer((x: number) => x + 1, 0);
  const [labelEdit, setLabelEdit] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'more' | 'pitch' | null>(null);
  const flashTimer = useRef<number | undefined>(undefined);

  const say = (text: string | null) => {
    setFlash(text);
    window.clearTimeout(flashTimer.current);
    if (text) flashTimer.current = window.setTimeout(() => setFlash(null), 2600);
  };
  // Toque sobre una ficha: se selecciona; la primera vez se explica el doble toque.
  const onTap = useRef((_id: string, _menu: boolean) => {});
  onTap.current = (_id, menu) => {
    if (menu) return say(null);
    if (menuHints >= 2) return;
    menuHints++;
    say(finePointer() ? t('Haz doble clic para ver sus opciones') : t('Toca dos veces para ver sus opciones'));
  };

  useEffect(() => {
    const v = new BoardView(hostRef.current!, initial, {
      editable: editing,
      touchScroll,
      onCommit: (d) => commitRef.current?.(d),
      onEditRequest: (id) => setLabelEdit(id),
      onObjectTap: (id, menu) => onTap.current(id, menu),
    });
    // Lo que se añade con un toque no cae debajo de los botones del campo.
    v.reserved = () => {
      const host = hostRef.current;
      if (!host?.parentElement) return [];
      const hb = host.getBoundingClientRect();
      return [...host.parentElement.querySelectorAll('.st-rotate, .st-zoom')].map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left - hb.left, y: r.top - hb.top, w: r.width, h: r.height };
      });
    };
    setView(v);
    if (viewRef) viewRef.current = v;
    const unsub = v.subscribe(force);
    const ro = new ResizeObserver(() => force());
    ro.observe(hostRef.current!);
    const timer = autoplay && !editing && initial.frames.length > 1 ? window.setTimeout(() => v.play(), 450) : undefined;
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(flashTimer.current);
      unsub();
      ro.disconnect();
      v.destroy();
      if (viewRef) viewRef.current = null;
    };
    // La vista se crea una vez; los cambios de documento llegan con setDoc.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!view) return;
    if (editing) view.pause();
    // El 3D es solo para ver: al editar se pasa al plano y, al terminar, vuelve.
    if (editing && view.view3d && view.doc.objects.length) say(t('Se edita en plano (2D); al pulsar «Listo» vuelve el 3D'));
    else say(null);
    view.setEditable(editing);
    if (!editing && prefer3D !== null) view.set3D(true, prefer3D);
    setLabelEdit(null);
    setSheet(null);
  }, [editing, view]);

  // Atajos de teclado.
  useEffect(() => {
    if (!view) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest?.('input, select, textarea') || document.querySelector('[role="dialog"]')) return;
      if (el instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return;
      if (view.handleKey(e)) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view]);

  const v = view;
  const doc = v?.doc ?? initial;
  const empty = doc.objects.length === 0;
  const armed = v && v.tool !== 'select' ? v.tool : null;

  const arm = (tool: Tool) => {
    if (!v) return;
    v.pause();
    v.setTool(v.tool === tool ? 'select' : tool);
    setSheet(null);
  };

  const place = (kind: PlaceKind, at?: Pt) => {
    if (!v) return;
    v.addAt(kind, at);
    setSheet(null);
    if (!at && kind !== 'text' && addHints < 2) {
      addHints++;
      say(t('Para moverlo, púlsalo y arrástralo'));
    }
  };

  return (
    <div className={'studio' + (editing ? ' editing' : '') + (className ? ' ' + className : '')}>
      {editing && v && (
        <div className="st-top">
          <button className="st-btn" onClick={() => v.undo()} disabled={!v.canUndo} aria-label={t('Deshacer')} title={t('Deshacer')}>
            <Icon name="undo" />
          </button>
          <button className="st-btn" onClick={() => v.redo()} disabled={!v.canRedo} aria-label={t('Rehacer')} title={t('Rehacer')}>
            <Icon name="redo" />
          </button>
          <button className={'st-btn text' + (sheet === 'pitch' ? ' on' : '')} onClick={() => setSheet(sheet === 'pitch' ? null : 'pitch')} aria-expanded={sheet === 'pitch'}>
            <Icon name="grid" /> {t('Campo')}
          </button>
          <span className="st-grow" />
          {onEditingChange && (
            <button className="st-btn primary text" onClick={() => onEditingChange(false)}>
              <Icon name="check" /> {t('Listo')}
            </button>
          )}
        </div>
      )}

      <div className="st-stage">
        <div ref={hostRef} className="st-board" />
        {v && editing && !v.playing && (v.menuOpen || labelEdit) && (
          <ContextBar v={v} level={level} labelEdit={labelEdit} setLabelEdit={setLabelEdit} colors={doc.teamColors ?? DEFAULT_TEAM_COLORS} />
        )}
        {v && !editing && canEdit && onEditingChange && (
          <button className="st-edit" onClick={() => onEditingChange(true)}>
            <Icon name="edit" size={18} /> {t('Editar')}
          </button>
        )}
        {v && <RotateButton v={v} canEdit={canEdit} />}
        {v && <ZoomControls v={v} />}
        {sheet === 'pitch' && v && <PitchSheet v={v} onClose={() => setSheet(null)} />}
        {sheet === 'more' && v && (
          <MoreSheet level={level} colors={doc.teamColors ?? DEFAULT_TEAM_COLORS} onPlace={(k) => place(k)} onArm={arm} onClose={() => setSheet(null)} />
        )}
      </div>

      {/* Momentos justo debajo del campo (al editar, encima de la barra de fichas). */}
      {v && <Timeline v={v} editing={editing} animation={animation} say={say} />}

      {editing && v && (
        // Avisos fuera del campo: no tapan nada al colocar las fichas.
        <div className={'st-hint' + (armed && armed !== 'pan' ? ' armed' : '')} role="status" aria-live="polite">
          {armed && armed !== 'pan' ? (
            <>
              <span>{t(armedHint(armed))}</span>
              <button onClick={() => v.setTool('select')}>{armed === 'draw' ? t('Terminar') : t('Cancelar')}</button>
            </>
          ) : (
            <span>{flash ?? (empty ? t('Toca una ficha de abajo para añadirla, o arrástrala a su sitio') : finePointer() ? t('Arrastra las fichas para moverlas; doble clic en una, sus opciones') : t('Pulsa y arrastra las fichas para moverlas; dos toques en una, sus opciones'))}</span>
          )}
        </div>
      )}

      {editing && v && (
        <div className="st-palette" role="toolbar" aria-label={t('Elementos')}>
          {MAIN_BAR.map((group, gi) => [
            ...group.map((it) =>
              it.place ? (
                <PlaceTile key={it.key} item={it} v={v} colors={doc.teamColors ?? DEFAULT_TEAM_COLORS} onPlace={place} say={say} />
              ) : (
                <button key={it.key} className={'st-tile' + (v.tool === it.tool ? ' on' : '')} aria-pressed={v.tool === it.tool} onClick={() => arm(it.tool!)}>
                  <PaletteIcon item={it} />
                  <span>{t(it.label)}</span>
                </button>
              ),
            ),
            <span key={'sep' + gi} className="st-sep" />,
          ])}
          <button className={'st-tile' + (sheet === 'more' ? ' on' : '')} onClick={() => setSheet(sheet === 'more' ? null : 'more')} aria-expanded={sheet === 'more'}>
            <span className="st-more-ic">
              <Icon name="plus" size={22} />
            </span>
            <span>{t('Más')}</span>
          </button>
        </div>
      )}

    </div>
  );
}

// ---------------------------------------------------------------------------
// Paleta: un toque añade el elemento en un sitio coherente; arrastrarlo lo deja
// donde se suelte. Con el dedo, un gesto casi horizontal desplaza la barra.
// ---------------------------------------------------------------------------

type TileGesture = { x: number; y: number; touch: boolean; scroll0: number; mode: 'drag' | 'scroll' | null };

function PlaceTile({
  item,
  v,
  colors,
  onPlace,
  say,
}: {
  item: PaletteItem;
  v: BoardView;
  colors: Record<TeamSide, string>;
  onPlace: (k: PlaceKind, at?: Pt) => void;
  say: (s: string) => void;
}) {
  const start = useRef<TileGesture | null>(null);
  const [drag, setDrag] = useState<{ x: number; y: number; over: boolean } | null>(null);
  const lift = (touch: boolean) => (touch ? 44 : 0); // la ficha se ve por encima del dedo
  const name = item.place?.startsWith('player:') ? teamName(item.place.slice(7) as TeamSide, colors) : t(item.label);
  const bar = (el: Element) => el.closest('.st-palette') as HTMLElement | null;

  return (
    <>
      <button
        className="st-tile place"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          start.current = { x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', scroll0: bar(e.currentTarget)?.scrollLeft ?? 0, mode: null };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const s = start.current;
          if (!s) return;
          const dx = e.clientX - s.x;
          const dy = e.clientY - s.y;
          const b = bar(e.currentTarget);
          if (!s.mode) {
            if (Math.hypot(dx, dy) < 8) return;
            // Hacia el campo (arriba, aunque sea en diagonal) es arrastrar la
            // ficha; casi en horizontal, con el dedo, es desplazar la barra…
            // si la barra se puede desplazar hacia ese lado.
            const canScroll = !!b && (dx > 0 ? b.scrollLeft > 0 : b.scrollLeft < b.scrollWidth - b.clientWidth - 1);
            s.mode = !s.touch || -dy > Math.abs(dx) * 0.25 || !canScroll ? 'drag' : 'scroll';
          }
          if (s.mode === 'scroll') {
            // Si el dedo sale de la barra hacia el campo, pasa a arrastrar la ficha.
            if (b && e.clientY < b.getBoundingClientRect().top - 8) {
              b.scrollLeft = s.scroll0;
              s.mode = 'drag';
            } else {
              if (b) b.scrollLeft = s.scroll0 - dx;
              return;
            }
          }
          const y = e.clientY - lift(s.touch);
          setDrag({ x: e.clientX, y, over: !!v.clientToWorld(e.clientX, y) });
        }}
        onPointerUp={(e) => {
          const s = start.current;
          start.current = null;
          if (!s) return;
          if (s.mode === 'drag') {
            const at = v.clientToWorld(e.clientX, e.clientY - lift(s.touch));
            setDrag(null);
            if (at) onPlace(item.place!, at);
            else say(t('Suéltalo dentro del campo'));
          } else if (!s.mode) onPlace(item.place!);
        }}
        onPointerCancel={() => {
          start.current = null;
          setDrag(null);
        }}
        onClick={(e) => {
          // Teclado (Intro / espacio): los toques ya se han atendido arriba.
          if (e.detail === 0) onPlace(item.place!);
        }}
        title={t('Toca para añadir o arrastra al campo')}
      >
        <PaletteIcon item={item} colors={colors} />
        <span>{name}</span>
      </button>
      {drag &&
        createPortal(
          <div className={'st-ghost' + (drag.over ? ' over' : '')} style={{ left: drag.x, top: drag.y }} aria-hidden>
            <PaletteIcon item={item} colors={colors} size={44} />
          </div>,
          document.body,
        )}
    </>
  );
}

function MoreSheet({
  level,
  colors,
  onPlace,
  onArm,
  onClose,
}: {
  level: Complexity;
  colors: Record<TeamSide, string>;
  onPlace: (k: PlaceKind) => void;
  onArm: (t: Tool) => void;
  onClose: () => void;
}) {
  const max = COMPLEXITY_ORDER[level];
  return (
    <div className="st-sheet" role="dialog" aria-label={t('Más elementos')}>
      <div className="st-sheet-head">
        <strong>{t('Más elementos')}</strong>
        <button className="st-btn" onClick={onClose} aria-label={t('Cerrar')}>
          <Icon name="x" />
        </button>
      </div>
      {MORE_GROUPS.map((g) => {
        const items = g.items.filter((i) => COMPLEXITY_ORDER[i.level] <= max);
        if (!items.length) return null;
        return (
          <section key={g.title}>
            <h4>{t(g.title)}</h4>
            <div className="st-grid">
              {items.map((it) => (
                <button key={it.key} className="st-tile" onClick={() => (it.place ? onPlace(it.place) : onArm(it.tool!))}>
                  <PaletteIcon item={it} colors={colors} />
                  <span>{it.place === 'gk:B' ? `${t('Portero')} ${teamName('B', colors).toLowerCase()}` : t(it.label)}</span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Barra contextual sobre lo seleccionado
// ---------------------------------------------------------------------------

function ContextBar({
  v,
  level,
  labelEdit,
  setLabelEdit,
  colors,
}: {
  v: BoardView;
  level: Complexity;
  labelEdit: string | null;
  setLabelEdit: (id: string | null) => void;
  colors: Record<TeamSide, string>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<'kind' | 'color' | 'more' | null>(null);
  const sel = v.selected;
  const rect = v.busy ? null : v.selectionRect();
  const key = v.selection.join(',');

  useEffect(() => setMenu(null), [key]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !rect) return;
    const stage = el.parentElement!;
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const cx = rect.x + rect.w / 2;
    const left = Math.max(6, Math.min(W - w - 6, cx - w / 2));
    let top = rect.y - h - 12;
    if (top < 6) top = rect.y + rect.h + 12;
    top = Math.max(6, Math.min(H - h - 6, top));
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    // Los desplegables se abren hacia arriba si la barra está en la mitad inferior.
    el.classList.toggle('up', top > H / 2);
  });

  if (!rect || !sel.length) return null;
  const doc = v.doc;
  const fi = v.frameIndex;
  const one = sel.length === 1 ? sel[0] : null;
  const frameId = doc.frames[fi]?.id;
  const moved = fi > 0 && sel.some((o) => 'kf' in o && o.kf && frameId && o.kf[frameId]);
  const max = COMPLEXITY_ORDER[level];

  const del = (
    <button className="st-cb danger" onClick={() => v.deleteSelection()} aria-label={t('Borrar')} title={t('Borrar')}>
      <Icon name="trash" />
    </button>
  );
  const dup = (
    <button className="st-cb" onClick={() => v.duplicateSelection()} aria-label={t('Duplicar')} title={t('Duplicar')}>
      <Icon name="copy" />
    </button>
  );
  const undoMove = moved && (
    <button className="st-cb" onClick={() => v.mutate((d) => clearKeyframe(d, v.selection, fi))} aria-label={t('Quitar el movimiento de este momento')} title={t('Quitar el movimiento de este momento')}>
      <Icon name="restart" />
    </button>
  );
  const colorBtn = (current: string, apply: (c: string) => void) => (
    <>
      <button className="st-cb" onClick={() => setMenu(menu === 'color' ? null : 'color')} aria-label={t('Color')} aria-expanded={menu === 'color'}>
        <span className="st-dot" style={{ background: current }} />
      </button>
      {menu === 'color' && (
        <div className="st-cb-menu row">
          {COLORS.map((c) => (
            <button key={c} className={'st-sw' + (c === current ? ' on' : '')} style={{ background: c }} onClick={() => apply(c)} aria-label={c} />
          ))}
        </div>
      )}
    </>
  );

  let body: React.ReactNode;
  if (!one) {
    const grouped = sel.every((o) => o.groupId && o.groupId === sel[0].groupId);
    body = (
      <>
        <span className="st-cb-label">{tn(sel.length, '{n} elemento', '{n} elementos')}</span>
        {undoMove}
        {max >= 2 && (
          <button className="st-cb" onClick={() => v.mutate((d) => (grouped ? ungroupObjects(d, v.selection) : groupObjects(d, v.selection)))} aria-label={grouped ? t('Desagrupar') : t('Agrupar')} title={grouped ? t('Desagrupar') : t('Agrupar')}>
            <Icon name={grouped ? 'ungroup' : 'group'} />
          </button>
        )}
        {dup}
        {del}
      </>
    );
  } else if (one.type === 'player') {
    const p = one as PlayerObj;
    body =
      labelEdit === p.id ? (
        <LabelInput initial={p.label} max={3} numeric onDone={(val) => (v.update<PlayerObj>(p.id, { label: val }), setLabelEdit(null))} />
      ) : (
        <>
          <button className="st-cb text" onClick={() => setLabelEdit(p.id)} aria-label={t('Cambiar dorsal')} title={t('Cambiar dorsal')}>
            <span className="st-num">{p.label || '–'}</span>
          </button>
          {(['A', 'B', 'C'] as const).map((tm) => (
            <button
              key={tm}
              className={'st-cb' + (p.team === tm ? ' on' : '')}
              onClick={() => v.update<PlayerObj>(p.id, { team: tm })}
              aria-label={teamName(tm, colors)}
              title={teamName(tm, colors)}
            >
              <span className="st-dot" style={{ background: colors[tm] }} />
            </button>
          ))}
          {undoMove}
          {dup}
          {del}
        </>
      );
  } else if (one.type === 'text') {
    const tx = one as TextObj;
    body =
      labelEdit === tx.id ? (
        <LabelInput initial={tx.text} max={60} onDone={(val) => (v.update<TextObj>(tx.id, { text: val || ' ' }), setLabelEdit(null))} />
      ) : (
        <>
          <button className="st-cb text" onClick={() => setLabelEdit(tx.id)}>
            <Icon name="edit" /> {t('Texto')}
          </button>
          {colorBtn(tx.color, (c) => v.update<TextObj>(tx.id, { color: c }))}
          {undoMove}
          {del}
        </>
      );
  } else if (one.type === 'line') {
    const l = one as LineObj;
    const choices = LINE_CHOICES.filter((c) => COMPLEXITY_ORDER[c.level] <= max || c.kind === l.kind);
    body = (
      <>
        <button className="st-cb text" onClick={() => setMenu(menu === 'kind' ? null : 'kind')} aria-expanded={menu === 'kind'}>
          {t(LINE_CHOICES.find((c) => c.kind === l.kind)?.label ?? msg('Línea'))} <Icon name="down" size={16} />
        </button>
        {menu === 'kind' && (
          <div className="st-cb-menu">
            {choices.map((c) => (
              <button
                key={c.kind}
                className={c.kind === l.kind ? 'on' : ''}
                onClick={() => {
                  v.update<LineObj>(l.id, { kind: c.kind, ...LINE_KIND_DEFAULTS[c.kind] });
                  setMenu(null);
                }}
              >
                <PaletteIcon item={{ key: c.kind, label: c.label, tool: `line:${c.kind}`, level: c.level }} size={26} /> {t(c.label)}
              </button>
            ))}
          </div>
        )}
        {l.control && (
          <button className="st-cb" onClick={() => v.update<LineObj>(l.id, { control: undefined })} aria-label={t('Enderezar')} title={t('Enderezar')}>
            <Icon name="minus" />
          </button>
        )}
        {del}
      </>
    );
  } else if (one.type === 'zone' || one.type === 'freehand') {
    const current = one.type === 'zone' ? one.fill : one.color;
    body = (
      <>
        {colorBtn(current, (c) => v.updateSelected((o) => (o.type === 'zone' ? { ...o, fill: c, stroke: c } : o.type === 'freehand' ? { ...o, color: c } : o)))}
        {del}
      </>
    );
  } else {
    const rotatable = one.type === 'equipment' && ['goal', 'minigoal', 'hurdle', 'ladder', 'mannequin'].includes((one as EquipmentObj).kind);
    body = (
      <>
        {rotatable && (
          <button
            className="st-cb"
            onClick={() => v.update<EquipmentObj>(one.id, { rotation: (((one as EquipmentObj).rotation ?? 0) + 45) % 360 })}
            aria-label={t('Girar')}
            title={t('Girar')}
          >
            <Icon name="rotate" />
          </button>
        )}
        {undoMove}
        {dup}
        {del}
      </>
    );
  }

  return (
    <div ref={ref} className="st-cbar" role="toolbar" aria-label={t('Opciones de la selección')} onPointerDown={(e) => e.stopPropagation()}>
      {body}
      {max >= 2 && one && <MoreObjectMenu v={v} o={one} open={menu === 'more'} toggle={() => setMenu(menu === 'more' ? null : 'more')} />}
    </div>
  );
}

function MoreObjectMenu({ v, o, open, toggle }: { v: BoardView; o: BoardObject; open: boolean; toggle: () => void }) {
  return (
    <>
      <button className="st-cb" onClick={toggle} aria-label={t('Más opciones')} aria-expanded={open}>
        <Icon name="more" />
      </button>
      {open && (
        <div className="st-cb-menu">
          <button onClick={() => v.update(o.id, { locked: !o.locked || undefined })}>
            <Icon name={o.locked ? 'unlock' : 'lock'} /> {o.locked ? t('Desbloquear') : t('Bloquear')}
          </button>
          <button onClick={() => v.mutate((d) => reorder(d, [o.id], 'front'))}>
            <Icon name="front" /> {t('Traer al frente')}
          </button>
          <button onClick={() => v.mutate((d) => reorder(d, [o.id], 'back'))}>
            <Icon name="back" /> {t('Enviar al fondo')}
          </button>
        </div>
      )}
    </>
  );
}

function LabelInput({ initial, max, numeric, onDone }: { initial: string; max: number; numeric?: boolean; onDone: (v: string) => void }) {
  const [val, setVal] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  return (
    <form
      className="st-label-form"
      onSubmit={(e) => {
        e.preventDefault();
        onDone(val.trim());
      }}
    >
      <input
        ref={ref}
        value={val}
        maxLength={max}
        inputMode={numeric ? 'numeric' : 'text'}
        onChange={(e) => setVal(e.target.value)}
        onBlur={() => onDone(val.trim())}
        aria-label={numeric ? t('Dorsal') : t('Texto')}
        className={numeric ? 'num' : ''}
      />
      <button type="submit" className="st-cb" aria-label={t('Aceptar')}>
        <Icon name="check" />
      </button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Campo, zoom y reproducción
// ---------------------------------------------------------------------------

function PitchSheet({ v, onClose }: { v: BoardView; onClose: () => void }) {
  const p = v.doc.pitch;
  const set = (patch: Partial<PitchSettings>) => {
    v.mutate((d) => ({ ...d, pitch: { ...d.pitch, ...patch } }));
    v.fit();
  };
  const chips = <K extends keyof PitchSettings>(k: K, opts: [PitchSettings[K], string][]) => (
    <div className="st-chips">
      {opts.map(([val, label]) => (
        <button key={String(val)} className={p[k] === val ? 'on' : ''} aria-pressed={p[k] === val} onClick={() => set({ [k]: val } as Partial<PitchSettings>)}>
          {t(label)}
        </button>
      ))}
    </div>
  );
  return (
    <div className="st-sheet" role="dialog" aria-label={t('Campo')}>
      <div className="st-sheet-head">
        <strong>{t('Campo')}</strong>
        <button className="st-btn" onClick={onClose} aria-label={t('Cerrar')}>
          <Icon name="x" />
        </button>
      </div>
      <h4>{t('Qué se ve')}</h4>
      {chips('view', [
        ['full', VIEW_LABELS.full],
        ['half', VIEW_LABELS.half],
        ['box', VIEW_LABELS.box],
        ['free', VIEW_LABELS.free],
      ])}
      <h4>{t('Tamaño de las fichas')}</h4>
      {chips('tokenScale', [
        [0.8, msg('Pequeñas')],
        [1, msg('Normales')],
        [1.3, msg('Grandes')],
      ])}
      <h4>{t('Aspecto')}</h4>
      {chips('theme', [
        ['grass', msg('Césped')],
        ['light', msg('Claro')],
        ['dark', msg('Pizarra')],
      ])}
    </div>
  );
}

/** Gira el campo de 90° en 90°. Quien puede editar lo guarda en la pizarra. */
function RotateButton({ v, canEdit }: { v: BoardView; canEdit: boolean }) {
  const label = v.view3d ? t('Girar la cámara 90° alrededor del campo') : t('Girar el campo 90°');
  const rotate = () => {
    v.openMenu(false);
    // En 3D la cámara da la vuelta al campo (solo cambia cómo se ve). En plano,
    // un giro guardado en diagonal (de versiones anteriores) se endereza primero.
    const a = v.angle;
    v.rotateBy(v.view3d || a % 90 === 0 ? -90 : (Math.ceil(a / 90) - 1) * 90 - a, canEdit);
    if (v.view3d) prefer3D = v.view3d.yaw;
  };
  return (
    <button className="st-rotate" onClick={rotate} aria-label={label} title={label}>
      <Icon name="orient" size={22} />
    </button>
  );
}

/** La vista 3D (y desde dónde se mira) se recuerda al editar y al abrir otra pizarra. */
let prefer3D: number | null = null;

/** Vista plana o en 3D: debajo del campo, junto a la reproducción (no tapa la pizarra). */
function ViewSwitch({ v }: { v: BoardView }) {
  const on = !!v.view3d;
  const pick = (want: boolean) => {
    if (want === on) return;
    v.openMenu(false);
    v.set3D(want);
    prefer3D = v.view3d?.yaw ?? null;
  };
  return (
    <div className="st-seg" role="radiogroup" aria-label={t('Vista')}>
      <button role="radio" aria-checked={!on} className={!on ? 'on' : ''} onClick={() => pick(false)} aria-label={t('Ver en plano (2D)')} title={t('Ver en plano (2D)')}>
        2D
      </button>
      <button role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={() => pick(true)} aria-label={t('Ver en 3D')} title={t('Ver en 3D')}>
        3D
      </button>
    </div>
  );
}

function ZoomControls({ v }: { v: BoardView }) {
  const zoomed = Math.abs(v.zoom - 1) > 0.01 || v.pan.x !== 0 || v.pan.y !== 0;
  return (
    <div className="st-zoom">
      <button onClick={() => v.zoomBy(0.8)} aria-label={t('Alejar')} title={t('Alejar')}>
        <Icon name="minus" size={18} />
      </button>
      {zoomed && (
        <button onClick={() => v.fit()} aria-label={t('Ver todo el campo')} title={t('Ver todo el campo')}>
          <Icon name="fit" size={18} />
        </button>
      )}
      <button onClick={() => v.zoomBy(1.25)} aria-label={t('Acercar')} title={t('Acercar')}>
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}

function Timeline({ v, editing, animation, say }: { v: BoardView; editing: boolean; animation: boolean; say: (s: string) => void }) {
  const progRef = useRef<HTMLSpanElement>(null);
  const [confirmStatic, setConfirmStatic] = useState(false);
  const doc = v.doc;
  const anim = doc.frames.length > 1;
  const frame = doc.frames[v.frameIndex];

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

  useEffect(() => {
    if (!editing || !anim) setConfirmStatic(false);
  }, [editing, anim]);

  // El momento actual siempre a la vista en la fila de momentos (si no caben todos).
  const framesRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = framesRef.current;
    const on = box?.querySelector<HTMLElement>('.st-frame.on');
    if (!box || !on) return;
    const l = on.offsetLeft - box.offsetLeft;
    if (l < box.scrollLeft) box.scrollLeft = l - 4;
    else if (l + on.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollLeft = l + on.offsetWidth - box.clientWidth + 4;
  }, [v.frameIndex, doc.frames.length]);

  // Al ver, siempre hay barra: lleva el cambio de vista 2D/3D (fuera del campo).
  if (editing && !animation && !anim) return null;

  const nextSpeed = SPEEDS[(SPEEDS.indexOf(v.speed) + 1) % SPEEDS.length] ?? 1;
  const speedLabel = `${String(v.speed).replace('.', ',')}×`;

  const animate = () => {
    if (anim) return;
    v.addFrame();
    say(t('Momento {n}: mueve las fichas a su nueva posición', { n: 2 }));
  };

  const playBtn = (
    <button className="st-play" onClick={() => v.toggle()} aria-label={v.playing ? t('Pausar') : t('Reproducir')} title={v.playing ? t('Pausar') : t('Reproducir')}>
      <Icon name={v.playing ? 'pause' : 'play'} size={22} />
    </button>
  );

  // Al editar todo va en dos filas compactas, justo debajo del campo: el tipo
  // de pizarra y, si tiene movimiento, los momentos (con su botón de reproducir).
  return (
    <div className={'st-timeline' + (editing ? ' edit' : '')}>
      {editing && animation && (
        <div className="st-row st-kind">
          <div className="st-kind-seg" role="radiogroup" aria-label={t('Tipo de pizarra')}>
            <button role="radio" aria-checked={!anim} className={!anim ? 'on' : ''} onClick={() => anim && setConfirmStatic(true)}>
              <Icon name="image" size={16} /> {t('Estática')}
            </button>
            <button role="radio" aria-checked={anim} className={anim ? 'on' : ''} onClick={animate}>
              <Icon name="play" size={14} /> {t('Con movimiento')}
            </button>
          </div>
          <span className="st-muted st-kind-hint">{anim ? t('Elige un momento y mueve las fichas') : t('Una sola imagen, sin animación')}</span>
        </div>
      )}
      {confirmStatic && (
        <div className="st-row st-confirm" role="alert">
          <span className="grow">{t('¿Quitar el movimiento? Se queda la imagen del momento {n}.', { n: v.frameIndex + 1 })}</span>
          <button
            className="st-btn text danger"
            onClick={() => {
              v.makeStatic();
              setConfirmStatic(false);
              say(t('Pizarra estática'));
            }}
          >
            {t('Quitar')}
          </button>
          <button className="st-btn text" onClick={() => setConfirmStatic(false)}>
            {t('Cancelar')}
          </button>
        </div>
      )}
      {anim && !editing && (
        <div className="st-row">
          <button className="st-btn" onClick={() => v.setFrame(v.frameIndex - 1)} disabled={v.frameIndex === 0} aria-label={t('Momento anterior')}>
            <Icon name="stepback" />
          </button>
          {playBtn}
          <button className="st-btn" onClick={() => v.setFrame(v.frameIndex + 1)} disabled={v.frameIndex >= doc.frames.length - 1} aria-label={t('Momento siguiente')}>
            <Icon name="stepfwd" />
          </button>
          <div className="st-progress" aria-hidden>
            <span ref={progRef} />
          </div>
          <button className="st-btn text" onClick={() => v.setSpeed(nextSpeed)} aria-label={t('Velocidad {s}', { s: speedLabel })} title={t('Velocidad')}>
            {speedLabel}
          </button>
          <ViewSwitch v={v} />
        </div>
      )}
      {!editing && !anim && (
        <div className="st-row st-viewrow">
          <span className="st-muted grow">{t('Vista')}</span>
          <ViewSwitch v={v} />
        </div>
      )}
      {anim && (
        <div className="st-row st-moments">
          {editing ? playBtn : <span className="st-muted">{t('Momentos')}</span>}
          <div ref={framesRef} className="st-frames" role="group" aria-label={t('Momentos')}>
            {doc.frames.map((f, i) => (
              <button key={f.id} className={'st-frame' + (i === v.frameIndex ? ' on' : '')} onClick={() => v.setFrame(i)} aria-label={t('Momento {n}', { n: i + 1 })} aria-current={i === v.frameIndex}>
                {i + 1}
              </button>
            ))}
          </div>
          {editing && animation && (
            <button
              className="st-frame add"
              onClick={() => {
                v.addFrame();
                say(t('Momento {n}: mueve las fichas a su nueva posición', { n: v.frameIndex + 1 }));
              }}
              title={t('Añadir un momento después del actual')}
              aria-label={t('Añadir un momento después del actual')}
            >
              <Icon name="plus" size={16} /> <span className="st-add-lbl">{t('Momento')}</span>
            </button>
          )}
          {editing && (
            <button className="st-btn st-frame-del" onClick={() => v.deleteFrame()} aria-label={t('Eliminar este momento')} title={t('Eliminar este momento')}>
              <Icon name="trash" size={18} />
            </button>
          )}
        </div>
      )}
      {!editing && frame?.note && <p className="st-note">{frame.note}</p>}
    </div>
  );
}
