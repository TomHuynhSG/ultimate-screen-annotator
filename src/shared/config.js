import { ACTIONS, TOOLS, EDITOR_ONLY, EDITOR_TOOLS, COLOR_COUNT } from './actions.js';
import { DEFAULT_EMOJI, emojiIn } from './emoji.js';
import { cleanLayout } from './layout.js';
import { PETS } from './pets.js';
import { ARROW_STYLES } from './looks.js';
import { STEP_STYLES } from './steps.js';
import { DEFAULT_SHAPE, FILLS, isShape } from './shapes.js';
import { DEFAULT_TEXT, cleanText } from './text.js';
import { WALLPAPERS } from './wallpapers.js';
import { normalizeCombo, isSafeGlobal } from './keys.js';

/** Stroke widths in pixels, thinnest to thickest. */
export const SIZES = [3, 5, 8, 12, 18];

/** How wide a tool draws with one of these. */
export const strokeWidth = (tool, size) => (tool === 'highlighter' ? SIZES[size] * 3 + 6 : SIZES[size]);

export const LIMITS = { fadeDelay: [0.5, 60], fadeDuration: [0.1, 5], toolbarScale: [0.7, 1.6], transparency: [0, 0.8], outline: [2, 12], petSize: [0.6, 2], padding: [0.02, 0.25], corners: [0, 40] };

/** The title bar that a framed screenshot can have. */
export const WINDOW_BARS = ['none', 'mac', 'windows'];

/** Pictures per second of the presentation window. */
export const FRAME_RATES = [10, 30, 60];

/** Pictures per second of a GIF. Most viewers slow down anything above 50. */
export const GIF_RATES = [5, 10, 15, 20, 30];

/** Pictures per second of a video. */
export const VIDEO_RATES = [15, 30, 60];

export function defaultShortcuts(isMac) {
  return Object.fromEntries(ACTIONS.map((a) => [a.id, {
    global: normalizeCombo(a.global, isMac),
    draw: normalizeCombo(a.draw, isMac),
  }]));
}

/** Raised when saved settings need adjusting; see migrate(). */
const VERSION = 4;

/** How lively pets are. */
export const PET_MOODS = ['calm', 'normal', 'lively'];

/** What each pet is called; an empty name brings back its own. */
function petNames(raw) {
  return Object.fromEntries(PETS.map(({ id, name }) => [id, String(raw?.[id] ?? '').replace(/\s+/g, ' ').trim().slice(0, 16).trim() || name]));
}

export function defaultSettings(isMac) {
  return {
    version: VERSION,
    shortcuts: defaultShortcuts(isMac),
    palette: ['#e5322d', '#f5871f', '#ffd21f', '#1fa84a', '#1f7ae0', '#8b3fd9', '#ffffff', '#111111'],
    fade: { enabled: false, delay: 5, duration: 1, together: true, onBoard: false },
    toolbar: {
      visible: true, minimized: false, orientation: 'vertical', collapse: true, hideFromCapture: true, position: null, scale: 1, transparency: 0,
    },
    highlighter: { fitText: true },
    steps: { style: 'filled', letters: false },
    arrows: { style: 'open' },
    shapes: { shape: DEFAULT_SHAPE, fill: 'none' }, // from the library
    text: { ...DEFAULT_TEXT },
    layout: { toolbar: cleanLayout('toolbar', null), editor: cleanLayout('editor', null) },
    present: { outline: true, color: '#ff8a1f', thickness: 4, fps: 30 },
    pets: {
      size: 1, mood: 'normal', thoughts: true, careBar: true, aboveTaskbar: false, shared: true, surprises: true, keepAwake: true, names: petNames(null),
    },
    screenshot: { windowPicker: 'point', autoCopy: true, folder: null, rememberFolder: true, saveAsFolder: null, imgurClientId: '', emoji: DEFAULT_EMOJI },
    border: { match: true, color: '#ffffff' }, // around a screenshot, where drawings stick out
    frame: { always: false, wallpaper: WALLPAPERS[0].id, padding: 0.08, corners: 12, shadow: true, bar: 'none' },
    gif: { fps: 15 },
    video: { fps: 30, sound: true, microphone: false },
    clearOnExit: true,
    launchAtLogin: false,
    welcomed: false,
    last: { tool: 'pen', color: 0, highlightColor: 2, size: 1 },
  };
}

const bool = (v, d) => (typeof v === 'boolean' ? v : d);
const num = (v, [lo, hi], d) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const index = (v, n, d) => (Number.isInteger(v) && v >= 0 && v < n ? v : d);
const obj = (v) => (v && typeof v === 'object' ? v : {});

/** The pen after choosing a tool, colour or thickness; null if `id` is none of those. */
export function selectPen(last, id) {
  if (TOOLS.includes(id) || EDITOR_TOOLS.includes(id)) return { ...last, tool: id };
  if (/^color\d+$/.test(id)) {
    const index = Number(id.slice(5)) - 1;
    return { ...last, [last.tool === 'highlighter' ? 'highlightColor' : 'color']: index };
  }
  if (id === 'thinner') return { ...last, size: Math.max(0, last.size - 1) };
  if (id === 'thicker') return { ...last, size: Math.min(SIZES.length - 1, last.size + 1) };
  return null;
}

/** What to draw with: palette position and actual colour included. */
export function penOf({ last, palette }) {
  const colorIndex = last.tool === 'highlighter' ? last.highlightColor : last.color;
  return { tool: last.tool, size: last.size, colorIndex, color: palette[colorIndex] };
}

/** Bring settings saved by an older version up to date. */
export function migrate(raw, isMac) {
  if (!raw?.shortcuts || raw.version >= VERSION) return raw;
  // Version 3 moved the button that clears everything to the end of the tools. Follow along,
  // except where the user arranged those buttons: a button that is missing goes to its usual place.
  const layout = structuredClone(raw.layout);
  if (String(layout?.toolbar?.sections?.more) === 'clear,pets,openSettings') layout.toolbar.sections.more.shift();
  // Version 4 moved the button to select from between two others to the top, next to the mouse.
  const tools = layout?.toolbar?.sections?.tools, at = Array.isArray(tools) ? tools.indexOf('move') : -1;
  if (at > 0 && tools[at - 1] === 'image' && tools[at + 1] === 'eraser') tools.splice(at, 1);
  if (raw.version >= 2) return { ...raw, version: VERSION, layout };
  // Version 2 moved the screenshot shortcuts from Ctrl+Alt to Alt+Shift. Follow along,
  // except where the user chose other keys or already uses the new ones.
  const shortcuts = structuredClone(raw.shortcuts);
  const used = new Set(Object.values(shortcuts).flatMap((k) => [k?.global, k?.draw]));
  const old = { shotArea: 'Control+Alt+1', shotWindow: 'Control+Alt+2', shotScreen: 'Control+Alt+3' };
  for (const [id, combo] of Object.entries(old)) {
    const next = defaultShortcuts(isMac)[id].global;
    if (shortcuts[id]?.global === combo && !used.has(next)) shortcuts[id].global = next;
  }
  return { ...raw, version: VERSION, layout, shortcuts };
}

/** Turn anything read from disk or sent by a window into valid settings. */
export function sanitizeSettings(raw, isMac) {
  const d = defaultSettings(isMac);
  const s = obj(raw);
  const shortcuts = {};
  const taken = new Set();
  // Saved shortcuts first: one that is new in this version must not take a key already in use.
  const isSaved = ({ id }) => Boolean(obj(s.shortcuts)[id]);
  for (const { id } of [...ACTIONS.filter(isSaved), ...ACTIONS.filter((a) => !isSaved(a))]) {
    const given = obj(s.shortcuts)[id];
    const source = given && typeof given === 'object' ? given : d.shortcuts[id];
    const pick = (scope) => {
      const combo = normalizeCombo(source[scope], isMac);
      if (!combo || (scope === 'global' && (EDITOR_ONLY.has(id) || !isSafeGlobal(combo)))) return null;
      const key = `${scope}:${combo}`;
      if (taken.has(key)) return null;
      taken.add(key);
      return combo;
    };
    shortcuts[id] = { global: pick('global'), draw: pick('draw') };
  }
  const fade = obj(s.fade), bar = obj(s.toolbar), last = obj(s.last), shot = obj(s.screenshot), pos = obj(bar.position);
  return {
    version: VERSION,
    shortcuts,
    palette: d.palette.map((c, i) => (/^#[0-9a-f]{6}$/i.test(s.palette?.[i]) ? s.palette[i] : c)),
    fade: {
      enabled: bool(fade.enabled, d.fade.enabled),
      delay: num(fade.delay, LIMITS.fadeDelay, d.fade.delay),
      duration: num(fade.duration, LIMITS.fadeDuration, d.fade.duration),
      together: bool(fade.together, d.fade.together),
      onBoard: bool(fade.onBoard, d.fade.onBoard),
    },
    toolbar: {
      visible: bool(bar.visible, true),
      minimized: bool(bar.minimized, false), // to a single button
      orientation: bar.orientation === 'horizontal' ? 'horizontal' : 'vertical',
      collapse: bool(bar.collapse, true),
      hideFromCapture: bool(bar.hideFromCapture, true),
      scale: num(bar.scale, LIMITS.toolbarScale, d.toolbar.scale),
      transparency: num(bar.transparency, LIMITS.transparency, d.toolbar.transparency), // also of the bars above drawings
      position: Number.isFinite(pos.x) && Number.isFinite(pos.y)
        ? { x: Math.round(pos.x), y: Math.round(pos.y) } : null,
    },
    highlighter: { fitText: bool(obj(s.highlighter).fitText, d.highlighter.fitText) },
    steps: {
      style: STEP_STYLES.some((x) => x.id === obj(s.steps).style) ? s.steps.style : d.steps.style,
      letters: bool(obj(s.steps).letters, d.steps.letters),
    },
    arrows: { style: ARROW_STYLES.some((x) => x.id === obj(s.arrows).style) ? s.arrows.style : d.arrows.style },
    shapes: {
      shape: isShape(obj(s.shapes).shape) ? s.shapes.shape : d.shapes.shape,
      fill: FILLS.some((x) => x.id === obj(s.shapes).fill) ? s.shapes.fill : d.shapes.fill,
    },
    text: cleanText(s.text),
    layout: { toolbar: cleanLayout('toolbar', obj(s.layout).toolbar), editor: cleanLayout('editor', obj(s.layout).editor) },
    present: {
      outline: bool(obj(s.present).outline, d.present.outline),
      color: /^#[0-9a-f]{6}$/i.test(obj(s.present).color) ? s.present.color : d.present.color,
      thickness: Math.round(num(obj(s.present).thickness, LIMITS.outline, d.present.thickness)),
      fps: FRAME_RATES.includes(Number(obj(s.present).fps)) ? Number(s.present.fps) : d.present.fps,
    },
    pets: {
      size: num(obj(s.pets).size, LIMITS.petSize, d.pets.size),
      mood: PET_MOODS.includes(obj(s.pets).mood) ? s.pets.mood : d.pets.mood,
      thoughts: bool(obj(s.pets).thoughts, d.pets.thoughts),
      careBar: bool(obj(s.pets).careBar, d.pets.careBar),
      shared: bool(obj(s.pets).shared, d.pets.shared),
      surprises: bool(obj(s.pets).surprises, d.pets.surprises),
      keepAwake: bool(obj(s.pets).keepAwake, d.pets.keepAwake),
      names: petNames(obj(s.pets).names),
      aboveTaskbar: bool(obj(s.pets).aboveTaskbar, d.pets.aboveTaskbar),
    },
    screenshot: {
      windowPicker: shot.windowPicker === 'list' ? 'list' : 'point', // how to choose a window
      autoCopy: bool(shot.autoCopy, d.screenshot.autoCopy),
      folder: typeof shot.folder === 'string' && shot.folder ? shot.folder : null,
      rememberFolder: bool(shot.rememberFolder, d.screenshot.rememberFolder), // for Save as
      saveAsFolder: typeof shot.saveAsFolder === 'string' && shot.saveAsFolder ? shot.saveAsFolder : null, // where Save as was last used
      imgurClientId: /^\w{5,64}$/.test(String(shot.imgurClientId ?? '').trim()) ? String(shot.imgurClientId).trim() : '',
      emoji: emojiIn(shot.emoji) ?? d.screenshot.emoji,
    },
    border: {
      match: bool(obj(s.border).match, d.border.match),
      color: /^#[0-9a-f]{6}$/i.test(obj(s.border).color) ? s.border.color : d.border.color,
    },
    frame: {
      always: bool(obj(s.frame).always, d.frame.always),
      wallpaper: WALLPAPERS.some((w) => w.id === obj(s.frame).wallpaper) ? s.frame.wallpaper : d.frame.wallpaper,
      padding: num(obj(s.frame).padding, LIMITS.padding, d.frame.padding),
      corners: Math.round(num(obj(s.frame).corners, LIMITS.corners, d.frame.corners)),
      shadow: bool(obj(s.frame).shadow, d.frame.shadow),
      bar: WINDOW_BARS.includes(obj(s.frame).bar) ? s.frame.bar : d.frame.bar,
    },
    gif: { fps: GIF_RATES.includes(Number(obj(s.gif).fps)) ? Number(s.gif.fps) : d.gif.fps },
    video: {
      fps: VIDEO_RATES.includes(Number(obj(s.video).fps)) ? Number(s.video.fps) : d.video.fps,
      sound: bool(obj(s.video).sound, d.video.sound),
      microphone: bool(obj(s.video).microphone, d.video.microphone),
    },
    clearOnExit: bool(s.clearOnExit, d.clearOnExit),
    launchAtLogin: bool(s.launchAtLogin, false),
    welcomed: bool(s.welcomed, false),
    last: {
      tool: TOOLS.includes(last.tool) ? last.tool : d.last.tool,
      color: index(last.color, COLOR_COUNT, d.last.color),
      highlightColor: index(last.highlightColor, COLOR_COUNT, d.last.highlightColor),
      size: index(last.size, SIZES.length, d.last.size),
    },
  };
}

/**
 * Give `combo` to one action, taking it from whichever other action had it.
 * Checks both scopes: a system-wide shortcut also fires while drawing.
 */
export function assignShortcut(shortcuts, id, scope, combo) {
  const next = structuredClone(shortcuts);
  const movedFrom = [];
  if (combo) {
    for (const [other, keys] of Object.entries(next)) {
      if (other === id) continue;
      for (const s of ['global', 'draw']) {
        if (keys[s] === combo) { keys[s] = null; movedFrom.push(other); }
      }
    }
  }
  next[id][scope] = combo;
  return { shortcuts: next, movedFrom };
}
