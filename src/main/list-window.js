// The lists to choose an emoji or a shape from while drawing on the screen: a small window beside the toolbar.
// It is made when first needed, and goes when drawing stops. An audience never sees it.
import { BrowserWindow, ipcMain, screen } from 'electron';
import path from 'node:path';

const WIDTH = 388, HEIGHT = 512, GAP = 4;

/**
 * name:            of the messages, and page: the folder with its page
 * current():       what is chosen now
 * settings():      all settings
 * toolbarBounds(): of the toolbar, or null while it is hidden
 * choose(id):      the user's choice
 * done():          the list has closed, so the keyboard can go back to the drawing layer
 */
export function createListWindow({ name, page, current, ...host }) {
  let win = null, ready = false, open = false;

  /** Beside the toolbar, or at the mouse if that is hidden or on another screen. */
  function place() {
    const cursor = screen.getCursorScreenPoint(), display = screen.getDisplayNearestPoint(cursor), area = display.workArea;
    const width = Math.min(WIDTH, area.width), height = Math.min(HEIGHT, area.height);
    const bar = host.toolbarBounds();
    let x = cursor.x + 12, y = cursor.y + 12;
    if (bar && screen.getDisplayMatching(bar).id === display.id) {
      const right = bar.x + bar.width + GAP, above = bar.y - GAP - height;
      if (host.settings().toolbar.orientation === 'horizontal') {
        x = bar.x;
        y = above >= area.y ? above : bar.y + bar.height + GAP;
      } else {
        x = right + width <= area.x + area.width ? right : bar.x - GAP - width;
        y = bar.y;
      }
    }
    return {
      x: Math.round(Math.max(area.x, Math.min(x, area.x + area.width - width))),
      y: Math.round(Math.max(area.y, Math.min(y, area.y + area.height - height))),
      width,
      height,
    };
  }

  function create() {
    ready = false;
    win = new BrowserWindow({ ...host.floating, title: '', width: WIDTH, height: HEIGHT, webPreferences: host.webPreferences });
    host.prepare(win);
    host.floatAbove(win, 1);
    win.setContentProtection(true);
    win.on('blur', () => close(false)); // the user went on drawing
    win.loadFile(path.join(host.src, page, 'index.html'));
  }

  function show() {
    if (!open || !ready) return;
    win.webContents.send(`${name}:open`, current());
    win.setBounds(place());
    win.show();
    win.focus();
    win.moveTop();
  }

  function close(done = true) {
    if (!open) return;
    open = false;
    win.hide();
    if (done) host.done();
  }

  const ours = (e) => Boolean(win) && !win.isDestroyed() && e.sender === win.webContents;
  ipcMain.on(`${name}:ready`, (e) => { if (ours(e)) { ready = true; show(); } });
  ipcMain.on(`${name}:close`, (e) => { if (ours(e)) close(); });
  ipcMain.on(`${name}:choose`, (e, id) => { if (ours(e)) host.choose(id); });

  return {
    toggle() {
      if (open) { close(); return; }
      open = true;
      if (win) show(); else create();
    },
    close,
    /** Drawing has stopped: give the memory back. */
    dispose() {
      open = false;
      win?.destroy();
      win = null;
    },
    get window() { return win; },
    get isOpen() { return open; },
  };
}
