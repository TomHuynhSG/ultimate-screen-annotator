// Everything the app puts on the clipboard.
import { clipboard, ClipboardItem } from 'electron';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { copyFileWin32 } from './win32.js';

let lastCopy = Promise.resolve();

/** Copies happen in order, so the newest always wins. */
function inOrder(write) {
  lastCopy = lastCopy.catch(() => {}).then(write);
  return lastCopy;
}

export const copyPng = (png) =>
  inOrder(() => clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })]));
export const copyText = (text) => inOrder(() => clipboard.writeText(text));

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
export const copyFile = (file, win) => inOrder(() => fileClipboard.write(file, win));
