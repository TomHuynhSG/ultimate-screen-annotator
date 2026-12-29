// The Display page: both toolbars as they look, to rearrange by dragging.
import { WINDOWS_ONLY, actionLabel } from '../shared/actions.js';
import { ICONS } from '../shared/icons.js';
import { BARS, cleanLayout, hide, place, shown } from '../shared/layout.js';
import { itemButton, refresh, sizes } from '../shared/toolbox.js';

const label = (id) => (id === 'sizes' ? 'Line thickness' : actionLabel(id));

export function createDisplay({ isMac, update }) {
  let state = null;
  let drag = null; // { el, id, kind, bar, x, y, ghost }
  const card = (bar) => document.querySelector(`.bar-card[data-bar="${bar}"]`);
  const layoutOf = (bar) => state.settings.layout[bar];
  const kindOf = (bar, id) => BARS[bar].find((s) => s.items.includes(id)).kind;
  const save = (bar, layout) => update({ layout: { [bar]: layout } });

  const item = (id) => `<div class="item${id === 'sizes' ? ' whole' : ''}" data-id="${id}" tabindex="0" role="button">${id === 'sizes' ? sizes() : itemButton(id)}<b aria-hidden="true"></b></div>`;

  function render(next) {
    state = next;
    if (drag) return;
    for (const bar of Object.keys(BARS)) {
      const root = card(bar), layout = layoutOf(bar);
      const key = JSON.stringify([layout, state.settings.palette, state.settings.steps]);
      if (root.dataset.key === key) continue;
      root.dataset.key = key;
      const focused = root.contains(document.activeElement) ? document.activeElement.dataset.id : null;
      const usable = (id) => !isMac || !WINDOWS_ONLY.has(id);
      root.querySelector('.toolbox').innerHTML = (bar === 'toolbar' ? `<div class="fixed">${ICONS.pen}<span>Draw</span></div><div class="rule"></div>` : '')
        + BARS[bar].map(({ name, kind }, i) => `${i && kind !== 'size' ? '<div class="rule"></div>' : ''}<div class="group ${kind}" data-section="${name}" data-kind="${kind}">${shown(layout, name).filter(usable).map(item).join('')}</div>`).join('');
      const hidden = layout.hidden.filter(usable);
      root.querySelector('.tray').innerHTML = hidden.map(item).join('');
      root.querySelector('.none-hidden').hidden = hidden.length > 0;
      refresh(root, { ...state, size: 1, colorIndex: 0 }, { isMac, tool: null, scopes: [], tip: () => {} });
      for (const el of root.querySelectorAll('.item')) {
        const inTray = Boolean(el.closest('.tray'));
        for (const b of el.querySelectorAll('button')) b.tabIndex = -1;
        el.title = `${label(el.dataset.id)}: ${inTray ? 'click to show it again' : 'drag to move, click to hide'}`;
        el.setAttribute('aria-label', el.title);
      }
      if (focused) root.querySelector(`[data-id="${focused}"]`)?.focus();
    }
  }

  function toggle(bar, id) { save(bar, hide(layoutOf(bar), id, !layoutOf(bar).hidden.includes(id))); }

  // ---------------------------------------------------------- dragging

  /** Show where the button would land by moving it there already. */
  function preview(x, y) {
    const { el, kind, bar } = drag;
    const under = document.elementFromPoint(x, y);
    if (!under || !card(bar).contains(under)) return;
    if (under.closest('.tray-box')) { card(bar).querySelector('.tray').append(el); return; }
    const group = under.closest('.group[data-section]');
    if (!group || group.dataset.kind !== kind) return;
    const other = under.closest('.item');
    if (other === el) return;
    if (!other) { if (el.parentElement !== group) group.append(el); return; }
    const r = other.getBoundingClientRect();
    if (x > r.left + r.width / 2) other.after(el); else other.before(el);
  }

  function finish(keep) {
    if (!drag) return;
    const { el, id, bar, ghost } = drag;
    drag = null;
    ghost?.remove();
    el.classList.remove('moving');
    document.body.classList.remove('dragging');
    delete card(bar).dataset.key; // draw it afresh, whatever happened
    if (!ghost) { if (keep) toggle(bar, id); else render(state); return; }
    if (!keep) { render(state); return; }
    const section = el.closest('.group')?.dataset.section;
    save(bar, section ? place(layoutOf(bar), id, section, el.nextElementSibling?.dataset.id) : hide(layoutOf(bar), id));
  }

  for (const bar of Object.keys(BARS)) {
    const root = card(bar);
    root.addEventListener('pointerdown', (e) => {
      const el = e.target.closest('.item');
      if (!el || e.button !== 0) return;
      e.preventDefault();
      el.focus();
      drag = { el, id: el.dataset.id, kind: kindOf(bar, el.dataset.id), bar, x: e.clientX, y: e.clientY, ghost: null };
      root.setPointerCapture(e.pointerId);
    });
    root.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
        const r = drag.el.getBoundingClientRect();
        drag.ghost = document.createElement('div');
        drag.ghost.className = 'toolbox ghost';
        drag.ghost.append(drag.el.cloneNode(true));
        drag.ghost.style.width = `${r.width}px`;
        drag.grip = { x: drag.x - r.left, y: drag.y - r.top };
        document.body.append(drag.ghost);
        document.body.classList.add('dragging');
        drag.el.classList.add('moving');
      }
      drag.ghost.style.transform = `translate(${e.clientX - drag.grip.x}px, ${e.clientY - drag.grip.y}px)`;
      preview(e.clientX, e.clientY);
    });
    root.addEventListener('pointerup', () => finish(true));
    root.addEventListener('pointercancel', () => finish(false));
    root.addEventListener('keydown', (e) => {
      const id = e.target.dataset.id;
      if (!id) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(bar, id); return; }
      const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
      const section = e.target.closest('.group')?.dataset.section;
      if (!step || !section) return;
      e.preventDefault();
      const ids = shown(layoutOf(bar), section), at = ids.indexOf(id);
      if (at + step < 0 || at + step >= ids.length) return;
      save(bar, place(layoutOf(bar), id, section, step < 0 ? ids[at - 1] : ids[at + 2]));
    });
    root.querySelector('.reset-bar').addEventListener('click', () => save(bar, cleanLayout(bar, null)));
  }
  window.addEventListener('keydown', (e) => { if (drag && e.key === 'Escape') { e.preventDefault(); finish(false); } });

  return { render };
}
