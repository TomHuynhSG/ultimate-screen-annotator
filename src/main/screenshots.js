import {
  app, BrowserWindow, desktopCapturer, dialog, ipcMain, nativeImage, screen, shell, systemPreferences,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { copyPng, copyText, heldDrawings, holdDrawings } from './copy.js';
import { lastSaveAs, newFile } from './files.js';
import { captureHdrDisplay, captureHdrWindow } from './hdr.js';
import { REGISTER_URL, deleteFromImgur, uploadToImgur } from './imgur.js';
import { createRecorder } from './recorder.js';
import { loadWin32 } from './win32.js';

const isMac = process.platform === 'darwin';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));

/**
 * Taking screenshots, choosing what to capture, and the editor windows.
 * `host` is what main.js provides: windows, settings and drawing state.
 */
export function createScreenshots(host) {
  let busy = false;
  let win32 = null;
  let picker = null;          // { windows, finish(result), shots, purpose } while choosing
  const editors = new Map();  // webContents id -> { win, png, file, dirty, focused, asking, closing }
  const recorder = createRecorder({ ...host, reveal, updateCover });

  /** Screen drawings would float over our own windows, so hide them meanwhile. */
  function updateCover() {
    host.setCovered(Boolean(picker) || [...editors.values()].some((e) => e.focused || e.asking) || recorder.covering);
  }

  // --------------------------------------------------------------- capture

  async function permitted() {
    if (!isMac || systemPreferences.getMediaAccessStatus('screen') === 'granted') return true;
    // Asking for sources makes macOS show its own prompt the first time.
    await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }).catch(() => {});
    if (systemPreferences.getMediaAccessStatus('screen') === 'granted') return true;
    const { response } = await dialog.showMessageBox({
      type: 'info',
      message: 'Allow screen recording to take screenshots',
      detail: 'Turn on Ultimate Screen Annotator in System Settings > Privacy & Security > Screen Recording, then reopen the app.',
      buttons: ['Open System Settings', 'Not now'],
      cancelId: 1,
    });
    if (response === 0) {
      shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture');
    }
    return false;
  }

  /** Screen drawings are part of the picture; our toolbar and the pets never are. */
  async function captureDisplays(displays) {
    const mustHide = host.toolbar()?.isVisible()
      && (isMac || !host.settings().toolbar.hideFromCapture);
    if (mustHide) host.toolbar().hide();
    if (host.hidePets(true) || mustHide) await sleep(150);
    try {
      const hdr = new Map(await Promise.all(displays.map(async (d) => [d, await captureHdrDisplay(d)])));
      const shots = [];
      const bySize = Map.groupBy(displays, (d) => {
        const px = (n) => Math.round(n * d.scaleFactor);
        return `${px(d.size.width)}x${px(d.size.height)}`;
      });
      for (const [size, group] of bySize) {
        const [width, height] = size.split('x').map(Number);
        const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width, height } });
        for (const display of group) {
          const source = sources.find((s) => s.display_id === String(display.id))
            ?? (sources.length === 1 ? sources[0] : null);
          const image = hdr.get(display) ?? source?.thumbnail;
          if (source && !image.isEmpty()) shots.push({ display, image, source: source.id });
        }
      }
      if (!shots.length) throw new Error('The system did not return a picture of the screen.');
      return shots;
    } finally {
      host.hidePets(false);
      if (mustHide) host.showToolbar();
    }
  }

  /**
   * A full-width strip of a display around height `y`, for finding lines of text.
   * Null if not allowed (macOS): fitting the highlighter is not worth a prompt.
   */
  async function strip(display, y) {
    if (isMac && systemPreferences.getMediaAccessStatus('screen') !== 'granted') return null;
    const scale = display.scaleFactor;
    const [source] = (await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: Math.round(display.size.width * scale), height: Math.round(display.size.height * scale) },
    })).filter((s, _i, all) => all.length === 1 || s.display_id === String(display.id));
    if (!source || source.thumbnail.isEmpty()) return null;
    const { width, height } = source.thumbnail.getSize();
    const top = clamp(Math.round((y - 200) * scale), 0, height - 1);
    const rows = Math.min(Math.round(400 * scale), height - top);
    const data = source.thumbnail.crop({ x: 0, y: top, width, height: rows }).toBitmap();
    return { data, width, height: rows, top, scale };
  }

  /** Screenshot an 'area', 'window' or 'screen', or record a 'gif' or 'video'. */
  async function start(mode) {
    const recording = mode === 'gif' || mode === 'video';
    if (recording && recorder.active) { recorder.stop(); return; }
    if (picker) { picker.finish(null); return; } // pressing the shortcut again cancels
    if (busy) return;
    busy = true;
    try {
      if (!await permitted()) return;
      const here = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
      let result;
      if (mode === 'window') {
        host.stopDrawing();
        result = await (canPoint() ? pointAtWindow(here) : pickWindow(here));
      } else if (recording) {
        // Drawing goes on: explaining something with a pen is worth recording.
        const area = await pickArea(await captureDisplays(screen.getAllDisplays()), here, mode);
        host.resumeDrawing();
        if (area) recorder.start(area, mode);
        return;
      } else {
        // Capture before leaving drawing mode, which would close a whiteboard.
        const shots = await captureDisplays(mode === 'area' ? screen.getAllDisplays() : [here]);
        host.stopDrawing();
        result = mode === 'area' ? await pickArea(shots, here) : shots[0];
      }
      if (result) openEditor(result.image, result.display);
    } catch (err) {
      console.error('Screenshot failed:', err);
      dialog.showErrorBox(recording ? 'The recording could not be started' : 'The screenshot could not be taken', err.message);
    } finally {
      busy = false;
    }
  }

  /** Let the user pick a window for something other than a screenshot: { id }, or null. */
  async function chooseWindow() {
    if (picker) { picker.finish(null); return null; }
    if (busy) return null;
    busy = true;
    try {
      return await pickWindow(screen.getDisplayNearestPoint(screen.getCursorScreenPoint()), 'present');
    } finally {
      busy = false;
    }
  }

  // --------------------------------------------------------------- choosing

  function choose(windows, extra = {}) {
    return new Promise((resolve) => {
      picker = {
        ...extra,
        windows,
        finish(result) {
          if (!picker) return;
          picker = null;
          for (const win of windows) if (!win.isDestroyed()) win.destroy();
          updateCover();
          resolve(result);
        },
      };
      for (const win of windows) win.on('closed', () => picker?.finish(null));
      updateCover();
    });
  }

  /** Freeze every display and let the user drag a rectangle on one of them. */
  function pickArea(shots, here, purpose = 'shot') {
    const windows = shots.map(({ display }) => {
      const win = new BrowserWindow({
        ...host.floating,
        transparent: false,
        backgroundColor: '#000000',
        ...display.bounds,
        enableLargerThanScreen: true,
        webPreferences: host.webPreferences,
      });
      host.prepare(win);
      host.floatAbove(win, 2);
      win.setBounds(display.bounds);
      win.loadFile(path.join(host.src, 'picker', 'area.html'), { query: { for: purpose } });
      return win;
    });
    return choose(windows, { shots, here, purpose });
  }

  /** Finding out where the windows of other apps are has only been built for Windows. */
  function canPoint() {
    if (process.platform !== 'win32' || host.settings().screenshot.windowPicker !== 'point') return false;
    try {
      win32 ??= loadWin32();
      return true;
    } catch (err) {
      console.error('Cannot look up windows, so showing the list:', err);
      return false;
    }
  }

  /** Cover every display with a see-through window, on which the window under the mouse lights up. */
  function pointAtWindow(here) {
    const displays = screen.getAllDisplays();
    const windows = displays.map((display) => {
      const win = new BrowserWindow({
        ...host.floating, ...display.bounds, enableLargerThanScreen: true, webPreferences: host.webPreferences,
      });
      host.prepare(win);
      host.floatAbove(win, 2);
      win.setBounds(display.bounds);
      win.loadFile(path.join(host.src, 'picker', 'point.html'));
      return win;
    });
    return choose(windows, { shots: displays.map((display) => ({ display })), here, purpose: 'shot' });
  }

  /** The windows on a display, front to back, in its own coordinates. */
  function windowsOn(display) {
    // Our own cannot be chosen. Those that float are ignored; the others do cover what is behind them.
    const own = new Map(BrowserWindow.getAllWindows().map((w) => [Number(w.getMediaSourceId().split(':')[1]), w.isMinimizable()]));
    const area = screen.dipToScreenRect(null, display.bounds), scale = display.scaleFactor;
    const windows = [];
    for (const { hwnd, name } of win32.list()) {
      if (own.get(hwnd) === false) continue;
      const b = win32.bounds(hwnd);
      if (!b || b.width < 1 || b.height < 1 || b.x >= area.x + area.width || b.y >= area.y + area.height
        || b.x + b.width <= area.x || b.y + b.height <= area.y) continue;
      windows.push({
        id: own.has(hwnd) ? null : `window:${hwnd}:0`,
        name,
        x: (b.x - area.x) / scale,
        y: (b.y - area.y) / scale,
        width: b.width / scale,
        height: b.height / scale,
      });
    }
    return windows;
  }

  function pickWindow(here, purpose = 'shot') {
    const area = here.workArea;
    const width = Math.min(980, area.width - 40), height = Math.min(680, area.height - 40);
    const win = new BrowserWindow({
      width,
      height,
      x: Math.round(area.x + (area.width - width) / 2),
      y: Math.round(area.y + (area.height - height) / 2),
      title: 'Choose a window',
      icon: host.icon,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      alwaysOnTop: true,
      show: false,
      backgroundColor: '#20262a',
      webPreferences: host.webPreferences,
    });
    host.prepare(win);
    win.loadFile(path.join(host.src, 'picker', 'windows.html'), { query: { for: purpose } });
    win.once('ready-to-show', () => reveal(win));
    return choose([win], { here, purpose });
  }

  function reveal(win) {
    win.show();
    if (isMac) app.focus({ steal: true });
    win.focus();
  }

  async function listWindows() {
    const own = new Set(BrowserWindow.getAllWindows().map((w) => w.getMediaSourceId().split(':')[1]));
    const sources = await desktopCapturer.getSources({
      types: ['window'], thumbnailSize: { width: 440, height: 280 }, fetchWindowIcons: true,
    });
    return sources
      .filter((s) => s.name && !own.has(s.id.split(':')[1]))
      .map((s) => ({
        id: s.id,
        name: s.name,
        picture: s.thumbnail.isEmpty() ? null : s.thumbnail.toDataURL(),
        icon: s.appIcon && !s.appIcon.isEmpty() ? s.appIcon.toDataURL() : null,
      }));
  }

  // ---------------------------------------------------------------- editor

  function openEditor(image, display) {
    const { autoCopy } = host.settings().screenshot;
    const png = image.toPNG();
    const copied = autoCopy && copyPng(png).then(() => true, (err) => {
      console.error('Could not copy the screenshot:', err);
      return false;
    });

    const area = display.workArea;
    const size = image.getSize();
    const width = Math.round(clamp(size.width / display.scaleFactor + 184, Math.min(780, area.width), area.width * 0.9));
    const height = Math.round(clamp(size.height / display.scaleFactor + 190, Math.min(660, area.height), area.height * 0.9));
    const win = new BrowserWindow({
      width,
      height,
      x: Math.round(area.x + (area.width - width) / 2),
      y: Math.round(area.y + (area.height - height) / 2),
      minWidth: 640,
      minHeight: Math.min(600, area.height),
      title: 'Screenshot',
      icon: host.icon,
      show: false,
      backgroundColor: '#161a1d',
      webPreferences: host.webPreferences,
    });
    host.prepare(win);
    const id = win.webContents.id;
    const entry = {
      win, unit: display.scaleFactor, png, copied, file: null, dirty: false, focused: false, asking: false, closing: false,
    };
    editors.set(id, entry);
    win.loadFile(path.join(host.src, 'editor', 'index.html'));
    win.once('ready-to-show', () => reveal(win));
    win.on('focus', () => { entry.focused = true; updateCover(); });
    win.on('blur', () => { entry.focused = false; updateCover(); });
    win.webContents.on('render-process-gone', () => win.destroy());
    win.on('close', (e) => {
      if (!entry.dirty || entry.closing) return;
      e.preventDefault(); // let a copy that is still running finish, then ask if needed
      win.webContents.send('shot:closing');
    });
    win.on('closed', () => { editors.delete(id); updateCover(); });
  }

  async function ask(entry, show) {
    entry.asking = true;
    try { return await show(); } finally { entry.asking = false; if (editors.size) updateCover(); }
  }

  async function save(entry, png, as) {
    let file = entry.file;
    try {
      if (as || !file) {
        if (as) {
          const last = await lastSaveAs(host.settings());
          const suggested = file ? path.join(last ?? path.dirname(file), path.basename(file)) : newFile(host.settings(), 'Screenshot', 'png', last ?? undefined);
          const { canceled, filePath } = await ask(entry, () => dialog.showSaveDialog(entry.win, {
            defaultPath: suggested,
            filters: [{ name: 'PNG image', extensions: ['png'] }, { name: 'JPEG image', extensions: ['jpg', 'jpeg'] }],
          }));
          if (canceled || !filePath) return { canceled: true };
          file = filePath;
        } else file = newFile(host.settings(), 'Screenshot', 'png');
      }
      const data = Buffer.from(png);
      const jpeg = /\.jpe?g$/i.test(file);
      await fs.promises.writeFile(file, jpeg ? nativeImage.createFromBuffer(data).toJPEG(92) : data);
      entry.file = file;
      if (as) host.savedAs(path.dirname(file));
      return { file };
    } catch (err) {
      return { error: err.message };
    }
  }

  async function close(entry, dirty) {
    entry.dirty = dirty;
    if (dirty) {
      const { response } = await ask(entry, () => dialog.showMessageBox(entry.win, {
        type: 'question',
        message: 'Save this screenshot before closing?',
        detail: 'Your annotations have not been saved or copied.',
        buttons: ['Save', 'Close without saving', 'Cancel'],
        defaultId: 0,
        cancelId: 2,
      }));
      if (response === 2) return;
      if (response === 0) { entry.win.webContents.send('shot:save-and-close'); return; }
    }
    entry.closing = true;
    if (!entry.win.isDestroyed()) entry.win.close();
  }

  // -------------------------------------------------------------- messages

  const editorOf = (e) => editors.get(e.sender.id);
  const pickerWindow = (e) => picker?.windows.find((w) => w.webContents === e.sender);

  ipcMain.handle('picker:image', (e) => {
    const win = pickerWindow(e);
    return win ? picker.shots[picker.windows.indexOf(win)].image.toJPEG(92) : null;
  });
  ipcMain.on('picker:shown', (e) => {
    const win = pickerWindow(e);
    if (!win) return;
    const isHere = picker.shots[picker.windows.indexOf(win)].display.id === picker.here.id;
    if (isHere) reveal(win); else win.showInactive();
    win.moveTop();
  });
  ipcMain.on('picker:area', (e, box) => {
    const win = pickerWindow(e);
    if (!win) return;
    const { image, display, source } = picker.shots[picker.windows.indexOf(win)];
    if (picker.purpose === 'gif' || picker.purpose === 'video') { picker.finish({ display, source, box }); return; }
    const { width, height } = image.getSize();
    const x = clamp(Math.round(box.x * width), 0, width - 1);
    const y = clamp(Math.round(box.y * height), 0, height - 1);
    const crop = {
      x,
      y,
      width: clamp(Math.round((box.x + box.width) * width) - x, 1, width - x),
      height: clamp(Math.round((box.y + box.height) * height) - y, 1, height - y),
    };
    picker.finish({ image: image.crop(crop), display });
  });
  /** Where the picture will be shown: on the display where the window was clicked. */
  const displayOf = (e) => picker.shots?.[picker.windows.indexOf(pickerWindow(e))].display ?? picker.here;
  ipcMain.handle('picker:point-windows', (e) => {
    if (!pickerWindow(e) || !picker.shots || !win32) return { windows: [], cursor: null };
    const display = displayOf(e), { x, y } = screen.getCursorScreenPoint();
    const here = screen.getDisplayNearestPoint({ x, y }).id === display.id;
    return { windows: windowsOn(display), cursor: here ? { x: x - display.bounds.x, y: y - display.bounds.y } : null };
  });
  ipcMain.handle('picker:windows', (e) => (pickerWindow(e) ? listWindows() : []));
  ipcMain.on('picker:window', (e, png) => {
    if (!pickerWindow(e) || picker.purpose !== 'shot') return;
    const image = nativeImage.createFromBuffer(Buffer.from(png));
    picker.finish(image.isEmpty() ? null : { image, display: displayOf(e) });
  });
  /** On an HDR monitor the picture is taken here; false means that the page has to do it. */
  ipcMain.handle('picker:hdr-window', async (e, id) => {
    const hwnd = /^window:(\d+):\d+$/.exec(id)?.[1];
    if (!hwnd || !pickerWindow(e) || picker.purpose !== 'shot') return false;
    const image = await captureHdrWindow(Number(hwnd));
    if (!image) return false;
    if (pickerWindow(e)) picker.finish({ image, display: displayOf(e) }); // unless cancelled meanwhile
    return true;
  });
  ipcMain.on('picker:present', (e, id) => {
    if (pickerWindow(e) && picker.purpose === 'present' && /^window:\d+:\d+$/.test(id)) picker.finish({ id });
  });
  ipcMain.on('picker:cancel', (e) => { if (pickerWindow(e)) picker.finish(null); });

  ipcMain.handle('shot:get', async (e) => {
    const entry = editorOf(e);
    if (!entry) return null;
    const { png, copied, unit } = entry;
    entry.png = null; // the window has it now
    return { png, copied: await copied, unit };
  });
  ipcMain.handle('shot:copy', async (e, png) => {
    if (editorOf(e)) await copyPng(Buffer.from(png), true);
  });
  // Drawings copied in one editor can be pasted in any other.
  ipcMain.handle('shot:hold', (e, drawings) => (editorOf(e) ? holdDrawings(drawings) : null));
  ipcMain.handle('shot:held', (e) => (editorOf(e) ? heldDrawings() : null));
  ipcMain.handle('shot:save', (e, { png, as }) => {
    const entry = editorOf(e);
    return entry ? save(entry, png, as) : { canceled: true };
  });
  // ---- Imgur: only ever on the user's click
  ipcMain.handle('imgur:upload', async (e, png) => {
    const entry = editorOf(e);
    const { imgurClientId } = host.settings().screenshot;
    if (!entry || !imgurClientId) return { error: 'Add your Imgur Client ID first.' };
    try {
      entry.imgur = await uploadToImgur(Buffer.from(png), imgurClientId);
      const { page, image } = entry.imgur;
      const copied = await copyText(image).then(() => true, () => false);
      return { page, image, copied };
    } catch (err) {
      return { error: err.message };
    }
  });
  ipcMain.handle('imgur:delete', async (e) => {
    const entry = editorOf(e);
    if (!entry?.imgur) return { error: 'There is nothing to delete.' };
    try {
      await deleteFromImgur(entry.imgur.deleteHash, host.settings().screenshot.imgurClientId);
      entry.imgur = null;
      return {};
    } catch (err) {
      return { error: err.message };
    }
  });
  ipcMain.handle('imgur:copy', (e, which) => {
    const link = editorOf(e)?.imgur?.[which === 'page' ? 'page' : 'image'];
    return link ? copyText(link) : undefined;
  });
  ipcMain.on('imgur:open', (e, which) => {
    const link = which === 'register' ? REGISTER_URL : editorOf(e)?.imgur?.[which === 'page' ? 'page' : 'image'];
    if (link) shell.openExternal(link);
  });
  ipcMain.on('shot:show-file', (e) => {
    const file = editorOf(e)?.file;
    if (file) shell.showItemInFolder(file);
  });
  ipcMain.on('shot:dirty', (e, dirty) => { const entry = editorOf(e); if (entry) entry.dirty = dirty; });
  ipcMain.on('shot:close', (e, dirty) => { const entry = editorOf(e); if (entry) close(entry, dirty); });

  return {
    start,
    chooseWindow,
    strip,
    editors,
    recorder,
    get picker() { return picker; },
    windows: () => [...editors.values()].map((e) => e.win),
    hasUnsaved: () => [...editors.values()].some((e) => e.dirty),
    /** Close everything without asking; used when quitting. */
    dispose() {
      picker?.finish(null);
      recorder.dispose();
      for (const e of editors.values()) e.win.destroy();
    },
  };
}
