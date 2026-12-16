import './demo.css';
import { BoardView, type Tool } from '../src/board/view';
import type { BoardDoc, PlayerObj, TextObj, BoardObject, LineObj } from '../src/board/model';
import { PREDEFINED } from '../src/domain/predefined';
import { buildPredefined } from '../src/domain/buildPredefined';
import { TACTICS } from '../src/domain/tacticTemplates';
import { boardToSVG } from '../src/board/render-svg';
import { ICON_PATHS, FILLED_ICONS } from '../src/ui/icons';
import { LINE_KIND_LABELS } from '../src/board/scene';
import { PALETTE } from '../src/board/factory';
import { orientedSize, viewRect } from '../src/board/geometry';

{
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
  const icon = (name: string, size = 22) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${FILLED_ICONS.has(name) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${FILLED_ICONS.has(name) ? 0 : 1.9}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON_PATHS[name] ?? ''}"/></svg>`;

  // ------------------------------------------------------------------ datos
  interface Item {
    kind: 'ex' | 'tac';
    key: string;
    name: string;
    cats: string[];
    search: string;
    make: () => BoardDoc;
    thumb: string;
    info: () => string;
  }

  const TEAM = 'demo';
  const items: Item[] = [];

  for (const t of TACTICS) {
    const doc = t.build(TEAM);
    items.push({
      kind: 'tac',
      key: t.key,
      name: t.name,
      cats: ['Táctica'],
      search: (t.name + ' ' + t.summary).toLowerCase(),
      make: () => t.build(TEAM),
      thumb: boardToSVG(doc, doc.frames.length - 1, 168),
      info: () => `
        <h3>${esc(t.name)}</h3>
        <div class="facts">
          <div class="fact"><span>Tipo</span><b>Recurso táctico</b></div>
          <div class="fact"><span>Momentos</span><b>${doc.frames.length}</b></div>
        </div>
        <div class="sec"><h4>Idea</h4><p>${esc(t.summary)}</p></div>
        <div class="sec"><h4>Claves</h4><ul>${t.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>`,
    });
  }

  for (const p of PREDEFINED) {
    const built = buildPredefined(TEAM, p);
    const sec = (title: string, text?: string) => (text ? `<div class="sec"><h4>${title}</h4><p>${esc(text)}</p></div>` : '');
    items.push({
      kind: 'ex',
      key: p.key,
      name: p.name,
      cats: p.categories,
      search: [p.name, p.description, p.objectives, p.material, p.categories.join(' ')].join(' ').toLowerCase(),
      make: () => buildPredefined(TEAM, p).board!,
      thumb: boardToSVG(built.board!, built.board!.frames.length - 1, 168),
      info: () => `
        <h3>${esc(p.name)}</h3>
        <div class="facts">
          <div class="fact"><span>Duración</span><b>${p.duration} min</b></div>
          <div class="fact"><span>Participantes</span><b>${esc(p.players)}</b></div>
          <div class="fact"><span>Espacio</span><b>${esc(p.space)}</b></div>
          <div class="fact"><span>Material</span><b>${esc(p.material)}</b></div>
        </div>
        ${sec('Objetivo', p.objectives)}
        ${sec('Organización', p.organization)}
        ${sec('Desarrollo', p.development)}
        ${sec('Reglas', p.rules)}
        ${sec('Puntos de corrección', p.coachingPoints)}
        ${sec('Para simplificar', p.easier)}
        ${sec('Para aumentar la dificultad', p.harder)}`,
    });
  }

  const docs = new Map<string, BoardDoc>();
  const getDoc = (it: Item) => {
    if (!docs.has(it.key)) docs.set(it.key, it.make());
    return docs.get(it.key)!;
  };

  // ------------------------------------------------------------------ estado
  let tab: 'ex' | 'tac' = 'tac';
  let cat = 'Todas';
  let query = '';
  let current = items.find((i) => i.key === 'salida-433') ?? items[0];
  let editing = false;

  const view = new BoardView($('board'), getDoc(current), {
    editable: false,
    onCommit: (d) => docs.set(current.key, d),
    onEditRequest: () => requestAnimationFrame(() => ($('insp-label') as HTMLInputElement | null)?.focus()),
  });

  // ------------------------------------------------------------------ biblioteca
  const allCats = ['Todas', ...new Set(items.filter((i) => i.kind === 'ex').flatMap((i) => i.cats))];
  $('n-ex').textContent = String(items.filter((i) => i.kind === 'ex').length);
  $('n-tac').textContent = String(items.filter((i) => i.kind === 'tac').length);

  function renderLib() {
    $('tab-ex').classList.toggle('on', tab === 'ex');
    $('tab-tac').classList.toggle('on', tab === 'tac');
    $('tab-ex').setAttribute('aria-selected', String(tab === 'ex'));
    $('tab-tac').setAttribute('aria-selected', String(tab === 'tac'));
    $('cats').hidden = tab !== 'ex';
    $('cats').innerHTML = allCats.map((c) => `<button data-cat="${esc(c)}" class="${c === cat ? 'on' : ''}">${esc(c)}</button>`).join('');
    const q = query.trim().toLowerCase();
    const list = items.filter((i) => i.kind === tab && (tab === 'tac' || cat === 'Todas' || i.cats.includes(cat)) && (!q || i.search.includes(q)));
    $('list').innerHTML = list.length
      ? list
          .map(
            (i) => `<li><button class="item${i.key === current.key ? ' on' : ''}" data-key="${esc(i.key)}" aria-current="${i.key === current.key}">
              <span class="th">${i.thumb}</span>
              <span><strong>${esc(i.name)}</strong><small>${esc(i.cats.join(' · '))}</small></span>
            </button></li>`,
          )
          .join('')
      : '<li class="empty">No hay resultados con ese filtro.</li>';
  }

  function selectItem(it: Item, autoplay = true) {
    current = it;
    view.setDoc(getDoc(it));
    renderAll();
    if (autoplay && view.doc.frames.length > 1) setTimeout(() => view.play(), 350);
  }

  // ------------------------------------------------------------------ cabecera de la pizarra y ficha
  function renderHead() {
    const d = view.doc;
    $('cur-title').textContent = current.name;
    const anim = d.frames.length > 1 ? `Animación · ${d.frames.length} momentos` : 'Diagrama estático';
    $('cur-meta').innerHTML = [...current.cats, anim].map((t) => `<span class="tag">${esc(t)}</span>`).join('');
    $('info').innerHTML = current.info();
  }

  // ------------------------------------------------------------------ reproductor
  const speeds = [0.5, 1, 2];
  function renderPlayer() {
    const d = view.doc;
    const anim = d.frames.length > 1;
    $('play').innerHTML = icon(view.playing ? 'pause' : 'play', 26);
    $('play').setAttribute('aria-label', view.playing ? 'Pausar' : 'Reproducir');
    for (const id of ['play', 'prev', 'next', 'restart']) ($(id) as HTMLButtonElement).disabled = !anim && !editing;
    ($('prev') as HTMLButtonElement).disabled = view.frameIndex === 0;
    ($('next') as HTMLButtonElement).disabled = view.frameIndex >= d.frames.length - 1;
    ($('play') as HTMLButtonElement).disabled = !anim;
    $('speed').innerHTML = speeds.map((s) => `<button data-speed="${s}" class="${s === view.speed ? 'on' : ''}" role="radio" aria-checked="${s === view.speed}">${s}×</button>`).join('');
    const frames = d.frames
      .map((_, i) => `<button class="frame${i === view.frameIndex ? ' on' : ''}" data-frame="${i}" aria-label="Momento ${i + 1}">${i + 1}</button>`)
      .join('');
    const editBtns = editing
      ? `<button class="frame" id="add-frame" title="Añadir un momento tras el actual">+ Momento</button>${d.frames.length > 1 ? '<button class="frame" id="del-frame" title="Eliminar el momento actual">− Momento</button>' : ''}`
      : '';
    $('frames').innerHTML = `<span class="lbl">Momentos</span>${frames}${editBtns}`;
    $('orient').textContent = d.pitch.orientation === 'vertical' ? 'Horizontal' : 'Vertical';
    ($('theme') as HTMLSelectElement).value = d.pitch.theme;
    $('trails').classList.toggle('on', view.trails);
    $('trails').setAttribute('aria-pressed', String(view.trails));
    updateProgress();
  }

  function updateProgress() {
    const total = view.duration;
    $('prog').style.width = total ? `${Math.min(100, (view.time / total) * 100)}%` : '0%';
  }
  const progLoop = () => {
    if (view.playing) updateProgress();
    requestAnimationFrame(progLoop);
  };
  requestAnimationFrame(progLoop);

  // ------------------------------------------------------------------ herramientas de edición
  const TOOLS: { t: Tool; label: string; icon: string }[] = [
    { t: 'select', label: 'Mover', icon: 'pointer' },
    { t: 'pan', label: 'Desplazar', icon: 'hand' },
    { t: 'player:A', label: 'Equipo A', icon: 'user' },
    { t: 'player:B', label: 'Equipo B', icon: 'users' },
    { t: 'gk:A', label: 'Portero', icon: 'hoop' },
    { t: 'ball', label: 'Balón', icon: 'ball' },
    { t: 'eq:cone', label: 'Cono', icon: 'cone' },
    { t: 'eq:pole', label: 'Pica', icon: 'pole' },
    { t: 'eq:minigoal', label: 'Mini­portería', icon: 'minigoal' },
    { t: 'line:pass', label: 'Pase', icon: 'arrow' },
    { t: 'line:dribble', label: 'Conducción', icon: 'arrow' },
    { t: 'line:run', label: 'Desplaz.', icon: 'arrow' },
    { t: 'line:unmark', label: 'Desmarque', icon: 'arrow' },
    { t: 'zone:rect', label: 'Zona', icon: 'zone' },
    { t: 'draw', label: 'Mano alzada', icon: 'pencil' },
    { t: 'text', label: 'Texto', icon: 'text' },
    { t: 'erase', label: 'Borrar', icon: 'eraser' },
  ];

  function renderToolbar() {
    $('toolbar').hidden = !editing;
    if (!editing) {
      document.getElementById('inspector')?.remove();
      return;
    }
    const b = (id: string, label: string, ic: string, on = false, disabled = false, title = label) =>
      `<button class="tool${on ? ' on' : ''}" id="${id}" title="${esc(title)}" ${disabled ? 'disabled' : ''} aria-pressed="${on}">${icon(ic)}<span>${label}</span></button>`;
    const tools = TOOLS.map((x, i) => b('tool-' + i, x.label, x.icon, view.tool === x.t)).join('');
    const sw = PALETTE.map((c) => `<button class="sw${view.style.color === c ? ' on' : ''}" data-color="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('');
    $('toolbar').innerHTML =
      tools +
      '<span class="sep"></span>' +
      b('undo', 'Deshacer', 'undo', false, !view.canUndo) +
      b('redo', 'Rehacer', 'redo', false, !view.canRedo) +
      b('dup', 'Duplicar', 'copy', false, !view.selection.length) +
      b('del', 'Eliminar', 'trash', false, !view.selection.length) +
      '<span class="sep"></span>' +
      `<div class="swatches" role="group" aria-label="Color de trazo y zonas">${sw}</div>`;
    renderInspector();
  }

  function renderInspector() {
    let el = document.getElementById('inspector');
    if (!editing || view.selection.length !== 1) {
      el?.remove();
      return;
    }
    const o = view.selected[0] as BoardObject;
    const key = `${o.id}|${o.locked}|${o.type === 'player' ? (o as PlayerObj).team : ''}|${o.type === 'line' ? (o as LineObj).kind : ''}`;
    if (el && el.dataset.key === key) return;
    if (!el) {
      el = document.createElement('div');
      el.id = 'inspector';
      el.className = 'inspector';
      $('toolbar').after(el);
    }
    let html = '';
    if (o.type === 'player') {
      const p = o as PlayerObj;
      html = `<label>Dorsal <input id="insp-label" value="${esc(p.label)}" maxlength="3" size="3"></label>
        <label>Nombre <input id="insp-caption" value="${esc(p.caption ?? '')}" placeholder="opcional"></label>
        <label>Equipo <select id="insp-team"><option value="A"${p.team === 'A' ? ' selected' : ''}>A</option><option value="B"${p.team === 'B' ? ' selected' : ''}>B</option><option value="C"${p.team === 'C' ? ' selected' : ''}>Comodín</option></select></label>`;
    } else if (o.type === 'text') {
      html = `<label>Texto <input id="insp-label" value="${esc((o as TextObj).text)}"></label>`;
    } else if (o.type === 'line') {
      const l = o as LineObj;
      html = `<label>Tipo <select id="insp-kind">${Object.entries(LINE_KIND_LABELS)
        .map(([k, v]) => `<option value="${k}"${k === l.kind ? ' selected' : ''}>${esc(v)}</option>`)
        .join('')}</select></label><span>Arrastra el cuadrado central para curvar la línea.</span>`;
    } else {
      html = `<span>${o.type === 'zone' ? 'Arrastra las esquinas para cambiar el tamaño.' : 'Arrastra para mover.'}</span>`;
    }
    el.dataset.key = key;
    el.innerHTML = html + `<button class="btn ghost" id="insp-lock">${o.locked ? 'Desbloquear' : 'Bloquear'}</button>`;
  }

  // ------------------------------------------------------------------ render general
  /** En pantallas estrechas el alto del lienzo sigue la proporción del campo para no dejar hueco vacío. */
  function fitBoardHeight() {
    const el = $('board');
    if (window.innerWidth >= 760) {
      el.style.height = '';
      return;
    }
    const sz = orientedSize(viewRect(view.doc.pitch), view.doc.pitch.orientation);
    const h = el.clientWidth * (sz.h / sz.w) * 1.06 + 20;
    el.style.height = `${Math.round(Math.max(240, Math.min(h, window.innerHeight * 0.8)))}px`;
  }
  window.addEventListener('resize', fitBoardHeight);

  function renderAll() {
    fitBoardHeight();
    renderLib();
    renderHead();
    renderPlayer();
    renderToolbar();
  }

  view.subscribe(() => {
    renderPlayer();
    renderToolbar();
  });

  // ------------------------------------------------------------------ eventos
  for (const [id, ic] of [['restart', 'restart'], ['prev', 'stepback'], ['next', 'stepfwd'], ['zout', 'zoomout'], ['zfit', 'fit'], ['zin', 'zoomin']] as const) {
    $(id).innerHTML = icon(ic, 20);
  }
  $('play').addEventListener('click', () => view.toggle());
  $('restart').addEventListener('click', () => view.restart());
  $('prev').addEventListener('click', () => view.step(-1));
  $('next').addEventListener('click', () => view.step(1));
  $('zin').addEventListener('click', () => view.zoomBy(1.25));
  $('zout').addEventListener('click', () => view.zoomBy(0.8));
  $('zfit').addEventListener('click', () => view.fit());
  $('trails').addEventListener('click', () => {
    view.trails = !view.trails;
    view.invalidate();
    renderPlayer();
  });
  $('orient').addEventListener('click', () => {
    view.mutate((d) => ({ ...d, pitch: { ...d.pitch, orientation: d.pitch.orientation === 'vertical' ? 'horizontal' : 'vertical' } }));
    fitBoardHeight();
    view.fit();
  });
  $('theme').addEventListener('change', (e) => {
    const theme = (e.target as HTMLSelectElement).value as BoardDoc['pitch']['theme'];
    view.mutate((d) => ({ ...d, pitch: { ...d.pitch, theme } }));
  });
  $('speed').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b?.dataset.speed) view.setSpeed(Number(b.dataset.speed));
  });
  $('frames').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.id === 'add-frame') view.addFrame();
    else if (b.id === 'del-frame') view.deleteFrame();
    else if (b.dataset.frame) view.setFrame(Number(b.dataset.frame));
  });
  $('reset').addEventListener('click', () => {
    docs.delete(current.key);
    view.setDoc(getDoc(current));
    renderAll();
  });

  const setMode = (edit: boolean) => {
    editing = edit;
    $('mode-view').classList.toggle('on', !edit);
    $('mode-edit').classList.toggle('on', edit);
    $('mode-view').setAttribute('aria-checked', String(!edit));
    $('mode-edit').setAttribute('aria-checked', String(edit));
    view.pause();
    view.setEditable(edit);
    renderAll();
  };
  $('mode-view').addEventListener('click', () => setMode(false));
  $('mode-edit').addEventListener('click', () => setMode(true));

  $('tab-ex').addEventListener('click', () => {
    tab = 'ex';
    renderLib();
  });
  $('tab-tac').addEventListener('click', () => {
    tab = 'tac';
    renderLib();
  });
  $('q').addEventListener('input', (e) => {
    query = (e.target as HTMLInputElement).value;
    renderLib();
  });
  $('cats').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b?.dataset.cat) {
      cat = b.dataset.cat;
      renderLib();
    }
  });
  $('list').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    const it = items.find((i) => i.key === b?.dataset.key);
    if (it) {
      selectItem(it);
      if (window.innerWidth < 1180) $('board').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });

  $('toolbar').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.dataset.color) {
      view.setStyle({ color: b.dataset.color });
      const c = b.dataset.color;
      view.updateSelected((o) => (o.type === 'line' || o.type === 'freehand' || o.type === 'text' ? { ...o, color: c } : o.type === 'zone' ? { ...o, fill: c, stroke: c } : o));
      renderToolbar();
      return;
    }
    if (b.id.startsWith('tool-')) view.setTool(TOOLS[Number(b.id.slice(5))].t);
    else if (b.id === 'undo') view.undo();
    else if (b.id === 'redo') view.redo();
    else if (b.id === 'dup') view.duplicateSelection();
    else if (b.id === 'del') view.deleteSelection();
  });

  document.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    const o = view.selected[0];
    if (!o) return;
    if (t.id === 'insp-team' && o.type === 'player') view.update<PlayerObj>(o.id, { team: t.value as PlayerObj['team'] });
    if (t.id === 'insp-kind' && o.type === 'line') view.update<LineObj>(o.id, { kind: t.value as LineObj['kind'] });
  });
  document.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    const o = view.selected[0];
    if (!o) return;
    if (t.id === 'insp-label') {
      if (o.type === 'player') view.update<PlayerObj>(o.id, { label: t.value });
      if (o.type === 'text') view.update<TextObj>(o.id, { text: t.value || ' ' });
    }
    if (t.id === 'insp-caption' && o.type === 'player') view.update<PlayerObj>(o.id, { caption: t.value || undefined });
  });
  document.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).id === 'insp-lock') {
      const o = view.selected[0];
      if (o) view.update(o.id, { locked: !o.locked });
    }
  });

  document.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.target instanceof HTMLButtonElement && e.key === ' ') return;
    if (view.handleKey(e)) e.preventDefault();
  });

  renderAll();
  setTimeout(() => view.play(), 600);
}
