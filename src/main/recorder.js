// Recording a part of the screen as a GIF or a video: the outline and small bar shown meanwhile,
// and the window with the result. The pictures are taken and packed in src/gif/worker.js and
// src/video/worker.js.
import { BrowserWindow, dialog, ipcMain, nativeImage, powerSaveBlocker, shell, systemPreferences } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { copyFile } from './copy.js';
import { newFile } from './files.js';
import { recordHdr } from './hdr.js';

/** `limit` is in ms. GIFs get very large; a video goes to disk while it is made, but a forgotten one should not fill it. */
const KINDS = {
  gif: { extension: 'gif', name: 'GIF image', limit: 120_000 },
  video: { extension: 'mp4', name: 'MP4 video', limit: 3 * 3600_000 },
};
const EDGE = 3;         // thickness of the outline
const BAR = { width: 370, height: 56 };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));

/** Under the recorded area, or above it, or else inside it. */
function barPlace(region, area) {
  const gap = EDGE + 5, { width, height } = BAR;
  const below = region.y + region.height + gap, above = region.y - gap - height;
  const y = below + height <= area.y + area.height ? below
    : above >= area.y ? above : area.y + area.height - height - gap;
  return {
    x: Math.round(clamp(region.x + (region.width - width) / 2, area.x, area.x + area.width - width)),
    y: Math.round(Math.max(area.y, y)),
    width,
    height,
  };
}

/**
 * A video on its way to disk. It has another name until it is complete. Writes happen at once,
 * about one per second, so they are always in order and nothing is left to do when quitting.
 */
function createFile(settings, extension) {
  const file = newFile(settings, 'Recording', extension), unfinished = `${file}.part`;
  const handle = fs.openSync(unfinished, 'wx');
  let size = 0;
  return {
    write(data, start) {
      const put = (bytes, at) => {
        for (let done = 0; done < bytes.length;) done += fs.writeSync(handle, bytes, done, bytes.length - done, at + done);
      };
      put(Buffer.from(data), size);
      size += data.byteLength;
      if (start) put(start.data, start.at);
    },
    keep() {
      fs.closeSync(handle);
      fs.renameSync(unfinished, file);
      return file;
    },
    discard() {
      try {
        fs.closeSync(handle);
        fs.rmSync(unfinished);
      } catch (err) {
        console.error('Could not remove the unfinished recording:', err);
      }
    },
  };
}

export function createRecorder(host) {
  let now = null;             // { kind, job, display, bar, outline, hdr, file, awake } while recording
  const viewers = new Map();  // webContents id -> { win, file, copied, info, focused, asking }

  // ------------------------------------------------------------- recording

  /** A see-through window that is not in the recording itself. */
  function floatingWindow(bounds, folder, page, options = {}) {
    const win = new BrowserWindow({
      ...host.floating,
      focusable: false,
      enableLargerThanScreen: true,
      ...bounds,
      webPreferences: { ...host.webPreferences, backgroundThrottling: false },
      ...options,
    });
    host.prepare(win);
    host.floatAbove(win, 2);
    win.setContentProtection(true);
    win.setBounds(bounds); // again: Windows can mis-size it when displays differ in scale
    win.loadFile(path.join(host.src, folder, page));
    return win;
  }

  /** `box` is the part of the display to record, in fractions of it; `kind` is 'gif' or 'video'. */
  function start({ display, source, box }, kind) {
    const { fps, sound = false, microphone = false } = host.settings()[kind];
    const file = kind === 'video' ? createFile(host.settings(), KINDS.video.extension) : null;
    const { bounds, workArea } = display;
    const x = Math.floor(bounds.x + box.x * bounds.width), y = Math.floor(bounds.y + box.y * bounds.height);
    const region = {
      x,
      y,
      width: Math.ceil(bounds.x + (box.x + box.width) * bounds.width) - x,
      height: Math.ceil(bounds.y + (box.y + box.height) * bounds.height) - y,
    };
    const outline = floatingWindow({
      x: x - EDGE, y: y - EDGE, width: region.width + 2 * EDGE, height: region.height + 2 * EDGE,
    }, 'outline', 'index.html');
    outline.setIgnoreMouseEvents(true);
    outline.webContents.once('did-finish-load', () => {
      outline.webContents.send('present:outline', { square: true, color: '#e5322d', thickness: EDGE });
      outline.showInactive();
    });
    const bar = floatingWindow(barPlace(region, workArea), 'gif', 'record.html');
    bar.once('ready-to-show', () => { bar.showInactive(); raise(); });
    bar.webContents.on('render-process-gone', () => { if (now?.bar === bar) fail('The recording stopped unexpectedly.'); });
    now = {
      kind,
      job: { kind, source, box, fps, sound: sound && process.platform === 'win32', microphone, limit: KINDS[kind].limit },
      display,
      bar,
      outline,
      file,
      awake: kind === 'video' ? powerSaveBlocker.start('prevent-display-sleep') : null,
    };
    host.changed();
  }

  /** Finish: the bar answers with the GIF, or with the last part of the video. */
  function stop() { now?.bar.webContents.send('gif:stop'); }

  function end() {
    const was = now;
    now = null;
    if (!was) return;
    was.hdr?.close();
    was.file?.discard();
    if (was.awake !== null) powerSaveBlocker.stop(was.awake);
    for (const win of [was.bar, was.outline]) if (!win.isDestroyed()) win.destroy();
    host.changed();
  }

  function fail(message) {
    end();
    dialog.showErrorBox('The recording could not be made', message);
  }

  function raise() {
    if (!now) return;
    for (const win of [now.outline, now.bar]) if (!win.isDestroyed() && win.isVisible()) win.moveTop();
  }

  async function finished({ data, ...info }) {
    const { display, kind, file: video } = now;
    now.file = null; // not to be thrown away
    end();
    try {
      if (video) {
        view(video.keep(), { ...info, kind }, display);
        return;
      }
      const file = newFile(host.settings(), 'Recording', KINDS.gif.extension);
      await fs.promises.writeFile(file, Buffer.from(data));
      view(file, { ...info, kind, bytes: data.byteLength }, display);
    } catch (err) {
      dialog.showErrorBox('The recording could not be saved', err.message);
    }
  }

  // ------------------------------------------------------------- the result

  function view(file, info, display) {
    host.stopDrawing();
    const area = display.workArea;
    const width = Math.round(clamp(info.width / display.scaleFactor + 48, Math.min(720, area.width), area.width * 0.9));
    const height = Math.round(clamp(info.height / display.scaleFactor + 140, Math.min(360, area.height), area.height * 0.9));
    const win = new BrowserWindow({
      width,
      height,
      x: Math.round(area.x + (area.width - width) / 2),
      y: Math.round(area.y + (area.height - height) / 2),
      minWidth: Math.min(640, area.width),
      minHeight: 260,
      title: 'Recording',
      icon: host.icon,
      show: false,
      backgroundColor: '#161a1d',
      webPreferences: host.webPreferences,
    });
    host.prepare(win);
    const id = win.webContents.id;
    const entry = { win, file, info: { ...info, unit: display.scaleFactor }, copied: false, focused: false, asking: false };
    if (host.settings().screenshot.autoCopy) entry.copied = copy(entry).then(({ error }) => !error);
    viewers.set(id, entry);
    win.loadFile(path.join(host.src, 'gif', 'view.html'));
    win.once('ready-to-show', () => host.reveal(win));
    win.on('focus', () => { entry.focused = true; host.updateCover(); });
    win.on('blur', () => { entry.focused = false; host.updateCover(); });
    win.webContents.on('render-process-gone', () => win.destroy());
    win.on('closed', () => { viewers.delete(id); host.updateCover(); });
  }

  async function copy({ file, win }) {
    try {
      await copyFile(file, win);
      return {};
    } catch (err) {
      console.error('Could not copy the recording:', err);
      return { error: err.message };
    }
  }

  async function saveAs(entry) {
    entry.asking = true;
    try {
      const { canceled, filePath } = await dialog.showSaveDialog(entry.win, {
        defaultPath: entry.file, filters: [{ name: KINDS[entry.info.kind].name, extensions: [KINDS[entry.info.kind].extension] }],
      });
      if (canceled || !filePath) return { canceled: true };
      if (path.resolve(filePath) !== path.resolve(entry.file)) await fs.promises.copyFile(entry.file, filePath);
      entry.file = filePath;
      return { file: filePath };
    } catch (err) {
      return { error: err.message };
    } finally {
      entry.asking = false;
      host.updateCover();
    }
  }

  // -------------------------------------------------------------- messages

  const isBar = (e) => now && !now.bar.isDestroyed() && e.sender === now.bar.webContents;
  const viewerOf = (e) => viewers.get(e.sender.id);

  ipcMain.handle('gif:job', async (e) => {
    if (!isBar(e)) return null;
    const mine = now;
    // macOS asks only once. If the answer is no, the bar says that there is no microphone.
    if (mine.job.microphone && process.platform === 'darwin') await systemPreferences.askForMediaAccess('microphone').catch(() => {});
    if (now !== mine) return null; // discarded meanwhile
    const hdr = await recordHdr(mine.display, mine.job.box);
    if (now !== mine) hdr?.close(); // discarded meanwhile
    else mine.hdr = hdr;
    return { ...mine.job, hdr: Boolean(hdr) };
  });
  ipcMain.handle('gif:picture', (e) => (isBar(e) ? now.hdr?.next() : null));
  ipcMain.on('gif:stop', (e) => { if (isBar(e)) stop(); });
  ipcMain.on('gif:discard', (e) => { if (isBar(e)) end(); });
  ipcMain.on('gif:write', (e, { data, start: first }) => {
    if (!isBar(e) || !now.file) return;
    try {
      now.file.write(data, first);
    } catch (err) {
      fail(err.message); // such as a full disk
    }
  });
  ipcMain.on('gif:done', (e, gif) => { if (isBar(e)) finished(gif); });
  ipcMain.on('gif:failed', (e, message) => { if (isBar(e)) fail(message); });

  ipcMain.handle('gif:get', async (e) => {
    const entry = viewerOf(e);
    if (!entry) return null;
    // A video can be very large, so the window plays it from disk.
    const picture = entry.info.kind === 'gif' ? { data: await fs.promises.readFile(entry.file) } : { url: pathToFileURL(entry.file).href };
    return { ...entry.info, ...picture, file: entry.file, copied: await entry.copied };
  });
  ipcMain.handle('gif:copy', (e) => (viewerOf(e) ? copy(viewerOf(e)) : { error: '' }));
  ipcMain.handle('gif:save-as', (e) => (viewerOf(e) ? saveAs(viewerOf(e)) : { canceled: true }));
  ipcMain.handle('gif:delete', async (e) => {
    const entry = viewerOf(e);
    if (!entry) return {};
    try {
      await shell.trashItem(entry.file);
      entry.win.close();
      return {};
    } catch (err) {
      return { error: err.message };
    }
  });
  ipcMain.on('gif:show-file', (e) => { if (viewerOf(e)) shell.showItemInFolder(viewerOf(e).file); });
  ipcMain.on('gif:drag', (e) => {
    const entry = viewerOf(e);
    if (entry && fs.existsSync(entry.file)) {
      e.sender.startDrag({ file: entry.file, icon: nativeImage.createFromPath(host.icon).resize({ width: 48 }) });
    }
  });
  ipcMain.on('gif:close', (e) => viewerOf(e)?.win.close());

  return {
    start,
    stop,
    raise,
    get active() { return Boolean(now); },
    get kind() { return now?.kind ?? null; },
    get bar() { return now?.bar ?? null; },
    get outline() { return now?.outline ?? null; },
    viewers: () => [...viewers.values()].map((v) => v.win),
    /** One of our windows is in front, where drawings would be in the way. */
    get covering() { return [...viewers.values()].some((v) => v.focused || v.asking); },
    dispose() {
      end();
      for (const { win } of viewers.values()) win.destroy();
    },
  };
}
