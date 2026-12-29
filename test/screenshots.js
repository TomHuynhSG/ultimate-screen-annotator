// Screenshots and their editor. Captures only our own whiteboard and test window.
import { BrowserWindow, desktopCapturer, nativeImage, screen } from 'electron';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { copies, links, web, drag, it, js, key, profile, run, shot, sleep, step, until } from './harness.js';
import { loadWin32 } from '../src/main/win32.js';

const folder = path.join(profile, 'shots');
const [spotX = 1500, spotY = 420] = (process.env.SPOT ?? '').split(',').filter(Boolean).map(Number);
const SPOT = { x: spotX, y: spotY }; // where the other app's window goes
const other = spawn(process.execPath,
  [path.join(path.dirname(fileURLToPath(import.meta.url)), 'other-window.js'), path.join(profile, 'other'), String(SPOT.x), String(SPOT.y)], { stdio: ['ignore', 'inherit', 'ignore'] });
process.on('exit', () => other.kill());

const pixel = (image, x, y) => {
  const { width } = image.getSize();
  const i = (Math.round(y) * width + Math.round(x)) * 4;
  return [...image.toBitmap().subarray(i, i + 3)].reverse(); // BGRA to RGB
};
const check = (got, want, what, tolerance = 12) => assert.ok(near(got, want, tolerance), `${what}: got ${got}, wanted ${want}`);
const near = (a, b, tolerance = 12) => a.every((v, i) => Math.abs(v - b[i]) <= tolerance);
const editor = () => it.screenshots.windows()[0];
const ready = async () => {
  const win = await until(editor, 'the editor');
  await until(() => win.isVisible() && js(win, `document.querySelector('#status').textContent !== ''`), 'the picture');
  await sleep(300);
  return win;
};
const status = (win) => js(win, `document.querySelector('#status').textContent`);
/** Page position of a point given as fractions of the picture. */
const at = (win, fx, fy) => js(win, `(() => { const stage = document.querySelector('#stage'), r = stage.getBoundingClientRect();
  const [, , , zoom, topLeft] = JSON.parse(stage.dataset.view), [w, h] = JSON.parse(stage.dataset.picture);
  return [Math.round(r.left + (w * ${fx} - topLeft.x) * zoom), Math.round(r.top + (h * ${fy} - topLeft.y) * zoom)]; })()`);
const closed = () => until(() => !editor(), 'the editor to close');

let display, overlay;
/** First and last row that differ between two pictures in column x. */
const changedRows = (a, b, x) => {
  const { width, height } = a.getSize(), p = a.toBitmap(), q = b.toBitmap();
  const rows = [];
  for (let y = 0; y < height; y++) {
    const i = (y * width + Math.round(x)) * 4;
    if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 30) rows.push(y);
  }
  return [rows[0], rows.at(-1)];
};
// Where the second line of text in the test window is, measured from its top left corner in CSS pixels.
const LINE = { y: 105, height: [15, 23] };

step('whole screen: includes drawings, copies at once', async () => {
  it.settingsWindow?.close();
  it.store.update({ screenshot: { folder } });
  display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  overlay = it.overlays.get(display.id);
  it.runAction('whiteboard');
  it.runAction('rectangle');
  await sleep(300);
  await drag(overlay, [400, 300], [600, 400], [800, 500]);
  const started = Date.now();
  it.runAction('shotScreen');
  const win = await ready();
  console.log(`   ready after ${Date.now() - started} ms`);
  assert.equal(it.session.drawing, false, 'mouse is back for the editor');
  assert.equal(copies.length, 1);
  const { width, height } = copies[0].getSize();
  if (process.env.SHOTS) fs.writeFileSync(path.join(process.env.SHOTS, 'whole-screen.png'), copies[0].toPNG());
  assert.equal(width, Math.round(display.size.width * display.scaleFactor));
  assert.equal(height, Math.round(display.size.height * display.scaleFactor));
  const s = display.scaleFactor;
  check(pixel(copies[0], 700 * s, 450 * s), [255, 255, 255], 'whiteboard');
  check(pixel(copies[0], 600 * s, 300 * s), [229, 50, 45], 'red outline');
  const bar = it.toolbar.getBounds();
  assert.ok(it.toolbar.isVisible());
  check(pixel(copies[0], (bar.x - display.bounds.x + bar.width / 2) * s, (bar.y - display.bounds.y + 30) * s), [255, 255, 255], 'toolbar left out');
  assert.match(await status(win), /Copied/);
});

step('drawing in the editor re-copies each time, at full size', async () => {
  const win = editor();
  await key(win, 'L');
  assert.equal(it.store.data.last.tool, 'line');
  assert.equal(it.session.drawing, false, 'choosing a tool here does not start drawing on the screen');
  await key(win, '5');
  await drag(win, await at(win, 0.6, 0.6), await at(win, 0.7, 0.6), await at(win, 0.8, 0.6));
  await until(() => copies.length === 2, 'a prompt second copy', 600);
  const { width, height } = copies[1].getSize();
  assert.deepEqual([width, height], Object.values(copies[0].getSize()));
  const blue = [31, 122, 224];
  check(pixel(copies[1], width * 0.7, height * 0.6), blue, 'blue line');
  await key(win, 'Z', ['control']);
  await until(() => copies.length === 3, 'a copy after undo');
  check(pixel(copies[2], width * 0.7, height * 0.6), [255, 255, 255], 'undone in the copy too');
  await key(win, 'Z', ['control', 'shift']);
  await until(() => copies.length === 4, 'a copy after redo');
  await key(win, 'T');
  await drag(win, await at(win, 0.1, 0.7));
  for (const c of 'cat') await key(win, c);
  await key(win, 'Enter');
  await until(() => copies.length === 5, 'a copy after typing');
  await key(win, 'N');
  await drag(win, await at(win, 0.2, 0.85));
  await key(win, 'H');
  await drag(win, await at(win, 0.3, 0.85), await at(win, 0.5, 0.85));
  // Switching tool right after a stroke must apply at once, even mid-copy.
  const where = [await at(win, 0.6, 0.85), await at(win, 0.7, 0.85)];
  for (const k of ['N', 'L']) {
    win.webContents.sendInputEvent({ type: 'keyDown', keyCode: k });
    const [x, y] = where[0];
    win.webContents.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
    win.webContents.sendInputEvent({ type: 'mouseMove', x: where[1][0], y: where[1][1], modifiers: ['leftButtonDown'] });
    win.webContents.sendInputEvent({ type: 'mouseUp', x: where[1][0], y: where[1][1], button: 'left', clickCount: 1 });
  }
  await until(() => near(pixel(copies.at(-1), width * 0.68, height * 0.85), blue), 'the quick line');
  await shot(win, 'editor');
  const yellow = async () => { // quick strokes may share a copy, but the newest must have everything
    const [r, g, b] = pixel(copies.at(-1), width * 0.4, height * 0.85);
    return r > 240 && g > 220 && b < 200;
  };
  await until(yellow, 'the highlighter in the newest copy').catch((err) => {
    throw new Error(`${err.message}: got ${pixel(copies.at(-1), width * 0.4, height * 0.85)}, tool ${it.store.data.last.tool}`);
  });
});

step('save writes a file, and saving again updates it', async () => {
  const win = editor();
  await key(win, 'S', ['control']);
  await until(async () => /Saved/.test(await status(win)), 'saving');
  const files = fs.readdirSync(folder);
  assert.equal(files.length, 1);
  assert.match(files[0], /^Screenshot \d{4}-\d\d-\d\d \d\d\.\d\d\.\d\d\.png$/);
  const file = path.join(folder, files[0]);
  const first = fs.readFileSync(file);
  assert.deepEqual(nativeImage.createFromBuffer(first).getSize(), copies[0].getSize());
  await key(win, 'C'); // clear
  await key(win, 'S', ['control']);
  await until(() => !fs.readFileSync(file).equals(first), 'the file to change');
  assert.equal(fs.readdirSync(folder).length, 1);
  await key(win, 'Escape');
  await closed();
});

step('area: drag selects exactly that part', async () => {
  const before = copies.length;
  it.runAction('blackboard');
  await sleep(300);
  it.runAction('shotArea');
  const pick = await until(() => it.screenshots.picker?.windows.find((w) => w.isVisible()), 'the area picker');
  await sleep(200);
  const drawn = drag(pick, [200, 200], [300, 260], [500, 350]);
  await sleep(45);
  await shot(pick, 'area-picker').catch(() => {});
  await drawn.catch(() => {});
  const win = await ready();
  const { width, height } = copies[before].getSize();
  const s = display.scaleFactor;
  assert.ok(Math.abs(width - 300 * s) <= 1 && Math.abs(height - 150 * s) <= 1, `${width}x${height}`);
  check(pixel(copies[before], 10, 10), [29, 36, 33], 'blackboard colour');
  await shot(win, 'editor-small');
  await key(win, 'Escape');
  await closed();
});

step('area: Esc cancels, a second press cancels', async () => {
  const before = copies.length;
  for (const cancel of [(w) => key(w, 'Escape'), () => it.runAction('shotArea')]) {
    it.runAction('shotArea');
    const pick = await until(() => it.screenshots.picker?.windows.find((w) => w.isVisible()), 'the picker');
    await cancel(pick);
    await until(() => !it.screenshots.picker, 'the picker to close');
    await sleep(100);
  }
  assert.equal(editor(), undefined);
  assert.equal(copies.length, before);
  assert.equal(it.session.covered, false);
});

step('window: lists other apps only, captures the chosen one', async () => {
  const before = copies.length;
  // Marked titles, so that another running copy of the app is not mistaken for this one.
  for (const w of [it.toolbar, it.tooltip, ...it.overlays.values()]) w.setTitle('Own test window');
  it.runAction('shotWindow');
  const pick = await until(() => it.screenshots.picker?.windows[0], 'the window picker');
  const names = await until(async () => {
    const n = await js(pick, `[...document.querySelectorAll('.name span')].map((e) => e.textContent)`);
    return n.length && n;
  }, 'the window list');
  assert.ok(names.includes('Annotator test window'));
  assert.ok(!names.some((n) => /Own test window|Choose a window/.test(n)), 'our own windows are left out');
  await js(pick, `for (const b of document.querySelectorAll('button')) if (b.title !== 'Annotator test window') b.hidden = true, b.style.display = 'none'`);
  await sleep(100);
  await shot(pick, 'window-picker'); // other windows hidden above: this picture may be looked at
  await js(pick, `[...document.querySelectorAll('button')].find((b) => b.title === 'Annotator test window').click()`);
  const win = await ready();
  const { width, height } = copies[before].getSize();
  assert.ok(Math.abs(width - 620 * display.scaleFactor) < 30 && Math.abs(height - 420 * display.scaleFactor) < 30, `${width}x${height}`);
  check(pixel(copies[before], width / 2, height * 0.8), [20, 90, 200], 'window colour', 20);
  await shot(win, 'editor-window');

  // The highlighter fits the second line of text: right height, straight although the hand is not.
  await key(win, 'H');
  const s = display.scaleFactor, y = (LINE.y * s) / height;
  await drag(win, await at(win, 0.1, y), await at(win, 0.4, y + 0.02), await at(win, 0.8, y - 0.03));
  await until(() => copies.length === before + 2, 'the highlighted copy');
  const [top, bottom] = changedRows(copies[before], copies[before + 1], width * 0.5);
  console.log(`   editor: line fitted at ${top}-${bottom} of ${height} (${((bottom - top) / s).toFixed(1)} css px)`);
  assert.ok((bottom - top) / s >= LINE.height[0] && (bottom - top) / s <= LINE.height[1], `${top}-${bottom}`);
  assert.ok(Math.abs((top + bottom) / 2 / s - LINE.y) < 4, `${top}-${bottom}`);
  assert.deepEqual(changedRows(copies[before], copies[before + 1], width * 0.2), [top, bottom], 'straight');
  await shot(win, 'editor-highlight');
  await key(win, 'Escape');
  await closed();
});

step('blur removes detail, black-out covers, both stay on the picture', async () => {
  it.runAction('shotWindow');
  const before = copies.length;
  const pick = await until(() => it.screenshots.picker?.windows[0], 'the window picker');
  await until(() => js(pick, `(() => { const b = [...document.querySelectorAll('button')].find((e) => e.title === 'Annotator test window'); b?.click(); return Boolean(b); })()`), 'the test window');
  const win = await ready();
  const { width, height } = copies[before].getSize();
  const s = display.scaleFactor;
  const spread = (image, y) => { // brightest minus darkest along a line of text
    const greens = [];
    for (let x = width * 0.15; x < width * 0.7; x++) greens.push(pixel(image, x, y * s)[1]);
    return Math.max(...greens) - Math.min(...greens);
  };
  assert.ok(spread(copies[before], LINE.y) > 120, 'text is there to begin with');
  await key(win, 'U');
  await drag(win, await at(win, 0.02, (LINE.y - 12) * s / height), await at(win, 0.5, 0.25), await at(win, 0.85, (LINE.y + 9) * s / height));
  await until(() => copies.length > before + 1, 'the blurred copy');
  console.log(`   contrast along the text: ${spread(copies[before], LINE.y)} before, ${spread(copies.at(-1), LINE.y)} blurred`);
  assert.ok(spread(copies.at(-1), LINE.y) < 45, 'letters are gone');
  assert.equal(it.store.data.last.tool, 'highlighter', 'the screen tool is untouched');

  await key(win, 'K');
  await drag(win, await at(win, 0.5, 0.6), await at(win, 0.8, 0.8), await at(win, 1.1, 1.1)); // sloppy: past the corner
  await until(() => near(pixel(copies.at(-1), width * 0.9, height * 0.9), [17, 17, 17], 2), 'the black-out');
  assert.deepEqual(Object.values(copies.at(-1).getSize()), [width, height], 'no border for a black-out');
  await shot(win, 'editor-censor');

  // ---- the border follows the drawings
  const size = () => Object.values(copies.at(-1).getSize());
  await key(win, 'R');
  await drag(win, await at(win, 0.8, 0.3), await at(win, 0.9, 0.4), await at(win, 1.04, 0.5));
  await until(() => size()[0] > width, 'the border to grow');
  assert.equal(size()[1], height, 'only on that side');
  check(pixel(copies.at(-1), size()[0] - 3, 5), [255, 255, 255], 'white border', 2);
  await key(win, 'T');
  await drag(win, await at(win, 0.7, 1.05));
  for (const c of 'a long remark that runs off the page') await key(win, c === ' ' ? 'Space' : c);
  const fits = await js(win, `(() => { const e = document.querySelector('#editor').getBoundingClientRect(),
    r = document.querySelector('#stage').getBoundingClientRect(); return e.right <= r.right && e.bottom <= r.bottom; })()`);
  await shot(win, 'editor-typing');
  assert.ok(fits, 'text is visible while typing');
  await key(win, 'Enter');
  await until(() => size()[1] > height, 'the border to grow below');
  await shot(win, 'editor-border');
  await key(win, 'Z', ['control']);
  await until(() => size()[1] === height && size()[0] > width, 'the border to shrink below');
  await key(win, 'Z', ['control']);
  await until(() => size()[0] === width, 'the border to go');
  await key(win, 'Escape');
  await closed();
});

step('the editor follows the Display page at once', async () => {
  for (const w of it.screenshots.windows()) w.destroy();
  it.runAction('shotScreen');
  const win = await ready();
  const has = () => js(win, `[...document.querySelectorAll('#tools [data-action]')].map((b) => b.dataset.action)`);
  const before = await has();
  const { editor } = it.store.data.layout;
  const all = Object.values(editor.sections).flat();
  const set = (layout) => js(it.toolbar, `annotator.updateSettings({ layout: { editor: ${JSON.stringify(layout)} } })`);
  await set({ ...editor, hidden: ['triangle', 'color8', 'sizes'], sections: { ...editor.sections, tools: ['text', ...editor.sections.tools.filter((id) => id !== 'text')] } });
  await until(async () => (await has())[0] === 'text', 'the new order');
  const now = await has();
  assert.ok(!['triangle', 'color8', 'thicker'].some((id) => now.includes(id)));
  await key(win, 'G');
  await until(() => it.store.data.last.tool === 'triangle', 'the shortcut of a hidden tool');
  await set({ ...editor, hidden: all });
  await until(async () => (await has()).length === 0, 'an empty bar');
  await set(editor);
  await until(async () => String(await has()) === String(before), 'the usual buttons again');
  await key(win, 'P');
  win.destroy();
});

step('emoji: chosen, placed, resized by dragging, undone and remembered', async () => {
  for (const w of it.screenshots.windows()) w.destroy();
  it.runAction('shotWindow');
  const before = copies.length;
  const pick = await until(() => it.screenshots.picker?.windows[0], 'the window picker');
  await until(() => js(pick, `(() => { const b = [...document.querySelectorAll('button')].find((e) => e.title === 'Annotator test window'); b?.click(); return Boolean(b); })()`), 'the test window');
  const win = await ready();
  await until(() => copies.length === before + 1, 'the first copy');
  const { width, height } = copies[before].getSize();
  // The part of the newest copy that differs from the plain screenshot.
  const changed = () => {
    const a = copies[before].toBitmap(), b = copies.at(-1).toBitmap();
    const box = { left: width, top: height, right: 0, bottom: 0 };
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) < 60) continue;
      box.left = Math.min(box.left, x); box.right = Math.max(box.right, x); box.top = Math.min(box.top, y); box.bottom = Math.max(box.bottom, y);
    }
    return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2, size: Math.max(box.right - box.left, box.bottom - box.top) };
  };
  const open = () => js(win, `!document.querySelector('#emoji').hidden`);
  await key(win, 'M');
  assert.ok(await open(), 'the tool opens the list');
  await sleep(200);
  await shot(win, 'editor-emoji-list');
  await key(win, 'Escape');
  assert.ok(!await open() && !win.isDestroyed(), 'Esc closes only the list');
  await key(win, 'M');
  await js(win, `document.querySelector('[data-emoji="🔴"]').click()`);
  assert.ok(!await open(), 'choosing closes it');
  assert.equal(it.store.data.screenshot.emoji, '🔴', 'remembered');
  assert.equal(copies.length, before + 1, 'nothing is drawn yet');

  const spot = await at(win, 0.3, 0.6);
  await drag(win, spot);
  await until(() => copies.length === before + 2, 'a copy with the emoji');
  const small = changed();
  assert.ok(Math.abs(small.x - width * 0.3) < 4 && Math.abs(small.y - height * 0.6) < 4, `centred: ${JSON.stringify(small)}`);
  const [r, g] = pixel(copies.at(-1), width * 0.3, height * 0.6);
  assert.ok(r > 150 && g < 110, 'red in the middle');
  await key(win, 'Z', ['control']);
  await until(() => copies.length === before + 3, 'a copy after undo');
  assert.equal(changed().size < 0, true, 'undone');

  await drag(win, spot, [spot[0] + 40, spot[1]], [spot[0] + 90, spot[1]]);
  await until(() => copies.length === before + 4, 'a copy with the bigger emoji');
  const big = changed(), perPixel = await js(win, `(() => { const v = JSON.parse(document.querySelector('#stage').dataset.view); return 1 / v[3]; })()`);
  assert.ok(Math.abs(big.size - 180 * perPixel) < 12 && big.size > small.size, `${small.size} -> ${big.size}`);

  // Search: typing filters at once and triggers no shortcuts; Enter picks the first.
  await key(win, 'M');
  for (const c of 'pizza') await key(win, c);
  const shown = () => js(win, `[...document.querySelectorAll('#emoji-list [data-emoji]')].map((b) => b.dataset.emoji)`);
  assert.equal((await shown())[0], '🍕');
  await sleep(200);
  await shot(win, 'editor-emoji-search');
  await key(win, 'Escape');
  assert.ok(await open() && (await shown()).length === 80, 'Esc clears the search first');
  for (const c of 'zzzz') await key(win, c);
  assert.equal((await shown()).length, 0);
  await key(win, 'Escape');
  for (const c of 'rocket') await key(win, c);
  await key(win, 'Enter');
  assert.ok(!await open());
  assert.equal(it.store.data.screenshot.emoji, '🚀');

  // Any other emoji can be pasted.
  await key(win, 'M');
  await win.webContents.insertText('👩‍💻');
  await until(async () => !await open(), 'the typed emoji to be taken');
  assert.equal(it.store.data.screenshot.emoji, '👩‍💻');
  await drag(win, await at(win, 0.7, 0.55));
  await until(() => copies.length === before + 5, 'a copy with the typed emoji');
  await drag(win, await at(win, 1.02, 0.5));
  await until(() => copies.at(-1).getSize().width > width, 'the border to make room');
  await shot(win, 'editor-emoji');
  await key(win, 'X');
  await drag(win, await at(win, 0.7, 0.55));
  await until(() => copies.length === before + 7, 'the eraser to remove one');
  win.destroy();
});

step('numbered markers: every style, numbers and letters', async () => {
  for (const w of it.screenshots.windows()) w.destroy();
  it.runAction('shotWindow');
  const pick = await until(() => it.screenshots.picker?.windows[0], 'the window picker');
  await until(() => js(pick, `(() => { const b = [...document.querySelectorAll('button')].find((e) => e.title === 'Annotator test window'); b?.click(); return Boolean(b); })()`), 'the test window');
  const win = await ready();
  const { last } = it.store.data;
  await key(win, 'N');
  await key(win, '1');
  await key(win, ']'); await key(win, ']');
  let count = copies.length;
  const { width, height } = copies.at(-1).getSize(), blue = [20, 90, 200], red = [229, 50, 45];
  const side = await js(win, `(() => { const v = JSON.parse(document.querySelector('#stage').dataset.view); return 1 / v[3]; })()`);
  const edge = []; // colour halfway between the number and the rim
  for (const letters of [false, true]) {
    await js(win, `document.querySelectorAll('#step-bar .numbers')[${Number(letters)}].click()`);
    for (let i = 0; i < 6; i++) {
      await js(win, `document.querySelectorAll('#step-bar button')[${i}].click()`);
      const [fx, fy] = [0.12 + i * 0.14, letters ? 0.8 : 0.6];
      await drag(win, await at(win, fx, fy));
      count++;
      await until(() => copies.length === count, 'a copy');
      edge.push(pixel(copies.at(-1), width * fx + 15 * side, height * fy));
    }
  }
  await shot(win, 'editor-markers');
  assert.deepEqual(it.store.data.steps, { style: 'plain', letters: true }, 'remembered');
  check(edge[0], red, 'filled', 45); check(edge[1], [255, 255, 255], 'white inside'); check(edge[2], blue, 'see-through', 45);
  check(edge[3], red, 'filled square', 45); check(edge[4], [255, 255, 255], 'white square');
  await key(win, 'N');
  assert.equal(await js(win, `document.querySelector('[data-action=step]').dataset.look`), 'filled', 'again: the next style');
  it.store.update({ steps: { style: 'filled', letters: false }, last });
  win.destroy();
});

step('pictures: pasted, dropped, moved with their drawings, resized, arranged, undone', async () => {
  for (const w of it.screenshots.windows()) w.destroy();
  it.runAction('shotWindow');
  const before = copies.length;
  const pick = await until(() => it.screenshots.picker?.windows[0], 'the window picker');
  await until(() => js(pick, `(() => { const b = [...document.querySelectorAll('button')].find((e) => e.title === 'Annotator test window'); b?.click(); return Boolean(b); })()`), 'the test window');
  const win = await ready();
  await until(() => copies.length === before + 1, 'the first copy');
  const { width, height } = copies[before].getSize(), gap = Math.round(12 * display.scaleFactor);
  let count = copies.length;
  const next = async (what) => { count++; await until(() => copies.length === count, what); return copies.at(-1); };
  const size = (image) => Object.values(image.getSize());
  // A picture with fine black and white stripes, on green.
  const give = (event) => js(win, `(async () => {
    const c = new OffscreenCanvas(200, 160), x = c.getContext('2d');
    x.fillStyle = '#00a040'; x.fillRect(0, 0, 200, 160);
    for (let i = 0; i < 100; i += 4) { x.fillStyle = '#000'; x.fillRect(50 + i, 60, 2, 40); x.fillStyle = '#fff'; x.fillRect(52 + i, 60, 2, 40); }
    const data = new DataTransfer();
    data.items.add(new File([await c.convertToBlob()], 'green.png', { type: 'image/png' }));
    ${event};
  })()`);
  const view = () => js(win, `(() => { const s = document.querySelector('#stage'), r = s.getBoundingClientRect(), v = JSON.parse(s.dataset.view); return { zoom: v[3], x: r.left - v[4].x * v[3], y: r.top - v[4].y * v[3] }; })()`);
  const spot = async (x, y) => { const v = await view(); return [Math.round(v.x + x * v.zoom), Math.round(v.y + y * v.zoom)]; };
  const green = [0, 160, 64];

  // The real keys reach the page; its clipboard is not read here.
  await js(win, `window.addEventListener('paste', (e) => { e.stopImmediatePropagation(); e.preventDefault(); window.pasted = true; }, { capture: true, once: true })`);
  await key(win, 'V', ['control']);
  await until(() => js(win, 'window.pasted === true'), 'Ctrl+V to paste');

  await give(`document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))`);
  let image = await next('a copy with the pasted picture');
  assert.deepEqual(size(image), [width + gap + 200 + gap * 2, height + gap * 2], 'beside it, with a border all around');
  check(pixel(image, gap + width + gap + 10, gap + 10), green, 'the picture');
  check(pixel(image, gap + width + gap / 2, gap + 10), [255, 255, 255], 'white in between');
  assert.ok(await js(win, `!document.querySelector('#frame').hidden`), 'selected');
  await shot(win, 'editor-image');

  // Blur works on it, and stays on the same part when it is moved.
  await key(win, 'U');
  await drag(win, await spot(width + gap + 40, 50), await spot(width + gap + 90, 80), await spot(width + gap + 160, 110));
  image = await next('a copy with the blur');
  const stripes = (img, left, top) => { let lo = 255, hi = 0; for (let i = 60; i < 140; i++) { const g = pixel(img, left + i, top + 80)[1]; lo = Math.min(lo, g); hi = Math.max(hi, g); } return hi - lo; };
  assert.ok(stripes(copies.at(-2), gap + width + gap, gap) > 200, 'stripes to begin with');
  assert.ok(stripes(image, gap + width + gap, gap) < 60, 'blurred');

  // Dragging it down below the screenshot: it snaps, and the border follows while dragging.
  await key(win, 'I');
  const from = await spot(width + gap + 20, 20), to = await spot(20 + 3, height + gap + 20 + 3);
  const send = (type, [x, y], extra = {}) => win.webContents.sendInputEvent({ type, x, y, button: 'left', ...extra });
  send('mouseMove', from); send('mouseDown', from, { clickCount: 1 });
  for (const t of [0.3, 0.7, 1]) { send('mouseMove', [0, 1].map((i) => Math.round(from[i] + (to[i] - from[i]) * t)), { modifiers: ['leftButtonDown'] }); await sleep(60); }
  await sleep(150);
  assert.equal(copies.length, count, 'not copied while moving');
  const during = await js(win, `document.querySelector('#size').textContent`);
  await shot(win, 'editor-image-moving');
  send('mouseUp', to, { clickCount: 1 });
  image = await next('a copy after moving');
  assert.deepEqual(size(image), [width + gap * 2, height + gap + 160 + gap * 2], 'snapped below');
  assert.equal(during, size(image).join(' × '), 'the border had followed already');
  check(pixel(image, gap + 10, gap + height + gap + 10), green, 'the moved picture');
  assert.ok(stripes(image, gap, gap + height + gap) < 60, 'the blur moved along');

  // The buttons, and the corner.
  const press = (what) => js(win, `document.querySelector('#image-bar ${what}').click()`);
  await press('[data-side=left]');
  assert.deepEqual(size(await next('left')), [width + gap + 200 + gap * 2, height + gap * 2]);
  await press('[data-match=height]');
  image = await next('same height');
  assert.ok(Math.abs(size(image)[0] - (width + gap * 3 + 200 * height / 160)) <= 2 && size(image)[1] === height + gap * 2, String(size(image)));
  assert.ok(stripes(image, gap + 60, gap + height / 2 - 80) < 60, 'still blurred');
  const corner = await js(win, `(() => { const r = document.querySelector('#frame [data-corner=sw]').getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; })()`);
  await drag(win, corner, [corner[0] + 30, corner[1] - 30], [corner[0] + 60, corner[1] - 60]);
  assert.ok(size(await next('smaller'))[0] < size(image)[0]);
  await shot(win, 'editor-image-left');

  for (let i = 0; i < 4; i++) { await key(win, 'Z', ['control']); await next('undo'); }
  assert.deepEqual(size(copies.at(-1)), [width + gap + 200 + gap * 2, height + gap * 2], 'back on the right');
  await key(win, 'Z', ['control']); await next('undo the blur');
  await key(win, 'Z', ['control']);
  assert.deepEqual(size(await next('undo adding')), [width, height]);

  await give(`window.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }))`);
  assert.equal(size(await next('the dropped picture'))[0], width + gap + 200 + gap * 2);
  await key(win, 'Delete');
  assert.deepEqual(size(await next('deleting')), [width, height]);
  await js(win, `document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: new DataTransfer(), bubbles: true }))`);
  assert.match(await status(win), /no picture on the clipboard/);
  win.destroy();
});

step('screen highlighter: previews, fits text, draws freely elsewhere', async () => {
  assert.equal(other.exitCode, null, 'the test window is still open');
  const hover = async (x, y) => {
    for (let i = 0; i < 4; i++) { overlay.webContents.sendInputEvent({ type: 'mouseMove', x: x + i, y }); await sleep(60); }
  };
  const cursor = () => js(overlay, `document.querySelector('#live').style.cursor`);
  const inked = async (x) => { // rows of the overlay carrying ink in column x
    const image = await overlay.webContents.capturePage({ x, y: 0, width: 2, height: 1000 });
    const { width } = image.getSize(), bits = image.toBitmap(), rows = [];
    for (let i = 3, r = 0; i < bits.length; i += width * 4, r++) if (bits[i] > 40) rows.push(r / display.scaleFactor);
    return [rows[0], rows.at(-1)];
  };
  const { x: left, y: topEdge } = display.bounds;
  const x = SPOT.x - left, y = SPOT.y + LINE.y - topEdge;
  it.runAction('clear');
  // Something of the user's may be on top of the test window: say so, rather than fail oddly.
  const { data, width: across, top: firstRow, scale } = await it.screenshots.strip(display, y);
  const blue = (dx, dy) => { const i = (Math.round((y + dy) * scale - firstRow) * across + Math.round((x + dx) * scale)) * 4; return near([data[i + 2], data[i + 1], data[i]], [20, 90, 200], 25); };
  assert.ok([[11, 60], [200, 60], [400, 60], [11, 100], [400, 100]].every(([dx, dy]) => blue(dx, dy)), 'test window is covered by something else on this screen');
  it.runAction('highlighter');
  await sleep(200);
  await hover(x + 200, y);
  await until(async () => await cursor() === 'none', 'the height preview');
  await shot(overlay, 'overlay-preview');
  // Hovering for a while must not make the preview grow on itself.
  // On a busy computer, reading the screen can take a while, so the picture may be old.
  const { strip } = it.screenshots;
  it.screenshots.strip = async (...args) => { const got = await strip(...args); await sleep(700); return got; };
  // Well inside the test window: it looks 170 to both sides, where windows of the user's may show other text.
  for (let i = 0; i < 6; i++) { await hover(x + 220 + (i % 2) * 40, y); await sleep(500); }
  it.screenshots.strip = strip;
  await drag(overlay, [x + 190, y], [x + 260, y + 6], [x + 400, y - 5]);
  const [top, bottom] = await inked(x + 300);
  await shot(overlay, 'overlay-highlight');
  console.log(`   screen: line fitted, ${(bottom - top).toFixed(1)} css px high`);
  assert.ok(bottom - top >= LINE.height[0] && bottom - top < 19, `${top}-${bottom}`); // 17.6 unless it saw its own preview
  assert.ok(Math.abs((top + bottom) / 2 - y) < 4, `${top}-${bottom}, wanted around ${y}`);

  await hover(x + 200, y + 160); // plain blue part of the window
  await until(async () => await cursor() !== 'none', 'the normal cursor');
  await drag(overlay, [x + 100, y + 160], [x + 200, y + 200], [x + 300, y + 160]);
  await key(overlay, 'C');

  it.store.update({ highlighter: { fitText: false } });
  it.runAction('highlighter');
  await hover(x + 200, y);
  assert.notEqual(await cursor(), 'none', 'off in settings');
  it.store.update({ highlighter: { fitText: true } });
  it.runAction('exitDraw');
});

step('Imgur: asks for a Client ID once, uploads, copies the link, deletes', async () => {
  it.runAction('whiteboard');
  await sleep(200);
  it.runAction('shotScreen');
  const win = await ready();
  const text = (id) => js(win, `document.querySelector('#${id}').textContent`);
  const click = (id) => js(win, `document.querySelector('#${id}').click()`);
  const stage = (name) => until(() => js(win, `document.querySelector('#imgur').open && document.querySelector('#imgur').dataset.stage === '${name}'`), `the ${name} pop-up`);
  await click('upload');
  await stage('setup');
  await shot(win, 'imgur-setup');
  assert.equal(web.requests.length, 0, 'nothing is sent without a Client ID');

  web.answer = () => Response.json({ data: { error: 'Invalid client_id' }, success: false, status: 403 }, { status: 403 });
  await js(win, `document.querySelector('#client-id').value = 'abc123def456789'`);
  await click('imgur-go');
  await stage('failed');
  assert.match(await text('imgur-note'), /did not accept the Client ID/);
  assert.equal(links.length, 0);

  web.answer = () => Response.json({ data: { id: 'AbC123', deletehash: 'del456', link: 'http://i.imgur.com/AbC123.png' }, success: true, status: 200 });
  await click('imgur-go');
  await stage('done');
  const sent = web.requests.at(-1);
  assert.equal(sent.url, 'https://api.imgur.com/3/image');
  assert.equal(sent.method, 'POST');
  assert.equal(sent.headers.Authorization, 'Client-ID abc123def456789');
  const picture = nativeImage.createFromBuffer(Buffer.from(await sent.body.get('image').arrayBuffer()));
  assert.deepEqual(picture.getSize(), copies.at(-1).getSize(), 'the full picture is sent');
  assert.deepEqual(links, ['https://i.imgur.com/AbC123.png'], 'image link copied by itself');
  assert.equal(await js(win, `document.querySelector('#page-link').value`), 'https://imgur.com/AbC123');
  assert.equal(it.store.data.screenshot.imgurClientId, 'abc123def456789', 'remembered');
  await shot(win, 'imgur-done');
  await js(win, `document.querySelector('[data-copy=page]').click()`);
  await until(() => links.at(-1) === 'https://imgur.com/AbC123', 'the page link');

  web.answer = () => Response.json({ data: true, success: true, status: 200 });
  await click('imgur-delete');
  await until(() => js(win, `!document.querySelector('#imgur').open`), 'the pop-up to close');
  assert.equal(web.requests.at(-1).url, 'https://api.imgur.com/3/image/del456');
  assert.equal(web.requests.at(-1).method, 'DELETE');

  web.answer = () => Response.json({ data: { id: 'x', deletehash: 'y', link: 'https://evil.example/x.png' }, success: true });
  await click('upload');
  await stage('failed');
  assert.equal(links.length, 2, 'a link from elsewhere is never copied');
  await click('imgur-close');
  await key(win, 'Escape');
  await closed();
});

step('auto-copy off: nothing is copied until asked, unsaved work is noticed', async () => {
  it.store.update({ screenshot: { autoCopy: false } });
  it.runAction('whiteboard');
  await sleep(200);
  const before = copies.length;
  it.runAction('shotScreen');
  const win = await ready();
  await key(win, 'P');
  await drag(win, await at(win, 0.4, 0.4), await at(win, 0.5, 0.5));
  await sleep(400);
  assert.equal(copies.length, before);
  assert.equal(it.screenshots.hasUnsaved(), true);
  await key(win, 'C', ['control']);
  await until(() => copies.length === before + 1, 'copying on request');
  await until(() => !it.screenshots.hasUnsaved(), 'work to count as kept');
  win.close();
  await closed();
  assert.equal(BrowserWindow.getAllWindows().length, it.overlays.size + 2, 'only overlays, toolbar and its tooltip remain');
});

/** What a call app such as Teams gets when it shares this window: pixels at the given places. */
const audience = (win, ...points) => js(it.toolbar, `(async () => {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: {
    chromeMediaSource: 'desktop', chromeMediaSourceId: '${win.getMediaSourceId()}', maxWidth: 16384, maxHeight: 16384 } } });
  const reader = new MediaStreamTrackProcessor({ track: stream.getVideoTracks()[0] }).readable.getReader();
  const { value: frame } = await reader.read();
  const canvas = new OffscreenCanvas(frame.displayWidth, frame.displayHeight), ctx = canvas.getContext('2d');
  ctx.drawImage(frame, 0, 0);
  frame.close();
  for (const t of stream.getTracks()) t.stop();
  return ${JSON.stringify(points)}.map(([x, y]) => [...ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data].slice(0, 3));
})()`);

step('presenting: a window is shown with drawings, and followed', { skip: process.platform !== 'win32' }, async () => {
  const win32 = loadWin32();
  const s = display.scaleFactor, blue = [20, 90, 200], red = [229, 50, 45];
  const sees = (points, what) => until(async () => {
    const got = await audience(it.presenter.window, ...points.map(([x, y]) => [x, y]));
    return got.every((c, i) => near(c, points[i][2], 45)) || (sees.last = JSON.stringify(got), false);
  }, what, 5000).catch((err) => { throw new Error(`${err.message}; saw ${sees.last}`); });

  it.store.update({ last: { color: 0, size: 2 } });
  it.runAction('clear');
  it.runAction('present');
  const pick = await until(() => it.screenshots.picker?.windows[0], 'the window picker');
  await until(() => js(pick, `[...document.querySelectorAll('button')].some((b) => b.title === 'Annotator test window')`), 'the window list');
  await js(pick, `[...document.querySelectorAll('button')].find((b) => b.title === 'Annotator test window').click()`);
  await until(() => it.presenter.active, 'the presentation window');
  const { window: win } = it.presenter;
  const own = Number(win.getNativeWindowHandle().readBigInt64LE());
  const source = (await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } })).find((x) => x.name === 'Annotator test window');
  const target = Number(source.id.split(':')[1]);
  const inPlace = () => {
    assert.deepEqual(win32.bounds(own), win32.bounds(target));
    return win32.isRightBehind(own, target);
  };
  assert.ok(inPlace(), 'right behind the real window, same size');
  await until(() => it.tooltip.isVisible(), 'the hint about Teams');
  await shot(it.tooltip, 'present-hint');

  // A stroke shows while it is still being drawn, and afterwards.
  const at = win32.bounds(target), corner = screen.dipToScreenPoint({ x: display.bounds.x, y: display.bounds.y });
  const px = (x, y) => [x * s + corner.x - at.x, y * s + corner.y - at.y];
  const x = SPOT.x - display.bounds.x, y = SPOT.y - display.bounds.y;
  it.runAction('line');
  await sleep(200);
  const send = (type, a, b, extra = {}) => overlay.webContents.sendInputEvent({ type, x: a, y: b, button: 'left', ...extra });
  send('mouseMove', x + 100, y + 250); send('mouseDown', x + 100, y + 250, { clickCount: 1 });
  send('mouseMove', x + 300, y + 250, { modifiers: ['leftButtonDown'] });
  await sees([[...px(x + 200, y + 250), red], [...px(x + 200, y + 300), blue]], 'the line in progress');
  send('mouseMove', x + 400, y + 250, { modifiers: ['leftButtonDown'] }); send('mouseUp', x + 400, y + 250, { clickCount: 1 });
  await sees([[...px(x + 380, y + 250), red]], 'the finished line');
  await shot(win, 'presenting');

  it.runAction('toggleHidden');
  await sees([[...px(x + 200, y + 250), blue]], 'hidden drawings to be hidden here too');
  it.runAction('toggleHidden');

  // The outline: around the real window, for the user only.
  const { outline } = it.presenter, ring = Number(outline.getNativeWindowHandle().readBigInt64LE()), t = Math.round(4 * s);
  const outlined = (what, behind = target) => until(() => {
    const a = win32.bounds(ring), b = win32.bounds(target);
    return outline.isVisible() && a.x === b.x - t && a.y === b.y - t && a.width === b.width + 2 * t && a.height === b.height + 2 * t
      && win32.isRightBehind(behind, ring);
  }, what);
  const layer = Number(overlay.getNativeWindowHandle().readBigInt64LE());
  await outlined('the outline, in front of the drawing layer while drawing', layer);
  it.runAction('exitDraw');
  await outlined('the outline, right in front of the window');
  const ringImage = await outline.webContents.capturePage(), size = ringImage.getSize();
  check(pixel(ringImage, size.width / 2, 2), [255, 138, 31], 'orange edge');
  assert.equal(ringImage.toBitmap()[(Math.round(size.height / 2) * size.width + Math.round(size.width / 2)) * 4 + 3], 0, 'see-through inside');
  await shot(outline, 'outline');
  await sees([[1, at.height / 2, blue], [at.width - 2, at.height / 2, blue]], 'no outline in the shared picture');
  // Settings take effect while presenting.
  const change = (present) => js(it.toolbar, `annotator.updateSettings({ present: ${JSON.stringify(present)} })`);
  const edge = async () => { const im = await outline.webContents.capturePage(); return pixel(im, im.getSize().width / 2, Math.round(8 * s)); };
  await change({ color: '#00c040', thickness: 10 });
  await until(() => win32.bounds(ring).width === win32.bounds(target).width + 2 * Math.round(10 * s), 'a thicker outline');
  await until(async () => near(await edge(), [0, 192, 64], 12), 'the new colour');
  // On an HDR monitor there is no video, but a picture at a time.
  const rate = () => js(win, `document.querySelector('video').srcObject?.getVideoTracks()[0].getSettings().frameRate ?? Number(document.body.dataset.fps)`);
  assert.equal(await rate(), 30);
  await change({ fps: 10 });
  await until(async () => await rate() === 10, 'the lower frame rate');
  await sees([[at.width / 2, at.height - 20, blue]], 'still a picture');
  await change({ outline: false });
  await until(() => !outline.isVisible(), 'no outline');
  await change({ outline: true, color: '#ff8a1f', thickness: 4, fps: 30 });
  await outlined('the outline to come back');
  const cover = new BrowserWindow({ x: SPOT.x + 40, y: SPOT.y + 40, width: 300, height: 200, title: 'Cover' });
  const coverId = Number(cover.getNativeWindowHandle().readBigInt64LE());
  cover.moveTop();
  await sleep(300);
  await outlined('the outline to stay with its window');
  assert.ok(!win32.isRightBehind(coverId, ring), 'other apps cover the outline');
  cover.destroy();
  it.runAction('line');

  // The real window moves and changes size; drawings stay where they are on the screen.
  win32.putBehind(target, -1, { x: at.x + 60, y: at.y + 40, width: at.width + 100, height: at.height + 30 });
  await until(() => win32.bounds(own).width === win32.bounds(target).width && win32.bounds(own).x === win32.bounds(target).x, 'it to follow');
  assert.ok(inPlace(), 'followed exactly');
  const moved = win32.bounds(target);
  const [rx, ry] = px(x + 300, y + 250);
  await sees([[rx + at.x - moved.x, ry + at.y - moved.y, red]], 'the line in its new place');
  await outlined('the outline to follow', layer);

  // Teams brings the window it shares to the front.
  win.focus();
  await sleep(500);
  assert.ok(win32.isRightBehind(own, target), 'steps back behind the real window');

  it.runAction('whiteboard');
  await sees([[20, moved.height - 20, [255, 255, 255]]], 'the whiteboard');
  await outlined('the outline on the whiteboard', layer);
  it.runAction('exitDraw');
  await sees([[20, moved.height - 20, blue]], 'the window again');

  it.runAction('present');
  assert.equal(it.presenter.window, null, 'the same command stops');
  assert.ok(win.isDestroyed() && outline.isDestroyed());
});

step('presenting ends when the real window is closed', { skip: process.platform !== 'win32' }, async () => {
  it.runAction('present');
  const pick = await until(() => it.screenshots.picker?.windows[0], 'the window picker');
  await until(() => js(pick, `[...document.querySelectorAll('button')].some((b) => b.title === 'Annotator test window')`), 'the window list');
  await js(pick, `[...document.querySelectorAll('button')].find((b) => b.title === 'Annotator test window').click()`);
  await until(() => it.presenter.active, 'the presentation window');
  other.kill();
  await until(() => !it.presenter.window, 'presenting to end');
});

run();
