import { Scene, bounds, pageAround } from '../overlay/scene.js';
import { createSurface } from '../overlay/surface.js';
import { drawObject } from '../overlay/draw.js';
import { findTextLine, toGray } from '../overlay/textline.js';
import { EDITOR_TOOLS, TOOLS } from '../shared/actions.js';
import { penOf, selectPen } from '../shared/config.js';
import { comboFromEvent, comboText } from '../shared/keys.js';
import { RULE, button, group, refresh, sizes, swatches, three } from '../shared/toolbox.js';

const api = window.annotator;
const { shot } = api;
const $ = (id) => document.getElementById(id);
const tools = $('tools');
const picture = $('picture');
const scene = new Scene();
let state = null;
let bitmap = null;
let unit = 1; // picture pixels per CSS pixel on the screen it came from
// This window keeps its own pen: asking the main process could lag behind a quick
// stroke while it is busy copying a large picture.
let last = null;

// Which version of the drawing is on screen, on the clipboard and on disk.
let version = 0, copied = -1, saved = -1, uploaded = -1;
const isDirty = () => version > 0 && ![copied, saved, uploaded].includes(version);

const pen = () => penOf({ last, palette: state.settings.palette });

let gray = null; // brightness of the whole picture, worked out when first needed
function textLine(p) {
  if (!state.settings.highlighter.fitText) return null;
  if (!gray) {
    const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0);
    gray = toGray(ctx.getImageData(0, 0, bitmap.width, bitmap.height).data);
  }
  return findTextLine({ gray, width: bitmap.width, height: bitmap.height }, p.x, p.y, unit);
}

const surface = createSurface({
  textLine,
  page: $('page'),
  live: $('live'),
  editor: $('editor'),
  scene: () => scene,
  pen: () => (last && bitmap ? { active: true, ...pen() } : { active: false }),
  picture: () => bitmap,
  density: () => unit,
  onTyping: layout,
  onChange() {
    layout();
    version++;
    shot.dirty(isDirty());
    if (state.settings.screenshot.autoCopy) copy();
    else say('Not copied or saved yet');
  },
});

// ---------------------------------------------------------- copy and save

function say(message, problem = false) {
  $('status').textContent = message;
  $('status').title = message;
  $('status').classList.toggle('problem', problem);
}

/** The screenshot at full size with the drawings on it, as PNG data. */
async function render() {
  const page = pageFor(scene.objects);
  const canvas = new OffscreenCanvas(page.right - page.left, page.bottom - page.top);
  const ctx = canvas.getContext('2d');
  ctx.translate(-page.left, -page.top);
  drawPaper(ctx, page);
  ctx.drawImage(bitmap, 0, 0);
  for (const o of scene.objects) drawObject(ctx, o, 1, bitmap);
  return (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer();
}

let copying = null;

/** Copy the newest version; changes made meanwhile are picked up in turn. */
function copy() {
  copying ??= (async () => {
    try {
      while (copied !== version) {
        const target = version;
        await shot.copy(await render());
        copied = target;
      }
      say('Copied to clipboard');
    } catch (err) {
      say(`Could not copy: ${err.message}`, true);
    } finally {
      copying = null;
      shot.dirty(isDirty());
    }
  })();
  return copying;
}

async function save(as = false) {
  surface.settle();
  const target = version;
  const result = await shot.save(await render(), as);
  if (result.error) { say(`Could not save: ${result.error}`, true); return false; }
  if (result.canceled) return false;
  saved = target;
  shot.dirty(isDirty());
  await copying;
  say(`Saved to ${result.file}`);
  $('reveal').hidden = false;
  return true;
}

function copyNow() {
  surface.settle();
  copied = -1; // copy again even if nothing changed: something else may be on the clipboard
  return copy();
}

async function finish() {
  if (dialog.open && dialog.dataset.stage === 'busy') return; // wait for the upload
  surface.settle();
  await copying;
  shot.close(isDirty());
}

shot.onClosing(finish);
shot.onSaveAndClose(async () => { if (await save()) shot.close(false); });
$('copy').addEventListener('click', copyNow);
$('save').addEventListener('click', () => save());
$('save-as').addEventListener('click', () => save(true));
$('reveal').addEventListener('click', () => shot.showFile());

// ------------------------------------------------------------------- Imgur

const dialog = $('imgur');

/** Show the pop-up: 'setup', 'busy', 'done' or 'failed'. */
function showImgur(stage, { note = '', problem = false } = {}) {
  const [title, text, go] = {
    setup: ['Connect to Imgur', 'Imgur asks every app for a Client ID. Get one free on their site (an account is needed; choose anonymous usage if asked), then paste it here. You only do this once.', 'Save and upload'],
    busy: ['Uploading to Imgur…', '', ''],
    done: ['On Imgur', 'Anyone with a link can see this picture.', ''],
    failed: ['The upload did not work', '', 'Try again'],
  }[stage];
  $('imgur-title').textContent = title;
  $('imgur-text').textContent = text;
  $('imgur-setup').hidden = stage !== 'setup' && stage !== 'failed';
  $('imgur-links').hidden = $('imgur-delete').hidden = stage !== 'done';
  $('imgur-go').hidden = !go;
  $('imgur-go').textContent = go;
  $('imgur-close').disabled = stage === 'busy';
  imgurNote(note, problem);
  dialog.dataset.stage = stage;
  if (!dialog.open) dialog.showModal();
}

function imgurNote(note, problem = false) {
  $('imgur-note').textContent = note;
  $('imgur-note').classList.toggle('problem', problem);
}

async function upload() {
  if (dialog.dataset.stage === 'busy' && dialog.open) return;
  surface.settle();
  $('client-id').value = state.settings.screenshot.imgurClientId;
  if (!$('client-id').value) { showImgur('setup'); $('client-id').focus(); return; }
  showImgur('busy');
  const target = version;
  await copying; // a picture still being copied must not replace the link
  const result = await api.imgur.upload(await render());
  if (result.error) { showImgur('failed', { note: result.error, problem: true }); return; }
  uploaded = target;
  if (result.copied) copied = -1; // the link has taken the picture's place
  shot.dirty(isDirty());
  $('image-link').value = result.image;
  $('page-link').value = result.page;
  const note = result.copied ? 'Image link copied to clipboard' : 'Use Copy to copy a link';
  showImgur('done', { note });
  say(`Uploaded to Imgur. ${note}`);
}

$('upload').addEventListener('click', upload);
$('imgur-go').addEventListener('click', () => {
  const id = $('client-id').value.trim();
  if (!/^\w{5,64}$/.test(id)) { imgurNote('That does not look like a Client ID. It is a short code of letters and numbers.', true); return; }
  state.settings.screenshot.imgurClientId = id;
  api.updateSettings({ screenshot: { imgurClientId: id } });
  upload();
});
$('imgur-setup').addEventListener('submit', (e) => { e.preventDefault(); $('imgur-go').click(); });
$('register').addEventListener('click', () => api.imgur.open('register'));
$('imgur-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('cancel', (e) => { if (dialog.dataset.stage === 'busy') e.preventDefault(); });
dialog.addEventListener('click', async (e) => {
  const { copy: toCopy, open } = e.target.dataset;
  if (open) api.imgur.open(open);
  if (!toCopy) return;
  await api.imgur.copy(toCopy);
  copied = -1;
  shot.dirty(isDirty());
  imgurNote(toCopy === 'page' ? 'Page link copied to clipboard' : 'Image link copied to clipboard');
});
$('imgur-delete').addEventListener('click', async () => {
  $('imgur-delete').disabled = true;
  const result = await api.imgur.remove();
  $('imgur-delete').disabled = false;
  if (result.error) { imgurNote(result.error, true); return; }
  uploaded = -1;
  shot.dirty(isDirty());
  dialog.close();
  say('Deleted from Imgur. The links no longer work');
});

// ------------------------------------------------------- tools and shortcuts

tools.innerHTML = [
  group(...EDITOR_TOOLS.map((t) => button(t))),
  RULE, swatches(), sizes(),
  RULE, three(button('undo'), button('redo'), button('clear')),
].join('');

const COMMANDS = new Set(['undo', 'redo', 'clear']);
const SELECTABLE = new Set([...tools.querySelectorAll('[data-action]')].map((el) => el.dataset.action));

function run(id) {
  if (!SELECTABLE.has(id)) return;
  if (COMMANDS.has(id)) { surface.settle(); surface.command(id); return; }
  surface.settle();
  last = selectPen(last, id);
  // Blur and black-out exist only here; leave the screen tool as it was.
  if (TOOLS.includes(last.tool)) api.rememberPen(last);
  showPen();
}

function showPen() {
  refresh(tools, { ...state, ...pen() }, { isMac: api.isMac, tool: last.tool, scopes: ['draw'] });
  surface.penChanged();
}

tools.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (el) { run(el.dataset.action); el.blur(); }
});

const main = api.isMac ? 'Command' : 'Control';
const FIXED = {
  [`${main}+C`]: copyNow,
  [`${main}+S`]: () => save(),
  [`${main}+Shift+S`]: () => save(true),
  Escape: () => { if (!surface.cancel()) finish(); },
};
$('copy').title = comboText(`${main}+C`, api.isMac);
$('save').title = comboText(`${main}+S`, api.isMac);
$('save-as').title = comboText(`${main}+Shift+S`, api.isMac);

window.addEventListener('keydown', (e) => {
  if (dialog.open) return; // typing in the pop-up
  const combo = state && bitmap && comboFromEvent(e, api.isMac);
  if (!combo) return;
  if (FIXED[combo]) {
    e.preventDefault();
    if (!e.repeat) FIXED[combo]();
    return;
  }
  const id = Object.keys(state.settings.shortcuts).find((k) => state.settings.shortcuts[k].draw === combo);
  if (id && SELECTABLE.has(id)) { e.preventDefault(); run(id); }
});

// ------------------------------------------------------------------ layout

const ROOM = 48; // CSS pixels kept free around the page, to draw outside the picture

/** The picture, plus a border wherever a drawing sticks out of it. */
function pageFor(objects) {
  const outside = objects.filter((o) => o.type !== 'blur' && o.type !== 'censor').map((o) => ({ ...bounds(o), color: o.color }));
  const page = pageAround(bitmap.width, bitmap.height, outside, 12 * unit);
  // White paper, unless something out there is itself nearly white.
  const pale = outside.some((b) => (b.left < 0 || b.top < 0 || b.right > bitmap.width || b.bottom > bitmap.height)
    && [1, 3, 5].every((i) => parseInt(b.color.slice(i, i + 2), 16) > 215));
  return { ...page, paper: pale ? '#1d2421' : '#ffffff' };
}

function drawPaper(ctx, page) {
  ctx.fillStyle = page.paper;
  ctx.fillRect(page.left, page.top, page.right - page.left, page.bottom - page.top);
}

/** Fit the page in the window with room around it, never above real size. */
function layout() {
  if (!bitmap) return;
  const typing = surface.typing();
  const page = pageFor(typing ? [...scene.objects, typing] : scene.objects);
  const pageWidth = page.right - page.left, pageHeight = page.bottom - page.top;
  $('size').textContent = `${pageWidth} × ${pageHeight}`;

  const ratio = window.devicePixelRatio || 1;
  const { width, height } = $('stage').getBoundingClientRect();
  const zoom = Math.max(0.01, Math.min(1 / ratio, (width - ROOM * 2) / pageWidth, (height - ROOM * 2) / pageHeight));
  // Land the picture on whole device pixels, so that it stays sharp at real size.
  const snap = (v) => Math.round(v * ratio) / ratio;
  const topLeft = {
    x: page.left - snap((width - pageWidth * zoom) / 2) / zoom,
    y: page.top - snap((height - pageHeight * zoom) / 2) / zoom,
  };
  const view = JSON.stringify([width, height, ratio, zoom, topLeft, page]);
  if (view === $('stage').dataset.view) return;
  $('stage').dataset.view = view;

  picture.width = Math.round(width * ratio);
  picture.height = Math.round(height * ratio);
  const ctx = picture.getContext('2d');
  const z = zoom * ratio;
  ctx.setTransform(z, 0, 0, z, -topLeft.x * z, -topLeft.y * z);
  ctx.fillStyle = '#48525a'; // a thin line around the page
  ctx.fillRect(page.left - 1 / z, page.top - 1 / z, pageWidth + 2 / z, pageHeight + 2 / z);
  drawPaper(ctx, page);
  ctx.imageSmoothingQuality = 'high';
  ctx.imageSmoothingEnabled = z < 0.999;
  ctx.drawImage(bitmap, 0, 0);
  surface.resize(width, height, 1 / zoom, topLeft);
}
new ResizeObserver(layout).observe($('stage'));

api.onState((next) => {
  state = next;
  if (!last) {
    last = { ...state.settings.last };
    if (!EDITOR_TOOLS.includes(last.tool)) last.tool = 'pen';
  }
  showPen();
});

const given = await shot.get();
unit = given.unit;
bitmap = await createImageBitmap(new Blob([given.png]));
$('stage').dataset.picture = JSON.stringify([bitmap.width, bitmap.height]);
if (given.copied) copied = 0;
say(given.copied ? 'Copied to clipboard' : 'Draw on the picture, then copy or save it');
layout();
api.ready();
