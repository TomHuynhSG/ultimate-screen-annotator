// Starts the real app with throwaway settings and runs steps against it.
// Screenshots of the app's own windows go to $SHOTS, if set.
import { app, BrowserWindow, clipboard, nativeImage, net, shell } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Remove what an earlier run could not (files stay locked briefly after exit).
for (const name of fs.readdirSync(os.tmpdir())) {
  if (!name.startsWith('annotator-test-')) continue;
  try { fs.rmSync(path.join(os.tmpdir(), name), { recursive: true, force: true }); } catch { /* still in use */ }
}

export const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'annotator-test-'));
app.setPath('userData', profile);

/** Stand-in for the clipboard, so tests never touch what the user has copied. */
export const copies = [];
if (typeof clipboard.write !== 'function') throw new Error('Electron\'s clipboard API has changed');
/** Counts copies, as the system does; raise it to act as another app that copies something. */
export const mark = { count: 0 };
clipboard.write = async ([item]) => {
  mark.count++;
  const png = await item.getType('image/png');
  copies.push(nativeImage.createFromBuffer(Buffer.from(await png.arrayBuffer())));
};

/** Our windows ignore the physical mouse, so whoever is using the computer cannot disturb a test. */
const ignoreMouse = BrowserWindow.prototype.setIgnoreMouseEvents;
BrowserWindow.prototype.setIgnoreMouseEvents = () => {};
app.on('browser-window-created', (_e, win) => ignoreMouse.call(win, true));

/** Stand-ins for the network and the link clipboard: tests never go online. */
export const links = [];
clipboard.writeText = async (text) => { mark.count++; links.push(text); };
export const web = { requests: [], answer: null };
net.fetch = async (url, options) => {
  web.requests.push({ url, ...options });
  return web.answer(url, options);
};

/** Stand-ins for copying files and for the recycle bin. */
export const copiedFiles = [];
const { clipboardMark, fileClipboard } = await import('../src/main/copy.js');
clipboardMark.read = () => mark.count;
fileClipboard.write = async (file) => { mark.count++; copiedFiles.push(file); };
shell.trashItem = async (file) => { fs.rmSync(file); };

/** NO_HDR=1 tests the ordinary way of capturing on an HDR monitor too. */
if (process.env.NO_HDR) (await import('../src/main/hdr.js')).hdrCapture.on = false;

const main = await import('../src/main/main.js');
export const it = main.internals;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function until(test, what, ms = 6000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(40)) {
    const value = await test();
    if (value) return value;
  }
  throw new Error(`timed out waiting for ${what}`);
}

export async function shot(win, name) {
  const image = await win.webContents.capturePage();
  if (process.env.SHOTS) fs.writeFileSync(path.join(process.env.SHOTS, `${name}.png`), image.toPNG());
  return image;
}

export async function drag(win, ...points) {
  const send = (type, [x, y], extra = {}) => win.webContents.sendInputEvent({ type, x, y, button: 'left', ...extra });
  send('mouseMove', points[0]);
  send('mouseDown', points[0], { clickCount: 1 });
  for (const p of points.slice(1)) { send('mouseMove', p, { modifiers: ['leftButtonDown'] }); await sleep(20); }
  send('mouseUp', points.at(-1), { clickCount: 1 });
  await sleep(120);
}

/** Press a key. Ctrl on its own is ⌘ on a Mac, as in the app; system-wide Ctrl+Alt shortcuts stay ⌃⌥. */
export async function key(win, keyCode, modifiers = []) {
  if (process.platform === 'darwin' && !modifiers.includes('alt')) modifiers = modifiers.map((m) => (m === 'control' ? 'meta' : m));
  win.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
  if (keyCode.length === 1 && !modifiers.length) win.webContents.sendInputEvent({ type: 'char', keyCode });
  if (!win.isDestroyed()) win.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
  await sleep(120);
}

export const js = (win, code) => win.webContents.executeJavaScript(code);
const steps = [];
const only = new RegExp(process.env.ONLY ?? ''); // ONLY="highlighter" runs just the matching steps
export const step = (name, options, fn = options) => { if (only.test(name) && !options.skip) steps.push([name, fn]); };

export async function run() {
  let failed = 0;
  app.on('web-contents-created', (_e, contents) => {
    contents.on('console-message', (e) => { if (e.level === 'error') console.log('   [page]', e.message); });
  });
  await app.whenReady();
  await until(() => it.toolbar?.isVisible(), 'the toolbar');
  it.store.update({ screenshot: { windowPicker: 'list' } }); // most steps choose the test window by name
  it.store.update({ clearOnExit: false }); // most steps look at drawings after stopping; one tests this setting
  await sleep(500);
  for (const [name, fn] of steps) {
    try { await fn(); console.log('ok  ', name); } catch (err) { failed++; console.log('FAIL', name, '\n    ', err.stack); }
  }
  const timeout = setTimeout(() => { console.log('FAIL quits'); app.exit(1); }, 4000);
  app.on('will-quit', (e) => {
    clearTimeout(timeout);
    console.log('ok   quits');
    e.preventDefault(); // finish with our own exit code instead
    setImmediate(() => app.exit(failed ? 1 : 0));
  });
  app.quit();
}
process.on('exit', () => {
  // Files may still be in use for a moment; never turn that into an error dialog.
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* left in temp */ }
});
