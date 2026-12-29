// The selected drawing: moving it, its handles, and the bar above it to change how it looks.
// The bar is also there while typing. In the screenshot editor, editor/images.js does the
// selecting for the move tool, and hands over the drawing with attach().
import { FILLABLE, bounds, grabbed, reshape, snapshot } from './scene.js';
import { gripsOf, pull } from './grips.js';
import { lookPreview, brightness } from './draw.js';
import { SIZES, strokeWidth } from '../shared/config.js';
import { ICONS } from '../shared/icons.js';
import { LOOKS } from '../shared/looks.js';
import { FILLS, shapeOf, turned } from '../shared/shapes.js';
import { ALIGNS, FONTS, FONT_SIZES, fontOf, nextSize } from '../shared/text.js';
import { thicknesses } from '../shared/toolbox.js';

const EDGE = 6;  // CSS pixels kept free at the sides of the window
const AWAY = 16; // between the drawing and its bar
const NO_LOOK = new Set(['blur', 'censor', 'image']);
const DASHABLE = new Set(['pen', 'line', 'rectangle', 'ellipse', 'triangle', 'shape']);
const NO_COLOR = new Set(['blur', 'censor', 'image', 'emoji']);
const USUAL = { fill: 'none', dash: false }; // what a drawing has until it is chosen
const COPY_STEP = 18; // CSS pixels between a drawing and its duplicate
const NO_THICKNESS = new Set([...NO_LOOK, 'text', 'emoji', 'band']);

/**
 * live:       the upper canvas
 * text:       from textbox.js
 * view():     { scale, origin, width, height } of the canvases
 * scene():    the page being drawn on
 * tool():     the tool in use, or null while not drawing
 * moves:      the move tool selects here too, not only the text tool
 * pointOf(e): where an event is on the page
 * palette():  the colours to choose from
 * owner:      { select(o), remove() } of what is selected there, for what is attached
 * redraw():   show a drawing that is being changed
 * moving(still): the same, for the owner of the page; false when it was given up
 * changed():  a change is finished
 * remember(setting, patch): how the next one should look; `setting` is 'text' or 'shapes'
 */
export function createSelection({ live, text, view, scene, tool, moves, palette, owner, pointOf, redraw, moving, changed, remember }) {
  let chosen = null;
  let attached = false; // selected by someone else
  let fresh = false;    // selected because it was just placed: it can still fade
  let drag = null;      // { o, grip, from, before, moved }
  let menu = null;      // the open list on the bar: 'font' or 'size'
  let shown = '';       // what the bar looks like now

  const box = document.createElement('div'), bar = document.createElement('div');
  box.className = 'select-box';
  bar.className = 'style-bar';
  bar.setAttribute('role', 'toolbar');
  box.hidden = bar.hidden = true;
  live.parentElement.append(box, bar);

  const target = () => text.draft ?? chosen;
  const owns = () => tool() === 'text' || (moves && tool() === 'move');

  function thingAt(p) {
    const own = attached ? null : chosen;
    const all = scene().objects;
    return grabbed(tool() === 'text' ? all.filter((o) => o.type === 'text') : all, p, view().scale, own);
  }

  /** Is this on the drawing selected here? */
  const over = (p) => Boolean(chosen && !attached && grabbed([chosen], p, view().scale, chosen));

  // ------------------------------------------------- moving and resizing

  function begin(o, grip, p) {
    fresh = false;
    drag = { o, grip, from: p, before: snapshot(o), moved: false };
    menu = null;
  }

  /** Press on the page. True if there is a drawing to take hold of. */
  function press(p) {
    if (!owns()) { // only what was just placed can be moved
      if (!chosen || attached) return false;
      if (!over(p)) { letGo(); return false; }
      begin(chosen, null, p);
      return true;
    }
    chosen = thingAt(p);
    attached = false;
    redraw();
    if (chosen) begin(chosen, null, p);
    return Boolean(chosen);
  }

  function dragTo(p, even) {
    const { o, grip, from, before } = drag, { scale } = view();
    const dx = p.x - from.x, dy = p.y - from.y;
    if (!drag.moved && Math.hypot(dx, dy) < 3 * scale) return;
    drag.moved = true;
    if (grip) pull(o, before, grip, dx, dy, { even, smallest: 8 * scale }); else reshape(o, before, 1, dx, dy);
    if (grip && o.type === 'text') text.measure(o);
    show(o);
  }

  function show(o, still = true) {
    if (o === text.draft) text.place();
    redraw();
    moving(still);
  }

  function finish(keep = true) {
    if (!drag) return false;
    const { o, before, moved } = drag;
    drag = null;
    if (moved && !keep) { Object.assign(o, before); show(o, false); }
    else if (moved && o === text.draft) show(o, false);
    else if (moved && scene().objects.includes(o)) { scene().change([o], [before]); changed(); }
    redraw();
    return true;
  }

  box.addEventListener('pointerdown', (e) => {
    e.preventDefault(); // stay in the text
    const { grip } = e.target.dataset, o = target();
    if (!grip || !o || e.button !== 0) return;
    e.target.setPointerCapture(e.pointerId);
    begin(o, grip, pointOf(e));
  });
  box.addEventListener('mousedown', (e) => e.preventDefault());
  box.addEventListener('pointermove', (e) => { if (drag) dragTo(pointOf(e), e.shiftKey); });
  box.addEventListener('pointerup', () => finish());
  box.addEventListener('pointercancel', () => finish());
  box.addEventListener('dblclick', () => { if (target()?.type === 'text') restyle({ wrap: 0 }); });

  // ------------------------------------------------------- how it looks

  function restyle(patch) {
    const o = target();
    if (!o || Object.entries(patch).every(([key, value]) => o[key] === value)) return;
    fresh = false;
    for (const key of Object.keys(patch)) if (key in USUAL) o[key] ??= USUAL[key]; // for undo
    const before = snapshot(o);
    Object.assign(o, patch);
    if (o.type === 'text') text.measure(o);
    if (o === text.draft) { show(o, false); return; }
    scene().change([o], [before]);
    changed();
  }

  /** The same for the next text. `size` is in CSS pixels. */
  function restyleText({ size, ...patch }) {
    restyle(size ? { size: size * (target().k ?? 1) } : patch);
    remember('text', size ? { size } : patch);
  }
  const sizeOf = (o) => Math.round(o.size / (o.k ?? 1));
  const toggle = (what) => { if (target()?.type === 'text') restyleText({ [what]: !target()[what] }); };

  const widthOf = (o, i) => strokeWidth(o.type, i) * (o.k ?? 1);
  /** Which of the thicknesses comes closest. */
  const thickness = (o) => SIZES.map((_, i) => Math.abs(widthOf(o, i) - o.width)).reduce((best, d, i, all) => (d < all[best] ? i : best), 0);

  /** A colour, 'thinner' or 'thicker' was chosen elsewhere. True if it was for the selected drawing. */
  function pick(id, color) {
    const o = target();
    if (!o || NO_LOOK.has(o.type)) return false;
    if (color) { restyle({ color }); return true; }
    const way = id === 'thicker' ? 1 : -1;
    if (o.type === 'text') restyleText({ size: nextSize(sizeOf(o), way) });
    else if (!NO_THICKNESS.has(o.type)) restyle({ width: widthOf(o, Math.min(SIZES.length - 1, Math.max(0, thickness(o) + way))) });
    return true;
  }

  const button = (act, value, label, html, on = null, name = '') =>
    `<button tabindex="-1" data-${act}="${value}" title="${label}" aria-label="${label}"${on === null ? '' : ` aria-pressed="${on}"`} class="${name}${on ? ' on' : ''}">${html}</button>`;
  const RULE = '<span class="rule"></span>';

  const list = (what, items) => `<div class="menu ${what}" role="group">${items.join('')}</div>`;
  const colors = (o) => `<div class="pop">${button('menu', 'color', 'Colour', `<i class="swatch" style="background: ${o.color}"></i>`)}${
    menu === 'color' ? list('colors', palette().map((c, i) => button('color', c, `Colour ${i + 1}`, `<i class="swatch" style="background: ${c}"></i>`, c === o.color))) : ''}</div>`;

  function textButtons(o) {
    const size = sizeOf(o), font = fontOf(o.font), key = (k) => ` (${window.annotator?.isMac ? '⌘' : 'Ctrl+'}${k})`;
    return `<div class="pop">${button('menu', 'font', 'Font', `<span>${font.label}</span><b>▾</b>`, null, 'wide')}${
      menu === 'font' ? list('fonts', FONTS.map((f) => button('font', f.id, f.label, `<span style='font-family: ${f.family}'>${f.label}</span>`, f === font))) : ''}</div>`
      + RULE + button('step', -1, 'Smaller', ICONS.minus)
      + `<div class="pop">${button('menu', 'size', 'Font size', size, null, 'number')}${
        menu === 'size' ? list('sizes', FONT_SIZES.map((s) => button('size', s, `${s}`, s, s === size))) : ''}</div>`
      + button('step', 1, 'Bigger', ICONS.plus) + RULE
      + button('toggle', 'bold', `Bold${key('B')}`, '<b>B</b>', Boolean(o.bold))
      + button('toggle', 'italic', `Italic${key('I')}`, '<i>I</i>', Boolean(o.italic))
      + button('toggle', 'underline', `Underline${key('U')}`, '<u>U</u>', Boolean(o.underline))
      + button('toggle', 'strike', 'Strikethrough', '<s>S</s>', Boolean(o.strike)) + RULE
      + ALIGNS.map((a) => button('align', a, { left: 'Align left', center: 'Centre', right: 'Align right' }[a], ICONS[`align-${a}`], a === o.align)).join('') + RULE + colors(o);
  }

  /** Only what makes sense for this kind of drawing. */
  function fill(o) {
    const html = [
      ...(o.type === 'text' ? [textButtons(o)] : [
        NO_COLOR.has(o.type) ? '' : colors(o),
        (NO_THICKNESS.has(o.type) ? '' : thicknesses(thickness(o))) + (DASHABLE.has(o.type) ? button('dash', '', 'Dashed', ICONS.dash, Boolean(o.dash)) : ''),
        LOOKS[o.type]
        ? LOOKS[o.type].styles.map((s) => button('look', s.id, s.label, '', s.id === (o.style ?? LOOKS[o.type].styles[0].id), 'look')).join('') : '',
        o.type === 'step' ? button('letters', '', 'Numbers', '1 2 3', !o.letters, 'word') + button('letters', '1', 'Letters', 'A B C', Boolean(o.letters), 'word') : '',
        FILLABLE.has(o.type) || (o.type === 'shape' && shapeOf(o.shape).body) ? FILLS.map((f) => button('fill', f.id, f.label, ICONS[`fill-${f.id}`], f.id === (o.fill ?? 'none'))).join('') : '',
        o.type === 'shape' ? button('turn', '', 'Turn', ICONS.turn) : '',
      ]),
      o === text.draft ? '' : button('duplicate', '', 'Duplicate', ICONS.duplicate) + button('remove', '', 'Delete', ICONS.clear, null, 'danger'),
    ].filter(Boolean).join(RULE);
    const key = `${o.type}${o.color}${html}`;
    if (key === shown) return Boolean(html);
    shown = key;
    bar.innerHTML = html;
    bar.setAttribute('aria-label', o.type === 'text' ? 'Text style' : 'Style of this drawing');
    bar.classList.toggle('light', o.type === 'arrow' && brightness(o.color) < 50); // or a black arrow would not show
    for (const el of bar.querySelectorAll('[data-look]')) {
      el.append(lookPreview(o.type, { style: el.dataset.look, letters: Boolean(o.letters) }, o.color, 24));
    }
    return Boolean(html);
  }

  for (const type of ['pointerdown', 'mousedown']) bar.addEventListener(type, (e) => e.preventDefault()); // keep the keyboard in the text
  bar.addEventListener('click', (e) => {
    const el = e.target.closest('button'), o = target();
    if (!el || !o) return;
    const d = el.dataset, was = menu;
    menu = null;
    if (d.menu) menu = was === d.menu ? null : d.menu;
    else if (d.font) restyleText({ font: d.font });
    else if (d.size) restyleText({ size: Number(d.size) });
    else if (d.step) restyleText({ size: nextSize(sizeOf(o), Number(d.step)) });
    else if (d.toggle) toggle(d.toggle);
    else if (d.align) restyleText({ align: d.align });
    else if (d.thickness) restyle({ width: widthOf(o, Number(d.thickness)) });
    else if (d.look) restyle({ style: d.look });
    else if (d.color) restyle({ color: d.color });
    else if (d.dash !== undefined) restyle({ dash: !o.dash });
    else if (d.duplicate !== undefined) duplicate(o);
    else if (d.remove !== undefined) { if (attached) owner.remove(); else remove(); }
    else if (d.fill) { restyle({ fill: d.fill }); if (o.type === 'shape') remember('shapes', { fill: d.fill }); }
    else if (d.turn !== undefined) restyle(turned(o));
    else if (d.letters !== undefined) restyle({ letters: Boolean(d.letters) });
    refresh();
  });

  function duplicate(o) {
    const step = COPY_STEP * view().scale, copy = { ...o, ...snapshot(o) };
    reshape(copy, snapshot(o), 1, step, step);
    if (o.type === 'step') copy.number = scene().nextStepNumber();
    scene().add(copy, performance.now(), o.fade);
    if (attached) owner.select(copy); else { chosen = copy; fresh = false; }
    changed();
  }

  function remove() {
    if (!chosen || attached || drag) return false;
    const gone = chosen;
    chosen = null;
    scene().beginErase();
    scene().erase([gone]);
    changed();
    return true;
  }

  // ------------------------------------------------------------ showing it

  /** Bring the handles and the bar up to date; called whenever the page is drawn. */
  function refresh() {
    if (chosen && !scene().objects.includes(chosen)) chosen = null;
    const o = target();
    box.hidden = !o;
    if (!o) { bar.hidden = true; menu = null; return; }
    const { scale, origin, width, height } = view();
    const on = (p) => ({ x: (p.x - origin.x) / scale, y: (p.y - origin.y) / scale });
    let r;
    if (o === text.draft) r = text.box();
    else {
      const b = bounds(o), from = on({ x: b.left, y: b.top }), to = on({ x: b.right, y: b.bottom });
      r = { left: from.x, top: from.y, width: to.x - from.x, height: to.y - from.y };
    }
    box.classList.toggle('bare', attached || o === text.draft); // there is an outline already
    Object.assign(box.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    const grips = gripsOf(o);
    const ids = `${o.type}:${grips.map((g) => g.id)}`;
    if (box.dataset.grips !== ids) {
      box.dataset.grips = ids;
      const title = o.type === 'text' ? 'Drag to change the width. Double-click to fit the text' : '';
      box.innerHTML = grips.map((g) => `<i data-grip="${g.id}" title="${title}"${o.type === 'text' ? ' class="across"' : ''}></i>`).join('');
    }
    grips.forEach((g, i) => { // the ends of a line are where they are; corners come from CSS
      if (g.id.length > 1) return;
      const p = on(g);
      Object.assign(box.children[i].style, { left: `${p.x - r.left}px`, top: `${p.y - r.top}px` });
    });

    bar.hidden = Boolean(drag?.moved) || !fill(o);
    if (bar.hidden) return;
    const w = bar.offsetWidth, h = bar.offsetHeight;
    const above = r.top - h - AWAY, below = r.top + r.height + AWAY;
    const top = above >= EDGE ? above : Math.max(EDGE, Math.min(below, height - h - EDGE));
    const left = Math.max(EDGE, Math.min(r.left + r.width / 2 - w / 2, width - w - EDGE));
    Object.assign(bar.style, { left: `${Math.round(left)}px`, top: `${Math.round(top)}px` });
    const list = bar.querySelector('.menu');
    if (!list) return;
    const under = height - top - h - EDGE * 2, over = top - EDGE * 2;
    list.classList.toggle('up', under < 260 && over > under);
    list.style.maxHeight = `${Math.max(under < 260 && over > under ? over : under, 60)}px`;
  }

  function letGo() {
    if (!chosen && !menu) return;
    chosen = null;
    attached = false;
    menu = null;
    redraw();
  }

  return {
    press, dragTo, finish, refresh, letGo, pick, toggle, thingAt, owns, over, remove,
    get dragging() { return Boolean(drag); },
    /** The drawing selected here, or null. */
    get own() { return attached ? null : chosen; },
    /** The drawing that must not fade now, or null. */
    get kept() { return fresh ? null : chosen; },
    /** Select a drawing that was just placed. */
    select(o) { chosen = o; attached = false; fresh = true; menu = null; redraw(); },
    /** Show handles and a bar for a drawing that someone else has selected; null when it no longer is. */
    attach(o) {
      if (o ? o === chosen && attached : !attached) return;
      chosen = o;
      attached = Boolean(o);
      fresh = false;
      menu = null;
      redraw();
    },
    /** Esc: give up a drag, close a list, or let go. True if there was any. */
    cancel() {
      if (finish(false)) return true;
      if (menu) { menu = null; redraw(); return true; }
      if (!chosen || attached) return false;
      letGo();
      return true;
    },
  };
}
