// Pets on the screen: a see-through window for them to live in, and a small one that is the pet box
// (opened from the toolbar) or the care bar (next to the pet that the mouse is near).
// While a window is being presented they live inside that window, and its live copy shows them too.
import { BrowserWindow, ipcMain, powerMonitor, powerSaveBlocker, screen } from 'electron';
import path from 'node:path';
import { isParty, isPrize } from '../shared/pets.js';

const TICK_MS = 16;
const AWAKE_SECONDS = 60 * 60; // the screen stays on for them this long after the last key or mouse movement
const SMALLEST = { width: 160, height: 120 }; // a window smaller than this is no place for a pet
const NORMAL_SIZE = 3; // screen pixels for one of theirs

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const contains = (r, p) => p.x >= r.x && p.y >= r.y && p.x < r.x + r.width && p.y < r.y + r.height;
function overlap(a, b) {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  return { x, y, width: Math.min(a.x + a.width, b.x + b.width) - x, height: Math.min(a.y + a.height, b.y + b.height) - y };
}

export function createPets(host) {
  let stage = null;    // { win, ready, waiting, asked, display, place, cursor, timer }
  let bar = null;      // { win, ready, size, look }
  let boxOpen = false; // the pet box, as chosen by the user
  let care = null;     // the pet the mouse is near
  let dragging = false; // something is being dragged out of the bar: it must not close now
  let out = [];        // who is on the screen
  let things = false;  // there are treats or toys too
  let carrying = false;
  let hiddenForShot = false;
  let awake = null;    // what keeps the screen on
  let idleSeconds = () => powerMonitor.getSystemIdleTime();
  let readCursor = () => screen.getCursorScreenPoint();

  function floatingWindow(page, extra) {
    const win = new BrowserWindow({
      ...host.floating, title: '', focusable: false, width: 100, height: 100, ...extra,
      webPreferences: { ...host.webPreferences, backgroundThrottling: false },
    });
    host.prepare(win);
    host.floatAbove(win, 1);
    win.loadFile(path.join(host.src, 'pets', page));
    return win;
  }

  // --------------------------------------------------------------- the stage

  /** Where the pets may go: the presented window, or else the whole screen that they are on. */
  function findPlace() {
    const region = host.region();
    const displays = screen.getAllDisplays();
    const shared = region && screen.getDisplayMatching(region);
    if (shared) {
      const area = overlap(region, shared.bounds);
      if (area.width >= SMALLEST.width && area.height >= SMALLEST.height) return { display: shared, area, shared: true };
    }
    const display = (carrying || dragging || !stage?.display) ? screen.getDisplayNearestPoint(readCursor())
      : displays.find((d) => d.id === stage.display.id) ?? screen.getPrimaryDisplay();
    return { display, area: host.settings().aboveTaskbar ? display.workArea : display.bounds, shared: false };
  }

  function openStage() {
    if (stage) return;
    const { display } = findPlace();
    const win = floatingWindow('stage.html', { ...display.bounds, enableLargerThanScreen: true });
    const current = { win, ready: false, waiting: [], asked: 0, display: null, place: null, cursor: null, timer: 0 };
    stage = current;
    win.setIgnoreMouseEvents(true);
    win.webContents.on('render-process-gone', () => { if (stage === current) closeStage(); });
    current.timer = setInterval(tick, TICK_MS);
    current.awakeTimer = setInterval(stayAwake, 5000);
    stayAwake();
    tick();
  }

  function closeStage() {
    const was = stage;
    stage = null;
    if (!was) return;
    clearInterval(was.timer);
    clearInterval(was.awakeTimer);
    stayAwake();
    if (!was.win.isDestroyed()) was.win.destroy();
    out = [];
    things = carrying = false;
    care = null;
    host.mirror(null);
    showBar();
    host.changed();
  }

  /** With pets to look at, the screen should not go dark in the middle of a lesson. */
  function stayAwake() {
    const wanted = Boolean(stage) && host.settings().keepAwake && !host.covered() && idleSeconds() < AWAKE_SECONDS;
    if (wanted === (awake !== null)) return;
    if (wanted) awake = powerSaveBlocker.start('prevent-display-sleep'); else { powerSaveBlocker.stop(awake); awake = null; }
  }

  function tell(channel, data) {
    if (!stage || stage.win.isDestroyed()) return;
    if (stage.ready) stage.win.webContents.send(channel, data); else stage.waiting.push([channel, data]);
  }

  function ask(what, data = {}) {
    openStage();
    tell('pets:do', { do: what, ...data, number: ++stage.asked });
  }

  /** Keep up with the screen, the presented window and the mouse. */
  function tick() {
    if (!stage || stage.win.isDestroyed()) return;
    const { display, area, shared } = findPlace();
    const { x, y } = display.bounds;
    if (!same(stage.display?.bounds, display.bounds) || stage.display.id !== display.id) {
      stage.win.setBounds(display.bounds);
      stage.win.setBounds(display.bounds); // again: Windows can mis-size it when displays differ in scale
    }
    const { size, thoughts, careBar, mood, names, surprises, shared: visible } = host.settings();
    const place = {
      display: display.id, shared, mirrored: shared && visible, visible, thoughts, careBar, mood, names, surprises, scale: NORMAL_SIZE * size,
      passive: host.drawing(), asleep: host.covered(),
      area: { x: area.x - x, y: area.y - y, width: area.width, height: area.height },
    };
    stage.display = display;
    if (!same(place, stage.place)) {
      if (visible !== stage.place?.visible) stage.win.setContentProtection(!visible); // keeps them out of screen shares
      if (stage.place?.mirrored && !place.mirrored) host.mirror(null);
      stage.place = place;
      tell('pets:place', place);
      showStage();
    }
    const at = readCursor();
    const cursor = { x: at.x - x, y: at.y - y, laser: host.laser(), overBar: Boolean(bar?.win.isVisible() && contains(bar.win.getBounds(), at)) };
    if (!same(cursor, stage.cursor)) { stage.cursor = cursor; tell('pets:cursor', cursor); }
  }

  function showStage() {
    if (!stage?.ready) return;
    const wanted = !host.covered() && !hiddenForShot;
    if (wanted && !stage.win.isVisible()) { stage.win.showInactive(); raise(); }
    if (!wanted && stage.win.isVisible()) stage.win.hide();
    showBar();
  }

  function raise() {
    if (stage?.win.isVisible()) stage.win.moveTop();
    host.raiseToolbar();
    if (bar?.win.isVisible()) bar.win.moveTop();
  }

  // ------------------------------------------------- the pet box and care bar

  /** Show the right thing in the small window, or put it away. */
  function showBar() {
    const mode = boxOpen ? 'box' : care && !host.covered() ? 'care' : null;
    if (!mode && !dragging) {
      if (bar && !stage) { bar.win.destroy(); bar = null; } else if (bar?.win.isVisible()) bar.win.hide();
      return;
    }
    if (hiddenForShot || dragging || (boxOpen && host.covered())) { if (!dragging) bar?.win.hide(); return; }
    if (!bar) {
      bar = { win: floatingWindow('box.html', {}), ready: false, size: null, look: null };
      bar.win.webContents.on('render-process-gone', () => { bar?.win.destroy(); bar = null; dragging = false; boxOpen = false; });
    }
    bar.win.setContentProtection(host.hideFromCapture());
    const look = { mode, out, things, care: mode === 'care' ? care : null, names: host.settings().names };
    if (bar.ready && !same(look, bar.look)) { bar.look = look; bar.win.webContents.send('pets:bar', look); } // it answers with its size
    else placeBar();
  }

  function placeBar() {
    if (!bar?.size || !bar.look || dragging) return;
    const { width, height } = bar.size;
    const { mode } = bar.look;
    if (mode === 'care' && (!care || !stage?.display)) return;
    let spot, area;
    if (mode === 'care') {
      const { bounds } = stage.display, { box } = care, gap = 10;
      const left = bounds.x + box.x, top = bounds.y + box.y;
      area = bounds;
      spot = { x: left + box.width / 2 - width / 2, y: top - gap - height };
      if (spot.y < area.y) { // no room above: beside it
        spot = { x: left + box.width + gap + width <= area.x + area.width ? left + box.width + gap : left - gap - width, y: top };
      }
    } else {
      const from = host.toolbarBounds();
      area = screen.getDisplayMatching(from ?? { ...readCursor(), width: 1, height: 1 }).workArea;
      if (!from) spot = { x: area.x + (area.width - width) / 2, y: area.y + area.height - height - 40 };
      else if (from.width > from.height) spot = { x: from.x + from.width - width, y: from.y - height >= area.y ? from.y - height : from.y + from.height };
      else spot = { x: from.x + from.width + width <= area.x + area.width ? from.x + from.width : from.x - width, y: from.y + from.height - height };
    }
    const at = {
      x: Math.round(Math.max(area.x, Math.min(spot.x, area.x + area.width - width))),
      y: Math.round(Math.max(area.y, Math.min(spot.y, area.y + area.height - height))),
      width, height,
    };
    if (!same(at, bar.win.getBounds())) bar.win.setBounds(at);
    if (!bar.win.isVisible()) { bar.win.showInactive(); bar.win.moveTop(); }
  }

  function toggleBox(open = !boxOpen) {
    if (open === boxOpen) return;
    boxOpen = open;
    showBar();
    host.changed();
  }

  // ----------------------------------------------------------------- messages

  const fromStage = (e) => stage && !stage.win.isDestroyed() && e.sender === stage.win.webContents;
  const fromBar = (e) => bar && !bar.win.isDestroyed() && e.sender === bar.win.webContents;
  const onStage = (channel, handle) => ipcMain.on(channel, (e, data) => { if (fromStage(e)) handle(data); });
  const onBar = (channel, handle) => ipcMain.on(channel, (e, data) => { if (fromBar(e)) handle(data); });

  onStage('pets:ready', () => {
    stage.ready = true;
    for (const [channel, data] of stage.waiting.splice(0)) stage.win.webContents.send(channel, data);
    showStage();
  });
  onStage('pets:mouse', (wanted) => stage.win.setIgnoreMouseEvents(!wanted));
  onStage('pets:care', (next) => { care = next; showBar(); });
  onStage('pets:roster', (next) => {
    const changed = !same(out, next.out), news = changed || things !== next.things;
    ({ out, things, carrying } = next);
    if (news) showBar();
    if (changed) host.changed(); // the rest of the app only counts pets
  });
  onStage('pets:picture', (picture) => stage.place.mirrored && host.mirror({ display: stage.display.id, picture }));
  // Nobody left. Unless something was asked for that the stage had not heard of yet.
  onStage('pets:empty', (number) => { if (number === stage.asked && !dragging) closeStage(); });

  onBar('pets:bar-ready', () => { bar.ready = true; showBar(); });
  onBar('pets:bar-size', ({ width, height }) => {
    if (!(width > 0 && height > 0)) return;
    bar.size = { width: Math.ceil(width), height: Math.ceil(height) };
    placeBar();
  });
  onBar('pets:take', (what) => {
    if (!isPrize(what)) return;
    dragging = true;
    if (!boxOpen) bar.win.setOpacity(0); // out of the way, but it still has the mouse
    const at = readCursor();
    openStage();
    tick();
    ask('take', { what, x: at.x - stage.display.bounds.x, y: at.y - stage.display.bounds.y });
  });
  onBar('pets:release', endDrag);
  function endDrag() {
    if (!dragging) return;
    tick(); // where the mouse is now
    ask('release');
    dragging = false;
    if (bar.win.getOpacity() < 1) { bar.win.hide(); bar.win.setOpacity(1); }
    showBar();
  }
  onBar('pets:order', ({ order, what = null, id = null }) => {
    endDrag(); // a click means that the hand is free; while dragging, the box does not follow what is out
    if (order === 'send' && isPrize(what)) ask('send', { what, id });
    else if (order === 'play' && isParty(what) && stage) ask('play', { what });
    else if (order === 'trick' && stage) ask('trick', { id });
    else if (order === 'home' && stage) ask('home', { id });
    else if (order === 'clear') clear();
    else if (order === 'tidy' && stage) ask('tidy');
    else if (order === 'close') toggleBox(false);
  });

  function clear() { if (stage) ask('clear'); }

  return {
    toggleBox,
    clear,
    raise,
    get state() { return { box: boxOpen, out: out.length }; },
    /** Something they depend on has changed, such as drawing or a setting. */
    refresh() { stayAwake(); if (stage) { tick(); showStage(); } else if (bar) showBar(); },
    /** Pets stay out of screenshots. True if there was something to hide. */
    hideForShot(hidden) {
      const visible = Boolean(stage?.win.isVisible() || bar?.win.isVisible());
      hiddenForShot = hidden;
      if (stage) showStage(); else showBar();
      return visible;
    },
    dispose() {
      boxOpen = dragging = false;
      closeStage();
      if (bar) { bar.win.destroy(); bar = null; }
    },
    // For the tests, which leave the real mouse alone.
    get stage() { return stage?.win ?? null; },
    get bar() { return bar?.win ?? null; },
    set cursor(read) { readCursor = read; },
    get awake() { return awake !== null && powerSaveBlocker.isStarted(awake); },
    set idle(read) { idleSeconds = read; stayAwake(); },
  };
}
