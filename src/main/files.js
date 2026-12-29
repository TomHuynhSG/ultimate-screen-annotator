// Where pictures are saved, and what they are called.
import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

const defaultFolder = () => path.join(app.getPath('pictures'), 'Screenshots');
export const screenshotFolder = (settings) => settings.screenshot.folder ?? defaultFolder();

/** A free name for right now, such as "Screenshot 2026-01-31 09.41.00.png"; makes the folder too. */
export function newFile(settings, what, extension) {
  const folder = screenshotFolder(settings);
  fs.mkdirSync(folder, { recursive: true });
  const d = new Date();
  const two = (n) => String(n).padStart(2, '0');
  const name = `${what} ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} `
    + `${two(d.getHours())}.${two(d.getMinutes())}.${two(d.getSeconds())}`;
  for (let i = 1; ; i++) {
    const file = path.join(folder, `${name}${i > 1 ? ` (${i})` : ''}.${extension}`);
    if (!fs.existsSync(file)) return file;
  }
}
