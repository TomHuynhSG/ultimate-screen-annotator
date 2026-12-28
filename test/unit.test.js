import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, bounds, constrain, hits, pageAround } from '../src/overlay/scene.js';
import { outlineBox } from '../src/shared/outline.js';
import { findTextLine } from '../src/overlay/textline.js';
import { comboFromEvent, comboText, isSafeGlobal, normalizeCombo } from '../src/shared/keys.js';
import { migrate, penOf, selectPen, assignShortcut, defaultSettings, defaultShortcuts, sanitizeSettings } from '../src/shared/config.js';

const line = () => ({ type: 'line', a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, width: 4 });
const FADE = { delay: 1000, duration: 500 };

test('undo and redo cover adding, erasing and clearing', () => {
  const s = new Scene();
  const a = s.add(line(), 0), b = s.add(line(), 0), c = s.add(line(), 0);
  s.beginErase(); s.erase([a]); s.erase([b]);
  assert.deepEqual(s.objects, [c]);
  s.undo(0);
  assert.deepEqual(s.objects, [a, b, c], 'one erase gesture is one undo, order kept');
  s.redo(0);
  assert.deepEqual(s.objects, [c]);
  s.undo(0);
  s.clear();
  assert.equal(s.objects.length, 0);
  s.undo(0);
  assert.deepEqual(s.objects, [a, b, c]);
  s.undo(0);
  assert.deepEqual(s.objects, [a, b]);
  s.redo(0);
  assert.deepEqual(s.objects, [a, b, c]);
  s.undo(0); s.undo(0); s.undo(0); s.undo(0);
  assert.equal(s.objects.length, 0, 'undoing past the start is harmless');
});

test('a new drawing discards redo', () => {
  const s = new Scene();
  s.add(line(), 0); s.undo(0);
  const b = s.add(line(), 0);
  s.redo(0);
  assert.deepEqual(s.objects, [b]);
});

test('fading: waits, fades, then leaves history too', () => {
  const s = new Scene();
  const stays = s.add(line(), 0);
  const goes = s.add(line(), 0, FADE);
  assert.equal(s.opacity(goes, 1000), 1);
  assert.equal(s.opacity(goes, 1250), 0.5);
  assert.equal(s.nextChange(400), 600);
  assert.equal(s.nextChange(1200), 0);
  assert.equal(s.expire(1499), false);
  assert.equal(s.expire(1500), true);
  assert.deepEqual(s.objects, [stays]);
  assert.equal(s.nextChange(1500), Infinity);
  s.undo(1500);
  assert.equal(s.objects.length, 0, 'undo skips the faded drawing');
});

test('touch restarts countdowns that have not begun fading', () => {
  const s = new Scene();
  const early = s.add(line(), 0, FADE), late = s.add(line(), 900, FADE);
  s.touch(1100);
  assert.equal(s.opacity(late, 2000), 1);
  assert.ok(s.opacity(early, 1250) < 1, 'already fading, so it carries on');
});

test('restoring a cleared drawing restarts its countdown', () => {
  const s = new Scene();
  const o = s.add(line(), 0, FADE);
  s.clear();
  s.undo(5000);
  assert.equal(s.opacity(o, 5900), 1);
});

test('step numbers continue, and restart after clearing', () => {
  const s = new Scene();
  assert.equal(s.nextStepNumber(), 1);
  s.add({ type: 'step', a: { x: 0, y: 0 }, width: 4, number: 1 }, 0);
  assert.equal(s.nextStepNumber(), 2);
  s.clear();
  assert.equal(s.nextStepNumber(), 1);
});

test('eraser hits outlines, not the empty middle', () => {
  const rect = { type: 'rectangle', a: { x: 0, y: 0 }, b: { x: 200, y: 200 }, width: 4 };
  assert.ok(hits(rect, { x: 100, y: 5 }, 10));
  assert.ok(!hits(rect, { x: 100, y: 100 }, 10));
  assert.ok(hits({ ...rect, type: 'ellipse' }, { x: 100, y: 0 }, 10));
  assert.ok(hits({ type: 'pen', points: [{ x: 5, y: 5 }], width: 4 }, { x: 8, y: 5 }, 5));
  assert.ok(hits({ type: 'text', a: { x: 0, y: 0 }, w: 80, h: 30, width: 4 }, { x: 40, y: 15 }, 5));
});

test('shift snaps lines and squares boxes', () => {
  const p = constrain('line', { x: 0, y: 0 }, { x: 100, y: 5 });
  assert.ok(Math.abs(p.y) < 1e-9);
  assert.deepEqual(constrain('rectangle', { x: 0, y: 0 }, { x: -50, y: 20 }), { x: -50, y: 50 });
});

test('key events become shortcuts on both systems', () => {
  const e = (code, key, mods = {}) => ({ code, key, ...mods });
  assert.equal(comboFromEvent(e('KeyD', 'd', { ctrlKey: true, altKey: true }), false), 'Control+Alt+D');
  assert.equal(comboFromEvent(e('KeyD', '∂', { altKey: true, metaKey: true }), true), 'Command+Alt+D');
  assert.equal(comboFromEvent(e('KeyQ', 'a'), false), 'A', 'AZERTY uses the printed letter');
  assert.equal(comboFromEvent(e('ControlLeft', 'Control', { ctrlKey: true }), false), null);
  assert.equal(comboFromEvent(e('BracketLeft', '['), false), '[');
  assert.equal(comboFromEvent(e('', 'Escape'), false), 'Escape', 'no physical key reported');
  assert.equal(comboFromEvent(e('', 'z', { ctrlKey: true }), false), 'Control+Z');
  assert.equal(comboFromEvent(e('', 'Control', { ctrlKey: true }), false), null);
  assert.equal(comboText('Command+Shift+Z', true), '⌘⇧Z');
  assert.equal(comboText('Control+Alt+D', false), 'Ctrl+Alt+D');
});

test('invalid or typing-breaking shortcuts are refused', () => {
  assert.equal(normalizeCombo('Hyper+D', false), null);
  assert.equal(normalizeCombo('Control+', false), null);
  assert.equal(normalizeCombo('<b>', false), null);
  assert.ok(!isSafeGlobal('D') && !isSafeGlobal('Shift+D'));
  assert.ok(isSafeGlobal('F9') && isSafeGlobal('Control+D'));
});

for (const isMac of [false, true]) {
  test(`default shortcuts have no clashes (${isMac ? 'mac' : 'windows'})`, () => {
    const all = Object.values(defaultShortcuts(isMac)).flatMap((k) => [k.global, k.draw]).filter(Boolean);
    assert.equal(new Set(all).size, all.length);
    assert.deepEqual(sanitizeSettings(defaultSettings(isMac), isMac), defaultSettings(isMac));
  });
}

test('assigning a used shortcut takes it from the old action', () => {
  const { shortcuts, movedFrom } = assignShortcut(defaultShortcuts(false), 'line', 'global', 'Control+Alt+P');
  assert.equal(shortcuts.line.global, 'Control+Alt+P');
  assert.equal(shortcuts.pen.global, null);
  assert.deepEqual(movedFrom, ['pen']);
});

test('choosing tools, colours and thickness', () => {
  const { last, palette } = defaultSettings(false);
  assert.equal(selectPen(last, 'color5').color, 4);
  const marker = selectPen(selectPen(last, 'highlighter'), 'color4');
  assert.equal(marker.color, last.color, 'the highlighter has its own colour');
  assert.equal(penOf({ last: marker, palette }).color, palette[3]);
  assert.equal(selectPen({ ...last, size: 4 }, 'thicker').size, 4);
  assert.equal(selectPen({ ...last, size: 0 }, 'thinner').size, 0);
  assert.equal(selectPen(last, 'undo'), null);
});

/** Fake text: letters as upright strokes, some with tails or tall stems. */
function fakePage(lines, { width = 600, height = 200, ink = 20, paper = 240 } = {}) {
  const gray = new Uint8Array(width * height).fill(paper);
  for (const { top, size } of lines) {
    for (let x = 40, i = 0; x < width - 40; x += 5, i++) {
      const from = i % 3 === 0 ? 0 : size * 0.25, to = i % 7 === 0 ? size : size * 0.78;
      for (let y = Math.round(top + from); y < Math.round(top + to); y++) gray.fill(ink, y * width + x, y * width + x + 2);
    }
  }
  return { gray, width, height };
}

test('finds the line of text under the pointer', () => {
  const lines = [{ top: 40, size: 18 }, { top: 64, size: 18 }, { top: 110, size: 40 }];
  for (const colours of [{}, { ink: 230, paper: 30 }]) {
    const page = fakePage(lines, colours);
    for (const { top, size } of lines) {
      const found = findTextLine(page, 300, top + size / 2);
      assert.ok(Math.abs(found.top - top) <= 4 && Math.abs(found.bottom - top - size) <= 4, JSON.stringify(found));
    }
    assert.ok(findTextLine(page, 300, 38), 'just above a line still counts');
    assert.equal(findTextLine(page, 300, 15), null, 'blank paper');
  }
});

test('separates tightly packed lines, ignores pictures and frames', () => {
  const tight = findTextLine(fakePage([0, 1, 2, 3, 4, 5, 6].map((i) => ({ top: 10 + i * 18, size: 18.5 }))), 300, 70);
  assert.ok(tight && tight.bottom - tight.top < 24, JSON.stringify(tight));

  const noise = fakePage([]);
  let seed = 1;
  for (let i = 0; i < noise.gray.length; i++) { seed = (seed * 16807) % 2147483647; noise.gray[i] = seed & 255; }
  assert.equal(findTextLine(noise, 300, 100), null);

  const button = fakePage([{ top: 92, size: 16 }]);
  for (let y = 80; y < 122; y++) for (const x of [180, 420]) button.gray.fill(90, y * 600 + x, y * 600 + x + 2);
  const label = findTextLine(button, 300, 100);
  assert.ok(label.bottom - label.top < 24, JSON.stringify(label));
});

test('text of a neighbouring column does not make the line taller', () => {
  const page = fakePage([{ top: 100, size: 24 }]);
  const other = fakePage([{ top: 84, size: 22 }, { top: 118, size: 22 }]);
  for (let row = 0; row < 200; row++) {
    for (let x = 0; x < 260; x++) page.gray[row * 600 + x] = other.gray[row * 600 + x];
  }
  const alone = findTextLine(fakePage([{ top: 100, size: 24 }]), 300, 112);
  assert.deepEqual(findTextLine(page, 300, 112), alone);
});

test('the page grows around drawings that stick out, and only on those sides', () => {
  const page = (...objects) => Object.values(pageAround(800, 600, objects.map(bounds), 10));
  const box = (ax, ay, bx, by, type = 'rectangle') => ({ type, a: { x: ax, y: ay }, b: { x: bx, y: by }, width: 4 });
  assert.deepEqual(page(), [0, 0, 800, 600]);
  assert.deepEqual(page(box(10, 10, 790, 590)), [0, 0, 800, 600]);
  assert.deepEqual(page(box(-50, 10, 100, 100)), [-62, 0, 800, 600]);
  assert.deepEqual(page(box(700, 500, 900, 700), box(5, -20, 50, 50)), [0, -32, 912, 712]);
  assert.deepEqual(page({ type: 'text', a: { x: 750, y: 580 }, w: 100, h: 30, width: 4 }), [0, 0, 860, 620]);
  const arrow = bounds(box(100, 100, 300, 100, 'arrow'));
  assert.ok(arrow.top < 95 && arrow.bottom > 105, 'the arrow head counts');
});

test('old screenshot shortcuts move to Alt+Shift, chosen ones stay', () => {
  const old = defaultSettings(false);
  delete old.version;
  Object.assign(old.shortcuts.shotArea, { global: 'Control+Alt+1' });
  Object.assign(old.shortcuts.shotWindow, { global: 'F8' });
  Object.assign(old.shortcuts.shotScreen, { global: 'Control+Alt+3' });
  Object.assign(old.shortcuts.pen, { global: 'Alt+Shift+3' });
  const now = sanitizeSettings(migrate(old, false), false);
  assert.equal(now.shortcuts.shotArea.global, 'Alt+Shift+1');
  assert.equal(now.shortcuts.shotWindow.global, 'F8');
  assert.equal(now.shortcuts.shotScreen.global, 'Control+Alt+3', 'the new keys were taken');
  assert.equal(now.version, 2);
  now.shortcuts.shotArea.global = 'Control+Alt+1';
  assert.equal(migrate(now, false).shortcuts.shotArea.global, 'Control+Alt+1', 'only once');
  assert.deepEqual(migrate({}, false), {});
});

test('damaged settings fall back to safe values', () => {
  const s = sanitizeSettings({
    palette: ['red', '#00ff00'], fade: { delay: -4, enabled: 'yes' }, last: { tool: 'chainsaw', size: 99 },
    shortcuts: { pen: { global: 'P', draw: 'P' }, line: 'x' }, toolbar: null,
  }, false);
  const d = defaultSettings(false);
  assert.equal(s.palette[0], d.palette[0]);
  assert.equal(s.palette[1], '#00ff00');
  assert.equal(s.fade.delay, 0.5);
  assert.equal(s.fade.enabled, false);
  assert.equal(s.last.tool, 'pen');
  assert.equal(s.last.size, d.last.size);
  assert.deepEqual(s.shortcuts.pen, { global: null, draw: 'P' });
  assert.equal(s.shortcuts.line.draw, 'L');
  for (const junk of [null, 5, 'x', []]) assert.ok(sanitizeSettings(junk, false).palette);
});

test('the outline goes around a window, but stays on the screen', () => {
  const screens = [
    { bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1040 } },
    { bounds: { x: 1920, y: 0, width: 2560, height: 1440 }, workArea: { x: 1920, y: 0, width: 2560, height: 1400 } },
  ];
  const around = (x, y, width, height) => outlineBox({ x, y, width, height }, 4, screens);
  assert.deepEqual(around(100, 100, 800, 600), { box: { x: 96, y: 96, width: 808, height: 608 }, square: false });
  const maximised = { x: 1920, y: 0, width: 2560, height: 1400 };
  assert.deepEqual(outlineBox(maximised, 4, screens), { box: maximised, square: true });
  const fullScreen = { x: 0, y: 0, width: 1920, height: 1080 };
  assert.deepEqual(outlineBox(fullScreen, 4, screens), { box: fullScreen, square: true });
  assert.deepEqual(around(0, 0, 960, 1040), { box: { x: 0, y: 0, width: 964, height: 1040 }, square: true }, 'snapped to the left');
  assert.deepEqual(around(-200, 100, 800, 600), { box: { x: 0, y: 96, width: 604, height: 608 }, square: false }, 'partly off the screen');
  assert.deepEqual(around(1800, 100, 400, 300), { box: { x: 1796, y: 96, width: 408, height: 308 }, square: false }, 'across two screens');
  assert.equal(around(9000, 0, 100, 100), null);
});
