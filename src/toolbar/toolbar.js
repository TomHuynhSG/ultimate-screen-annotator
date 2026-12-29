import { ICONS } from '../shared/icons.js';
import { TOOLS, actionLabel } from '../shared/actions.js';
import { LIMITS } from '../shared/config.js';
import { comboLabels } from '../shared/keys.js';
import { RULE, button, group, refresh, sizes, swatches, three } from '../shared/toolbox.js';

const api = window.annotator;
const bar = document.getElementById('bar');
const frame = document.getElementById('frame');
const corner = document.getElementById('corner');
let layout = null; // rebuilt only when it changes
const tips = new Map(); // action -> { label, keys }

function build(full) {
  const parts = ['<div class="grip"></div>', button('toggleDraw', '', 'draw')];
  if (full) {
    parts.push(
      RULE, group(...TOOLS.map((t) => button(t)), button('toggleFade', '', 'timer')),
      RULE, swatches(), sizes(),
      RULE, group(button('undo'), button('redo'), button('whiteboard'), button('blackboard')),
    );
  }
  parts.push(
    RULE, api.isMac ? three(button('shotArea'), button('shotWindow'), button('shotScreen'))
      : group(button('shotArea'), button('shotWindow'), button('shotScreen'), button('present')),
    RULE, group(button('clear', ICONS.clear, 'danger'), button('openSettings', ICONS.settings)),
  );
  bar.innerHTML = parts.join('');
}

// ------------------------------------------------------------------- size

let scale = 1;      // as chosen
let resizing = null; // { x, y, width, height, scale } while dragging the corner

/** Show at the chosen size, or smaller if that would not fit on this screen. */
function applyScale() {
  frame.style.zoom = scale;
  const { width, height } = frame.getBoundingClientRect();
  const room = Math.min(1, screen.availWidth / width, screen.availHeight / height);
  if (room < 1) frame.style.zoom = scale * room;
  reportSize(); // zooming alone does not always count as a resize
}

/** The window is made exactly as big as the toolbar. */
function reportSize() {
  const { width, height } = frame.getBoundingClientRect();
  api.toolbarSize(width, height);
}

function finishResize() {
  if (!resizing) return;
  resizing = null;
  corner.classList.remove('active');
  api.updateSettings({ toolbar: { scale } });
}

corner.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  hideTip();
  const { width, height } = frame.getBoundingClientRect();
  resizing = { x: e.screenX, y: e.screenY, width, height, scale: Number(frame.style.zoom) };
  corner.setPointerCapture(e.pointerId);
  corner.classList.add('active');
});
corner.addEventListener('pointermove', (e) => {
  if (!resizing) return;
  const { x, y, width: w, height: h, scale: from } = resizing;
  // How far along the diagonal the pointer has gone, so that the corner stays under it.
  const grown = ((e.screenX - x) * w + (e.screenY - y) * h) / (w * w + h * h);
  const [least, most] = LIMITS.toolbarScale;
  scale = Math.round(Math.min(most, Math.max(least, from * (1 + grown))) * 100) / 100;
  applyScale();
});
corner.addEventListener('pointerup', finishResize);
corner.addEventListener('pointercancel', finishResize);
corner.addEventListener('dblclick', () => api.updateSettings({ toolbar: { scale: 1 } }));

api.onState((s) => {
  const { toolbar, fade } = s.settings;
  const full = s.drawing || !toolbar.collapse;
  if (layout !== full) { build(full); layout = full; }
  bar.classList.toggle('horizontal', toolbar.orientation === 'horizontal');
  bar.classList.toggle('compact', screen.availHeight < 760); // small or strongly scaled screens

  refresh(bar, s, {
    isMac: api.isMac,
    tool: s.drawing ? s.tool : null,
    scopes: ['draw', 'global'],
    isOn: (id) => (id === 'toggleDraw' && s.drawing)
      || (id === 'present' && s.presenting)
      || (id === 'toggleFade' && fade.enabled)
      || (id === 'whiteboard' && s.board === 'white')
      || (id === 'blackboard' && s.board === 'black'),
    tip: (el, combos) => {
      const id = el.dataset.action;
      tips.set(id, {
        label: id === 'toggleDraw' ? (s.drawing ? 'Back to the mouse' : 'Start drawing')
          : id === 'present' && s.presenting ? 'Stop presenting'
          : id === 'step' && s.drawing && s.tool === 'step' ? 'Numbered marker: next style'
          : id === 'toggleFade' ? `Auto-fade: ${fade.enabled ? `after ${fade.delay} s` : 'off'}` : actionLabel(id),
        keys: combos.map((c) => comboLabels(c, api.isMac)),
      });
    },
  });
  bar.querySelector('[data-action=toggleDraw]').innerHTML = s.drawing
    ? `${ICONS.mouse}<span>Stop</span>` : `${ICONS.pen}<span>Draw</span>`;
  const fadeButton = bar.querySelector('[data-action=toggleFade]');
  if (fadeButton) fadeButton.innerHTML = fade.enabled ? `${fade.delay}s` : ICONS.fade;
  if (!resizing) scale = toolbar.scale;
  applyScale();
});

// Tooltips live in a small window of their own, as there is no room for them in this one.
// The first takes a moment to appear; moving on to the next button is instant.
let hovered = null, tipTimer, tipSeen = 0;
function hideTip() {
  clearTimeout(tipTimer);
  if (hovered) tipSeen = performance.now();
  hovered = null;
  api.tip.show(null);
}
bar.addEventListener('pointerover', (e) => {
  const el = e.target.closest('[data-action]');
  if (el === hovered) return;
  if (!el) { hideTip(); return; }
  clearTimeout(tipTimer);
  const wait = hovered || performance.now() - tipSeen < 300 ? 0 : 350;
  hovered = el;
  tipTimer = setTimeout(() => {
    const { left, top, width, height } = el.getBoundingClientRect();
    api.tip.show({ ...tips.get(el.dataset.action), x: left + width / 2, y: top + height / 2 });
  }, wait);
});
bar.addEventListener('pointerleave', hideTip);
corner.addEventListener('pointerenter', () => {
  hideTip();
  tipTimer = setTimeout(() => {
    if (resizing) return;
    const { left, top, width, height } = corner.getBoundingClientRect();
    api.tip.show({ label: 'Drag to resize, double-click for normal size', keys: [], x: left + width / 2, y: top + height / 2 });
  }, 500);
});
corner.addEventListener('pointerleave', hideTip);
bar.addEventListener('pointerdown', () => { clearTimeout(tipTimer); api.tip.show(null); });

bar.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (el) api.action(el.dataset.action);
});
window.addEventListener('contextmenu', (e) => e.preventDefault());

new ResizeObserver(reportSize).observe(frame);

api.ready();
