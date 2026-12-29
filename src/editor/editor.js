import { Scene, bounds, layered, pageAround } from '../overlay/scene.js';
import { createSurface } from '../overlay/surface.js';
import { createImages } from './images.js';
import { drawObject, stepPreview } from '../overlay/draw.js';
import { findTextLine, toGray } from '../overlay/textline.js';
import { EDITOR_TOOLS, TOOLS } from '../shared/actions.js';
import { penOf, selectPen } from '../shared/config.js';
import { EMOJI, emojiIn } from '../shared/emoji.js';
import { STEP_STYLES, nextStepStyle } from '../shared/steps.js';
import { BARS } from '../shared/layout.js';
import { comboFromEvent, comboText } from '../shared/keys.js';
import { toPng } from '../shared/png.js';
import { RULE, refresh, sections } from '../shared/toolbox.js';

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

let emoji = null;

const pen = () => penOf({ last, palette: state.settings.palette });

let base = null; // the screenshot and any added pictures as one image, made when needed

function basePicture() {
  if (!bitmap) return null;
  const added = images.images();
  const key = JSON.stringify(added.map((o) => [o.id, o.a, o.b]));
  if (base?.key === key) return base;
  const all = images.all();
  const left = Math.floor(all.left), top = Math.floor(all.top);
  const width = Math.ceil(all.right) - left, height = Math.ceil(all.bottom) - top;
  let source = bitmap;
  if (added.length) {
    source = new OffscreenCanvas(width, height);
    const ctx = source.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.translate(-left, -top);
    ctx.drawImage(bitmap, 0, 0);
    for (const o of added) drawObject(ctx, o);
  }
  base = { key, source, left, top, width, height, gray: null };
  return base;
}

function textLine(p) {
  if (!state.settings.highlighter.fitText) return null;
  const { source, left, top, width, height } = basePicture();
  if (!base.gray) {
    const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0);
    base.gray = toGray(ctx.getImageData(0, 0, width, height).data);
  }
  const line = findTextLine({ gray: base.gray, width, height }, p.x - left, p.y - top, unit);
  return line && { top: line.top + top, bottom: line.bottom + top };
}

const surface = createSurface({
  textLine,
  page: $('page'),
  live: $('live'),
  editor: $('editor'),
  scene: () => scene,
  pen: () => (last && bitmap ? { active: true, ...pen() } : { active: false }),
  picture: basePicture,
  emoji: () => emoji,
  steps: () => state.settings.steps,
  density: () => unit,
  onTyping: layout,
  onChange: changed,
});

function changed() {
  layout();
  version++;
  shot.dirty(isDirty());
  if (state.settings.screenshot.autoCopy) copy();
  else say('Not copied or saved yet');
}

let view = { zoom: 1, topLeft: { x: 0, y: 0 } };
const images = createImages({
  scene,
  say,
  unit: () => unit,
  view: () => view,
  main: () => ({ left: 0, top: 0, right: bitmap.width, bottom: bitmap.height }),
  active: () => last?.tool === 'image',
  choose: () => run('image'),
  moving(still = true) { layout(still); surface.redraw(); },
  changed() { surface.redraw(); changed(); },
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
  for (const o of layered(scene.objects)) drawObject(ctx, o, 1, basePicture);
  return toPng(canvas);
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
  images.settle();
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

const COMMANDS = new Set(['undo', 'redo', 'clear']);
// Buttons that are hidden still have their shortcuts.
const SELECTABLE = new Set([...BARS.editor.flatMap((s) => s.items), 'thinner', 'thicker']);

/** The buttons, as arranged in Settings. */
function buildTools() {
  const wanted = JSON.stringify(state.settings.layout.editor);
  if (tools.dataset.layout === wanted) return;
  tools.dataset.layout = wanted;
  tools.innerHTML = sections('editor', state.settings.layout.editor).replace(RULE, ''); // none at the top
}

function run(id) {
  if (!SELECTABLE.has(id)) return;
  images.settle();
  if (COMMANDS.has(id)) { surface.settle(); surface.command(id); return; }
  surface.settle();
  const again = id === 'emoji' && last.tool === 'emoji' && !emojiPanel.hidden;
  if (id === 'step' && last.tool === 'step') setSteps({ style: nextStepStyle(state.settings.steps.style) });
  last = selectPen(last, id);
  // Blur and black-out exist only here; leave the screen tool as it was.
  if (TOOLS.includes(last.tool)) api.rememberPen(last);
  showPen();
  if (id === 'emoji' && !again) openEmoji();
  else if (TOOLS.includes(id) || EDITOR_TOOLS.includes(id)) closeEmoji();
}

function showPen() {
  showSteps();
  images.show();
  refresh(tools, { ...state, ...pen() }, { isMac: api.isMac, tool: last.tool, scopes: ['draw'] });
  surface.penChanged();
}

tools.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (el) { run(el.dataset.action); el.blur(); }
});

// --------------------------------------------------------- numbered markers

function setSteps(patch) {
  Object.assign(state.settings.steps, patch); // at once; the main process confirms it
  api.updateSettings({ steps: patch });
}

function showSteps() {
  const bar = $('step-bar');
  bar.hidden = last.tool !== 'step';
  if (bar.hidden) return;
  const { style, letters } = state.settings.steps, { color } = pen();
  const key = JSON.stringify([style, letters, color]);
  if (bar.dataset.key === key) return;
  bar.dataset.key = key;
  const choice = (label, on, content, patch, name = '') => {
    const el = document.createElement('button');
    el.title = label;
    el.setAttribute('aria-label', label);
    el.setAttribute('aria-pressed', on);
    el.className = `${name}${on ? ' on' : ''}`;
    el.append(content);
    el.addEventListener('click', () => { setSteps(patch); showPen(); });
    return el;
  };
  bar.replaceChildren(
    ...STEP_STYLES.map((s) => choice(s.label, s.id === style, stepPreview(s.id, letters, color), { style: s.id })),
    choice('Numbers', !letters, '1 2 3', { letters: false }, 'numbers'),
    choice('Letters', letters, 'A B C', { letters: true }, 'numbers'),
  );
}

// ------------------------------------------------------------------- emoji

const emojiPanel = $('emoji'), search = $('emoji-search');
search.placeholder = 'Search, or paste any emoji';
let choices = []; // the buttons on show
let names = null; // emoji-search.js, with its long list: only for those who use emoji

const emojiGrid = (list) => `<div class="grid">${list.map((e) =>
  `<button data-emoji="${e}" title="${names.emojiName(e)}" aria-label="${names.emojiName(e)}"${e === emoji ? ' class="on"' : ''}>${e}</button>`).join('')}</div>`;

/** The usual ones, or whatever matches the search. */
async function listEmoji() {
  names ??= await import('../shared/emoji-search.js');
  const query = search.value.trim();
  const found = query && names.searchEmoji(query, { flags: api.isMac }).map((e) => e.emoji);
  $('emoji-list').innerHTML = !query ? EMOJI.map(({ name, list }) => `<h2>${name}</h2>${emojiGrid(list)}`).join('')
    : found.length ? `<h2>Enter picks the first one</h2>${emojiGrid(found)}` : '<h2>No emoji found. Try another word.</h2>';
  $('emoji-list').scrollTop = 0;
  choices = [...emojiPanel.querySelectorAll('[data-emoji]')];
}

function openEmoji() {
  search.value = '';
  listEmoji();
  emojiPanel.hidden = false;
  search.focus();
}

function closeEmoji() {
  if (emojiPanel.contains(document.activeElement)) document.activeElement.blur();
  emojiPanel.hidden = true;
}

function chooseEmoji(chosen) {
  emoji = chosen;
  api.updateSettings({ screenshot: { emoji } });
  closeEmoji();
  surface.penChanged();
}

emojiPanel.addEventListener('click', (e) => {
  const el = e.target.closest('[data-emoji]');
  if (el) chooseEmoji(el.dataset.emoji);
});
function searched() {
  const pasted = emojiIn(search.value);
  if (pasted) chooseEmoji(pasted);
  else listEmoji();
}
search.addEventListener('input', (e) => { if (!e.isComposing) searched(); });
search.addEventListener('compositionend', searched);
emojiPanel.addEventListener('keydown', (e) => {
  e.stopPropagation(); // typing must never trigger shortcuts
  if (e.isComposing) return;
  const typing = e.target === search;
  if (e.key === 'Escape') {
    e.preventDefault();
    if (search.value) { search.value = ''; listEmoji(); search.focus(); } else closeEmoji();
  } else if (typing) {
    if (e.key === 'ArrowDown') { e.preventDefault(); choices[0]?.focus(); }
    if (e.key === 'Enter' && search.value.trim() && choices[0]) { e.preventDefault(); chooseEmoji(choices[0].dataset.emoji); }
  } else {
    const at = choices.indexOf(e.target);
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -10, ArrowDown: 10 }[e.key];
    if (step) { e.preventDefault(); (choices[at + step] ?? (step === -10 ? search : null))?.focus(); }
    // Typing goes on in the search box.
    else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) search.focus();
  }
});
$('live').addEventListener('pointerdown', closeEmoji, true);

const main = api.isMac ? 'Command' : 'Control';
const FIXED = {
  [`${main}+C`]: copyNow,
  [`${main}+S`]: () => save(),
  [`${main}+Shift+S`]: () => save(true),
  Escape: () => {
    if (!emojiPanel.hidden) closeEmoji();
    else if (!surface.cancel() && !images.cancel()) finish();
  },
  Delete: () => images.remove(),
  Backspace: () => images.remove(),
};
$('image-hint').textContent = `or paste one with ${comboText(`${main}+V`, api.isMac)}, or drop a file here`;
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
  const margin = Math.round(12 * unit);
  const page = pageAround(bitmap.width, bitmap.height, outside, margin);
  // Pictures side by side look best with the same border all around.
  if (images.images().length && (page.left < 0 || page.top < 0 || page.right > bitmap.width || page.bottom > bitmap.height)) {
    page.left = Math.min(page.left, -margin);
    page.top = Math.min(page.top, -margin);
    page.right = Math.max(page.right, bitmap.width + margin);
    page.bottom = Math.max(page.bottom, bitmap.height + margin);
  }
  // White paper, unless something out there is itself nearly white.
  const pale = outside.some((b) => (b.left < 0 || b.top < 0 || b.right > bitmap.width || b.bottom > bitmap.height)
    && [1, 3, 5].every((i) => parseInt(b.color.slice(i, i + 2), 16) > 215));
  return { ...page, paper: pale ? '#1d2421' : '#ffffff' };
}

function drawPaper(ctx, page) {
  ctx.fillStyle = page.paper;
  ctx.fillRect(page.left, page.top, page.right - page.left, page.bottom - page.top);
}

/** Fit the page in the window with room around it, never above real size.
 *  `still` keeps zoom and position, while a picture is being dragged. */
function layout(still = false) {
  if (!bitmap) return;
  const typing = surface.typing();
  const page = pageFor(typing ? [...scene.objects, typing] : scene.objects);
  const pageWidth = page.right - page.left, pageHeight = page.bottom - page.top;
  $('size').textContent = `${pageWidth} × ${pageHeight}`;

  const ratio = window.devicePixelRatio || 1;
  const { width, height } = $('stage').getBoundingClientRect();
  const zoom = still === true ? view.zoom : Math.max(0.01, Math.min(1 / ratio, (width - ROOM * 2) / pageWidth, (height - ROOM * 2) / pageHeight));
  // Land the picture on whole device pixels, so that it stays sharp at real size.
  const snap = (v) => Math.round(v * ratio) / ratio;
  const topLeft = still === true ? view.topLeft : {
    x: page.left - snap((width - pageWidth * zoom) / 2) / zoom,
    y: page.top - snap((height - pageHeight * zoom) / 2) / zoom,
  };
  const key = JSON.stringify([width, height, ratio, zoom, topLeft, page]);
  if (key === $('stage').dataset.view) return;
  $('stage').dataset.view = key;
  view = { zoom, topLeft };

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
  images.show();
}
new ResizeObserver(() => layout()).observe($('stage'));

api.onState((next) => {
  state = next;
  buildTools();
  emoji ??= state.settings.screenshot.emoji;
  if (!last) {
    last = { ...state.settings.last };
    if (!EDITOR_TOOLS.includes(last.tool)) last.tool = 'pen';
  }
  showPen();
});

/** Take the screenshot, without holding on to the file it came in. */
async function receive() {
  const given = await shot.get();
  unit = given.unit;
  bitmap = await createImageBitmap(new Blob([given.png]));
  $('stage').dataset.picture = JSON.stringify([bitmap.width, bitmap.height]);
  if (given.copied) copied = 0;
  say(given.copied ? 'Copied to clipboard' : 'Draw on the picture, then copy or save it');
}
await receive();
layout();
api.ready();
