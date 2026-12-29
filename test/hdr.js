// Colours on an HDR monitor: another app's window with something HDR in it, and our own
// whiteboard. Needs Windows with HDR turned on; otherwise there is nothing to test.
import { BrowserWindow, desktopCapturer, screen } from 'electron';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { copies, drag, it, js, key, profile, run, sleep, step, until } from './harness.js';
import { captureHdrDisplay, hdrCapture, hdrThreadRuns } from '../src/main/hdr.js';
import { loadWin32 } from '../src/main/win32.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const TITLE = 'Annotator HDR window', SPOT = { x: 300, y: 200 };
const GREYS = [15, 64, 128, 170, 200, 255];
const other = spawn(process.execPath, [path.join(here, 'other-window.js'), path.join(profile, 'other'),
  String(SPOT.x), String(SPOT.y), TITLE, path.join(here, 'hdr.html')], { stdio: ['ignore', 'inherit', 'ignore'] });
process.on('exit', () => other.kill());

const near = (got, want, tolerance) => got.every((v, i) => Math.abs(v - want[i]) <= tolerance);
/** The green of the row of greys, wherever it is in a picture ([data, width, height], 4 bytes per pixel). */
function greysIn([data, width, height], s) {
  const at = (x, y) => data[(Math.round(y) * width + Math.round(x)) * 4 + 1];
  for (let y = 0; y < height; y += Math.round(30 * s)) {
    for (let x = 0; x < width - 480 * s; x += Math.round(10 * s)) {
      const row = GREYS.map((_, i) => at(x + (i * 80 + 40) * s, y));
      const flat = row.every((v, i) => [-20, 20].every((d) => Math.abs(at(x + (i * 80 + 40 + d) * s, y) - v) < 3));
      if (flat && row[0] < 40 && row[1] > row[0] + 30 && row[2] > row[1] + 30 && row[3] > row[2] && row[5] >= 250) return row;
    }
  }
  return null;
}
const bitmap = (image) => [image.toBitmap(), image.getSize().width, image.getSize().height];
const editor = async () => {
  const win = await until(() => it.screenshots.windows()[0], 'the editor');
  await until(() => win.isVisible() && js(win, `document.querySelector('#status').textContent !== ''`), 'the picture');
  return win;
};
const closed = async (win) => { await key(win, 'Escape'); await until(() => !it.screenshots.windows()[0], 'the editor to close'); };

let display, hdr = false;
step('an HDR monitor to test on', async () => {
  it.settingsWindow?.close();
  it.store.update({ screenshot: { folder: path.join(profile, 'shots') } });
  display = screen.getDisplayNearestPoint(SPOT);
  hdr = Boolean(await captureHdrDisplay(display));
  if (!hdr) { console.log('   HDR is off: the rest is skipped'); return; }
  // Without the fix the colours must be wrong, or this proves nothing.
  const size = { width: Math.round(display.size.width * display.scaleFactor), height: Math.round(display.size.height * display.scaleFactor) };
  await until(async () => {
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size });
    const source = sources.find((x) => x.display_id === String(display.id)) ?? sources[0];
    const { width } = source.thumbnail.getSize(), all = source.thumbnail.toBitmap();
    const [x, y] = [(SPOT.x - display.bounds.x + 220) * display.scaleFactor, (SPOT.y - display.bounds.y + 175) * display.scaleFactor];
    const seen = all[(Math.round(y) * width + Math.round(x)) * 4 + 1];
    return seen > 170; // really 128
  }, 'the test window to be in HDR', 10000);
});

step('whole screen: an HDR window keeps its colours', async () => {
  if (!hdr) return;
  it.runAction('shotScreen');
  const win = await editor(), row = greysIn(bitmap(copies.at(-1)), display.scaleFactor);
  console.log(`   ${row}`);
  assert.ok(row && near(row, GREYS, 1), `got ${row}`);
  const { width, height } = copies.at(-1).getSize();
  assert.deepEqual([width, height], [display.size.width, display.size.height].map((n) => Math.round(n * display.scaleFactor)));
  await closed(win);
});

step('window: an HDR window keeps its colours', async () => {
  if (!hdr) return;
  const before = copies.length;
  it.runAction('shotWindow');
  const pick = await until(() => it.screenshots.picker?.windows[0], 'the window picker');
  await until(() => js(pick, `[...document.querySelectorAll('button')].some((b) => b.title === '${TITLE}')`), 'the window list');
  await js(pick, `[...document.querySelectorAll('button')].find((b) => b.title === '${TITLE}').click()`);
  const win = await editor(), row = greysIn(bitmap(copies[before]), display.scaleFactor);
  const { width, height } = copies[before].getSize();
  console.log(`   ${row}, ${width}x${height}`);
  assert.ok(row && near(row, GREYS, 1), `got ${row}`);
  assert.ok(Math.abs(width - 620 * display.scaleFactor) < 30 && Math.abs(height - 420 * display.scaleFactor) < 30, `${width}x${height}`);
  await closed(win);
});

step('GIF: an HDR window keeps its colours', async () => {
  if (!hdr) return;
  const { recorder } = it.screenshots;
  it.runAction('gifArea');
  const pick = await until(() => it.screenshots.picker?.windows.find((w) => w.isVisible()
    && w.getBounds().x === display.bounds.x && w.getBounds().y === display.bounds.y), 'the area picker');
  await sleep(200);
  const [x, y] = [SPOT.x - display.bounds.x, SPOT.y - display.bounds.y];
  await drag(pick, [x, y], [x + 50, y + 50], [x + 620, y + 420]).catch(() => {});
  await until(() => recorder.bar?.isVisible() && js(recorder.bar, `document.querySelector('#size').textContent !== ''`), 'the first picture');
  await sleep(1000);
  it.runAction('gifArea');
  const win = await until(() => recorder.viewers()[0], 'the result');
  await until(() => win.isVisible() && js(win, `document.querySelector('#picture').naturalWidth > 0`), 'the picture');
  const { data, width, height } = await js(win, `(async () => {
    const { data } = await annotator.gif.get(), bitmap = await createImageBitmap(new Blob([data]));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height), ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    return { data: ctx.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height };
  })()`);
  const row = greysIn([data, width, height], display.scaleFactor);
  console.log(`   ${row}`);
  assert.ok(row && near(row, GREYS, 2), `got ${row}`);
  win.close();
});

step('video: an HDR window keeps its colours, also with sound', async () => {
  if (!hdr) return;
  const { recorder } = it.screenshots;
  it.store.update({ video: { sound: true } });
  it.runAction('videoArea');
  const pick = await until(() => it.screenshots.picker?.windows.find((w) => w.isVisible()
    && w.getBounds().x === display.bounds.x && w.getBounds().y === display.bounds.y), 'the area picker');
  await sleep(200);
  const [x, y] = [SPOT.x - display.bounds.x, SPOT.y - display.bounds.y];
  await drag(pick, [x, y], [x + 50, y + 50], [x + 620, y + 420]).catch(() => {});
  await until(() => recorder.bar?.isVisible() && js(recorder.bar, `document.querySelector('#size').textContent !== ''`), 'the first picture');
  await sleep(1500);
  it.runAction('videoArea');
  const win = await until(() => recorder.viewers()[0], 'the result');
  await until(() => win.isVisible() && js(win, `document.querySelector('#video').readyState >= 2`), 'the video');
  const { file, frames, time, soundless } = await js(win, `annotator.gif.get().then(({ file, frames, time, soundless }) => ({ file, frames, time, soundless }))`);
  if (process.env.SHOTS) fs.copyFileSync(file, path.join(process.env.SHOTS, 'video-hdr.mp4')); // to look at
  const player = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } });
  await player.loadURL('data:text/html,<title>player</title>');
  const { data, width, height } = await js(player, `(async () => {
    const video = document.createElement('video');
    video.src = 'data:video/mp4;base64,${fs.readFileSync(file).toString('base64')}';
    await new Promise((ok, bad) => { video.onloadeddata = ok; video.onerror = () => bad(new Error(video.error.message)); });
    await new Promise((ok) => { video.onseeked = ok; video.currentTime = 1; });
    const ctx = new OffscreenCanvas(video.videoWidth, video.videoHeight).getContext('2d');
    // Right after seeking there may not be a picture yet.
    do { await new Promise((ok) => setTimeout(ok, 20)); ctx.drawImage(video, 0, 0); } while (!ctx.getImageData(0, 0, 1, 1).data[3]);
    const { data, width, height } = ctx.getImageData(0, 0, video.videoWidth, video.videoHeight);
    return { data, width, height };
  })()`);
  player.destroy();
  const row = greysIn([data, width, height], display.scaleFactor);
  console.log(`   ${row}; ${(frames / time * 1000).toFixed(1)} per second${soundless ? ', no sound' : ''}`);
  assert.ok(row && near(row, GREYS, 4), `got ${row}`);
  win.close();
  await until(() => !recorder.viewers()[0], 'the result to close');
});

/** What a call app such as Teams gets when it shares this window. */
const shared = async (win) => {
  const { data, width, height } = await js(it.toolbar, `(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: {
      chromeMediaSource: 'desktop', chromeMediaSourceId: '${win.getMediaSourceId()}', maxWidth: 16384, maxHeight: 16384 } } });
    const { value: frame } = await new MediaStreamTrackProcessor({ track: stream.getVideoTracks()[0] }).readable.getReader().read();
    const width = frame.displayWidth, height = frame.displayHeight;
    const ctx = new OffscreenCanvas(width, height).getContext('2d');
    ctx.drawImage(frame, 0, 0);
    frame.close();
    for (const t of stream.getTracks()) t.stop();
    return { data: ctx.getImageData(0, 0, width, height).data, width, height };
  })()`);
  return [data, width, height];
};

step('presenting: the audience sees an HDR window in its real colours', async () => {
  if (!hdr) return;
  const win32 = loadWin32(), s = display.scaleFactor;
  it.runAction('present');
  const pick = await until(() => it.screenshots.picker?.windows[0], 'the window picker');
  await until(() => js(pick, `[...document.querySelectorAll('button')].some((b) => b.title === '${TITLE}')`), 'the window list');
  await js(pick, `[...document.querySelectorAll('button')].find((b) => b.title === '${TITLE}').click()`);
  await until(() => it.presenter.active, 'the presentation window');
  const { window: win } = it.presenter;
  const about = () => js(win, `({ ...document.body.dataset, size: [document.querySelector('#picture').width, document.querySelector('#picture').height] })`);
  assert.equal((await about()).source, 'pictures');
  let row;
  const right = (what) => until(async () => { row = greysIn(await shared(win), s); return row && near(row, GREYS, 2); }, what)
    .catch((err) => { throw new Error(`${err.message}; saw ${row}`); });
  await right('the right colours');
  console.log(`   ${row}`);

  // The picture has the size of the window, so drawings are in the right place; also after resizing.
  const own = Number(win.getNativeWindowHandle().readBigInt64LE());
  const same = async () => {
    const { width, height } = win32.bounds(own), { size } = await about();
    return Math.abs(size[0] - width) <= 2 && Math.abs(size[1] - height) <= 2;
  };
  assert.ok(await same(), `${JSON.stringify(await about())} for ${JSON.stringify(win32.bounds(own))}`);
  const { targetHandle } = it.presenter, at = win32.bounds(targetHandle);
  win32.putBehind(targetHandle, -1, { x: at.x, y: at.y, width: at.width + 150, height: at.height + 90 });
  await until(() => win32.bounds(own).width > at.width + 100, 'it to follow');
  await until(same, 'the larger picture');
  await right('the right colours after resizing');

  // How many pictures per second it really gets, with something moving in the window.
  for (const fps of [30, 60]) {
    await js(it.toolbar, `annotator.updateSettings({ present: { fps: ${fps} } })`);
    await until(async () => Number((await about()).fps) === fps, 'the new rate');
    const got = await js(win, `(async () => { const p = CanvasRenderingContext2D.prototype, put = p.putImageData; let n = 0;
      p.putImageData = function (...a) { n++; return put.apply(this, a); };
      await new Promise((r) => setTimeout(r, 2000)); p.putImageData = put; return n / 2; })()`);
    console.log(`   ${got} pictures per second of ${fps}`);
    if (fps === 30) assert.ok(got >= 20 && got <= 32, `${got} per second`);
  }

  // HDR is turned off, and on again: it changes over by itself.
  hdrCapture.on = false;
  await until(async () => (await about()).source === 'video', 'the ordinary way');
  hdrCapture.on = true;
  await until(async () => (await about()).source === 'pictures', 'the HDR way again');
  await right('the right colours again');
  it.runAction('present');
  assert.equal(it.presenter.window, null);
  assert.ok(win.isDestroyed());
});

step('ordinary windows are not changed at all', async () => {
  if (!hdr) return;
  // Every grey and some colours, on our own whiteboard.
  const overlay = it.overlays.get(display.id), s = display.scaleFactor;
  it.runAction('whiteboard');
  await sleep(300);
  await js(overlay, `(() => { const c = document.createElement('canvas'); c.id = 'ramp'; c.width = 768; c.height = 40;
    c.style = 'position:fixed;left:100px;top:700px;z-index:99;image-rendering:pixelated;width:768px;height:40px'; document.body.append(c);
    const x = c.getContext('2d'); for (let i = 0; i < 256; i++) { x.fillStyle = \`rgb(\${i},\${255 - i},\${(i * 7) % 256})\`; x.fillRect(i * 3, 0, 3, 40); } })()`);
  await sleep(400);
  it.runAction('shotScreen');
  const win = await editor(), [data, width] = bitmap(copies.at(-1));
  let worst = 0;
  for (let i = 0; i < 256; i++) {
    const k = (Math.round(720 * s) * width + Math.floor((100 + i * 3 + 1.5) * s)) * 4;
    const got = [data[k + 2], data[k + 1], data[k]], want = [i, 255 - i, (i * 7) % 256];
    worst = Math.max(worst, ...got.map((v, j) => Math.abs(v - want[j])));
  }
  console.log(`   largest difference: ${worst}`);
  await js(overlay, `document.querySelector('#ramp').remove()`);
  assert.ok(worst <= 1, `off by ${worst}`);
  await closed(win);
  it.runAction('exitDraw');
});

step('the capturing thread ends when nobody needs it', async () => {
  if (!hdr) return;
  assert.ok(hdrThreadRuns(), 'just used');
  await until(() => !hdrThreadRuns(), 'it to end', 14000);
  it.runAction('shotScreen');
  await closed(await editor());
  assert.ok(hdrThreadRuns(), 'a new one took this picture');
});

run();
