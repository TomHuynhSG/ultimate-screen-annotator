// Drawing, settings and toolbar, driven with synthetic input.
import { screen, shell } from 'electron';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { drag, it, js, key, profile, run, shot, sleep, step, until } from './harness.js';
import { Store } from '../src/main/store.js';

let overlay;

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
  for (const tab of ['fade', 'screenshots', 'colours', 'display', 'toolbar', 'presenting', 'pets', 'general', 'about', 'shortcuts']) {
    await js(it.settingsWindow, `document.querySelector('[data-tab=${tab}]').click()`);
    await sleep(100);
    await shot(it.settingsWindow, `settings-${tab}`);
  }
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
  assert.deepEqual(layout().toolbar.sections.tools.slice(0, 2), ['text', 'pen']);
  assert.deepEqual((await buttons()).slice(1, 3), ['text', 'pen'], 'on the real toolbar too');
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
