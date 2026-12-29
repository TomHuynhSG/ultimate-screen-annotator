import { Scene } from './scene.js';
import { createSurface } from './surface.js';
import { findTextLine, toGray } from './textline.js';
import { PREVIEW_HALF_WIDTH } from './draw.js';
import { comboFromEvent } from '../shared/keys.js';

const api = window.annotator;
const $ = (id) => document.getElementById(id);

const scenes = { screen: new Scene(), white: new Scene(), black: new Scene() };
let state = null;   // latest state from the main process
let board = 'none'; // board on this display

// ------------------------------------------------ text under the highlighter

const FRESH_MS = 1000; // look at the screen again this often while hovering
const MARGIN = 80;     // rows needed above and below the pointer
let strip = null;      // { gray, width, height, top, scale, at }
let lookingSince = null;
let trail = [];        // recent preview positions: the preview is in the picture too

function notePreview() {
  const x = surface.previewX(), t = performance.now();
  // A picture on its way shows the screen as it was at some point since we asked for it.
  const since = (lookingSince ?? t) - 400;
  trail = trail.filter((p) => p.t >= since);
  if (x !== null) trail.push({ x, t });
}

const covers = (y) => strip
  && (strip.top === 0 || y - MARGIN >= strip.top / strip.scale)
  && (strip.bottomEdge || y + MARGIN <= (strip.top + strip.height) / strip.scale);

async function look(y) {
  if (lookingSince !== null) return;
  lookingSince = performance.now();
  try {
    const got = await api.screenStrip(y);
    if (!got) { strip = null; return; }
    const gray = toGray(got.data);
    notePreview();
    if (trail.length) blank(gray, got);
    strip = {
      ...got, data: null, gray, at: performance.now(), bottomEdge: (got.top + got.height) / got.scale >= innerHeight - 1,
    };
  } finally {
    lookingSince = null;
  }
  surface.recheckText();
}

/** Wipe the columns our own preview was drawn over, or it would look like text. */
function blank(gray, { width, height, scale }) {
  const reach = PREVIEW_HALF_WIDTH + 3;
  // Left to right, so that where these overlap the colour comes from outside them all.
  for (const x of [...new Set(trail.map((p) => p.x))].sort((a, b) => a - b)) {
    const from = Math.max(1, Math.floor((x - reach) * scale));
    const to = Math.min(width, Math.ceil((x + reach) * scale));
    for (let row = 0; row < height; row++) {
      const i = row * width;
      gray.fill(gray[i + from - 1], i + from, i + to);
    }
  }
}

function textLine(p, busy) {
  if (!state.settings.highlighter.fitText || board !== 'none') return null;
  notePreview();
  const stale = !covers(p.y) || performance.now() - strip.at > FRESH_MS;
  if (stale && !busy) look(p.y);
  if (!covers(p.y)) return null;
  const { scale, top } = strip;
  const line = findTextLine(strip, p.x * scale, p.y * scale - top, scale);
  return line && { top: (line.top + top) / scale, bottom: (line.bottom + top) / scale };
}

// ------------------------------------------------- the presentation window

let sent = null; // ids of the drawings the presentation window has

function mirror({ objects, opacities, ...live }) {
  if (!state?.presenting) { sent = null; return; }
  const shown = state.hidden ? [] : objects;
  const ids = `${board}:${shown.map((o) => o.id)}`;
  api.present.ink({
    ...(state.hidden ? {} : live),
    board,
    width: innerWidth,
    height: innerHeight,
    opacities: state.hidden ? [] : opacities,
    ...(ids === sent ? {} : { objects: shown }), // these can be large, so only when they change
  });
  sent = ids;
}

let inked = false; // as the main process knows it: without drawings it puts this window to sleep
function report() {
  const now = scenes.screen.objects.length > 0; // the boards only show while drawing
  if (now === inked) return;
  inked = now;
  api.inked(now);
}

const surface = createSurface({
  textLine,
  onRender(view) { mirror(view); report(); },
  page: $('page'),
  live: $('live'),
  editor: $('editor'),
  scene: () => scenes[board === 'none' ? 'screen' : board],
  pen: () => ({ active: Boolean(state?.drawing), tool: state?.tool, color: state?.color, size: state?.size }),
  steps: () => state.settings.steps,
  hold: () => Boolean(state?.settings.fade.together),
  fade: () => {
    const { fade } = state.settings;
    if (!fade.enabled || (board !== 'none' && !fade.onBoard)) return null;
    return { delay: fade.delay * 1000, duration: fade.duration * 1000 };
  },
  onChange: (reason) => { if (reason === 'draw') api.drew(); },
});

const REPEATABLE = new Set(['undo', 'redo', 'thinner', 'thicker']);

window.addEventListener('keydown', (e) => {
  if (!state?.drawing) return;
  const combo = comboFromEvent(e, api.isMac);
  if (!combo) return;
  e.preventDefault();
  if (combo === 'Escape' && surface.cancel()) return; // abandon the shape in progress first
  const id = Object.keys(state.settings.shortcuts)
    .find((k) => state.settings.shortcuts[k].draw === combo);
  if (id && (!e.repeat || REPEATABLE.has(id))) api.action(id);
});

api.onState((next) => {
  const nextBoard = next.drawing && next.boardDisplay === next.displayId ? next.board : 'none';
  if (state && (state.tool !== next.tool || !next.drawing || nextBoard !== board)) surface.settle();
  if (state?.drawing !== next.drawing) strip = null; // the screen may have changed meanwhile
  if (!state?.presenting) sent = null; // a new presentation window starts empty
  state = next;
  if (nextBoard !== board) { board = nextBoard; surface.redraw(); }

  document.body.classList.toggle('drawing', next.drawing);
  document.body.classList.toggle('concealed', next.hidden || next.covered);
  document.body.classList.toggle('board-white', board === 'white');
  document.body.classList.toggle('board-black', board === 'black');
  surface.penChanged();
});

api.onCommand((command) => { surface.command(command); report(); });

const fit = () => { surface.settle(); surface.resize(innerWidth, innerHeight); };
window.addEventListener('resize', fit);
fit();
api.ready();
