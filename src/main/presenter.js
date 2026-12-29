// The presentation window: a live copy of another app's window with the drawings on it.
// It hides right behind that window and follows it, so it can be shared in a call
// in its place, while the user keeps working in the real one. An outline around the real
// window shows the user what is shared.
import { BrowserWindow, dialog, ipcMain, screen } from 'electron';
import path from 'node:path';
import { followHdrWindow, hdrStateOf } from './hdr.js';
import { loadWin32 } from './win32.js';
import { outlineBox } from '../shared/outline.js';

export const PRESENTER_TITLE = 'Presentation window';
const FOLLOW_MS = 50;
const CHECK_HDR = 20; // every so many times that we follow: once a second

const handleOf = (win) => Number(win.getNativeWindowHandle().readBigInt64LE());

export function createPresenter(host) {
  let win32 = null;
  let now = null; // { win, own, outline, target, id, timer, frame, atBottom, hdr, hdrState, turn } while presenting

  async function toggle() {
    if (now) { stop(); return; }
    host.stopDrawing();
    const choice = await host.chooseWindow();
    if (!choice || now) return;
    try {
      win32 ??= loadWin32();
      open(choice);
    } catch (err) {
      console.error('Presenting failed:', err);
      stop();
      dialog.showErrorBox('The presentation window could not be opened', err.message);
    }
  }

  function open({ id }) {
    const win = new BrowserWindow({
      title: PRESENTER_TITLE,
      icon: host.icon,
      show: false,
      frame: false,
      thickFrame: false,
      hasShadow: false,
      roundedCorners: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      enableLargerThanScreen: true,
      backgroundColor: '#161a1d',
      webPreferences: { ...host.webPreferences, backgroundThrottling: false }, // it is always covered
    });
    host.prepare(win);
    const current = {
      win, id, own: handleOf(win), outline: createOutline(), target: Number(id.split(':')[1]), frame: '', timer: 0, atBottom: false,
      hdr: null, hdrState: '', turn: 0,
    };
    now = current;
    win.on('page-title-updated', (e) => e.preventDefault());
    win.on('closed', () => { if (now === current) stop(); });
    win.webContents.on('render-process-gone', () => { if (now === current) stop(); });
    // Teams brings a window to the front when it is chosen: step back behind the real one.
    win.on('focus', () => setTimeout(() => {
      if (now !== current || !win32.exists(current.target) || win32.isMinimized(current.target)) return;
      win32.putBehind(current.own, current.target);
      win32.activate(current.target);
    }, 200));
    win.loadFile(path.join(host.src, 'presenter', 'index.html'));
  }

  function createOutline() {
    const win = new BrowserWindow({
      ...host.floating, title: '', focusable: false, thickFrame: false,
      resizable: true, // or Windows keeps it at its first size; the mouse goes through it anyway
      enableLargerThanScreen: true,
      webPreferences: host.webPreferences,
    });
    host.prepare(win);
    win.setIgnoreMouseEvents(true);
    win.setContentProtection(true); // for the user only: not in screen shares or screenshots
    win.loadFile(path.join(host.src, 'outline', 'index.html'));
    const outline = { win, own: handleOf(win), ready: false, look: '' };
    win.webContents.once('did-finish-load', () => { outline.ready = true; });
    return outline;
  }

  /** In front of the real window only, so that it goes behind other apps together with it.
   *  While drawing, in front of the drawing layer, as a whiteboard would cover it. */
  function placeOutline(at) {
    const { outline, target } = now;
    if (!outline.ready || outline.win.isDestroyed()) return;
    const { outline: wanted, color, thickness } = host.settings();
    if (!wanted) { if (outline.win.isVisible()) outline.win.hide(); return; }
    const screens = screen.getAllDisplays().map((d) => ({
      bounds: screen.dipToScreenRect(null, d.bounds), workArea: screen.dipToScreenRect(null, d.workArea),
    }));
    const display = screen.getDisplayMatching(screen.screenToDipRect(null, at));
    const place = outlineBox(at, Math.round(thickness * display.scaleFactor), screens);
    if (!place) { outline.win.hide(); return; }
    const look = { square: place.square, color, thickness };
    if (JSON.stringify(look) !== outline.look) {
      outline.look = JSON.stringify(look);
      outline.win.webContents.send('present:outline', look);
    }
    if (!outline.win.isVisible()) outline.win.showInactive();
    const layer = host.drawingOn(display.id);
    const behind = layer ? handleOf(layer) : target;
    const box = win32.bounds(outline.own);
    const moved = !box || Object.keys(box).some((k) => box[k] !== place.box[k]);
    if (moved || !win32.isRightBehind(behind, outline.own)) win32.putInFront(outline.own, behind, place.box);
  }

  /** Keep up with the real window, and with the settings. */
  function follow() {
    const { win, own, target } = now;
    const { fps } = host.settings();
    if (now.fps !== fps) { now.fps = fps; win.webContents.send('present:fps', fps); }
    if (!win32.exists(target)) { stop(); return; }
    if (win32.isMinimized(target)) { // keep showing the last picture, out of the way
      if (!now.atBottom) win32.putAtBottom(own);
      if (!now.outline.win.isDestroyed()) now.outline.win.hide();
      now.atBottom = true;
      return;
    }
    now.atBottom = false;
    const at = win32.bounds(target);
    if (!at || at.width < 1 || at.height < 1) return;
    now.at = at;
    if (now.timer && ++now.turn % CHECK_HDR === 0 && hdrStateOf(target) !== now.hdrState) win.webContents.send('present:restart');
    // Where each display's drawings go, in pixels of this window.
    const displays = screen.getAllDisplays().map(({ id, bounds, scaleFactor }) => {
      const corner = screen.dipToScreenPoint({ x: bounds.x, y: bounds.y });
      return { id, x: corner.x - at.x, y: corner.y - at.y, scale: scaleFactor };
    });
    const frame = JSON.stringify([at, displays]);
    if (frame !== now.frame) {
      now.frame = frame;
      win32.putBehind(own, target, at);
      win.webContents.send('present:frame', { width: at.width, height: at.height, displays });
    } else if (!win32.isRightBehind(own, target)) win32.putBehind(own, target);
    if (now.timer) placeOutline(at);
  }

  function stop() {
    const was = now;
    now = null;
    if (!was) return;
    clearInterval(was.timer);
    was.hdr?.close();
    for (const win of [was.win, was.outline.win]) if (!win.isDestroyed()) win.destroy();
    host.changed();
  }

  const isOurs = (e) => now && e.sender === now.win.webContents;
  /** What the page has to show. On HDR monitors it asks us for each picture. */
  ipcMain.handle('present:source', async (e) => {
    if (!isOurs(e)) return null;
    const mine = now;
    mine.hdr?.close();
    mine.hdr = null;
    mine.hdrState = hdrStateOf(mine.target);
    const hdr = await followHdrWindow(mine.target);
    if (now !== mine) { hdr?.close(); return null; } // stopped meanwhile
    mine.hdr = hdr;
    return { id: mine.id, hdr: Boolean(hdr), fps: mine.fps = host.settings().fps };
  });
  ipcMain.handle('present:picture', (e) => (isOurs(e) ? now.hdr?.next() : null));
  // The picture is running: show the window and start sending it drawings.
  ipcMain.on('present:playing', (e) => {
    if (!isOurs(e) || now.timer) return;
    follow();
    if (!now) return;
    now.win.showInactive();
    now.frame = ''; // showing it may have moved it
    follow();
    if (!now) return;
    now.timer = setInterval(follow, FOLLOW_MS);
    win32.activate(now.target);
    host.changed();
    host.started();
  });
  ipcMain.on('present:failed', (e, message) => {
    if (!isOurs(e)) return;
    stop();
    dialog.showErrorBox('That window could not be presented', `${message}\nIt may have been closed. Try again, or choose another window.`);
  });

  return {
    toggle,
    stop,
    get window() { return now?.win ?? null; },
    get targetHandle() { return now?.target ?? null; },
    get outline() { return now?.outline.win ?? null; },
    get active() { return Boolean(now?.timer); },
    /** Where the real window is on the screen. */
    get region() { return now?.timer && now.at ? screen.screenToDipRect(null, now.at) : null; },
    pets(message) { if (now?.timer) now.win.webContents.send('pets:mirror', message); },
    ink(message) { if (now?.timer) now.win.webContents.send('present:ink', message); },
  };
}
