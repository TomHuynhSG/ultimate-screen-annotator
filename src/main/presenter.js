// The presentation window: a live copy of another app's window with the drawings on it.
// It hides right behind that window and follows it, so it can be shared in a call
// in its place, while the user keeps working in the real one.
import { BrowserWindow, dialog, ipcMain, screen } from 'electron';
import path from 'node:path';
import { loadWin32 } from './win32.js';

export const PRESENTER_TITLE = 'Presentation window';
const FOLLOW_MS = 50;

export function createPresenter(host) {
  let win32 = null;
  let now = null; // { win, own, target, id, timer, frame, atBottom } while presenting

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
      win, id, own: Number(win.getNativeWindowHandle().readBigInt64LE()), target: Number(id.split(':')[1]), frame: '', timer: 0, atBottom: false,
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

  /** Keep up with the real window. */
  function follow() {
    const { win, own, target } = now;
    if (!win32.exists(target)) { stop(); return; }
    if (win32.isMinimized(target)) { // keep showing the last picture, out of the way
      if (!now.atBottom) win32.putAtBottom(own);
      now.atBottom = true;
      return;
    }
    now.atBottom = false;
    const at = win32.bounds(target);
    if (!at || at.width < 1 || at.height < 1) return;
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
  }

  function stop() {
    const was = now;
    now = null;
    if (!was) return;
    clearInterval(was.timer);
    if (!was.win.isDestroyed()) was.win.destroy();
    host.changed();
  }

  const isOurs = (e) => now && e.sender === now.win.webContents;
  ipcMain.handle('present:source', (e) => (isOurs(e) ? now.id : null));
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
    get active() { return Boolean(now?.timer); },
    ink(message) { if (now?.timer) now.win.webContents.send('present:ink', message); },
  };
}
