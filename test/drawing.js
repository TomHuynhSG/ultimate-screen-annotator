// Drawing, settings and toolbar, driven with synthetic input.
import { dialog, nativeImage, screen, shell } from 'electron';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { drag, it, js, key, profile, run, shot, sleep, step, until } from './harness.js';
import { Store } from '../src/main/store.js';
import { CHANGELOG } from '../src/shared/changelog.js';

let overlay;
const scaleOf = () => js(overlay, 'devicePixelRatio');

/** How many pixels near (x, y) carry something drawn. */
async function ink(x, y, r = 14) {
  const rect = { x: Math.round(x - r), y: Math.round(y - r), width: r * 2, height: r * 2 };
  const bits = (await overlay.webContents.capturePage(rect)).toBitmap();
  let n = 0;
  for (let i = 3; i < bits.length; i += 4) if (bits[i] > 20) n++;
  return n;
}

step('starts idle, with settings open on first run', async () => {
  assert.equal(it.session.drawing, false);
  assert.ok(it.settingsWindow?.isVisible());
  assert.ok(it.toolbar.isVisible());
  console.log('   shortcuts owned by other apps:', [...it.unavailable].join(', ') || 'none');
  await shot(it.settingsWindow, 'settings-shortcuts');
  await shot(it.toolbar, 'toolbar-idle');
});

step('settings: every tab renders', async () => {
  for (const tab of ['fade', 'screenshots', 'colours', 'display', 'toolbar', 'presenting', 'pets', 'general', 'changelog', 'about', 'shortcuts']) {
    await js(it.settingsWindow, `document.querySelector('[data-tab=${tab}]').click()`);
    await sleep(100);
    await shot(it.settingsWindow, `settings-${tab}`);
  }
  const versions = await js(it.settingsWindow, `[...document.querySelectorAll('#versions h2')].map((h) => h.firstChild.data)`);
  assert.deepEqual(versions, CHANGELOG.map((entry) => entry.version));
});

step('settings: About me opens the right pages, and nothing else', async () => {
  const opened = [], real = shell.openExternal;
  shell.openExternal = async (url) => { opened.push(url); };
  try {
    await js(it.settingsWindow, `document.querySelectorAll('[data-link]').forEach((b) => b.click()); annotator.openLink('https://example.com')`);
    await sleep(200);
  } finally { shell.openExternal = real; }
  assert.deepEqual(opened, ['https://ko-fi.com/tomhuynh', 'https://github.com/TomHuynhSG']);
});

step('settings: record, refuse and move shortcuts', async () => {
  const w = it.settingsWindow;
  w.focus();
  await sleep(150);
  const click = (id, scope) => js(w, `document.querySelector('.record[data-id=${id}][data-scope=${scope}]').click()`);
  await click('line', 'draw');
  await key(w, 'K');
  assert.equal(it.store.data.shortcuts.line.draw, 'K');
  await click('line', 'global');
  await key(w, 'K');
  assert.equal(it.store.data.shortcuts.line.global, null, 'bare letters are refused system-wide');
  await key(w, 'P', ['control', 'alt']);
  assert.equal(it.store.data.shortcuts.line.global, 'Control+Alt+P');
  assert.equal(it.store.data.shortcuts.pen.global, null);
  await sleep(100);
  await shot(w, 'settings-moved');
  // The screenshot shortcuts can be changed on their own page too.
  assert.equal(it.store.data.shortcuts.shotArea.global, 'Alt+Shift+1');
  await js(w, `document.querySelector('[data-tab=screenshots]').click()`);
  await js(w, `document.querySelector('#shot-rows .record[data-id=shotArea][data-scope=global]').click()`);
  await key(w, '9', ['alt', 'shift']);
  assert.equal(it.store.data.shortcuts.shotArea.global, 'Alt+Shift+9');
  await sleep(100);
  assert.match(await js(w, `document.querySelector('#shot-rows .record[data-id=shotArea]').textContent`), /9$/);
  await shot(w, 'settings-shot-keys');
  await js(w, `document.querySelector('#reset').click()`);
  await sleep(150);
  assert.equal(it.store.data.shortcuts.pen.global, 'Control+Alt+P');
});

step('draws every shape', async () => {
  it.settingsWindow.close();
  const { x, y } = screen.getCursorScreenPoint();
  overlay = it.overlays.get(screen.getDisplayNearestPoint({ x, y }).id);
  it.runAction('pen');
  await sleep(300);
  await shot(it.toolbar, 'toolbar-drawing');
  await drag(overlay, [200, 200], [240, 160], [280, 230], [320, 170], [360, 200]);
  assert.ok(await ink(360, 200) > 0, 'pen');
  const box = async (tool, keyCode, px, py) => {
    await key(overlay, keyCode);
    assert.equal(it.store.data.last.tool, tool);
    await drag(overlay, [px, 160], [px + 60, 200], [px + 120, 240]);
    assert.ok(await ink(px + 120, 240, 30) > 0 || await ink(px + 60, 160) > 0, tool);
  };
  await box('arrow', 'A', 420, 160);
  await box('line', 'L', 580, 160);
  await key(overlay, '5');
  await box('rectangle', 'R', 740, 160);
  await box('ellipse', 'E', 900, 160);
  await box('triangle', 'G', 1060, 160);
  await box('highlighter', 'H', 200, 300);
  await key(overlay, 'N');
  await drag(overlay, [420, 330]); await drag(overlay, [480, 330]);
  assert.ok(await ink(420, 330) > 0, 'step');
});

step('typing text does not trigger shortcuts', async () => {
  await key(overlay, 'T');
  await drag(overlay, [560, 330]);
  for (const c of 'chalk') await key(overlay, c);
  assert.equal(it.store.data.last.tool, 'text');
  await key(overlay, 'Enter');
  assert.ok(await ink(575, 330) > 0);
  assert.equal(it.session.drawing, true);
  await shot(overlay, 'overlay-shapes');
});

step('eraser, undo, clear', async () => {
  await key(overlay, 'X');
  await drag(overlay, [740, 200], [742, 202]);
  assert.equal(await ink(740, 200), 0, 'rectangle erased');
  await key(overlay, 'Z', ['control']);
  assert.ok(await ink(740, 200) > 0, 'rectangle back');
  await key(overlay, 'C');
  assert.equal(await ink(740, 200), 0);
  await key(overlay, 'Z', ['control']);
  assert.ok(await ink(740, 200) > 0);
});

step('drawings stay on screen after returning to the mouse', async () => {
  await key(overlay, 'Escape');
  assert.equal(it.session.drawing, false);
  await sleep(150);
  assert.ok(await ink(740, 200) > 0);
  it.runAction('clear');
  await sleep(100);
});

step('with nothing drawn the drawing layer sleeps, and wakes at once', { skip: process.platform === 'darwin' }, async () => {
  const full = JSON.stringify(overlay.getBounds());
  const asleep = () => until(() => !overlay.isVisible() && overlay.getBounds().width < 200, 'it to sleep');
  await asleep();
  it.runAction('undo');
  await until(() => overlay.isVisible() && JSON.stringify(overlay.getBounds()) === full, 'undo to wake it');
  await until(async () => await ink(740, 200) > 0, 'the drawing to be back');
  it.runAction('clear');
  await asleep();
  it.runAction('line');
  assert.ok(overlay.isVisible() && overlay.isFocused() && JSON.stringify(overlay.getBounds()) === full, 'at once when drawing starts');
  await sleep(100);
  await drag(overlay, [300, 500], [400, 500]);
  assert.ok(await ink(350, 500) > 0);
  it.runAction('exitDraw');
  await sleep(1800);
  assert.ok(overlay.isVisible(), 'awake for as long as there is a drawing');
  it.runAction('clear');
  await sleep(100);
});

step('auto-fade removes drawings, and waits while writing', async () => {
  it.store.update({ fade: { enabled: true, delay: 0.8, duration: 0.3 } });
  it.runAction('line');
  await sleep(200);
  await drag(overlay, [300, 500], [400, 500]);
  await sleep(500);
  await drag(overlay, [300, 560], [400, 560]); // restarts the first one's countdown
  await sleep(450);
  assert.ok(await ink(350, 500) > 0, 'first line waited for the second');
  await sleep(1100);
  assert.equal(await ink(350, 500), 0);
  assert.equal(await ink(350, 560), 0);
  it.store.update({ fade: { enabled: false } });
});

step('whiteboard keeps its own page', async () => {
  it.runAction('line');
  await sleep(100);
  await drag(overlay, [300, 500], [400, 500]);
  it.runAction('whiteboard');
  await sleep(200);
  const px = (await overlay.webContents.capturePage({ x: 350, y: 500, width: 1, height: 1 })).toBitmap();
  assert.deepEqual([...px.subarray(0, 4)], [255, 255, 255, 255]);
  await drag(overlay, [600, 500], [700, 500]);
  await shot(overlay, 'overlay-whiteboard');
  it.runAction('whiteboard');
  await sleep(200);
  assert.ok(await ink(350, 500) > 0, 'screen drawing is back');
  assert.equal(await ink(650, 500), 0, 'board drawing is not on the screen');
});

step('laser leaves nothing behind', async () => {
  it.runAction('laser');
  await sleep(100);
  await drag(overlay, [800, 500], [850, 520], [900, 500]);
  await shot(overlay, 'overlay-laser');
  await sleep(900);
  assert.equal(await ink(850, 520), 0);
});

step('toolbar tooltips name the tool and its keys, beside the bar', async () => {
  const point = (id) => js(it.toolbar, `(() => { const r = document.querySelector('[data-action=${id}]').getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; })()`);
  const hover = async (id) => {
    const [x, y] = await point(id);
    it.toolbar.webContents.sendInputEvent({ type: 'mouseMove', x, y });
    await until(() => it.tooltip.isVisible(), 'the tooltip');
    await sleep(150);
    return js(it.tooltip, `document.querySelector('#tip').innerText.replace(/\\s+/g, ' ')`);
  };
  assert.ok(it.session.drawing);
  assert.match(await hover('arrow'), /^Arrow ?A ?/);
  await shot(it.tooltip, 'tooltip');
  assert.match(await hover('toggleFade'), /^Auto-fade: off/);
  const tip = it.tooltip.getBounds(), bar = it.toolbar.getBounds();
  assert.ok(tip.x >= bar.x + bar.width - 8 || tip.x + tip.width <= bar.x + 8, 'does not cover the bar');
  it.toolbar.webContents.sendInputEvent({ type: 'mouseLeave', x: -5, y: -5 });
  await until(() => !it.tooltip.isVisible(), 'the tooltip to go');
  it.runAction('exitDraw');
});

step('clear when I stop drawing: every way out of drawing clears the screen', async () => {
  const { last } = it.store.data;
  const set = (on) => js(it.toolbar, `annotator.updateSettings({ clearOnExit: ${on} })`);
  await set(true);
  await until(() => it.store.data.clearOnExit === true, 'the setting');
  const ways = {
    'the shortcut': () => it.runAction('toggleDraw'),
    Esc: () => key(overlay, 'Escape'),
    'the shortcut of the tool in use': () => it.runAction('line', 'global'),
  };
  for (const [name, leave] of Object.entries(ways)) {
    it.runAction('line');
    await sleep(200);
    await drag(overlay, [300, 500], [400, 500]);
    assert.ok(await ink(350, 500) > 0, `drawn, before ${name}`);
    await leave();
    assert.equal(it.session.drawing, false, name);
    await until(async () => await ink(350, 500) === 0, `${name} to clear`);
  }
  it.runAction('text'); // also what is only half typed
  await sleep(200);
  await drag(overlay, [300, 500]);
  for (const c of 'chalk') await key(overlay, c);
  it.runAction('toggleDraw');
  await sleep(200);
  assert.equal(await ink(315, 500), 0, 'half-typed text');
  it.runAction('undo');
  await until(async () => await ink(315, 500) > 0, 'undo to bring it back');
  await set(false);
  await until(() => it.store.data.clearOnExit === false, 'the setting');
  it.runAction('clear');
  it.store.update({ last });
  await sleep(100);
});

step('emoji: chosen from a list that only the user sees, placed, resized, searched', async () => {
  const { last } = it.store.data;
  it.runAction('pen');
  await sleep(200);
  assert.equal(it.emojiList.window, null, 'costs nothing until it is used');
  const open = () => until(async () => it.emojiList.isOpen && it.emojiList.window.isVisible()
    && await js(it.emojiList.window, `document.querySelectorAll('[data-emoji]').length === 80`), 'the list');
  const closed = () => until(() => !it.emojiList.isOpen && !it.emojiList.window.isVisible(), 'the list to close');
  await key(overlay, 'M');
  await open();
  const { window: list } = it.emojiList;
  const box = list.getBounds(), bar = it.toolbar.getBounds();
  assert.ok(box.x >= bar.x + bar.width || box.x + box.width <= bar.x, 'beside the toolbar');
  assert.ok(list.isContentProtected(), 'left out of screen shares');
  await sleep(200);
  await shot(list, 'emoji-live-list');
  await js(list, `document.querySelector('[data-emoji="🔴"]').click()`);
  await closed();
  assert.equal(it.store.data.screenshot.emoji, '🔴', 'remembered');
  assert.ok(it.session.drawing, 'still drawing');

  await drag(overlay, [420, 330]);
  assert.ok(await ink(420, 330, 6) === 144 * (await scaleOf()) ** 2, 'placed');
  assert.equal(await ink(480, 330, 6), 0, 'small');
  await key(overlay, 'Z', ['control']);
  assert.equal(await ink(420, 330, 6), 0, 'undone');
  await drag(overlay, [420, 330], [450, 330], [500, 330]);
  assert.ok(await ink(480, 330, 6) > 0, 'dragged to a bigger one');

  // Searching triggers no shortcuts, and Esc clears it, then closes the list, and only that.
  await key(overlay, 'M'); await open();
  for (const c of 'rocket') await key(list, c);
  assert.equal(await js(list, `document.querySelector('[data-emoji]').dataset.emoji`), '🚀');
  assert.equal(it.store.data.last.tool, 'emoji');
  await key(list, 'Escape');
  assert.ok(it.emojiList.isOpen, 'first the search');
  await key(list, 'Escape');
  await closed();
  assert.ok(it.session.drawing, 'Esc does not stop drawing here');
  it.runAction('emoji'); await open();
  for (const c of 'rocket') await key(list, c);
  await key(list, 'Enter');
  await closed();
  assert.equal(it.store.data.screenshot.emoji, '🚀');
  await drag(overlay, [640, 330]);
  assert.ok(await ink(640, 330) > 0, 'the rocket');
  await shot(overlay, 'emoji-live');

  // Its button closes the list again, and so does another tool.
  it.runAction('emoji'); await open();
  it.runAction('emoji'); await closed();
  it.runAction('emoji'); await open();
  it.runAction('line'); await closed();
  it.runAction('emoji'); await open();
  it.runAction('exitDraw');
  assert.equal(it.emojiList.window, null, 'gone when drawing stops');
  it.runAction('clear');
  it.store.update({ last, screenshot: { emoji: '👍' } });
  await sleep(100);
});

step('pictures: chosen from a file or pasted, moved, resized, drawn on, removed', async () => {
  const { last } = it.store.data, realDialog = dialog.showOpenDialog;
  const colour = (width, height, [r, g, b]) => nativeImage.createFromBitmap(Buffer.from(Array.from({ length: width * height }, () => [b, g, r, 255]).flat()), { width, height }).toPNG();
  const green = path.join(profile, 'green.png'), notes = path.join(profile, 'notes.png');
  fs.writeFileSync(green, colour(300, 200, [0, 160, 64]));
  fs.writeFileSync(notes, 'this is not a picture');
  let answer = [green], asked = 0;
  dialog.showOpenDialog = async () => { asked++; await sleep(50); return { canceled: !answer.length, filePaths: answer }; };
  const press = (id) => js(it.toolbar, `document.querySelector('#bar [data-action=${id}]').click()`);
  const box = () => js(overlay, `(() => { const f = document.querySelector('#frame'); if (f.hidden) return null; const r = f.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()`);
  const near = (a, b, what) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= 1.5, `${what}: ${a} is not ${b}`));
  const at = async (x, y) => { const b = (await overlay.webContents.capturePage({ x: Math.round(x), y: Math.round(y), width: 2, height: 2 })).toBitmap(); return [b[2], b[1], b[0], b[3]]; };
  const isGreen = ([r, g, b, a]) => a > 250 && r < 40 && Math.abs(g - 160) < 20 && Math.abs(b - 64) < 20;
  const tool = () => js(it.toolbar, `document.querySelector('#bar .on[data-action=image]') ? 'image' : 'other'`);
  try {
    it.runAction('pen'); it.runAction('clear'); await sleep(200);
    await press('image');
    const first = await until(box, 'the picture, selected');
    const ratio = await scaleOf(), [w, h] = [300 / ratio, 200 / ratio], size = await js(overlay, '[innerWidth, innerHeight]');
    near(first, [(size[0] - w) / 2, (size[1] - h) / 2, w, h], 'in the middle, at its own size');
    assert.equal(asked, 1);
    assert.equal(await tool(), 'image');
    assert.equal(it.store.data.last.tool, 'pen', 'the pen is remembered, not this');
    await until(async () => isGreen(await at(first[0] + w / 2, first[1] + h / 2)), 'the picture on the screen');
    await shot(overlay, 'picture-live');

    // Moved, together with what is drawn on it, but not with what is beside it.
    it.runAction('line'); await sleep(150);
    const line = [first[0] + 40, first[1] + h / 2];
    await drag(overlay, line, [line[0] + 60, line[1]], [line[0] + 100, line[1]]);
    await drag(overlay, [first[0] - 200, 300], [first[0] - 100, 300]);
    assert.equal(await box(), null, 'no frame with another tool');
    await press('image'); await until(box, 'the picture to be selected again');
    assert.equal(asked, 1, 'there is one already, so no question');
    await drag(overlay, [first[0] + 10, first[1] + 10], [first[0] + 60, first[1] + 40], [first[0] + 110, first[1] + 90]);
    near(await box(), [first[0] + 100, first[1] + 80, w, h], 'moved');
    assert.ok(!isGreen(await at(line[0] + 150, line[1] + 80)), 'the line came along');
    assert.ok(isGreen(await at(line[0] + 150, line[1] + 95)));
    assert.ok(await ink(first[0] - 150, 300) > 20, 'the other line stayed');
    it.runAction('undo'); await sleep(200);
    near(await box(), first, 'back');
    assert.ok(!isGreen(await at(line[0] + 50, line[1])), 'the line too');

    // Resized by a corner, in proportion. Esc gives up, then lets go.
    const corner = [first[0] + w, first[1] + h];
    await drag(overlay, corner, [corner[0] + w / 4, corner[1] + h / 4], [corner[0] + w / 2, corner[1] + h / 2]);
    near(await box(), [first[0], first[1], w * 1.5, h * 1.5], 'half as big again');
    await key(overlay, 'Escape');
    assert.equal(await box(), null);
    assert.ok(it.session.drawing, 'still drawing');

    // Again: another one. It can be put in line with the first; the x removes only the selected one.
    await press('image'); await until(() => asked === 2, 'the question');
    await until(async () => (await box())?.[2] < w * 1.2, 'the second picture');
    await js(overlay, `document.querySelector('#frame button').click()`); await sleep(150);
    assert.equal(await box(), null);
    assert.ok(isGreen(await at(first[0] + 5, first[1] + 5)), 'the first is still there');

    // Pasted while another tool is in use.
    it.runAction('rectangle'); await sleep(150);
    const paste = (files) => js(overlay, `(async () => {
      const c = new OffscreenCanvas(4000, 1000), x = c.getContext('2d'); x.fillStyle = '#2040ff'; x.fillRect(0, 0, 4000, 1000);
      const d = new DataTransfer(); if (${files}) d.items.add(new File([await c.convertToBlob()], 'a.png', { type: 'image/png' }));
      document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }));
    })()`);
    await paste(true);
    const pasted = await until(box, 'the pasted picture');
    near([pasted[2], pasted[3]], [Math.min(4000 / ratio, size[0] * 0.6), Math.min(1000 / ratio, size[0] * 0.15)], 'made to fit');
    assert.equal(await tool(), 'image');
    await key(overlay, 'Delete');
    assert.equal(await box(), null, 'removed');
    await paste(false);
    await until(() => it.tooltip.isVisible(), 'a message that there is no picture');
    await js(it.toolbar, `annotator.tip.show(null)`);

    // Boards have their own pictures. Without one, giving up brings back the tool that was in use.
    it.runAction('whiteboard'); await sleep(200);
    answer = [];
    await press('image'); await until(() => asked === 3, 'the question on the whiteboard');
    await until(async () => await tool() === 'other', 'the last tool');
    answer = [notes];
    await press('image'); await until(() => it.tooltip.isVisible(), 'a message that this is not a picture');
    await until(async () => await tool() === 'other', 'the last tool');
    answer = [green];
    await press('image'); await until(box, 'a picture on the whiteboard');
    await shot(overlay, 'picture-board');
    it.runAction('clear'); await until(async () => await box() === null && await tool() === 'other', 'nothing left');
    it.runAction('whiteboard');

    // A moved picture outlives the drawings on it that fade.
    it.runAction('clear');
    await press('image'); const [bx, by] = await until(box, 'a picture');
    await js(it.toolbar, `annotator.updateSettings({ fade: { enabled: true, delay: 1, duration: 0.2 } })`);
    it.runAction('line'); await sleep(100);
    await drag(overlay, [bx + 20, by + 40], [bx + 90, by + 40]);
    await press('image'); await until(box, 'the frame');
    await drag(overlay, [bx + 10, by + 10], [bx + 40, by + 40], [bx + 60, by + 60]);
    await until(async () => isGreen(await at(bx + 100, by + 90)), 'the line to fade');
    it.runAction('undo'); await sleep(200);
    near(await box(), [bx, by, w, h], 'back');

    it.runAction('exitDraw'); await sleep(150);
    assert.equal(await box(), null, 'no frame after drawing');
    assert.ok(isGreen(await at(bx + 5, by + 5)), 'the picture stays');
    it.runAction('toggleDraw'); await sleep(150);
    assert.equal(await tool(), 'other', 'drawing starts with a tool that draws');
  } finally {
    dialog.showOpenDialog = realDialog;
    it.store.update({ fade: { enabled: false, delay: 5, duration: 1 } });
    it.runAction('clear'); it.runAction('exitDraw');
    it.store.update({ last });
    await sleep(200);
  }
});

step('the mouse can be used without leaving drawing mode', async () => {
  const { last } = it.store.data;
  const ignores = []; // whether the mouse goes to the apps below
  const { setIgnoreMouseEvents } = overlay;
  overlay.setIgnoreMouseEvents = (on) => { ignores.push(on); };
  const press = (id) => js(it.toolbar, `document.querySelector('#bar [data-action=${id}]').click()`).then(() => sleep(150));
  const lit = () => js(it.toolbar, `[...document.querySelectorAll('#bar .on')].map((b) => b.dataset.action).filter((id) => !id.startsWith('color'))`);
  // Electron's isFocused() is not to be trusted here: without a real click, Windows may refuse the focus.
  const inFront = process.platform === 'win32' && createRequire(import.meta.url)('koffi').load('user32.dll').func('__stdcall', 'GetForegroundWindow', 'intptr', []);
  const typing = () => (process.platform === 'win32'
    ? Number(inFront()) === Number(overlay.getNativeWindowHandle().readBigInt64LE()) : overlay.isFocused());
  const apps = () => ignores.at(-1) === true && !typing();
  try {
    await js(it.toolbar, `annotator.updateSettings({ clearOnExit: true })`);
    it.runAction('line');
    await sleep(200);
    assert.deepEqual(await lit(), ['toggleDraw', 'line']);
    assert.equal(ignores.at(-1), false, 'drawing');
    await drag(overlay, [300, 500], [400, 500]);
    const size = String(it.toolbar.getSize());

    await press('mouse');
    assert.ok(apps(), 'the mouse and keyboard are back');
    assert.ok(it.session.drawing, 'and drawing mode is still on');
    assert.deepEqual(await lit(), ['toggleDraw', 'mouse']);
    assert.equal(String(it.toolbar.getSize()), size, 'the toolbar keeps all its tools');
    assert.ok(await ink(350, 500) > 0, 'drawings stay, also when they are cleared on stopping');
    await drag(overlay, [300, 560], [400, 560]);
    assert.equal(await ink(350, 560), 0, 'nothing is drawn');
    await shot(it.toolbar, 'toolbar-mouse');

    // Back by the same button, a tool, and the shortcuts.
    const back = { button: () => press('mouse'), tool: () => press('line'), 'Ctrl+Alt+D': () => it.runAction('toggleDraw', 'global'), 'shortcut of the same tool': () => it.runAction('line', 'global') };
    for (const [name, go] of Object.entries(back)) {
      await go();
      await sleep(100);
      assert.ok(ignores.at(-1) === false && it.session.drawing && !it.session.pointing, `drawing again: ${name}`);
      assert.deepEqual(await lit(), ['toggleDraw', 'line'], name);
      await key(overlay, 'O');
      assert.ok(apps(), `and its key, after ${name}`);
    }

    // A board would cover what the mouse is for, so it waits.
    it.runAction('whiteboard');
    await sleep(200);
    assert.equal(await ink(700, 640), 28 * 28 * (await scaleOf()) ** 2, 'the board');
    await press('mouse');
    assert.equal(await ink(700, 640), 0, 'out of the way');
    assert.ok(!(await lit()).includes('whiteboard'));
    await press('line');
    assert.ok(await ink(700, 640) > 0, 'back');
    it.runAction('whiteboard');

    await press('mouse');
    await press('toggleDraw'); // it says Stop
    assert.ok(apps() && !it.session.drawing && !it.session.pointing, 'Stop stops');
    await until(async () => await ink(350, 500) === 0, 'stopping to clear');
    it.runAction('mouse');
    assert.ok(!it.session.drawing, 'does not start drawing');

    // The button that clears everything: after auto-fade, and also there when not drawing.
    const buttons = () => js(it.toolbar, `[...document.querySelectorAll('#bar [data-action]')].map((b) => b.dataset.action)`);
    assert.deepEqual((await buttons()).slice(-3), ['clear', 'pets', 'openSettings']);
    it.runAction('line'); await sleep(200);
    const all = await buttons();
    assert.equal(all[all.indexOf('toggleFade') + 1], 'clear');
    assert.equal(all.filter((id) => id === 'clear').length, 1);
    await drag(overlay, [300, 500], [400, 500]);
    await shot(it.toolbar, 'toolbar-drawing');
    await press('clear');
    assert.equal(await ink(350, 500), 0, 'cleared');
    assert.ok(it.session.drawing, 'and still drawing');
    it.runAction('exitDraw');
  } finally {
    overlay.setIgnoreMouseEvents = setIgnoreMouseEvents;
    await js(it.toolbar, `annotator.updateSettings({ clearOnExit: false })`);
    it.store.update({ last });
  }
});

step('numbered markers: choosing the tool again changes the style', async () => {
  const { last } = it.store.data;
  it.runAction('clear');
  it.runAction('pen');
  it.runAction('step');
  assert.equal(it.store.data.steps.style, 'filled');
  const centre = async () => { await sleep(120); return ink(420, 330); };
  await drag(overlay, [420, 330]);
  assert.ok(await centre() > 0, 'filled');
  it.runAction('clear');
  await key(overlay, 'N');
  await key(overlay, 'N');
  assert.equal(it.store.data.steps.style, 'ring');
  assert.ok(it.session.drawing);
  await js(it.toolbar, `annotator.updateSettings({ steps: { style: 'plain', letters: true } })`);
  await sleep(100);
  await drag(overlay, [420, 330]);
  await shot(overlay, 'marker-plain');
  assert.match(await js(it.toolbar, `document.querySelector('[data-action=step]').dataset.look`), /plain/);
  it.store.update({ steps: { style: 'filled', letters: false }, last });
  it.runAction('clear');
  it.runAction('exitDraw');
});

step('arrows: choosing the tool again changes the style, and Settings offers them all', async () => {
  const { last } = it.store.data;
  it.runAction('clear');
  it.runAction('pen');
  it.runAction('arrow');
  assert.equal(it.store.data.arrows.style, 'open', 'choosing it once changes nothing');
  await sleep(100);
  await key(overlay, 'A');
  assert.equal(it.store.data.arrows.style, 'solid');
  await drag(overlay, [420, 300], [480, 330], [560, 360]);
  assert.ok(await ink(550, 356) > 0, 'solid');
  assert.equal(await js(it.toolbar, `document.querySelector('[data-action=arrow]').dataset.look`), 'solid');
  await shot(it.toolbar, 'toolbar-arrow');
  it.runAction('clear');
  it.runAction('exitDraw');
  it.runAction('arrow');
  assert.equal(it.store.data.arrows.style, 'solid', 'starting to draw with it keeps the style');
  it.runAction('exitDraw');

  if (!it.settingsWindow) it.runAction('openSettings');
  const w = await until(() => it.settingsWindow?.isVisible() && it.settingsWindow, 'settings');
  await sleep(400);
  await js(w, `document.querySelector('[data-tab=colours]').click()`);
  const pressed = () => js(w, `[...document.querySelectorAll('#arrows [aria-pressed=true]')].map((b) => b.dataset.style).join()`);
  assert.equal(await pressed(), 'solid');
  await js(w, `document.querySelector('#arrows [data-style=dot]').click()`);
  await until(async () => await pressed() === 'dot', 'the choice to show');
  assert.equal(it.store.data.arrows.style, 'dot');
  assert.equal(it.store.data.steps.style, 'filled', 'markers have their own');
  await js(w, `document.querySelector('#arrows').scrollIntoView({ block: 'center' })`);
  await sleep(150);
  await shot(w, 'settings-arrows');
  it.store.update({ arrows: { style: 'open' }, last });
});

step('Display page: buttons are moved, hidden and restored', async () => {
  if (!it.settingsWindow) it.runAction('openSettings');
  const w = await until(() => it.settingsWindow?.isVisible() && it.settingsWindow, 'settings');
  await sleep(400);
  await js(w, `document.querySelector('[data-tab=display]').click()`);
  await sleep(150);
  const where = (id, bar = 'toolbar') => js(w, `(() => { const r = document.querySelector('.bar-card[data-bar=${bar}] [data-id=${id}]').getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })()`);
  const middle = async (id, bar) => { const [x, y, a, b] = await where(id, bar); return [x + Math.round(a / 2), y + Math.round(b / 2)]; };
  const layout = () => it.store.data.layout;
  const buttons = () => js(it.toolbar, `[...document.querySelectorAll('#bar [data-action]')].map((b) => b.dataset.action)`);
  it.runAction('pen');
  await sleep(200);

  // Drag the text tool in front of the pen.
  const pen = await where('pen');
  await drag(w, await middle('text'), [pen[0] + 60, pen[1] + 60], [pen[0] + 6, pen[1] + 15]);
  await sleep(200);
  assert.deepEqual(layout().toolbar.sections.tools.slice(1, 4), ['move', 'text', 'pen']);
  assert.deepEqual((await buttons()).slice(2, 5), ['move', 'text', 'pen'], 'on the real toolbar too');
  // A click hides; its shortcut still works.
  const size = it.toolbar.getSize()[1];
  for (const id of ['triangle', 'laser']) { await drag(w, await middle(id)); await sleep(150); }
  assert.deepEqual(layout().toolbar.hidden, ['triangle', 'laser']);
  assert.ok(!(await buttons()).includes('triangle') && it.toolbar.getSize()[1] < size, 'gone, and the toolbar is shorter');
  await key(overlay, 'G');
  assert.equal(it.store.data.last.tool, 'triangle');
  // Dragged to the tray, and a colour cannot go among the tools.
  const tray = await js(w, `(() => { const r = document.querySelector('.bar-card[data-bar=toolbar] .tray-box').getBoundingClientRect(); return [Math.round(r.x + 60), Math.round(r.y + r.height - 12)]; })()`);
  await drag(w, await middle('color8'), [tray[0] - 20, tray[1]], tray);
  await sleep(150);
  assert.ok(layout().toolbar.hidden.includes('color8'));
  await drag(w, await middle('color7'), await middle('pen'), await middle('pen'));
  await sleep(150);
  assert.ok(layout().toolbar.sections.colours.includes('color7'));
  await shot(w, 'settings-display-changed');
  // Back again by a click.
  await drag(w, await middle('laser'));
  await sleep(150);
  assert.ok((await buttons()).includes('laser'));
  assert.deepEqual(layout().editor.hidden, [], 'the editor has its own');
  await js(w, `document.querySelector('.bar-card[data-bar=toolbar] .reset-bar').click()`);
  await sleep(200);
  assert.deepEqual(layout().toolbar.hidden, []);
  assert.equal(it.toolbar.getSize()[1], size);
  it.runAction('laser');
  it.runAction('exitDraw');
  w.close();
});

step('dragging the corner resizes the toolbar', async () => {
  const send = (type, x, y, extra = {}) => {
    const [left, top] = it.toolbar.getPosition();
    it.toolbar.webContents.sendInputEvent({ type, x: x - left, y: y - top, globalX: x, globalY: y, button: 'left', ...extra });
  };
  const pull = async (dx, dy) => {
    const b = it.toolbar.getBounds(), x = b.x + b.width - 8, y = b.y + b.height - 8;
    send('mouseMove', x, y);
    send('mouseDown', x, y, { clickCount: 1 });
    for (const part of [0.3, 0.6, 1]) { send('mouseMove', Math.round(x + dx * part), Math.round(y + dy * part), { modifiers: ['leftButtonDown'] }); await sleep(60); }
    send('mouseUp', x + dx, y + dy, { clickCount: 1 });
    await sleep(250);
  };
  if (!it.session.drawing) it.runAction('toggleDraw');
  await sleep(300);
  const before = it.toolbar.getBounds();
  await pull(20, 140);
  const bigger = it.toolbar.getBounds();
  assert.ok(Math.abs(bigger.height - before.height - 140) < 25 && bigger.width > before.width, `${before.height} -> ${bigger.height}`);
  assert.ok(it.store.data.toolbar.scale > 1.1, 'remembered');
  await shot(it.toolbar, 'toolbar-big');
  await pull(-60, -700);
  assert.equal(it.store.data.toolbar.scale, 0.7, 'stops at the smallest size');
  await shot(it.toolbar, 'toolbar-small');
  const area = screen.getDisplayMatching(it.toolbar.getBounds()).workArea;
  await js(it.toolbar, `annotator.updateSettings({ toolbar: { scale: 1.6 } })`);
  await sleep(300);
  const most = it.toolbar.getBounds();
  assert.ok(most.y >= area.y && most.height <= area.height + 1, `${most.height} fits ${area.height}`);
  assert.ok(most.height > bigger.height, 'the window grew along');
  const b = it.toolbar.getBounds();
  for (const clickCount of [1, 2]) for (const type of ['mouseDown', 'mouseUp']) send(type, b.x + b.width - 8, b.y + b.height - 8, { clickCount });
  await sleep(300);
  assert.equal(it.store.data.toolbar.scale, 1, 'double-click: normal size');
  assert.deepEqual(it.toolbar.getSize(), [before.width, before.height]);
  it.runAction('exitDraw');
});

step('the toolbar minimises to one button, and comes back', async () => {
  const click = async (name) => {
    const [x, y] = await js(it.toolbar, `(() => { const r = document.querySelector('#bar .${name}').getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; })()`);
    for (const type of ['mouseDown', 'mouseUp']) it.toolbar.webContents.sendInputEvent({ type, x, y, button: 'left', clickCount: 1 });
    await sleep(300);
  };
  for (const orientation of ['vertical', 'horizontal']) {
    await js(it.toolbar, `annotator.updateSettings({ toolbar: { orientation: '${orientation}' } })`);
    await sleep(300);
    const before = it.toolbar.getBounds();
    await shot(it.toolbar, `toolbar-${orientation}-minimise`);
    await click('minimize');
    assert.equal(it.store.data.toolbar.minimized, true, 'remembered');
    const small = it.toolbar.getBounds();
    assert.ok(small.width < 90 && small.height < 90, `${small.width} x ${small.height}`);
    assert.ok(it.toolbar.isVisible());
    await shot(it.toolbar, `toolbar-${orientation}-minimised`);
    it.runAction('toggleDraw');
    await sleep(300);
    assert.equal(it.session.drawing, true, 'shortcuts still work');
    assert.deepEqual(it.toolbar.getSize(), [small.width, small.height], 'stays small while drawing');
    await shot(it.toolbar, `toolbar-${orientation}-minimised-drawing`);
    it.runAction('exitDraw');
    await sleep(300);
    await click('restore');
    assert.equal(it.store.data.toolbar.minimized, false);
    assert.deepEqual(it.toolbar.getBounds(), before, 'back as it was');
  }
  await js(it.toolbar, `annotator.updateSettings({ toolbar: { orientation: 'vertical' } })`);
  await sleep(300);
});

step('double-clicking the tray icon brings the toolbar back, without drawing', { skip: process.platform === 'darwin' }, async () => {
  for (const away of ['{ minimized: true }', '{ visible: false }']) {
    await js(it.toolbar, `annotator.updateSettings({ toolbar: ${away} })`);
    await sleep(300);
    it.tray.emit('click');
    it.tray.emit('double-click');
    await sleep(700);
    const { visible, minimized } = it.store.data.toolbar;
    assert.deepEqual({ visible, minimized }, { visible: true, minimized: false });
    assert.ok(it.toolbar.isVisible());
    assert.equal(it.session.drawing, false);
  }
  await js(it.toolbar, `annotator.updateSettings({ toolbar: { minimized: true } })`);
  it.tray.emit('click');
  await until(() => it.session.drawing, 'one click still draws');
  it.runAction('exitDraw');
  it.tray.emit('double-click');
  await sleep(300);
});

step('horizontal toolbar fits', async () => {
  await js(it.toolbar, `annotator.updateSettings({ toolbar: { orientation: 'horizontal' } })`);
  await sleep(300);
  await shot(it.toolbar, 'toolbar-horizontal');
  it.runAction('toggleDraw');
  await sleep(300);
  await shot(it.toolbar, 'toolbar-horizontal-drawing');
  const [w, h] = it.toolbar.getSize();
  assert.ok(w > h * 3, `${w}x${h}`);
  it.runAction('exitDraw');
});

step('settings are saved', async () => {
  await js(it.toolbar, `annotator.updateSettings({ toolbar: { scale: 1.25 } })`);
  await sleep(200);
  it.store.flush();
  const saved = JSON.parse(fs.readFileSync(path.join(profile, 'settings.json'), 'utf8'));
  assert.equal(saved.toolbar.orientation, 'horizontal');
  assert.equal(new Store(path.join(profile, 'settings.json'), false).data.toolbar.scale, 1.25, 'the size is there after a restart');
  assert.equal(saved.last.tool, 'laser');
});

run();
