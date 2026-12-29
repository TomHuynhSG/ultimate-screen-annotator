import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, layered, reshape, snapshot, bounds, constrain, hits, pageAround } from '../src/overlay/scene.js';
import { outlineBox } from '../src/shared/outline.js';
import { EMOJI, emojiIn } from '../src/shared/emoji.js';
import { emojiName, searchEmoji } from '../src/shared/emoji-search.js';
import { belongs, beside, firstPlace, matched, snapped } from '../src/editor/arrange.js';
import { STEP_STYLES, nextStepStyle, stepLabel } from '../src/shared/steps.js';
import { BARS, cleanLayout, hide, place, shown } from '../src/shared/layout.js';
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

test('emoji are recognised whole, and other text is not', () => {
  for (const { list } of EMOJI) for (const e of list) assert.equal(emojiIn(e), e);
  for (const e of ['👩‍💻', '👍🏽', '1️⃣', '🇻🇳', '👨‍👩‍👧']) assert.equal(emojiIn(e), e);
  assert.equal(emojiIn('well done 🎉 all'), '🎉');
  for (const none of ['', 'abc', '12', null, 7]) assert.equal(emojiIn(none), null);
  assert.equal(sanitizeSettings({ screenshot: { emoji: '🎉' } }, false).screenshot.emoji, '🎉');
  assert.equal(sanitizeSettings({ screenshot: { emoji: '<b>' } }, false).screenshot.emoji, '👍');
});

test('an emoji covers a square around its middle', () => {
  const o = { type: 'emoji', a: { x: 100, y: 50 }, size: 40, text: '👍' };
  assert.deepEqual(bounds(o), { left: 80, top: 30, right: 120, bottom: 70 });
  assert.ok(hits(o, { x: 118, y: 68 }, 0));
  assert.ok(!hits(o, { x: 125, y: 50 }, 2));
});

test('a shortcut that is new in this version does not take a key already in use', () => {
  const saved = { shortcuts: defaultShortcuts(false) };
  delete saved.shortcuts.emoji;
  saved.shortcuts.whiteboard = { global: null, draw: 'M' };
  const { shortcuts } = sanitizeSettings(saved, false);
  assert.equal(shortcuts.whiteboard.draw, 'M');
  assert.equal(shortcuts.emoji.draw, null);
});

test('searching emoji', () => {
  const find = (q, options) => searchEmoji(q, options).map((e) => e.emoji);
  assert.equal(find('pizza')[0], '🍕');
  assert.equal(find('thumbs up')[0], '👍');
  assert.equal(find('Rocket')[0], '🚀');
  assert.ok(find('roc').includes('🚀'), 'while still typing');
  assert.ok(find('yes').includes('👍'), 'by keyword');
  assert.deepEqual(find(''), []);
  assert.deepEqual(find('zzzz'), []);
  assert.ok(find('vietnam').includes('🇻🇳') && !find('vietnam', { flags: false }).includes('🇻🇳'));
  assert.ok(find('a').length <= 100);
  for (const { list } of EMOJI) for (const e of list) assert.notEqual(emojiName(e), e, `${e} has a name`);
});

const box = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height });

test('added pictures are placed beside the screenshot', () => {
  const main = box(0, 0, 400, 300);
  assert.deepEqual(firstPlace(200, 100, [main], 12), box(412, 0, 200, 100));
  assert.deepEqual(firstPlace(800, 600, [main], 12), box(412, 0, 400, 300), 'shrunk to fit beside it');
  assert.deepEqual(firstPlace(500, 100, [box(0, 0, 1000, 200)], 12), box(0, 212, 500, 100), 'below something wide');
  const b = box(50, 50, 100, 80);
  assert.deepEqual(beside(b, [main], 'left', 12), box(-112, 0, 100, 80));
  assert.deepEqual(beside(b, [main], 'above', 12), box(0, -92, 100, 80));
  assert.deepEqual(beside(b, [main], 'below', 12), box(0, 312, 100, 80));
  assert.deepEqual(matched(box(412, 0, 100, 150), main, 'height'), box(412, 0, 200, 300));
  assert.deepEqual(matched(box(-112, 0, 100, 150), main, 'height'), box(-212, 0, 200, 300), 'grows away from it');
});

test('a dragged picture snaps into line, but only when close', () => {
  const main = box(0, 0, 400, 300);
  assert.deepEqual(snapped(box(415, 4, 100, 100), [main], 12, 8), box(412, 0, 100, 100));
  assert.deepEqual(snapped(box(450, 40, 100, 100), [main], 12, 8), box(450, 40, 100, 100));
});

test('drawings belong to the picture they are on', () => {
  const main = box(0, 0, 400, 300), added = box(412, 0, 200, 200);
  assert.ok(belongs(box(450, 50, 40, 20), added, [main]));
  assert.ok(!belongs(box(100, 50, 40, 20), added, [main]));
  assert.ok(belongs(box(600, 150, 100, 200), added, [main]), 'a blur that sticks out a lot');
  assert.ok(!belongs(box(300, 0, 130, 50), added, [main]), 'mostly on the screenshot');
});

test('moving and resizing can be undone and redone', () => {
  const s = new Scene();
  const pic = s.add({ type: 'image', a: { x: 0, y: 0 }, b: { x: 100, y: 50 }, width: 0 }, 0);
  const pen = s.add({ type: 'pen', points: [{ x: 10, y: 10 }, { x: 20, y: 20 }], width: 4 }, 0);
  const before = [pic, pen].map(snapshot);
  [pic, pen].forEach((o, i) => reshape(o, before[i], 2, 100, 0));
  s.change([pic, pen], before);
  assert.deepEqual([pic.a, pic.b, pen.points[1], pen.width], [{ x: 100, y: 0 }, { x: 300, y: 100 }, { x: 140, y: 40 }, 8]);
  s.undo(0);
  assert.deepEqual([pic.b, pen.points[1], pen.width], [{ x: 100, y: 50 }, { x: 20, y: 20 }, 4]);
  s.redo(0);
  assert.deepEqual([pic.b, pen.width], [{ x: 300, y: 100 }, 8]);
  assert.equal(s.objects.length, 2);
  assert.ok(!hits(pic, { x: 150, y: 50 }, 10), 'the eraser leaves pictures alone');
  assert.deepEqual(layered([pen, pic]), [pic, pen]);
});

test('presentation window settings', () => {
  const clean = (present) => sanitizeSettings({ present }, false).present;
  assert.deepEqual(clean(undefined), { outline: true, color: '#ff8a1f', thickness: 4, fps: 30 });
  assert.deepEqual(clean({ outline: false, color: '#00ff00', thickness: 99, fps: '60' }), { outline: false, color: '#00ff00', thickness: 12, fps: 60 });
  assert.deepEqual(clean({ color: 'red;', thickness: 'x', fps: 1000 }), clean(undefined));
});

test('marker styles', () => {
  assert.deepEqual([1, 26, 27, 52, 53, 703].map((n) => stepLabel(n, true)), ['A', 'Z', 'AA', 'AZ', 'BA', 'AAA']);
  assert.equal(stepLabel(12), '12');
  let style = 'filled';
  const seen = STEP_STYLES.map(() => (style = nextStepStyle(style)));
  assert.equal(new Set(seen).size, STEP_STYLES.length);
  assert.equal(style, 'filled', 'round again');
  assert.deepEqual(sanitizeSettings({ steps: { style: 'nope', letters: 1 } }, false).steps, { style: 'filled', letters: false });
  assert.deepEqual(sanitizeSettings({ steps: { style: 'ring', letters: true } }, false).steps, { style: 'ring', letters: true });
});

test('toolbar layouts keep every button exactly once', () => {
  for (const bar of Object.keys(BARS)) {
    const all = BARS[bar].flatMap((s) => s.items);
    const defaults = cleanLayout(bar, null);
    assert.deepEqual(defaults.sections, Object.fromEntries(BARS[bar].map((s) => [s.name, s.items])));
    for (const junk of [7, { sections: { tools: 'x' }, hidden: {} }, { sections: { tools: ['pen', 'pen', 'color1', 'nope'], edit: ['pen'] }, hidden: ['nope', 'pen', 'pen'] }]) {
      const l = cleanLayout(bar, junk);
      assert.deepEqual(Object.values(l.sections).flat().sort(), [...all].sort());
      assert.ok(l.hidden.length <= 1);
    }
  }
  let l = place(cleanLayout('toolbar', null), 'pen', 'more', 'openSettings');
  assert.deepEqual(l.sections.more, ['clear', 'pen', 'openSettings']);
  assert.ok(!l.sections.tools.includes('pen'));
  assert.deepEqual(cleanLayout('toolbar', l), l, 'survives saving');
  l = hide(l, 'clear');
  assert.deepEqual(shown(l, 'more'), ['pen', 'openSettings']);
  assert.deepEqual(shown(hide(l, 'clear', false), 'more'), ['clear', 'pen', 'openSettings'], 'back in its place');
  const older = structuredClone(cleanLayout('editor', null));
  older.sections.tools = older.sections.tools.filter((id) => id !== 'emoji');
  assert.deepEqual(cleanLayout('editor', older), cleanLayout('editor', null), 'a new tool appears in its usual place');
});
