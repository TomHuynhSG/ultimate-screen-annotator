// Everything the app puts on the clipboard.
import { app, clipboard, ClipboardItem } from 'electron';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { clipboardCount, copyFileWin32 } from './win32.js';

let lastCopy = Promise.resolve();

/** Copies happen in order, so the newest always wins. */
function inOrder(act) {
  lastCopy = lastCopy.catch(() => {}).then(act);
  return lastCopy;
}

// Drawings copied in a screenshot editor stay in the app, as the clipboard holds the whole
// picture for other apps. They can be pasted until something else is copied, anywhere.
let held = null; // { drawings, mark, times }

let left = 0; // how often the user went to another app
if (process.platform === 'darwin') app.on('did-resign-active', () => { left++; });

/** Tells whether the clipboard has changed. A Mac only tells that it may have. An object, so that tests can replace it. */
export const clipboardMark = { read: () => (process.platform === 'win32' ? clipboardCount() : left) };
const isHeld = () => Boolean(held) && held.mark === clipboardMark.read();

export const holdDrawings = (drawings) =>
  inOrder(() => { held = drawings && { drawings, mark: clipboardMark.read(), times: 0 }; });

/** { drawings, times }: what to paste, and how often that was done by now. Null if something else was copied since. */
export const heldDrawings = () => inOrder(() => {
  if (!isHeld()) { held = null; return null; }
  held.times++;
  return { drawings: held.drawings, times: held.times };
});

/** `automatic`: not something the user asked to copy, so copied drawings can still be pasted. */
function write(put, automatic = false) {
  return inOrder(async () => {
    const keep = automatic && isHeld();
    await put();
    if (keep) held.mark = clipboardMark.read(); else held = null;
  });
}

export const copyPng = (png, automatic) =>
  write(() => clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })]), automatic);
export const copyText = (text) => write(() => clipboard.writeText(text));

/** The system's own way of copying a file, which Electron lacks. An object, so that tests can replace it. */
export const fileClipboard = {
  async write(file, win) {
    if (process.platform === 'win32') copyFileWin32(file, win);
    else {
      await promisify(execFile)('osascript', [
        '-e', 'on run argv', '-e', 'set the clipboard to (POSIX file (item 1 of argv))', '-e', 'end run', file,
      ]);
    }
  },
};

/** Copy a file as Explorer does. A GIF pasted as a picture would no longer move. */
export const copyFile = (file, win) => write(() => fileClipboard.write(file, win));
