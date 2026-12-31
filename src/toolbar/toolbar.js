import { ICONS } from '../shared/icons.js';
import { WINDOWS_ONLY, actionLabel } from '../shared/actions.js';
import { LIMITS } from '../shared/config.js';
import { LOOKS } from '../shared/looks.js';
import { comboLabels } from '../shared/keys.js';
import { applyTransparency, button, refresh, sections } from '../shared/toolbox.js';

const api = window.annotator;
const bar = document.getElementById('bar');
const frame = document.getElementById('frame');
const corner = document.getElementById('corner');
let drawing = false;
let layout = null; // rebuilt only when it changes
const tips = new Map(); // action -> { label, keys }

const GRIP = '<div class="grip"></div>';
const resizeButton = (id, label, icon) => `<button class="${id}" data-tip="${id}" aria-label="${label}">${icon}</button>`;
tips.set('minimize', { label: 'Minimise the toolbar', keys: [] });
tips.set('restore', { label: 'Show the whole toolbar', keys: [] });

function build(full, minimized, arranged) {
  bar.innerHTML = minimized ? GRIP + resizeButton('restore', 'Show the whole toolbar', ICONS.expand)
    : `<div class="head">${GRIP}${resizeButton('minimize', 'Minimise the toolbar', ICONS.minus)}</div>${button('toggleDraw', '', 'draw')}${
    sections('toolbar', arranged, { idle: !full, usable: (id) => !api.isMac || !WINDOWS_ONLY.has(id) })}`;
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
  drawing = s.drawing;
  applyTransparency(s.settings);
  const full = s.drawing || !toolbar.collapse;
  const wanted = JSON.stringify([full, toolbar.minimized, s.settings.layout.toolbar]);
  if (layout !== wanted) { build(full, toolbar.minimized, s.settings.layout.toolbar); layout = wanted; }
  bar.classList.toggle('horizontal', toolbar.orientation === 'horizontal');
  frame.classList.toggle('minimized', toolbar.minimized);
  bar.classList.toggle('drawing', s.drawing);
  bar.classList.toggle('compact', screen.availHeight < 760); // small or strongly scaled screens

  refresh(bar, s, {
    isMac: api.isMac,
    tool: s.drawing && !s.pointing ? s.tool : null,
    scopes: ['draw', 'global'],
    isOn: (id) => (id === 'toggleDraw' && s.drawing)
      || (id === 'mouse' && (s.pointing || !s.drawing))
      || (id === 'present' && s.presenting)
      || (id === 'gifArea' && s.recordingAs === 'gif')
      || (id === 'videoArea' && s.recordingAs === 'video')
      || (id === 'pets' && s.pets.box)
      || (id === 'toggleFade' && fade.enabled)
      || (id === 'whiteboard' && s.board === 'white')
      || (id === 'blackboard' && s.board === 'black'),
    tip: (el, combos) => {
      const id = el.dataset.action;
      tips.set(id, {
        label: id === 'toggleDraw' ? (s.drawing ? 'Stop drawing' : 'Start drawing')
          : id === 'mouse' && s.pointing ? 'Back to drawing'
          : id === 'present' && s.presenting ? 'Stop presenting'
          : (id === 'gifArea' || id === 'videoArea') && s.recordingAs ? 'Stop recording'
          : id === 'image' && s.drawing && !s.pointing && s.tool === id ? 'Add another picture'
          : id === 'pets' ? 'Pets: open the pet box'
          : LOOKS[id] && s.drawing && !s.pointing && s.tool === id ? `${actionLabel(id)}: next style`
          : id === 'toggleFade' ? `Auto-fade: ${fade.enabled ? `after ${fade.delay} s` : 'off'}` : actionLabel(id),
        keys: combos.map((c) => comboLabels(c, api.isMac)),
      });
    },
  });
  const drawButton = bar.querySelector('[data-action=toggleDraw]');
  if (drawButton) drawButton.innerHTML = s.drawing
    ? `${ICONS.stop}<span>Stop</span>` : `${ICONS.pen}<span>Draw</span>`;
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
  const el = e.target.closest('button');
  if (el === hovered) return;
  if (!el) { hideTip(); return; }
  clearTimeout(tipTimer);
  const wait = hovered || performance.now() - tipSeen < 300 ? 0 : 350;
  hovered = el;
  tipTimer = setTimeout(() => {
    const { left, top, width, height } = el.getBoundingClientRect();
    api.tip.show({ ...tips.get(el.dataset.action ?? el.dataset.tip), x: left + width / 2, y: top + height / 2 });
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
  const resize = e.target.closest('[data-tip]');
  if (resize) {
    hideTip();
    api.updateSettings({ toolbar: { minimized: resize.dataset.tip === 'minimize' } });
    return;
  }
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const { action } = el.dataset;
  // With the mouse in use, the shortcut goes back to drawing, but this button still says Stop.
  api.action(action === 'toggleDraw' && drawing ? 'exitDraw' : action);
});
window.addEventListener('contextmenu', (e) => e.preventDefault());

new ResizeObserver(reportSize).observe(frame);

api.ready();
