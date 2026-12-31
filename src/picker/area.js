import { GIF_RATES, VIDEO_RATES } from '../shared/config.js';
import { ICONS } from '../shared/icons.js';

const { isMac, picker, onState, ready, updateSettings } = window.annotator;
const $ = (id) => document.getElementById(id);
const canvas = $('picture'), box = $('box'), size = $('size');
const RATES = { gif: GIF_RATES, video: VIDEO_RATES };
const purpose = new URLSearchParams(location.search).get('for'); // 'gif' or 'video' when recording
let start = null;
let rect = null;

if (RATES[purpose]) {
  const rates = $('rates'), sound = $('sound'), microphone = $('microphone');
  $('help').textContent = 'Drag over the area to record. Esc to cancel.';
  rates.innerHTML = `${RATES[purpose].map((fps) => `<button data-fps="${fps}">${fps}</button>`).join('')}<span>frames per second</span>`;
  rates.hidden = false;
  rates.addEventListener('click', (e) => {
    const { fps } = e.target.dataset;
    if (fps) updateSettings({ [purpose]: { fps: Number(fps) } }); // comes back below, on every screen
  });
  sound.hidden = purpose !== 'video' || isMac; // see recorder.js
  sound.addEventListener('click', () => updateSettings({ video: { sound: sound.getAttribute('aria-pressed') !== 'true' } }));
  microphone.hidden = purpose !== 'video';
  microphone.addEventListener('click', () => updateSettings({ video: { microphone: microphone.getAttribute('aria-pressed') !== 'true' } }));
  onState(({ settings }) => {
    const { sound: on, microphone: voice } = settings.video;
    sound.setAttribute('aria-pressed', on);
    sound.innerHTML = `${on ? ICONS.sound : ICONS.muted}<span>Computer sound</span>`;
    sound.title = on ? 'Records what your computer plays. Click to leave it out.' : 'Click to record what your computer plays.';
    microphone.setAttribute('aria-pressed', voice);
    microphone.innerHTML = `${voice ? ICONS.microphone : ICONS.microphoneOff}<span>Microphone</span>`;
    microphone.title = voice ? 'Records your voice. Click to leave it out.' : 'Click to record your voice.';
    for (const b of rates.querySelectorAll('button')) b.setAttribute('aria-pressed', Number(b.dataset.fps) === settings[purpose].fps);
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
  if (e.button !== 0 || e.target.closest('#rates, #sound, #microphone')) return;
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
