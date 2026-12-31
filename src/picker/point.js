// Point at a window on the screen and click it. One of these covers each display.
import { capture } from './capture.js';

const { picker } = window.annotator;
const $ = (id) => document.getElementById(id);
const box = $('box'), hint = $('hint');
let windows = [];  // { id, name, x, y, width, height } on this display, front to back; no id: not to be chosen
let at = null;     // where the mouse is, or null when on another display
let target = null;
let busy = false;

function show() {
  if (busy) return;
  const found = at && windows.find((w) => at.x >= w.x && at.x < w.x + w.width && at.y >= w.y && at.y < w.y + w.height);
  target = found?.id ? found : null;
  box.hidden = !target;
  if (!target) return;
  // Only the part on this display, so that the outline of a maximised window is not cut off.
  const left = Math.max(0, target.x), top = Math.max(0, target.y);
  Object.assign(box.style, {
    left: `${left}px`,
    top: `${top}px`,
    width: `${Math.min(innerWidth, target.x + target.width) - left}px`,
    height: `${Math.min(innerHeight, target.y + target.height) - top}px`,
  });
  $('name').textContent = target.name;
}

/** Windows can open, close and move meanwhile. */
async function look() {
  const found = await picker.pointWindows();
  windows = found.windows;
  show();
  return found;
}

async function choose() {
  if (busy || !target) return;
  const { id, name } = target;
  busy = true;
  document.body.classList.add('busy');
  try {
    if (!await picker.hdrWindow(id)) picker.window(await capture(id));
  } catch (err) {
    console.error(err);
    hint.textContent = `"${name}" could not be captured. Click another window, or press Esc to cancel.`;
    busy = false;
    document.body.classList.remove('busy');
    show();
  }
}

const move = (e) => { at = { x: e.clientX, y: e.clientY }; show(); };
window.addEventListener('pointermove', move);
document.documentElement.addEventListener('pointerleave', () => { at = null; show(); });
window.addEventListener('pointerdown', (e) => {
  if (e.button === 2) picker.cancel();
  else if (e.button === 0) move(e);
});
window.addEventListener('click', choose);
window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') picker.cancel(); });

at = (await look()).cursor; // the window under the mouse lights up before it moves
show();
picker.shown();
(async function follow() {
  await new Promise((resolve) => setTimeout(resolve, 400));
  if (!busy) await look().catch(console.error);
  follow();
}());
