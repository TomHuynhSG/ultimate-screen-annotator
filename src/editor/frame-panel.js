// The panel at the side of the screenshot editor: the frame around the picture, and the
// colour of the border that makes room for drawings.
import { WALLPAPERS, WALLPAPER_GROUPS } from '../shared/wallpapers.js';
import { drawWallpaper } from './frame.js';

const $ = (id) => document.getElementById(id);
const THUMB = [42, 28]; // CSS pixels

/**
 * frame():  { on, ...look }, see `frame` in the settings
 * border(): { match, color }
 * change(what, patch, done): what is 'frame' or 'border'; `done` is false while a slider still moves
 */
export function createFramePanel({ frame, border, change }) {
  const panel = $('frame-panel'), opener = $('frame-open'), list = $('wallpapers');
  const fields = [...panel.querySelectorAll('[data-frame], [data-border]')];

  function thumbnail(id) {
    const canvas = document.createElement('canvas'), ratio = window.devicePixelRatio || 1;
    [canvas.width, canvas.height] = THUMB.map((v) => Math.round(v * ratio));
    drawWallpaper(canvas.getContext('2d'), id, { left: 0, top: 0, right: canvas.width, bottom: canvas.height });
    return canvas;
  }

  function fill() {
    const choice = (id, label, content) => {
      const el = document.createElement('button');
      Object.assign(el, { title: label, className: id ? '' : 'none' });
      el.dataset.wallpaper = id;
      el.setAttribute('aria-label', label);
      el.append(content);
      return el;
    };
    const heading = (label) => Object.assign(document.createElement('h3'), { textContent: label });
    list.replaceChildren(choice('', 'No frame', 'No frame'), ...WALLPAPER_GROUPS.flatMap(({ id, label }) => [
      heading(label), ...WALLPAPERS.filter((w) => w.group === id).map((w) => choice(w.id, w.label, thumbnail(w.id))),
    ]));
  }

  function show() {
    if (panel.hidden) return;
    const look = frame(), edge = border();
    for (const el of list.querySelectorAll('button')) el.setAttribute('aria-pressed', el.dataset.wallpaper === (look.on ? look.wallpaper : ''));
    $('frame-look').disabled = !look.on;
    for (const field of fields) {
      const { frame: key, border: edgeKey } = field.dataset;
      const value = key ? look[key] : edge[edgeKey];
      if (field.type === 'checkbox') field.checked = value; else field.value = value;
      if (field.type === 'range') field.nextElementSibling.textContent = key === 'padding' ? `${Math.round(value * 100)}%` : `${value} px`;
    }
    $('border-fixed').hidden = edge.match;
  }

  function open(on) {
    if (on && !list.children.length) fill();
    panel.hidden = !on;
    opener.setAttribute('aria-expanded', on);
    show();
  }

  opener.addEventListener('click', () => { open(panel.hidden); opener.blur(); });
  $('frame-close').addEventListener('click', () => open(false));
  list.addEventListener('click', (e) => {
    const el = e.target.closest('[data-wallpaper]');
    if (!el) return;
    const { wallpaper } = el.dataset;
    change('frame', wallpaper ? { on: true, wallpaper } : { on: false }, true);
    show();
  });
  for (const field of fields) {
    const { frame: key, border: edgeKey } = field.dataset;
    const update = (done) => {
      const value = field.type === 'checkbox' ? field.checked : field.type === 'range' ? Number(field.value) : field.value;
      change(key ? 'frame' : 'border', { [key ?? edgeKey]: value }, done);
      show();
    };
    // Sliders and colours show at once, but count as one change when let go.
    if (field.type !== 'checkbox') field.addEventListener('input', () => update(false));
    field.addEventListener('change', () => {
      update(true);
      if (!field.matches(':focus-visible')) field.blur(); // used with the mouse: the keys go back to the tools
    });
  }

  return { show, close: () => open(false), get isOpen() { return !panel.hidden; } };
}
