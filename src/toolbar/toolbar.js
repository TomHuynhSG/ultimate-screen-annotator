import { ICONS } from '../shared/icons.js';
import { TOOLS } from '../shared/actions.js';
import { RULE, button, group, refresh, sizes, swatches, three } from '../shared/toolbox.js';

const api = window.annotator;
const bar = document.getElementById('bar');
let layout = null; // rebuilt only when it changes

function build(full) {
  const parts = ['<div class="grip" title="Drag to move"></div>', group(button('toggleDraw', '', 'wide'))];
  if (full) {
    parts.push(
      RULE, group(...TOOLS.map((t) => button(t)), button('toggleFade', '')),
      RULE, swatches(), sizes(),
      RULE, group(button('undo'), button('redo'), button('whiteboard'), button('blackboard')),
    );
  }
  parts.push(
    RULE, three(button('shotArea'), button('shotWindow'), button('shotScreen')),
    RULE, group(button('clear'), button('openSettings', ICONS.settings)),
  );
  bar.innerHTML = parts.join('');
}

api.onState((s) => {
  const { toolbar, fade } = s.settings;
  const full = s.drawing || !toolbar.collapse;
  if (layout !== full) { build(full); layout = full; }
  bar.classList.toggle('horizontal', toolbar.orientation === 'horizontal');

  refresh(bar, s, {
    isMac: api.isMac,
    tool: s.drawing ? s.tool : null,
    scopes: ['draw', 'global'],
    isOn: (id) => (id === 'toggleDraw' && s.drawing)
      || (id === 'toggleFade' && fade.enabled)
      || (id === 'whiteboard' && s.board === 'white')
      || (id === 'blackboard' && s.board === 'black'),
    title: (id, label) => (id === 'toggleFade'
      ? `${label}\nNew drawings ${fade.enabled ? `disappear after ${fade.delay}s` : 'stay until cleared'}` : label),
  });
  bar.querySelector('[data-action=toggleDraw]').innerHTML = s.drawing ? ICONS.mouse : ICONS.toggleDraw;
  const fadeButton = bar.querySelector('[data-action=toggleFade]');
  if (fadeButton) fadeButton.textContent = fade.enabled ? `${fade.delay}s` : '∞';
});

bar.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (el) api.action(el.dataset.action);
});
window.addEventListener('contextmenu', (e) => e.preventDefault());

new ResizeObserver(() => {
  const { width, height } = bar.getBoundingClientRect();
  api.toolbarSize(width, height);
}).observe(bar);

api.ready();
