import { Scene, bounds, layered, pageAround } from '../overlay/scene.js';
import { createSurface } from '../overlay/surface.js';
import { createImages } from './images.js';
import { commonColor, edgesOf, paperFor } from './paper.js';
import { cardPath, drawFrame, frameAround } from './frame.js';
import { createFramePanel } from './frame-panel.js';
import { brightness, drawObject, lookPreview } from '../overlay/draw.js';
import { findTextLine, toGray } from '../overlay/textline.js';
import { EDITOR_TOOLS, TOOLS } from '../shared/actions.js';
import { defaultSettings, penOf, selectPen } from '../shared/config.js';
import { createEmojiPanel } from '../shared/emoji-panel.js';
import { createShapePanel } from '../shared/shape-panel.js';
import { LOOKS, nextLook } from '../shared/looks.js';
import { BARS } from '../shared/layout.js';
import { comboFromEvent, comboText } from '../shared/keys.js';
import { toPng } from '../shared/png.js';
import { RULE, applyTransparency, refresh, sections, thicknesses } from '../shared/toolbox.js';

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

// Each window has its own frame and border too: changing them must not alter other open screenshots.
let { frame, border } = defaultSettings(api.isMac);

const pen = () => penOf({ last, palette: state.settings.palette });

let base = null; // the screenshot and any added pictures as one image, made when needed
let paper = '#ffffff'; // what is around and between them

function basePicture() {
  if (!bitmap) return null;
  const added = images.images();
  const key = JSON.stringify([added.map((o) => [o.id, o.a, o.b]), added.length ? paper : null]);
  if (base?.key === key) return base;
  const all = images.all();
  const left = Math.floor(all.left), top = Math.floor(all.top);
  const width = Math.ceil(all.right) - left, height = Math.ceil(all.bottom) - top;
  let source = bitmap;
  if (added.length) {
    source = new OffscreenCanvas(width, height);
    const ctx = source.getContext('2d');
    ctx.fillStyle = paper;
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
  look: (tool) => state.settings[LOOKS[tool].setting],
  density: () => unit,
  textLook: () => state.settings.text,
  shapeLook: () => state.settings.shapes,
  palette: () => state.settings.palette,
  owner: { select: (o) => images.select(o), remove: () => images.remove() },
  remember(setting, patch) {
    Object.assign(state.settings[setting], patch); // at once; the main process confirms it
    api.updateSettings({ [setting]: patch });
  },
  onTyping() { layout(); images.show(); },
  onMoving(still) { layout(still); images.show(); },
  onChange: changed,
});

function changed() {
  layout();
  images.show(); // what is selected may have moved or gone, even if the page stayed the same
  version++;
  shot.dirty(isDirty());
  if (state.settings.screenshot.autoCopy) copy();
  else say('Not copied or saved yet');
}

let view = { zoom: 1, topLeft: { x: 0, y: 0 } };
const images = createImages({
  scene,
  say,
  shot,
  unit: () => unit,
  view: () => view,
  main: () => ({ left: 0, top: 0, right: bitmap.width, bottom: bitmap.height }),
  tool: () => last?.tool,
  choose: run,
  attach: (o) => surface.attach(o),
  typingIn: () => surface.typingIn(),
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
  const around = framed(page) ?? page;
  const canvas = new OffscreenCanvas(around.right - around.left, around.bottom - around.top);
  const ctx = canvas.getContext('2d');
  ctx.translate(-around.left, -around.top);
  drawPage(ctx, page, 1);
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
  shot.hold(null); // from now on, pasting means this picture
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
  if (id.startsWith('color') || id === 'thinner' || id === 'thicker') { // also for what is selected or being typed
    last = selectPen(last, id);
    if (TOOLS.includes(last.tool)) api.rememberPen(last);
    showPen();
    surface.pick(id, id.startsWith('color') ? state.settings.palette[Number(id.slice(5)) - 1] : null);
    return;
  }
  images.settle();
  if (COMMANDS.has(id)) { surface.settle(); surface.command(id); return; }
  surface.settle();
  const panel = PANELS[id]?.(), again = last.tool === id && panel?.isOpen;
  if (LOOKS[id] && last.tool === id) setLook(id, nextLook(id, state.settings)[LOOKS[id].setting]);
  last = selectPen(last, id);
  // Blur and black-out exist only here; leave the screen tool as it was.
  if (TOOLS.includes(last.tool)) api.rememberPen(last);
  showPen();
  closePanels();
  if (panel && !again) panel.open();
}

function showPen() {
  showLooks();
  images.show();
  refresh(tools, { ...state, ...pen() }, { isMac: api.isMac, tool: last.tool, scopes: ['draw'] });
  surface.penChanged();
}

tools.addEventListener('mousedown', (e) => e.preventDefault()); // go on typing after choosing a colour
tools.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (el) { run(el.dataset.action); el.blur(); }
});

// ---------------------------- thickness, and styles of numbered markers and arrows

const STROKES = new Set(['pen', 'highlighter', 'arrow', 'line', 'rectangle', 'ellipse', 'triangle', 'shape', 'step']);

function setLook(tool, patch) {
  const { setting } = LOOKS[tool];
  Object.assign(state.settings[setting], patch); // at once; the main process confirms it
  api.updateSettings({ [setting]: patch });
}

function showLooks() {
  const bar = $('look-bar'), { tool } = last;
  bar.hidden = !STROKES.has(tool);
  if (bar.hidden) return;
  const look = LOOKS[tool] && state.settings[LOOKS[tool].setting], { color, size } = pen();
  const key = JSON.stringify([tool, look, color, size]);
  if (bar.dataset.key === key) return;
  bar.dataset.key = key;
  bar.setAttribute('aria-label', { arrow: 'Arrow style', step: 'Marker style' }[tool] ?? 'Thickness');
  bar.classList.toggle('light', tool === 'arrow' && brightness(color) < 50); // or a black arrow would not show
  const choice = (label, on, content, patch, name = '') => {
    const el = document.createElement('button');
    el.title = label;
    el.setAttribute('aria-label', label);
    el.setAttribute('aria-pressed', on);
    el.className = `${name}${on ? ' on' : ''}`;
    el.append(content);
    el.addEventListener('click', () => { setLook(tool, patch); showPen(); });
    return el;
  };
  bar.replaceChildren(
    ...(LOOKS[tool]?.styles ?? []).map((s) => choice(s.label, s.id === look.style, lookPreview(tool, { ...look, style: s.id }, color), { style: s.id })),
    ...(tool === 'step' ? [
      choice('Numbers', !look.letters, '1 2 3', { letters: false }, 'numbers'),
      choice('Letters', look.letters, 'A B C', { letters: true }, 'numbers'),
    ] : []),
  );
  bar.insertAdjacentHTML('beforeend', `${LOOKS[tool] ? '<span class="rule"></span>' : ''}${thicknesses(size)}`);
}
$('look-bar').addEventListener('click', (e) => {
  const { thickness } = e.target.closest('button')?.dataset ?? {};
  if (thickness === undefined) return;
  last = { ...last, size: Number(thickness) };
  if (TOOLS.includes(last.tool)) api.rememberPen(last);
  showPen();
});

// -------------------------------------------------------- emoji and shapes

const PANELS = { emoji: () => emojiPanel, shape: () => shapePanel }; // tools that open a list
const closePanels = () => { for (const panel of Object.values(PANELS)) panel().close(); };

const emojiPanel = createEmojiPanel({
  isMac: api.isMac,
  current: () => emoji,
  choose(chosen) {
    emoji = chosen;
    api.updateSettings({ screenshot: { emoji } });
    surface.penChanged();
  },
});
const shapePanel = createShapePanel({
  current: () => state.settings.shapes.shape,
  choose: chooseShape,
  drag(shape, e, how) {
    const r = $('stage').getBoundingClientRect();
    const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    if (how === 'drop' && !outside) { chooseShape(shape); shapePanel.close(); }
    surface.offer(shape, e, outside ? 'cancel' : how);
  },
});
function chooseShape(shape) {
  state.settings.shapes.shape = shape;
  api.updateSettings({ shapes: { shape } });
}
$('live').addEventListener('pointerdown', closePanels, true);

const main = api.isMac ? 'Command' : 'Control';
const FIXED = {
  [`${main}+C`]: () => images.copy(surface.selected()) || copyNow(),
  [`${main}+S`]: () => save(),
  [`${main}+Shift+S`]: () => save(true),
  Escape: () => {
    if (emojiPanel.isOpen || shapePanel.isOpen) closePanels();
    else if (surface.cancel() || images.cancel()) return;
    else if (framePanel.isOpen) framePanel.close();
    else finish();
  },
  Delete: () => surface.remove() || images.remove(),
  Backspace: () => surface.remove() || images.remove(),
};
$('image-hint').textContent = `or paste one with ${comboText(`${main}+V`, api.isMac)}, or drop a file here`;
$('copy').title = `Copy the whole picture  (${comboText(`${main}+C`, api.isMac)})`;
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

// ------------------------------------------------------- frame and border

const framePanel = createFramePanel({
  frame: () => frame,
  border: () => border,
  change(what, patch, done) {
    if (what === 'frame') frame = { ...frame, ...patch }; else border = { ...border, ...patch };
    if (!done) { layout(); return; }
    const { on, ...kept } = patch; // whether there is a frame is up to each screenshot
    if (Object.keys(kept).length) api.updateSettings({ [what]: kept });
    surface.settle();
    changed();
  },
});

/** Where the frame goes, or null without one. */
const framed = (page) => (frame.on ? frameAround(page, frame, unit) : null);

// ------------------------------------------------------------------ layout

const ROOM = 48; // CSS pixels kept free around the page, to draw outside the picture

const edgeColors = new Map(); // by the sides looked at

/** The main colour of the screenshot along the sides where the page goes on. */
function edgeColor(page) {
  const edges = edgesOf(bitmap.width, bitmap.height, page, Math.round(12 * unit));
  if (!edges.length) return '#ffffff'; // no border
  const key = JSON.stringify(edges);
  if (!edgeColors.has(key)) {
    edgeColors.set(key, commonColor(edges.map(([x, y, w, h]) => {
      const ctx = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
      ctx.drawImage(bitmap, -x, -y);
      return ctx.getImageData(0, 0, w, h).data;
    })) ?? '#ffffff');
  }
  return edgeColors.get(key);
}

/** The picture, plus a border wherever a drawing sticks out of it. */
function pageFor(objects) {
  const outside = objects.filter((o) => o.type !== 'blur' && o.type !== 'censor').map((o) => ({ ...bounds(o), type: o.type, color: o.color }));
  const margin = Math.round(12 * unit);
  const page = pageAround(bitmap.width, bitmap.height, outside, margin);
  // Pictures side by side look best with the same border all around.
  if (images.images().length && (page.left < 0 || page.top < 0 || page.right > bitmap.width || page.bottom > bitmap.height)) {
    page.left = Math.min(page.left, -margin);
    page.top = Math.min(page.top, -margin);
    page.right = Math.max(page.right, bitmap.width + margin);
    page.bottom = Math.max(page.bottom, bitmap.height + margin);
  }
  // Pictures and emoji have colours of their own: they show on anything.
  const drawn = outside.filter((b) => b.type !== 'image' && b.type !== 'emoji'
    && (b.left < 0 || b.top < 0 || b.right > bitmap.width || b.bottom > bitmap.height));
  return { ...page, paper: border.match ? paperFor(edgeColor(page), drawn.map((b) => b.color)) : border.color };
}

/** Everything below the drawings. With a frame, what is drawn next stays within its round corners.
 *  `zoom`: canvas pixels per screenshot pixel. */
function drawPage(ctx, page, zoom) {
  const around = framed(page);
  if (around) {
    // The window bar goes on in the colour of what is just below it.
    const barColor = page.top < 0 ? page.paper : edgeColor({ left: 0, top: -1, right: bitmap.width, bottom: bitmap.height });
    drawFrame(ctx, around, frame, { unit, zoom, barColor });
    cardPath(ctx, around);
    ctx.clip();
  }
  ctx.fillStyle = page.paper;
  ctx.fillRect(page.left, page.top, page.right - page.left, page.bottom - page.top);
  ctx.drawImage(bitmap, 0, 0);
}

/** Fit the page in the window with room around it, never above real size.
 *  `still` keeps zoom and position, while a picture is being dragged. */
function layout(still = false) {
  if (!bitmap) return;
  const typing = surface.typing();
  const page = pageFor(typing ? [...scene.objects.filter((o) => o !== surface.typingIn()), typing] : scene.objects);
  paper = page.paper;
  const around = framed(page) ?? page;
  const pageWidth = around.right - around.left, pageHeight = around.bottom - around.top;
  $('size').textContent = `${pageWidth} × ${pageHeight}`;

  const ratio = window.devicePixelRatio || 1;
  const { width, height } = $('stage').getBoundingClientRect();
  const zoom = still === true ? view.zoom : Math.max(0.01, Math.min(1 / ratio, (width - ROOM * 2) / pageWidth, (height - ROOM * 2) / pageHeight));
  // Land the picture on whole device pixels, so that it stays sharp at real size.
  const snap = (v) => Math.round(v * ratio) / ratio;
  const topLeft = still === true ? view.topLeft : {
    x: around.left - snap((width - pageWidth * zoom) / 2) / zoom,
    y: around.top - snap((height - pageHeight * zoom) / 2) / zoom,
  };
  const key = JSON.stringify([width, height, ratio, zoom, topLeft, page, frame.on && frame]);
  if (key === $('stage').dataset.view) return;
  $('stage').dataset.view = key;
  view = { zoom, topLeft };

  picture.width = Math.round(width * ratio);
  picture.height = Math.round(height * ratio);
  const ctx = picture.getContext('2d');
  const z = zoom * ratio;
  ctx.setTransform(z, 0, 0, z, -topLeft.x * z, -topLeft.y * z);
  ctx.fillStyle = '#48525a'; // a thin line around the page
  ctx.fillRect(around.left - 1 / z, around.top - 1 / z, pageWidth + 2 / z, pageHeight + 2 / z);
  ctx.imageSmoothingQuality = 'high';
  ctx.imageSmoothingEnabled = z < 0.999;
  drawPage(ctx, page, z);
  const { card, radius } = around; // the drawings are on a canvas of their own
  $('page').style.clipPath = card ? `inset(${(card.top - topLeft.y) * zoom}px ${width - (card.right - topLeft.x) * zoom}px ${
    height - (card.bottom - topLeft.y) * zoom}px ${(card.left - topLeft.x) * zoom}px round ${radius * zoom}px)` : '';
  surface.resize(width, height, 1 / zoom, topLeft);
  images.show();
}
new ResizeObserver(() => layout()).observe($('stage'));

api.onState((next) => {
  state = next;
  applyTransparency(state.settings);
  buildTools();
  emoji ??= state.settings.screenshot.emoji;
  if (!last) {
    last = { ...state.settings.last };
    if (!EDITOR_TOOLS.includes(last.tool)) last.tool = 'pen';
    frame = { ...state.settings.frame, on: state.settings.frame.always };
    border = { ...state.settings.border };
    begin();
  }
  showPen();
});

/** Once both the settings and the screenshot are here. */
function begin() {
  if (!state || !bitmap) return;
  // What was copied when the screenshot was taken had no frame yet.
  if (frame.on && state.settings.screenshot.autoCopy) changed(); else layout();
}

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
begin();
api.ready();
