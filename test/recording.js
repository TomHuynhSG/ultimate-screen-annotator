// Recording a GIF. Records only our own whiteboard.
import { screen } from 'electron';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { copiedFiles, copies, drag, it, js, key, profile, run, shot, sleep, step, until } from './harness.js';

const folder = path.join(profile, 'shots');
const files = () => (fs.existsSync(folder) ? fs.readdirSync(folder) : []);
const rec = () => it.screenshots.recorder;
const viewer = () => rec().viewers()[0];
const near = (a, b, tolerance = 12) => a.every((v, i) => Math.abs(v - b[i]) <= tolerance);
const WHITE = [255, 255, 255], RED = [229, 50, 45];
const AREA = { x: 300, y: 250, width: 400, height: 200 };

/** What Chromium makes of the finished GIF: its size, how long each picture shows, and pixels of the last one. */
const decoded = (win, ...points) => js(win, `(async () => {
  const { data } = await annotator.gif.get();
  const decoder = new ImageDecoder({ data, type: 'image/gif' });
  await Promise.all([decoder.completed, decoder.tracks.ready]);
  const { frameCount, repetitionCount } = decoder.tracks.selectedTrack, times = [];
  let last;
  for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
    const { image } = await decoder.decode({ frameIndex });
    times.push(image.duration / 1000);
    if (frameIndex < frameCount - 1) image.close(); else last = image;
  }
  const canvas = new OffscreenCanvas(last.displayWidth, last.displayHeight), ctx = canvas.getContext('2d');
  ctx.drawImage(last, 0, 0);
  const all = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const xs = [], ys = []; // where it is not white
  for (let i = 0; i < all.length; i += 4) if (all[i] < 200) { xs.push(i / 4 % canvas.width); ys.push(Math.floor(i / 4 / canvas.width)); }
  const extent = (v) => v.reduce((m, n) => Math.max(m, n), -1) - v.reduce((m, n) => Math.min(m, n), 1e9);
  const other = xs.length ? [extent(xs), extent(ys)] : [0, 0];
  return { width: canvas.width, height: canvas.height, times, repetitionCount, other,
    pixels: ${JSON.stringify(points)}.map(([x, y]) => [...ctx.getImageData(Math.round(x * canvas.width), Math.round(y * canvas.height), 1, 1).data].slice(0, 3)) };
})()`);

let display, overlay;
async function begin({ x, y, width, height } = AREA, fps = null) {
  it.runAction('gifArea');
  const pick = await until(() => it.screenshots.picker?.windows.find((w) => w.isVisible()), 'the area picker');
  await sleep(200);
  if (fps) {
    await shot(pick, 'gif-picker');
    const spot = await js(pick, `(() => { const r = document.querySelector('[data-fps="${fps}"]').getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; })()`);
    await drag(pick, spot);
    await until(() => it.store.data.gif.fps === fps, 'the chosen frame rate');
    await until(() => js(pick, `document.querySelector('[data-fps="${fps}"]').getAttribute('aria-pressed') === 'true'`), 'the button to show it');
    assert.ok(it.screenshots.picker, 'choosing it does not select an area');
  }
  await drag(pick, [x, y], [x + 50, y + 50], [x + width, y + height]).catch(() => {});
  await until(() => rec().bar?.isVisible(), 'the recording bar');
  await until(() => js(rec().bar, `document.querySelector('#size').textContent !== ''`), 'the first picture');
}
const finished = async () => {
  const win = await until(viewer, 'the result');
  await until(() => win.isVisible() && js(win, `document.querySelector('#picture').naturalWidth > 0 && document.querySelector('#status').textContent !== ''`), 'the picture');
  return win;
};

step('records what is drawn, at the chosen rate, and saves and copies it', async () => {
  it.settingsWindow?.close();
  it.store.update({ screenshot: { folder } });
  display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  overlay = it.overlays.get(display.id);
  it.runAction('whiteboard');
  it.runAction('line');
  await sleep(300);
  await begin(AREA, 20);
  assert.equal(it.session.drawing, true, 'drawing goes on');
  assert.equal(it.session.board, 'white');
  const bar = rec().bar.getBounds(), s = display.scaleFactor;
  assert.ok(bar.y - display.bounds.y >= AREA.y + AREA.height, 'the bar is under the area');
  await shot(rec().bar, 'gif-bar');
  await shot(rec().outline, 'gif-outline');
  await shot(it.toolbar, 'gif-toolbar');
  const began = Date.now();
  const line = Array.from({ length: 41 }, (_, i) => [AREA.x + 50 + i * 7, AREA.y + 100]);
  await drag(overlay, ...line);
  await sleep(700);
  it.runAction('gifArea');
  const took = Date.now() - began;
  const win = await finished();
  assert.equal(rec().active, false);
  assert.equal(it.session.drawing, false, 'mouse is back');
  const gif = await decoded(win, [0.5, 0.5], [0.5, 0.2]);
  console.log(`   ${gif.times.length} pictures: ${gif.times.join(' ')} ms`);
  assert.ok(Math.abs(gif.width - AREA.width * s) <= 1 && Math.abs(gif.height - AREA.height * s) <= 1, `${gif.width}x${gif.height}`);
  assert.equal(gif.repetitionCount, Infinity);
  assert.ok(gif.times.length >= 8, 'it moves');
  assert.ok(Math.min(...gif.times) >= 40, 'no faster than 20 per second');
  const total = gif.times.reduce((a, b) => a + b);
  assert.ok(total >= took - 100 && total < took + 1500, `${total} ms for ${took} ms`);
  assert.ok(near(gif.pixels[0], RED) && near(gif.pixels[1], WHITE), JSON.stringify(gif.pixels));
  assert.match(files().join(), /^Recording \d{4}-\d\d-\d\d \d\d\.\d\d\.\d\d\.gif$/);
  assert.deepEqual(copiedFiles, [path.join(folder, files()[0])]);
  assert.equal(copies.length, 0, 'not as a still picture');
  assert.match(await js(win, `document.querySelector('#status').textContent`), /Saved and copied/);
  assert.equal(it.session.covered, true, 'drawings are not in the way');
  await shot(win, 'gif-result');
  await key(win, 'C', ['control']);
  await until(() => copiedFiles.length === 2, 'copying again');
  await js(win, `document.querySelector('#delete').click()`);
  await until(() => !viewer(), 'the result to close');
  assert.deepEqual(files(), [], 'deleted');
  await until(() => !it.session.covered, 'drawings to come back');
});

step('our own bar, outline and toolbar are never in the picture', { skip: process.platform !== 'win32' }, async () => {
  it.store.update({ screenshot: { autoCopy: false }, toolbar: { hideFromCapture: false } });
  it.runAction('whiteboard');
  it.runAction('clear');
  await sleep(300);
  const { width, height } = display.bounds;
  await begin({ x: 0, y: 0, width: width - 1, height: height - 1 });
  assert.ok(it.toolbar.isVisible());
  const bar = rec().bar.getBounds(), area = display.workArea;
  assert.ok(bar.y >= area.y && bar.y + bar.height <= area.y + area.height, 'the bar fits, on top of the area');
  await sleep(1200);
  await js(rec().bar, `document.querySelector('#stop').click()`);
  const win = await finished();
  const { other, times } = await decoded(win);
  // The mouse pointer of whoever is using the computer may be in it, but nothing larger.
  assert.ok(Math.max(...other) < 48 * display.scaleFactor, `only white, but something is ${other.join(' x ')}`);
  console.log(`   whole screen: ${times.length} pictures`);
  assert.match(await js(win, `document.querySelector('#status').textContent`), /^Saved$/);
  assert.equal(copiedFiles.length, 2, 'copying is off');
  await key(win, 'Escape');
  await until(() => !viewer(), 'the result to close');
  assert.equal(files().length, 1, 'the file stays');
  it.store.update({ toolbar: { hideFromCapture: true } });
});

step('discarding leaves nothing, and Esc cancels choosing', async () => {
  it.runAction('whiteboard');
  await sleep(200);
  await begin();
  const { bar, outline } = rec();
  await js(bar, `document.querySelector('#discard').click()`).catch(() => {});
  await until(() => !rec().active && bar.isDestroyed() && outline.isDestroyed(), 'the end');
  it.runAction('gifArea');
  const pick = await until(() => it.screenshots.picker?.windows.find((w) => w.isVisible()), 'the picker');
  await key(pick, 'Escape');
  await until(() => !it.screenshots.picker, 'the picker to close');
  await sleep(300);
  assert.equal(rec().active, false);
  assert.equal(viewer(), undefined);
  assert.equal(files().length, 1);
  it.runAction('exitDraw');
});

step('a large area full of movement still plays at the right speed', async () => {
  it.store.update({ gif: { fps: 30 } });
  it.runAction('whiteboard');
  await sleep(200);
  // Colours moving all over our own whiteboard.
  await js(overlay, `(() => { const c = document.createElement('canvas'); c.id = 'noise'; c.width = innerWidth; c.height = innerHeight;
    c.style = 'position:fixed;inset:0;z-index:99'; document.body.append(c); const x = c.getContext('2d'); let t = 0;
    (function draw() { if (!c.isConnected) return; t += 9; const g = x.createLinearGradient(t % 900, 0, 900 + t % 900, 700);
      ['#e33', '#3e7', '#33e', '#ee3', '#e3e'].forEach((k, i) => g.addColorStop(i / 4, k)); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); requestAnimationFrame(draw); })(); })()`);
  await begin({ x: 100, y: 100, width: Math.min(1280, display.bounds.width - 200), height: Math.min(720, display.bounds.height - 200) });
  const began = Date.now();
  await sleep(2500);
  it.runAction('gifArea');
  const took = Date.now() - began;
  const win = await finished();
  await js(overlay, `document.querySelector('#noise').remove()`);
  const { times, width, height } = await decoded(win);
  const total = times.reduce((a, b) => a + b);
  console.log(`   ${width}x${height}: ${times.length} pictures in ${total} ms (${(times.length / total * 1000).toFixed(1)} per second), ${fs.statSync(path.join(folder, files().at(-1))).size} bytes`);
  assert.ok(total >= took - 100 && total < took + 1500, `${total} ms for ${took} ms`);
  win.close();
  await until(() => !viewer(), 'the result to close');
});

run();
