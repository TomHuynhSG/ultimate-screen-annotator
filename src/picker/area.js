import { GIF_RATES } from '../shared/config.js';

const { picker, onState, ready, updateSettings } = window.annotator;
const $ = (id) => document.getElementById(id);
const canvas = $('picture'), box = $('box'), size = $('size');
const recording = new URLSearchParams(location.search).get('for') === 'gif';
let start = null;
let rect = null;

if (recording) {
  const rates = $('rates');
  $('help').textContent = 'Drag over the area to record. Esc to cancel.';
  rates.innerHTML = `${GIF_RATES.map((fps) => `<button data-fps="${fps}">${fps}</button>`).join('')}<span>frames per second</span>`;
  rates.hidden = false;
  rates.addEventListener('click', (e) => {
    const { fps } = e.target.dataset;
    if (fps) updateSettings({ gif: { fps: Number(fps) } }); // comes back below, on every screen
  });
  onState(({ settings }) => {
    for (const b of rates.querySelectorAll('button')) b.setAttribute('aria-pressed', Number(b.dataset.fps) === settings.gif.fps);
  });
  ready();
}

const bitmap = await createImageBitmap(new Blob([await picker.image()]));
canvas.width = bitmap.width;
canvas.height = bitmap.height;
canvas.getContext('2d').drawImage(bitmap, 0, 0);
picker.shown();

function show(e) {
  const x = Math.max(0, Math.min(e.clientX, innerWidth)), y = Math.max(0, Math.min(e.clientY, innerHeight));
  rect = {
    x: Math.min(start.x, x), y: Math.min(start.y, y), width: Math.abs(x - start.x), height: Math.abs(y - start.y),
  };
  Object.assign(box.style, {
    left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px`,
  });
  const pixels = (from, length, screen, real) =>
    Math.round(((from + length) / screen) * real) - Math.round((from / screen) * real);
  size.textContent = `${pixels(rect.x, rect.width, innerWidth, bitmap.width)} × ${pixels(rect.y, rect.height, innerHeight, bitmap.height)}`;
  size.classList.toggle('inside', rect.y + rect.height > innerHeight - 44);
}

function reset() {
  start = rect = null;
  box.hidden = true;
  document.body.classList.remove('dragging');
}

window.addEventListener('pointerdown', (e) => {
  if (e.button === 2) { picker.cancel(); return; }
  if (e.button !== 0 || e.target.closest('#rates')) return;
  document.documentElement.setPointerCapture(e.pointerId);
  start = { x: e.clientX, y: e.clientY };
  box.hidden = false;
  document.body.classList.add('dragging');
  show(e);
});
window.addEventListener('pointermove', (e) => { if (start) show(e); });
window.addEventListener('pointerup', (e) => {
  if (!start) return;
  show(e);
  if (rect.width < 4 || rect.height < 4) { reset(); return; } // a click, not a drag
  picker.area({
    x: rect.x / innerWidth, y: rect.y / innerHeight, width: rect.width / innerWidth, height: rect.height / innerHeight,
  });
});
window.addEventListener('pointercancel', reset);
window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') picker.cancel(); });
