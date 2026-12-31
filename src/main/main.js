import {
  app, BrowserWindow, Menu, Notification, Tray, dialog, globalShortcut, ipcMain, nativeImage, screen, shell,
} from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Store } from './store.js';
import { PRESENTER_TITLE, createPresenter } from './presenter.js';
import { createPets } from './pets.js';
import { createListWindow } from './list-window.js';
import { screenshotFolder } from './files.js';
import { createMemory } from './memory.js';
import { loadWin32 } from './win32.js';
import { createScreenshots } from './screenshots.js';
import { createStartup } from './startup.js';
import { ACTION_IDS, EDITOR_ONLY, TOOLS, WINDOWS_ONLY } from '../shared/actions.js';
import { assignShortcut, defaultShortcuts, penOf, selectPen } from '../shared/config.js';
import { LOOKS, nextLook } from '../shared/looks.js';
import { isSafeGlobal, normalizeCombo } from '../shared/keys.js';
import { isShape } from '../shared/shapes.js';

const isMac = process.platform === 'darwin';
const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const asset = (name) => path.join(src, '..', 'assets', name);

// The only web pages that Settings can open.
const LINKS = new Map([
  ['coffee', 'https://ko-fi.com/tomhuynh'],
  ['github', 'https://github.com/TomHuynhSG'],
]);

let store;
let tray;
let toolbar = null;
let tooltip = null;
let tipAt = null; // the button it is for, in toolbar coordinates; null when hidden
let settingsWindow = null;
let screenshots = null;
let presenter = null;           // Windows only
let pets = null;
let memory = null;
let emojiList = null, shapeList = null;
let startupBlocked = false;     // macOS has not allowed opening at sign-in
let recording = false;          // the settings page is listening for a new shortcut
let quitting = false;
let quitConfirmed = false;       // the user agreed to lose unsaved screenshots
let lastDrawnDisplay = null;    // undo goes to the screen last drawn on
const overlays = new Map();     // display id -> BrowserWindow
const inked = new Set();        // ids of the displays with drawings on them
const asleep = new Map();       // display id -> timer: overlays with nothing to show, see restOverlays()
const unavailable = new Set();  // actions whose global shortcut another app owns

// pointing: drawing mode is on, but the mouse and keyboard go to the other apps for now
// hidden: by the user    covered: while one of our screenshot windows is in front
// placing: 'image' or 'move' while the tool is for pictures or for selecting. It is not remembered, so afterwards the last tool is back
const session = { drawing: false, pointing: false, placing: null, hidden: false, covered: false, board: 'none', boardDisplay: null };

const startup = createStartup(app);

// ------------------------------------------------------------------- state

function stateFor(displayId = null) {
  const s = store.data;
  return {
    ...session,
    // To the drawing layer, using the mouse is the same as not drawing. A board would be in the way.
    ...(session.pointing ? { board: 'none', drawing: displayId === null } : {}),
    presenting: Boolean(presenter?.active),
    recordingAs: screenshots?.recorder.kind ?? null, // 'gif' or 'video'
    pets: pets?.state ?? { box: false, out: 0 },
    displayId,
    ...penOf(s),
    ...(session.placing ? { tool: session.placing } : {}),
    settings: s,
    unavailable: [...unavailable],
    screenshotFolder: screenshotFolder(s),
    startup: { available: startup.available, blocked: startupBlocked },
  };
}

function send(win, channel, data) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, data);
}

function broadcast() {
  for (const [id, win] of overlays) send(win, 'state', stateFor(id));
  send(toolbar, 'state', stateFor());
  send(settingsWindow, 'state', stateFor());
  for (const win of [...screenshots?.windows() ?? [], ...screenshots?.picker?.windows ?? []]) send(win, 'state', stateFor());
  restOverlays();
  pets?.refresh();
}

/** Follow what the system says about opening at sign-in. True if that is news. */
function readStartup() {
  if (!startup.available) return false;
  const { on, blocked } = startup.read();
  if (on === store.data.launchAtLogin && blocked === startupBlocked) return false;
  startupBlocked = blocked;
  store.update({ launchAtLogin: on });
  return true;
}

/** The user may have changed it in the system's own settings. */
function followStartup() {
  if (!readStartup()) return;
  broadcast();
  refreshTray();
}

/** Turn opening at sign-in on or off. The system may refuse, so show what it made of it. */
function runAtStartup(on) {
  startup.set(on);
  readStartup();
  broadcast();
  refreshTray(); // also undoes the tick that a click on the menu item sets
}

function remember(last) {
  store.update({ last });
  broadcast();
}

// ----------------------------------------------------------------- windows

const webPreferences = {
  preload: path.join(src, 'main', 'preload.cjs'),
  sandbox: true,
  contextIsolation: true,
  nodeIntegration: false,
};

function lockDown(win) {
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

/** Options shared by the overlay and the toolbar: see-through, floating, not in the task switcher. */
const floating = {
  show: false,
  frame: false,
  transparent: true,
  backgroundColor: '#00000000',
  hasShadow: false,
  roundedCorners: false,
  resizable: false,
  minimizable: false,
  maximizable: false,
  fullscreenable: false,
  closable: false,
  skipTaskbar: true,
  acceptFirstMouse: true,
  type: isMac ? 'panel' : 'toolbar',
};

function floatAbove(win, level) {
  win.setAlwaysOnTop(true, 'screen-saver', level);
  if (isMac) {
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  }
}

function createOverlay(display) {
  const win = new BrowserWindow({
    ...floating,
    ...display.bounds,
    enableLargerThanScreen: true,
    webPreferences: { ...webPreferences, backgroundThrottling: false },
  });
  overlays.set(display.id, win);
  lockDown(win);
  floatAbove(win, 0);
  win.setBounds(display.bounds); // again: Windows can mis-size it when displays differ in scale
  win.setIgnoreMouseEvents(true);
  win.on('focus', raiseAll);
  win.loadFile(path.join(src, 'overlay', 'index.html'));
  win.once('ready-to-show', () => { win.showInactive(); raiseAll(); restOverlays(); });
}

/**
 * A see-through window as large as the screen costs a lot of graphics memory, also when there is
 * nothing on it. So it sleeps until it is needed: hidden, and tiny, as hiding alone frees nothing.
 * Waking up takes about ten milliseconds. (Not on macOS, where this has not been tested.)
 */
function restOverlays() {
  if (isMac || quitting) return;
  let woken = false;
  for (const [id, win] of overlays) {
    const needed = session.drawing || inked.has(id) || Boolean(presenter?.window);
    if (needed && asleep.has(id)) {
      clearTimeout(asleep.get(id));
      asleep.delete(id);
      const display = screen.getAllDisplays().find((d) => d.id === id);
      if (display) { win.setBounds(display.bounds); win.setBounds(display.bounds); }
      win.showInactive();
      woken = true;
    } else if (!needed && !asleep.has(id) && win.isVisible()) {
      const after = (ms, step) => asleep.set(id, setTimeout(() => { if (!win.isDestroyed()) step(); }, ms));
      after(1000, () => {
        const { x, y } = win.getBounds();
        win.setBounds({ x, y, width: 8, height: 8 });
        after(400, () => { win.hide(); memory?.soon(); }); // once it has drawn itself that small
      });
    }
  }
  if (woken) raiseAll();
}

function syncOverlays() {
  const displays = screen.getAllDisplays();
  const present = new Set(displays.map((d) => d.id));
  for (const [id, win] of overlays) {
    if (!present.has(id)) { overlays.delete(id); inked.delete(id); clearTimeout(asleep.get(id)); asleep.delete(id); win.destroy(); }
  }
  for (const display of displays) {
    const win = overlays.get(display.id);
    if (win && !asleep.has(display.id)) win.setBounds(display.bounds);
    else if (!win) createOverlay(display);
  }
  if (session.drawing) applyDrawing();
  placeToolbar();
}

function createToolbar() {
  toolbar = new BrowserWindow({
    ...floating, width: 100, height: 100, focusable: false, webPreferences,
  });
  lockDown(toolbar);
  floatAbove(toolbar, 1);
  toolbar.loadFile(path.join(src, 'toolbar', 'index.html'));
  tooltip = new BrowserWindow({
    ...floating, width: 100, height: 40, focusable: false, webPreferences,
  });
  lockDown(tooltip);
  floatAbove(tooltip, 1);
  tooltip.setIgnoreMouseEvents(true);
  tooltip.setContentProtection(true);
  tooltip.loadFile(path.join(src, 'toolbar', 'tip.html'));
  toolbar.on('hide', () => showTip(null));
  // Remember where the user drags it; ignore the moves we make ourselves.
  toolbar.on('move', () => {
    showTip(null);
    const [x, y] = toolbar.getPosition();
    if (placed && Math.abs(x - placed.x) <= 2 && Math.abs(y - placed.y) <= 2) return;
    placed = { x, y };
    store.update({ toolbar: { position: { x, y } } });
  });
}

function raiseToolbar() {
  if (toolbar?.isVisible()) toolbar.moveTop();
}

/** The pets are in front of the drawings, and the toolbar and recording bar in front of them. */
function raiseAll() {
  if (pets) pets.raise(); else raiseToolbar();
  screenshots?.recorder.raise();
}

function showTip(tip) {
  tipAt = tip && toolbar?.isVisible() ? tip : null;
  if (tipAt) send(tooltip, 'tip', tip); // it answers with its size
  else if (tooltip?.isVisible()) tooltip.hide();
}

const SHADOW = 8; // see-through edge around the toolbar, as in toolbar.css

/** Say what to do next in Teams. */
const explainPresenting = () => tell('Ready to present', `In Teams, share the window called "${PRESENTER_TITLE}"`, 12_000);

/** A message at the toolbar, that an audience does not see. The title is for while the toolbar is hidden. */
function tell(title, text, ms) {
  if (!toolbar?.isVisible()) { new Notification({ title, body: text }).show(); return; }
  const { width, height } = toolbarSize;
  const tip = { label: text, keys: [], x: width / 2, y: height / 2 };
  showTip(tip);
  setTimeout(() => { if (tipAt === tip) showTip(null); }, ms);
}

/** Next to the button, on the side of the toolbar that has room. */
function placeTip({ width, height }) {
  if (!tipAt || !tooltip) return;
  const bar = toolbar.getBounds();
  const area = screen.getDisplayMatching(bar).workArea;
  const gap = 6 - Math.round(SHADOW * store.data.toolbar.scale);
  const spot = store.data.toolbar.orientation === 'horizontal'
    ? { x: bar.x + tipAt.x - width / 2, y: bar.y - gap - height >= area.y ? bar.y - gap - height : bar.y + bar.height + gap }
    : { x: bar.x + bar.width + gap + width <= area.x + area.width ? bar.x + bar.width + gap : bar.x - gap - width, y: bar.y + tipAt.y - height / 2 };
  tooltip.setBounds({
    x: Math.round(Math.max(area.x, Math.min(spot.x, area.x + area.width - width))),
    y: Math.round(Math.max(area.y, Math.min(spot.y, area.y + area.height - height))),
    width,
    height,
  });
  tooltip.showInactive();
  tooltip.moveTop();
}

let toolbarSize = null;
let placed = null;

/** Keep the toolbar where the user left it, nudged to stay fully on screen. */
function placeToolbar() {
  if (!toolbar || !toolbarSize) return;
  const { width, height } = toolbarSize;
  const saved = store.data.toolbar.position;
  const area = (saved
    ? screen.getDisplayNearestPoint(saved) : screen.getPrimaryDisplay()).workArea;
  const horizontal = store.data.toolbar.orientation === 'horizontal';
  const want = saved ?? (horizontal
    ? { x: area.x + 24, y: area.y + area.height - height - 24 }
    : { x: area.x + 16, y: area.y + Math.round(area.height * 0.18) });
  const clamp = (v, lo, hi) => Math.round(Math.max(lo, Math.min(v, hi)));
  placed = {
    x: clamp(want.x, area.x, area.x + area.width - width),
    y: clamp(want.y, area.y, area.y + area.height - height),
  };
  toolbar.setBounds({ ...placed, width, height });
}

function showToolbar() {
  if (!toolbar || !toolbarSize) return;
  toolbar.setContentProtection(store.data.toolbar.hideFromCapture || Boolean(screenshots?.recorder.active));
  if (store.data.toolbar.visible) { toolbar.showInactive(); raiseToolbar(); } else toolbar.hide();
}

const toolbarAway = () => !store.data.toolbar.visible || store.data.toolbar.minimized;

/** The whole toolbar again, after it was hidden or minimised. */
function restoreToolbar() {
  if (!toolbarAway()) return;
  store.update({ toolbar: { visible: true, minimized: false } });
  showToolbar();
  broadcast();
  refreshTray();
}

/** Open Settings, on the page `tab` if given. */
function openSettings(tab = '') {
  setDrawing(false);
  followStartup();
  if (settingsWindow) {
    if (settingsWindow.isMinimized()) settingsWindow.restore();
    settingsWindow.show();
    settingsWindow.focus();
    if (tab) send(settingsWindow, 'command', tab);
    return;
  }
  settingsWindow = new BrowserWindow({
    width: 860,
    height: 720,
    minWidth: 640,
    minHeight: 480,
    title: 'Ultimate Screen Annotator settings',
    icon: asset('icon.png'),
    show: false,
    webPreferences,
  });
  lockDown(settingsWindow);
  settingsWindow.loadFile(path.join(src, 'settings', 'index.html'), { hash: tab });
  settingsWindow.once('ready-to-show', () => {
    settingsWindow.show();
    if (isMac) app.focus({ steal: true });
  });
  settingsWindow.on('blur', () => setRecording(false));
  settingsWindow.on('focus', followStartup); // back from the system's own settings
  settingsWindow.on('closed', () => { settingsWindow = null; setRecording(false); });
}

// ----------------------------------------------------------------- drawing

/** The mouse is a pen right now. */
const inking = () => session.drawing && !session.pointing;

function applyDrawing() {
  for (const win of overlays.values()) win.setIgnoreMouseEvents(!inking());
}

const displayUnderCursor = () => screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id;

function focusDrawing() {
  if (inking()) overlays.get(displayUnderCursor())?.focus();
}

let win32 = null;
let cameFrom = 0; // the window that had the keyboard before drawing (Windows)

function noteActive() {
  if (isMac) return;
  win32 ??= loadWin32();
  const active = win32.active();
  const ours = [...overlays.values()].some((win) => Number(win.getNativeWindowHandle().readBigInt64LE()) === active);
  if (!ours) cameFrom = active;
}

/** Hand the keyboard back to whatever the user was presenting. */
function handBack() {
  for (const win of overlays.values()) {
    if (!win.isFocused()) continue;
    // Otherwise it goes to the next window behind: often another one that floats on top, not the user's app.
    if (!cameFrom || !win32.exists(cameFrom) || win32.isMinimized(cameFrom) || !win32.activate(cameFrom)) win.blur();
  }
}

function setDrawing(on, pointing = false) {
  if (session.drawing === on && session.pointing === pointing) return;
  Object.assign(session, { drawing: on, pointing });
  if (inking()) {
    session.hidden = false;
  } else if (!on) {
    session.board = 'none';
    session.boardDisplay = null;
  }
  if (!on) session.placing = null;
  applyDrawing();
  broadcast();
  if (inking()) {
    noteActive();
    overlays.get(displayUnderCursor())?.focus();
    raiseAll();
  } else {
    handBack();
    emojiList.dispose();
    shapeList.dispose();
    if (!on && store.data.clearOnExit) sendCommand('clear');
  }
  refreshTray();
}

function sendCommand(command) {
  if (command === 'clear') {
    for (const win of overlays.values()) send(win, 'command', 'clear');
    return;
  }
  const win = overlays.get(lastDrawnDisplay) ?? overlays.get(displayUnderCursor());
  send(win, 'command', command);
}

function toggleBoard(name) {
  if (inking() && session.board === name) {
    session.board = 'none';
    session.boardDisplay = null;
    broadcast();
    return;
  }
  session.board = name;
  session.boardDisplay = displayUnderCursor();
  if (inking()) broadcast();
  else setDrawing(true);
}

/** The picture tool: the drawing layer decides whether to ask for a file, as it knows which pictures there are. */
function usePictures() {
  const again = inking() && session.placing === 'image';
  session.placing = 'image';
  closeLists();
  setDrawing(true);
  broadcast();
  send(overlays.get(displayUnderCursor()), 'picture:start', again);
}

let choosing = false; // one window to choose pictures at a time

async function choosePictures(win) {
  if (choosing) return;
  choosing = true;
  try {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: 'Add a picture',
      buttonLabel: 'Add',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Pictures', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'avif'] }],
    });
    const files = canceled ? [] : await Promise.all(filePaths.map(async (file) => ({ name: path.basename(file), bytes: await fs.readFile(file) })));
    if (quitting || win.isDestroyed()) return;
    if (files.length) { session.placing = 'image'; setDrawing(true); broadcast(); }
    send(win, 'picture:add', files);
    focusDrawing();
  } catch (err) {
    tell('Could not add the picture', `Could not open that picture: ${err.message}`, 6000);
  } finally { choosing = false; }
}

/** Tools that open a list. */
const LISTS = { emoji: () => emojiList, shape: () => shapeList };
function closeLists(but = null) {
  for (const list of Object.values(LISTS)) if (list !== but) list().close();
}

let dragOver = null; // the drawing layer that a shape from the list is being dragged over

/** A shape is dragged off its list: `state` is 'move', 'drop' or 'cancel'. */
function dragShape({ shape, x, y, state }) {
  if (state === 'cancel') { send(dragOver, 'shapes:drag', { shape, state }); dragOver = null; return; }
  if (!isShape(shape) || !Number.isFinite(x) || !Number.isFinite(y) || !inking()) return;
  const { id, bounds } = screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(y) }), win = overlays.get(id);
  if (dragOver && dragOver !== win) send(dragOver, 'shapes:drag', { shape, state: 'cancel' });
  dragOver = state === 'move' ? win : null;
  if (state === 'drop') {
    store.update({ shapes: { shape } });
    broadcast();
    shapeList.close();
  }
  send(win, 'shapes:drag', { shape, x: x - bounds.x, y: y - bounds.y, state });
}

function runAction(id, source = 'window') {
  if (!ACTION_IDS.has(id) || EDITOR_ONLY.has(id) || (isMac && WINDOWS_ONLY.has(id))) return;
  const { last } = store.data;

  if (id === 'image') { usePictures(); return; }
  if (id === 'move') {
    if (source === 'global' && inking() && session.placing === id) { setDrawing(false); return; }
    session.placing = id;
    closeLists();
    setDrawing(true);
    broadcast();
    return;
  }
  if (TOOLS.includes(id)) {
    const inUse = inking() && !session.placing && last.tool === id;
    session.placing = null;
    // A tool's global shortcut is a switch: press it again to get the mouse back.
    if (source === 'global' && inUse) { setDrawing(false); return; }
    // Choosing the marker or the arrow again gives it the next look.
    if (LOOKS[id] && inUse) store.update(nextLook(id, store.data));
    remember(selectPen(last, id));
    setDrawing(true);
    closeLists(LISTS[id]);
    LISTS[id]?.().toggle();
    return;
  }
  const pen = selectPen(last, id);
  if (pen) {
    remember(pen);
    for (const win of overlays.values()) send(win, 'command', id); // for the drawing that is selected
    return;
  }
  closeLists();
  switch (id) {
    case 'toggleDraw': setDrawing(!inking()); break;
    case 'mouse': if (session.drawing) setDrawing(true, !session.pointing); break;
    case 'exitDraw': setDrawing(false); break;
    case 'clear': case 'undo': case 'redo': sendCommand(id); break;
    case 'toggleFade':
      store.update({ fade: { enabled: !store.data.fade.enabled } });
      broadcast();
      refreshTray();
      break;
    case 'toggleHidden': session.hidden = !session.hidden; broadcast(); break;
    case 'whiteboard': toggleBoard('white'); break;
    case 'blackboard': toggleBoard('black'); break;
    case 'toggleToolbar':
      store.update({ toolbar: { visible: !store.data.toolbar.visible } });
      showToolbar();
      broadcast();
      refreshTray();
      break;
    case 'shotArea': screenshots.start('area'); break;
    case 'shotWindow': screenshots.start('window'); break;
    case 'shotScreen': screenshots.start('screen'); break;
    case 'gifArea': screenshots.start('gif'); break;
    case 'videoArea': screenshots.start('video'); break;
    case 'present': presenter.toggle(); break;
    case 'pets': pets.toggleBox(); break;
    case 'clearPets': pets.clear(); break;
    case 'openSettings': openSettings(); break;
  }
}

// -------------------------------------------------------- global shortcuts

const REPEATABLE = new Set(['undo', 'redo', 'thinner', 'thicker']);
const presses = new Map(); // action id -> { at, timer }

/**
 * Windows re-fires a shortcut while it is held: once after up to a second, then
 * rapidly. There is no key-up event, so a second firing within that first
 * second waits briefly; if more follow at once, the key is being held.
 */
function onGlobalShortcut(id) {
  const run = () => runAction(id, 'global');
  if (isMac || REPEATABLE.has(id)) { run(); return; }
  const at = Date.now();
  const before = presses.get(id);
  clearTimeout(before?.timer);
  const gap = at - (before?.at ?? -Infinity);
  const press = { at, timer: null };
  presses.set(id, press);
  if (gap > 1100) run();
  else if (gap > 120) press.timer = setTimeout(run, 130);
}

function registerShortcuts() {
  globalShortcut.unregisterAll();
  unavailable.clear();
  if (recording) return;
  for (const [id, { global }] of Object.entries(store.data.shortcuts)) {
    if (!global || (isMac && WINDOWS_ONLY.has(id))) continue;
    let ok = false;
    try {
      ok = globalShortcut.register(global, () => onGlobalShortcut(id));
    } catch (err) {
      console.error(`Shortcut ${global} rejected:`, err.message);
    }
    if (!ok) unavailable.add(id);
  }
}

function setRecording(active) {
  if (recording === active) return;
  recording = active;
  registerShortcuts();
  if (!active && !quitting) broadcast();
}

// -------------------------------------------------------------------- tray

function refreshTray() {
  if (!tray) return;
  const { shortcuts, fade, toolbar: bar } = store.data;
  const item = (id, label, extra = {}) => {
    const key = shortcuts[id].global;
    const hint = key ? { accelerator: key, registerAccelerator: false } : {}; // shown, not bound
    return { label, click: () => runAction(id), ...hint, ...extra };
  };
  tray.setContextMenu(Menu.buildFromTemplate([
    item('toggleDraw', inking() ? 'Stop drawing' : 'Start drawing'),
    item('clear', 'Clear drawings'),
    { type: 'separator' },
    item('shotArea', 'Screenshot an area'),
    item('shotWindow', 'Screenshot a window'),
    item('shotScreen', 'Screenshot the whole screen'),
    ...[['gif', 'gifArea', 'Record an area as a GIF'], ['video', 'videoArea', 'Record an area as a video']]
      .filter(([kind]) => (screenshots?.recorder.kind ?? kind) === kind)
      .map(([, id, label]) => item(id, screenshots?.recorder.active ? 'Stop recording' : label)),
    { type: 'separator' },
    ...(isMac ? [] : [item('present', presenter?.active ? 'Stop presenting' : 'Present a window…')]),
    item('pets', 'Pets…'),
    item('clearPets', 'Clear all pets', { enabled: Boolean(pets?.state.out) }),
    item('toggleFade', 'Auto-fade', { type: 'checkbox', checked: fade.enabled }),
    item('toggleToolbar', 'Show toolbar', { type: 'checkbox', checked: bar.visible }),
    { type: 'separator' },
    {
      label: 'Run at startup',
      type: 'checkbox',
      checked: startup.available && store.data.launchAtLogin,
      enabled: startup.available,
      click: ({ checked }) => {
        runAtStartup(checked);
        if (checked && startupBlocked) openSettings('general'); // says what to do
      },
    },
    { label: 'Settings…', click: () => openSettings() },
    { label: 'Quit Ultimate Screen Annotator', click: () => app.quit() },
  ]));
}

const DOUBLE_CLICK = 500; // ms, as Windows has it unless changed

function createTray() {
  const image = nativeImage.createFromPath(asset(isMac ? 'trayTemplate.png' : 'tray.png'));
  tray = new Tray(image);
  tray.setToolTip('Ultimate Screen Annotator');
  if (!isMac) {
    // A click draws. A double-click brings the toolbar back, so while that is away, wait to see which it is.
    let clicked;
    tray.on('click', () => {
      clearTimeout(clicked);
      if (toolbarAway()) clicked = setTimeout(() => runAction('toggleDraw'), DOUBLE_CLICK);
      else runAction('toggleDraw');
    });
    tray.on('double-click', () => { clearTimeout(clicked); restoreToolbar(); });
  }
  tray.on('mouse-enter', followStartup); // about to open the menu
  refreshTray();
}

// ---------------------------------------------------------------- messages

function listen() {
  ipcMain.on('ready', (e) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const id = [...overlays].find(([, w]) => w === win)?.[0] ?? null;
    send(win, 'state', stateFor(id));
  });
  ipcMain.on('action', (_e, id) => runAction(id));
  ipcMain.on('pen', (_e, last) => remember(last)); // chosen in the screenshot editor
  ipcMain.on('settings:link', (_e, name) => {
    if (LINKS.has(name)) shell.openExternal(LINKS.get(name));
  });
  ipcMain.on('settings:folder', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(settingsWindow, {
      defaultPath: screenshotFolder(store.data),
      properties: ['openDirectory', 'createDirectory'],
    });
    if (canceled || !filePaths[0]) return;
    store.update({ screenshot: { folder: filePaths[0] } });
    broadcast();
  });
  ipcMain.handle('screen:strip', (e, y) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const id = [...overlays].find(([, w]) => w === win)?.[0];
    const display = screen.getAllDisplays().find((d) => d.id === id);
    if (!display || !inking() || !Number.isFinite(y)) return null;
    return screenshots.strip(display, y).catch(() => null);
  });
  ipcMain.on('inked', (e, any) => {
    const id = [...overlays].find(([, w]) => w === BrowserWindow.fromWebContents(e.sender))?.[0];
    if (id === undefined) return;
    if (any) inked.add(id); else inked.delete(id);
    restOverlays();
  });
  ipcMain.on('drew', (e) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    lastDrawnDisplay = [...overlays].find(([, w]) => w === win)?.[0] ?? null;
  });
  ipcMain.on('toolbar:size', (_e, { width, height }) => {
    if (!(width > 0 && height > 0)) return;
    const first = !toolbarSize;
    toolbarSize = { width: Math.ceil(width), height: Math.ceil(height) };
    placeToolbar();
    if (first) showToolbar();
  });
  const overlayOf = (e) => [...overlays.values()].find((win) => win.webContents === e.sender);
  ipcMain.on('picture:choose', (e) => { const win = overlayOf(e); if (win) choosePictures(win); });
  ipcMain.on('picture:use', (e, use) => {
    if (!overlayOf(e) || !session.drawing || (session.placing === 'image') === Boolean(use)) return;
    session.placing = use ? 'image' : null;
    broadcast();
  });
  ipcMain.on('picture:problem', (e, message) => { if (overlayOf(e)) tell('Could not add the picture', String(message), 6000); });
  ipcMain.on('present:ink', (e, message) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const display = [...overlays].find(([, w]) => w === win)?.[0];
    if (display !== undefined) presenter?.ink({ ...message, display });
  });
  ipcMain.on('tip', (_e, tip) => showTip(tip));
  ipcMain.on('tip:size', (_e, { width, height }) => {
    if (width > 0 && height > 0) placeTip({ width: Math.ceil(width), height: Math.ceil(height) });
  });
  ipcMain.on('settings:update', (_e, patch) => {
    const before = store.data;
    store.update(patch);
    const after = store.data;
    if (before.toolbar.orientation !== after.toolbar.orientation) {
      store.update({ toolbar: { position: null } });
    }
    if (before.launchAtLogin !== after.launchAtLogin) runAtStartup(after.launchAtLogin);
    showToolbar();
    broadcast();
    refreshTray();
  });
  ipcMain.handle('shortcut:assign', (_e, { id, scope, combo }) => {
    if (!ACTION_IDS.has(id) || !['global', 'draw'].includes(scope)
      || (scope === 'global' && EDITOR_ONLY.has(id))) return { error: 'invalid' };
    const clean = combo === null ? null : normalizeCombo(combo, isMac);
    if (combo !== null && !clean) return { error: 'invalid' };
    if (clean && scope === 'global' && !isSafeGlobal(clean)) return { error: 'unsafe' };
    const { shortcuts, movedFrom } = assignShortcut(store.data.shortcuts, id, scope, clean);
    store.update({ shortcuts });
    recording = false;
    registerShortcuts();
    broadcast();
    refreshTray();
    return { movedFrom, taken: Boolean(clean) && scope === 'global' && unavailable.has(id) };
  });
  ipcMain.on('shortcut:reset', () => {
    store.update({ shortcuts: defaultShortcuts(isMac) });
    registerShortcuts();
    broadcast();
    refreshTray();
  });
  ipcMain.on('shortcut:recording', (_e, active) => setRecording(Boolean(active)));
}

// ----------------------------------------------------------------- startup

// On HDR monitors Chromium's DirectX grabber returns washed-out screenshots, with light
// greys turned white. Without it Windows converts the colours itself; it is faster too.
// That is not enough for windows that are in HDR themselves: see hdr.js.
// The other one stops Chromium from pausing windows that are covered, as the presentation window is.
if (!isMac) app.commandLine.appendSwitch('disable-features', 'DirectXCapturer,CalculateNativeWinOcclusion');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  if (isMac) app.setActivationPolicy('accessory'); // menu-bar app, no Dock icon
  app.on('second-instance', () => { restoreToolbar(); openSettings(); });
  app.on('activate', () => openSettings());
  app.on('window-all-closed', () => { /* keep running in the tray */ });
  app.on('before-quit', (e) => {
    if (screenshots?.hasUnsaved() && !quitConfirmed) {
      e.preventDefault();
      const choice = dialog.showMessageBoxSync({
        type: 'question',
        message: 'Quit without saving your screenshots?',
        detail: 'At least one open screenshot has annotations that were not saved or copied.',
        buttons: ['Quit without saving', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
      });
      if (choice === 0) { quitConfirmed = true; app.quit(); }
      return;
    }
    quitting = true;
    memory?.stop();
    screenshots?.dispose();
    pets?.dispose();
    emojiList?.dispose();
    shapeList?.dispose();
    presenter?.stop();
    for (const timer of asleep.values()) clearTimeout(timer);
    // These refuse to be closed, which would otherwise cancel quitting.
    for (const win of overlays.values()) win.destroy();
    overlays.clear();
    toolbar?.destroy();
    tooltip?.destroy();
    toolbar = tooltip = null;
  });
  app.on('will-quit', () => { globalShortcut.unregisterAll(); store?.flush(); });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(isMac
      ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }])
      : null);
    store = new Store(path.join(app.getPath('userData'), 'settings.json'), isMac);
    screenshots = createScreenshots({
      src,
      icon: asset('icon.png'),
      webPreferences,
      floating,
      floatAbove,
      prepare: lockDown,
      settings: () => store.data,
      savedAs: (folder) => store.update({ screenshot: { saveAsFolder: folder } }),
      toolbar: () => toolbar,
      showToolbar,
      hidePets: (hidden) => pets.hideForShot(hidden),
      stopDrawing: () => setDrawing(false),
      /** The keyboard goes back to the drawing layer, if that is in use. */
      resumeDrawing: focusDrawing,
      changed() { if (!quitting) { showToolbar(); broadcast(); refreshTray(); } },
      setCovered(covered) {
        if (session.covered === covered || quitting) return;
        session.covered = covered;
        broadcast();
      },
    });
    if (!isMac) {
      presenter = createPresenter({
        src,
        icon: asset('icon.png'),
        floating,
        webPreferences,
        prepare: lockDown,
        stopDrawing: () => setDrawing(false),
        chooseWindow: () => screenshots.chooseWindow(),
        changed() { if (!quitting) { broadcast(); refreshTray(); } },
        started: explainPresenting,
        settings: () => store.data.present,
        drawingOn: (displayId) => (inking() ? overlays.get(displayId) : null),
      });
    }
    pets = createPets({
      src,
      floating,
      floatAbove,
      webPreferences,
      prepare: lockDown,
      raiseToolbar,
      settings: () => store.data.pets,
      region: () => presenter?.region ?? null,
      drawing: inking,
      laser: () => inking() && !session.placing && store.data.last.tool === 'laser',
      covered: () => session.covered,
      hideFromCapture: () => store.data.toolbar.hideFromCapture,
      toolbarBounds: () => (toolbar?.isVisible() ? toolbar.getBounds() : null),
      mirror: (message) => presenter?.pets(message),
      changed() { if (!quitting) { broadcast(); refreshTray(); } },
    });
    const list = {
      src,
      floating,
      floatAbove,
      webPreferences,
      prepare: lockDown,
      settings: () => store.data,
      toolbarBounds: () => (toolbar?.isVisible() ? toolbar.getBounds() : null),
      done: focusDrawing,
    };
    emojiList = createListWindow({
      ...list, name: 'emoji', page: 'emoji',
      current: () => store.data.screenshot.emoji,
      choose(emoji) { store.update({ screenshot: { emoji } }); broadcast(); },
    });
    shapeList = createListWindow({
      ...list, name: 'shapes', page: 'shapes',
      current: () => store.data.shapes.shape,
      choose(shape) { store.update({ shapes: { shape } }); broadcast(); },
    });
    ipcMain.on('shapes:drag', (e, drag) => { if (e.sender === shapeList.window?.webContents) dragShape(drag); });
    memory = createMemory({
      window: () => toolbar,
      busy: () => Boolean(session.drawing || pets.stage || presenter?.window || screenshots.recorder.active || screenshots.picker),
    });
    readStartup();
    listen();
    registerShortcuts();
    createToolbar();
    syncOverlays();
    createTray();
    for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) {
      screen.on(event, syncOverlays);
    }
    if (!store.data.welcomed) {
      store.update({ welcomed: true });
      openSettings();
    }
  });
}

/** For the smoke test. */
export const internals = {
  runAction, session, overlays, asleep,
  get store() { return store; },
  get toolbar() { return toolbar; },
  get tray() { return tray; },
  get tooltip() { return tooltip; },
  get presenter() { return presenter; },
  get pets() { return pets; },
  get memory() { return memory; },
  get emojiList() { return emojiList; },
  get shapeList() { return shapeList; },
  get screenshots() { return screenshots; },
  get settingsWindow() { return settingsWindow; },
  get unavailable() { return unavailable; },
};
