import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Scene, layered, reshape, snapshot, bounds, constrain, grabbed, hits, pageAround } from '../src/overlay/scene.js';
import { outlineBox } from '../src/shared/outline.js';
import { EMOJI, emojiIn } from '../src/shared/emoji.js';
import { emojiName, searchEmoji } from '../src/shared/emoji-search.js';
import { CHANGELOG } from '../src/shared/changelog.js';
import { belongs, beside, centred, firstPlace, matched, next, pasted, resized, snapped } from '../src/editor/arrange.js';
import { commonColor, edgesOf, paperFor } from '../src/editor/paper.js';
import { frameAround } from '../src/editor/frame.js';
import { WALLPAPERS, WALLPAPER_GROUPS } from '../src/shared/wallpapers.js';
import { ARROW_STYLES, LOOKS, nextLook } from '../src/shared/looks.js';
import { stepLabel } from '../src/shared/steps.js';
import { PARTY_LIST, PETS, TOY_LIST, TREATS } from '../src/shared/pets.js';
import { World } from '../src/pets/world.js';
import { ALL_ACTS as ACTS, GAMES, PASTIMES, begin, party } from '../src/pets/mind.js';
import { playing } from '../src/pets/toys.js';
import { PARTIES } from '../src/pets/parties.js';
import { isThing, petSprite } from '../src/pets/sprite.js';
import { gripsOf, pull } from '../src/overlay/grips.js';
import { SHAPES, outlineOf, searchShapes, turned } from '../src/shared/shapes.js';
import { nextSize } from '../src/shared/text.js';
import { BARS, cleanLayout, hide, place, shown } from '../src/shared/layout.js';
import { GifWriter } from '../src/shared/gif.js';
import { AAC_FRAME, Mp4Writer } from '../src/shared/mp4.js';
import { fromHalf, toOrdinary, toneTable } from '../src/shared/hdr.js';
import { findTextLine } from '../src/overlay/textline.js';
import { comboFromEvent, comboText, isSafeGlobal, normalizeCombo } from '../src/shared/keys.js';
import { createStartup } from '../src/main/startup.js';
import { GIF_RATES, migrate, penOf, selectPen, assignShortcut, defaultSettings, defaultShortcuts, sanitizeSettings } from '../src/shared/config.js';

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

test('the border takes the colour of the picture next to it', () => {
  const page = { left: -20, top: 0, right: 100, bottom: 90 };
  assert.deepEqual(edgesOf(100, 80, page, 12), [[0, 0, 12, 80], [0, 68, 100, 12]], 'only the sides that grow');
  assert.deepEqual(edgesOf(100, 8, page, 12), [[0, 0, 12, 8], [0, 0, 100, 8]], 'a tiny picture');
  assert.deepEqual(edgesOf(100, 80, { left: 0, top: 0, right: 100, bottom: 80 }, 12), []);

  const pixels = (...runs) => new Uint8ClampedArray(runs.flatMap(([n, ...rgba]) => Array(n).fill(rgba).flat()));
  assert.equal(commonColor([pixels([5, 255, 0, 0, 255], [9, 30, 31, 32, 255])]), '#1e1f20', 'exactly');
  assert.equal(commonColor([pixels([5, 0, 0, 9, 255]), pixels([3, 250, 250, 250, 255], [3, 250, 250, 250, 255])]), '#fafafa', 'all strips together');
  const noisy = Array.from({ length: 12 }, (_, i) => [1, 64 + i, 64, 64, 255]);
  assert.match(commonColor([pixels([8, 255, 255, 255, 255], ...noisy)]), /^#4.4040$/, 'noise is one background');
  assert.equal(commonColor([pixels([9, 0, 0, 0, 0], [2, 200, 10, 10, 255])]), '#c80a0a', 'see-through corners do not count');
  assert.equal(commonColor([pixels([9, 0, 0, 0, 0])]), null);

  assert.equal(paperFor('#1e1e1e', ['#e5322d', '#ffffff']), '#1e1e1e');
  assert.equal(paperFor('#145ac8', ['#1f7ae0']), '#145ac8', 'another blue still shows on blue');
  assert.equal(paperFor('#f0f0f0', ['#ffffff']), '#1d2421', 'white would not show on pale grey');
  assert.equal(paperFor('#1e1e1e', ['#111111']), '#ffffff', 'black would not show on dark');
  assert.equal(paperFor('#ffffff', ['#ffffff', '#e5322d']), '#1d2421', 'white would not show on white');
  assert.equal(paperFor('#ffffff', ['#ffffff', '#111111']), '#808080', 'both show on grey');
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
  assert.equal(now.version, 4);
  now.shortcuts.shotArea.global = 'Control+Alt+1';
  assert.equal(migrate(now, false).shortcuts.shotArea.global, 'Control+Alt+1', 'only once');
  assert.deepEqual(migrate({}, false), {});
});

test('the clear button moves behind auto-fade, unless the user arranged those buttons', () => {
  const old = (more) => {
    const s = structuredClone(defaultSettings(false)), { sections } = s.layout.toolbar;
    s.version = 2;
    sections.tools = sections.tools.filter((id) => !['mouse', 'emoji', 'clear'].includes(id)); // as in 1.16
    sections.more = more;
    return s;
  };
  const after = (more) => sanitizeSettings(migrate(old(more), false), false).layout.toolbar.sections;
  assert.deepEqual(after(['clear', 'pets', 'openSettings']), defaultSettings(false).layout.toolbar.sections);
  assert.equal(after(['clear', 'pets', 'openSettings']).tools.at(-1), 'clear');
  assert.deepEqual(after(['pets', 'clear', 'openSettings']).more, ['pets', 'clear', 'openSettings'], 'where the user wants it');
});

test('stopping clears the drawings, unless the user turned that off', () => {
  assert.equal(defaultSettings(false).clearOnExit, true);
  assert.equal(sanitizeSettings({}, false).clearOnExit, true);
  assert.equal(sanitizeSettings(migrate({ ...defaultSettings(false), version: 2, clearOnExit: false }, false), false).clearOnExit, false);
});

test('border and frame settings', () => {
  const clean = (raw) => sanitizeSettings(raw, false);
  assert.deepEqual(clean({ border: { match: 'no', color: 'red' } }).border, { match: true, color: '#ffffff' });
  assert.deepEqual(clean({ border: { match: false, color: '#123abc' } }).border, { match: false, color: '#123abc' });
  const d = defaultSettings(false).frame;
  assert.equal(d.always, false, 'only for those who ask');
  assert.deepEqual(clean({ frame: { always: 1, wallpaper: 'x', padding: 'x', corners: null, shadow: 0, bar: true } }).frame, d);
  const own = { always: true, wallpaper: 'petals', padding: 0.12, corners: 0, shadow: false, bar: 'windows' };
  assert.deepEqual(clean({ frame: own }).frame, own);
  assert.deepEqual([clean({ frame: { padding: 9 } }).frame.padding, clean({ frame: { corners: -9 } }).frame.corners], [0.25, 0]);
  for (const w of WALLPAPERS) assert.ok(WALLPAPER_GROUPS.some((g) => g.id === w.group), `${w.id} is on show`);
  assert.equal(new Set(WALLPAPERS.map((w) => w.id)).size, WALLPAPERS.length);
});

test('a frame goes evenly around the page and its window bar', () => {
  const look = { padding: 0.1, corners: 12, bar: 'none' };
  const plain = frameAround({ left: -10, top: 0, right: 1590, bottom: 900 }, look, 2);
  assert.deepEqual(plain.card, { left: -10, top: 0, right: 1590, bottom: 900 });
  assert.deepEqual([plain.left, plain.top, plain.right, plain.bottom], [-130, -120, 1710, 1020]);
  assert.equal(plain.radius, 24, 'corners follow the density of the screen');
  const barred = frameAround({ left: 0, top: 0, right: 1600, bottom: 900 }, { ...look, bar: 'mac' }, 1);
  assert.deepEqual([barred.bar, barred.card.top, barred.top], [30, -30, -30 - Math.round(0.1 * Math.sqrt(1600 * 930))]);
  assert.equal(frameAround({ left: 0, top: 0, right: 300, bottom: 10 }, look, 1).radius, 5, 'never rounder than a pill');
  assert.equal(frameAround({ left: 0, top: 0, right: 60, bottom: 40 }, look, 1).left, -48, 'a small picture has room too');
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
  assert.deepEqual(sanitizeSettings({ steps: { style: 'nope', letters: 1 } }, false).steps, { style: 'filled', letters: false });
  assert.deepEqual(sanitizeSettings({ steps: { style: 'ring', letters: true } }, false).steps, { style: 'ring', letters: true });
});

test('choosing a marker or an arrow again goes through all its styles', () => {
  for (const [id, { setting, styles }] of Object.entries(LOOKS)) {
    const settings = defaultSettings(false), first = settings[setting].style;
    const seen = styles.map(() => { Object.assign(settings[setting], nextLook(id, settings)[setting]); return settings[setting].style; });
    assert.deepEqual(new Set(seen), new Set(styles.map((s) => s.id)));
    assert.equal(settings[setting].style, first, 'round again');
  }
  assert.deepEqual(sanitizeSettings({ arrows: { style: 'nope' } }, false).arrows, { style: 'open' });
  assert.deepEqual(sanitizeSettings({ arrows: { style: 'dot' } }, false).arrows, { style: 'dot' });
});

test('arrows: the whole head counts, at both ends if there are two', () => {
  const arrow = (style, width = 18) => ({ type: 'arrow', a: { x: 100, y: 100 }, b: { x: 400, y: 100 }, width, style });
  for (const { id } of ARROW_STYLES) {
    assert.ok(hits(arrow(id), { x: 352, y: 76 }, 3), `${id}: a corner of the head`);
    assert.ok(!hits(arrow(id), { x: 250, y: 76 }, 3), `${id}: beside the line`);
    assert.equal(hits(arrow(id), { x: 148, y: 76 }, 3), id === 'double', `${id}: at the start`);
  }
  const old = arrow(undefined);
  assert.deepEqual(bounds(old), bounds(arrow('open')), 'arrows from before there were styles');
  const { left, top } = bounds(arrow('dot', 3));
  assert.ok(left < 95 && left > 90 && top < 95, 'the dot counts');
  const point = bounds({ ...arrow('double'), b: { x: 100, y: 100 } });
  assert.ok(Object.values(point).every(Number.isFinite), 'without any length');
});

test('pet settings', () => {
  const clean = (pets) => sanitizeSettings({ pets }, false).pets;
  const names = Object.fromEntries(PETS.map((p) => [p.id, p.name]));
  assert.deepEqual(clean(undefined), { size: 1, mood: 'normal', thoughts: true, careBar: true, aboveTaskbar: false, shared: true, surprises: true, keepAwake: true, names });
  const odd = clean({ size: 99, mood: 'wild', shared: 0, names: { cat: '  Sir   Purrs-a-lot the Third ', dog: '', lion: 'Leo' } });
  assert.deepEqual([odd.size, odd.mood, odd.shared, odd.names], [2, 'normal', true, { ...names, cat: 'Sir Purrs-a-lot' }]);
});

/** A world where chance is the same every time. */
function petWorld(seed = 1) {
  let n = seed * 7919;
  const world = new World({ random: () => (n = (n * 1664525 + 1013904223) >>> 0) / 2 ** 32 });
  world.arrive({ x: 0, y: 0, width: 1600, height: 900 });
  return world;
}
const live = (world, seconds, each) => { for (let i = 0; i < seconds * 60; i++) { world.step(1 / 60); each?.(i); } };

test('a pet falls to the ground, and keeps inside a window that shrinks, grows and moves', () => {
  const w = petWorld(), cat = w.add('cat', 500, 100);
  live(w, 0.2);
  assert.ok(cat.mode === 'air' && cat.y > 100 && cat.y < 900);
  live(w, 6);
  assert.deepEqual([cat.mode, cat.y], ['ground', 900]);
  w.setArea({ x: 1000, y: 200, width: 400, height: 300 });
  live(w, 5);
  assert.ok(cat.x >= 1000 && cat.x <= 1400 && cat.y <= 500);
  const { x, y } = cat;
  w.setArea({ x: 900, y: 150, width: 400, height: 300 }, { ride: true });
  assert.deepEqual([cat.x, cat.y], [x - 100, y - 50], 'moves along with the window');
  w.setArea({ x: 0, y: 0, width: 1600, height: 900 });
  assert.equal(cat.mode === 'ground' && cat.y < 900, false, 'does not stay in the air');
  live(w, 5);
  assert.equal(w.floor, 900);
});

test('left alone, pets do many different things, and never get stuck or leave', () => {
  const done = new Set();
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]) {
    const w = petWorld(seed);
    for (const id of [['cat', 'dog'], ['bunny', 'penguin'], ['dragon', 'fox'], ['axolotl', 'lamb'], ['slime', 'ghost'], ['robot', 'ninja'], ['kangaroo', 'koala'], ['spider', 'book']][seed % 8]) w.send(`pet:${id}`);
    const since = new Map();
    live(w, 480, (i) => {
      if (i === 9000) w.send('ball');
      for (const p of w.pets) {
        if (since.get(p.id)?.task !== p.task) since.set(p.id, { task: p.task, i });
        assert.ok(i - since.get(p.id).i < 60 * 60, `stuck: ${p.task}`);
        assert.ok(p.x >= w.left && p.x <= w.right && p.y <= w.floor && Number.isFinite(p.y), `${p.task} at ${p.x}, ${p.y}`);
        done.add(p.task);
      }
      if (i % 20 === 0) for (const p of w.pets) assert.ok(petSprite(p.id, p.pose).data.some(Boolean));
      if (i % 20 === 0) for (const t of [...w.picture().things, ...w.picture().front]) assert.ok(isThing(t.name), t.name);
    });
  }
  const missing = [...Object.keys(PASTIMES), ...Object.keys(GAMES)].filter((id) => id !== 'pen' && !done.has(id)); // nobody draws here
  assert.ok(missing.length < 8, `never seen: ${missing}`);
});

test('every pastime and game can be interrupted at any moment', () => {
  for (const [id, what] of [...Object.entries(PASTIMES), ...Object.entries(GAMES)]) {
    for (const after of [0.3, 1.7, 4]) {
      const w = petWorld(3), cat = w.add('cat', 500, 890), dog = w.add('dog', 700, 890);
      w.send('ball');
      live(w, 6);
      for (const p of [cat, dog]) { p.stop(); Object.assign(p, { mode: 'ground', y: w.floor }); }
      begin(cat, w, id, what, GAMES[id] ? dog : null);
      live(w, after);
      w.setCursor({ x: cat.x, y: cat.y - 40 });
      w.hold({ pet: cat });
      assert.deepEqual([cat.mode, cat.duo, cat.holds, cat.script], ['held', null, null, null], id);
      assert.deepEqual([cat.fade, cat.guise, cat.clones], [1, '', null], id);
      live(w, 1);
      w.released();
      live(w, 8);
      assert.ok(cat.mode !== 'held' && w.pets.length === 2, id);
    }
  }
});

/** All of them on the ground with nothing to do, as if they had been there for a while. */
function settled(w, ids) {
  ids.forEach((id, i) => w.add(id, 400 + i * 150, 890));
  live(w, 7);
  for (const p of w.pets) { p.stop(); Object.assign(p, { mode: 'ground', y: w.floor, vx: 0, vy: 0, met: true }); }
  return w.pets;
}
const sound = (w, what) => {
  for (const p of w.pets) assert.ok([p.x, p.y, p.lift, p.angle, p.shown.stretch, p.shown.lean].every(Number.isFinite) && p.x >= w.left && p.x <= w.right && p.y - p.lift > w.area.y - 40, `${what}: ${p.id} ${p.task} at ${p.x}, ${p.y - p.lift}`);
  const { things, front, pets } = w.picture();
  for (const t of [...things, ...front, ...pets.flatMap((p) => p.extras)]) assert.ok(isThing(t.name), `${what}: ${t.name}`);
};

test('every two pets have something of their own to do together, and it ends', () => {
  for (const a of PETS) assert.ok(Object.values(ACTS).some((g) => g.by === a.id && !g.with), a.id);
  for (const [id, act] of Object.entries(ACTS)) {
    for (const other of PETS.filter((o) => o.id !== act.by && (!act.with || act.with === o.id))) {
      const w = petWorld(4), [p, o] = settled(w, [act.by, other.id]);
      begin(p, w, id, act, o);
      let seconds = 0, both = false, over = false;
      live(w, 60, (i) => { both ||= p.task === id && o.task === id; over ||= both && p.task !== id; if (!over) seconds = i / 60; if (i % 7 === 0) sound(w, id); });
      assert.ok(both && seconds > 3 && seconds < 50, `${id} with ${other.id}: ${seconds}`);
      // Taken away halfway, the other one does not wait for ever.
      const again = petWorld(5), [q, r] = settled(again, [act.by, other.id]);
      begin(q, again, id, act, r);
      live(again, 5);
      again.setCursor({ x: 800, y: 300 }); again.hold({ pet: r });
      live(again, 0.1);
      assert.deepEqual([q.duo, r.duo, r.lift], [null, null, 0], id);
      again.released();
      live(again, 5);
      sound(again, id);
    }
  }
});

test('parties: three, five, eight and all pets play them to the end, also when someone leaves', () => {
  for (const [id, { min }] of Object.entries(PARTIES).filter(([, what]) => !what.long)) { // those are in projects.test.js
    for (const n of [min, 5, 8, PETS.length]) {
      const w = petWorld(n), pets = settled(w, PETS.slice(0, n).map((p) => p.id));
      assert.equal(party(w, id), true);
      const joined = new Set();
      let end = 0;
      live(w, 90, (i) => { for (const p of pets) if (p.task === id && !end) joined.add(p.id); if (!end && i > 120 && !pets.some((p) => p.task === id)) end = i / 60; if (i % 7 === 0) sound(w, id); });
      assert.ok(joined.size === n && end > 5 && end < 75, `${id} with ${n}: ${joined.size} joined, ${end} s`);
    }
    const w = petWorld(9), pets = settled(w, PETS.slice(0, 4).map((p) => p.id));
    party(w, id);
    live(w, 6);
    const left = pets.find((p) => p.duo?.members), game = left.duo;
    w.setCursor({ x: 900, y: 200 }); w.hold({ pet: left });
    assert.ok(!game.members.includes(left) && left.lift === 0, id);
    live(w, 1); w.released(); live(w, 70);
    sound(w, id);
    assert.ok(w.scenery.every((s) => s.name !== 'box' && s.name !== 'board' && s.name !== 'cord') || w.pets.some((p) => p.duo), `${id} leaves nothing behind`);
  }
  assert.deepEqual(PARTY_LIST.map((p) => p.id), Object.keys(PARTIES));
});

test('choosing another game ends the one they are playing, at any moment', () => {
  const ids = PARTY_LIST.map((g) => g.id);
  for (const [k, from] of ids.entries()) {
    for (const after of [2, 5, 8, 11, 14]) {
      const w = petWorld(k + after), pets = settled(w, PETS.slice(k % 4, (k % 4) + 5).map((p) => p.id)), to = ids[(k + after) % ids.length === k ? (k + 1) % ids.length : (k + after) % ids.length];
      w.play(from);
      live(w, after);
      w.play(to);
      let took = null;
      live(w, 4, (i) => { sound(w, `${from} to ${to}`); if (took === null && pets.every((p) => p.task === to)) took = i / 60; });
      assert.ok(took !== null && took < 1.6, `${from} to ${to} after ${after} s: ${took} (${pets.map((p) => p.task)})`);
    }
  }
  // Pets that ride, fly or climb come down first, and the last choice counts.
  const w = petWorld(3), pets = settled(w, ['dragon', 'bunny', 'cat']);
  begin(pets[0], w, 'flight', ACTS.flight, pets[1]);
  live(w, 5);
  assert.ok(pets[0].lift > 60);
  w.play('band'); live(w, 0.1); w.play('ola');
  live(w, 2.5);
  assert.deepEqual(pets.map((p) => p.task), ['ola', 'ola', 'ola']);
});

test('on a very wide screen, everyone still gets to the party in time', () => {
  const w = petWorld(2);
  w.setArea({ x: 0, y: 0, width: 5120, height: 1440 });
  const pets = ['cat', 'dog', 'bunny', 'penguin', 'lamb'].map((id, i) => w.add(id, 100 + i * 1200, 1400));
  live(w, 8);
  for (const p of pets) { p.stop(); Object.assign(p, { mode: 'ground', y: w.floor, met: true }); }
  party(w, 'band');
  live(w, 11);
  const xs = pets.map((p) => p.x);
  assert.ok(pets.every((p) => p.task === 'band') && Math.max(...xs) - Math.min(...xs) < 130 * w.scale, `${xs.map(Math.round)}`);
});

test('a small window: every party and act fits in it', () => {
  for (const id of Object.keys(PARTIES)) {
    const w = petWorld(6);
    w.setArea({ x: 0, y: 0, width: 420, height: 240 });
    ['cat', 'dog', 'bunny', 'penguin', 'dragon'].forEach((p, i) => w.add(p, 60 + i * 70, 200));
    live(w, 8);
    for (const p of w.pets) { p.stop(); Object.assign(p, { mode: 'ground', y: w.floor, met: true }); }
    party(w, id);
    live(w, 45, (i) => i % 5 === 0 && w.pets.forEach((p) => assert.ok(p.x >= w.left && p.x <= w.right && Number.isFinite(p.lift), id)));
  }
});

test('toys and trick treats', () => {
  for (const { id } of TOY_LIST.filter((t) => t.id !== 'ball')) {
    const w = petWorld(3), pets = settled(w, PETS.map((p) => p.id));
    w.send(id);
    const played = new Set();
    live(w, 70, (i) => { for (const p of pets) if (p.task === `toy-${id}`) played.add(p.id); if (i % 7 === 0) sound(w, id); });
    assert.equal(played.size, pets.length, `${id}: ${[...played]}`);
    assert.ok(!w.items.some((i) => i.type === id && i.born < w.time - 50), `${id} is gone in the end`);
  }
  // A click uses a toy.
  const w = petWorld(4);
  settled(w, ['cat', 'fox']);
  w.item('firework', 800, 860);
  live(w, 0.4);
  const rocket = w.items[0];
  w.pressed({ x: rocket.x, y: rocket.y }); w.released();
  assert.ok(rocket.flying);
  live(w, 2);
  assert.equal(w.bursts, 1);
  live(w, 5);
  assert.equal(w.items.length, 0);
  const balloon = w.item('balloon', 300, 400);
  w.pressed({ x: 300, y: 400 }); w.released();
  assert.ok(balloon.gone && w.pets.every((p) => p.task === 'shock'));
  for (const type of ['chili', 'gum', 'icecream', 'candy']) {
    for (const { id } of PETS) {
      const v = petWorld(8), [p] = settled(v, [id]);
      v.send(type, id);
      let high = 0, flames = 0;
      live(v, 22, () => { high = Math.max(high, p.lift); flames += v.bits.some((b) => b.name === 'flame'); sound(v, type); });
      assert.ok(p.id === id && (type === 'gum' ? high > 100 : type === 'chili' ? flames > 30 : type === 'candy' ? high > 60 : !v.items.length), `${id} ${type}: ${high} ${flames}`);
    }
  }
  assert.ok(TREATS.length >= 6);
});

test('movement is smooth: no pet jumps from one place, side or posture to another', () => {
  const w = petWorld(7), pets = settled(w, ['cat', 'dog', 'bunny', 'penguin', 'lamb']);
  const before = new Map();
  let jumps = 0, frames = 0;
  live(w, 240, () => {
    for (const p of pets) {
      const now = { x: p.x, y: p.y - p.lift, face: p.shown.face, head: p.shown.pose.headY ?? 0, body: p.shown.pose.body ?? 'stand' }, was = before.get(p);
      before.set(p, now);
      if (!was) continue;
      frames++;
      assert.ok(Math.abs(now.face - was.face) <= 1.05, 'turns round, never flips over at once');
      if (Math.hypot(now.x - was.x, now.y - was.y) > 9 * w.scale) jumps++;
    }
  });
  assert.ok(jumps < frames / 5000, `${jumps} of ${frames}`);
});

test('the slime, the spirit, the robot and the ninja do what no other can', () => {
  const see = (id, what, each, seconds = 11) => {
    const w = petWorld(6), [p] = settled(w, [id]);
    begin(p, w, what, PASTIMES[what]);
    live(w, seconds, () => { if (p.task === what) each(p, w); sound(w, what); });
    assert.deepEqual([p.fade, p.guise, p.clones], [1, '', null], `${what} is over`);
    return w;
  };
  let most = 0, high = 0, hidden = false;
  const guises = new Set();
  const w = see('slime', 'split', (p, v) => { most = Math.max(most, v.scenery.filter((s) => s.name.startsWith('mini')).length); }, 14);
  assert.ok(most === 4 && !w.scenery.some((s) => s.name.startsWith('mini')), `${most} small ones, and all of them come home`);
  see('slime', 'disguise', (p) => { if (p.guise) guises.add(p.guise); }, 20);
  assert.ok(guises.size >= 2 && !guises.has('slime'), [...guises].join());
  see('ghost', 'haunt', (p, v) => { hidden ||= !v.picture().pets.length; }, 16);
  assert.ok(hidden, 'cannot be seen');
  see('robot', 'rocket', (p, v) => { high = Math.max(high, p.lift / v.scale); }, 13);
  assert.ok(high > 50, `${high}`);
  most = 0;
  see('ninja', 'clones', (p, v) => { most = Math.max(most, v.picture().pets.length); }, 14);
  assert.equal(most, 5);
  // The spirit floats, the others stand on the ground.
  const v = petWorld(2), pets = settled(v, PETS.map((p) => p.id));
  live(v, 1);
  for (const p of pets) assert.ok(p.id === 'ghost' ? p.shown.hover > 1 : p.shown.hover < 0.01, `${p.id} ${p.shown.hover}`);
  // Poked, each in its own way.
  for (const id of ['slime', 'ghost', 'robot', 'ninja']) {
    const x = petWorld(3), [p] = settled(x, [id]);
    x.poke(p);
    assert.equal(p.task, 'boop');
    live(x, 6, () => sound(x, id));
    assert.ok(p.fade === 1 && p.task !== 'boop', id);
  }
});

test('the weather, a butterfly and a trampoline', () => {
  const w = petWorld(5), pets = settled(w, ['cat', 'bunny', 'penguin']);
  const click = (i) => { w.pressed({ x: i.x, y: i.y }); w.released(); };
  const sun = w.item('sun', 500, 300), cloud = w.item('raincloud', 900, 300);
  live(w, 10, () => sound(w, 'weather'));
  assert.ok(sun.y < w.floor - 60 * w.scale && cloud.y < w.floor - 60 * w.scale, 'they stay in the air');
  const names = () => w.scenery.map((s) => s.name);
  assert.ok(names().includes('rainbow2') && names().some((n) => n.startsWith('flower')), names().join());
  click(sun);
  live(w, 0.1);
  assert.ok(sun.night && !names().includes('rainbow2'), 'no rainbow at night');
  click(cloud);
  assert.ok(names().includes('bolt') && pets.some((p) => p.task === 'thunder'));
  live(w, 45);
  assert.ok(!w.items.length && pets.every((p) => !p.holds), 'it clears up');

  const fly = w.item('butterfly', 700, 700);
  let sat = 0;
  live(w, 40, () => { if (fly.on) sat++; sound(w, 'butterfly'); });
  assert.ok(sat > 60, `on a nose for ${sat} frames`);
  for (let i = 0; i < 9; i++) if (w.items.includes(fly)) w.use(fly);
  assert.equal(w.items.length, 6, 'not more than six');
  live(w, 60);
  assert.equal(w.items.length, 0);

  // A pet dropped on the trampoline comes up again.
  w.item('trampoline', 800, w.floor - 5);
  live(w, 1);
  const [cat] = pets;
  cat.stop();
  Object.assign(cat, { x: 800, y: w.floor - 400, lift: 0 });
  w.dropPet(cat);
  let landed = false, high = 0;
  live(w, 3, () => { if (cat.y > w.floor - 25) landed = true; else if (landed) high = Math.max(high, w.floor - cat.y); });
  assert.ok(high > 120, `${high}`);
});

test('the wild toys do what they promise', () => {
  const start = (type, ids, seed = 5) => { const w = petWorld(seed), pets = settled(w, ids); w.send(type); return { w, pets, item: w.items[0] }; };
  const four = ['cat', 'dog', 'robot', 'slime'];
  let { w, pets, item } = start('ufo', four);
  const aboard = new Set();
  live(w, 38, () => { for (const p of pets) if (p.fade === 0) aboard.add(p.id); });
  assert.ok(aboard.size >= 3, `aboard: ${[...aboard]}`);

  ({ w, pets, item } = start('portal', four));
  let far = 0, last = null;
  live(w, 12, () => { for (const p of pets) if (last && Math.abs(p.x - last.get(p)) > 60 * w.scale) far++; last = new Map(pets.map((p) => [p, p.x])); });
  assert.ok(far >= 3, `${far} came out far away`);
  w.use(item);
  let high = 0;
  live(w, 14, () => { for (const p of pets) high = Math.max(high, p.lift / w.scale); });
  assert.ok(high > 90, `falls from ${high}`);

  ({ w, pets, item } = start('cannon', four));
  high = 0;
  live(w, 20, () => { for (const p of pets) high = Math.max(high, p.lift / w.scale); });
  assert.ok(high > 50, `shot up to ${high}`);

  ({ w, pets, item } = start('pinata', four));
  live(w, 50);
  assert.ok(!w.items.includes(item) && item.hits >= 6, `${item.hits} hits, by themselves`);

  ({ w, pets, item } = start('disco', four));
  live(w, 5);
  assert.ok(pets.every((p) => p.lift < 25 * w.scale));
  w.use(item);
  live(w, 4);
  assert.ok(pets.filter((p) => p.lift > 15 * w.scale).length >= 3, 'no gravity');

  ({ w, pets, item } = start('snowcloud', four));
  live(w, 30);
  assert.equal(item.built, 3, 'a whole snowman');

  ({ w, pets, item } = start('duck', four));
  live(w, 9);
  w.use(item);
  live(w, 3);
  assert.ok(w.scenery.some((s) => s.name === 'duckling'));
  assert.ok(Math.max(...pets.map((p) => Math.abs(p.x - item.x))) < 170 * w.scale, 'all of them behind it');

  ({ w, pets, item } = start('bigball', four));
  let flat = 0, top = 0;
  live(w, 46, () => { for (const p of pets) { flat = Math.min(flat, p.shown.stretch); if (item.user === p) top++; } });
  assert.ok(flat < -0.55 && top > 60, `as flat as ${flat}, ${top} frames on top`);
});

test('the four from Australia do what no other can', () => {
  const see = (id, what, each, seconds) => {
    const w = petWorld(6), [p] = settled(w, [id]);
    begin(p, w, what, PASTIMES[what]);
    let tidy = null; // when it is over; after that it may well start something else
    live(w, seconds, () => { if (p.task === what) each(p, w); else tidy ??= p.fade === 1 && p.size === 1 && !w.scenery.some((s) => /gumtree|web|silk|teatable/.test(s.name)); sound(w, what); });
    assert.equal(tidy, true, `${what} is over`);
  };
  const seen = new Set(), note = (p, w) => { for (const s of w.scenery) seen.add(s.name); if (p.holds) seen.add(p.holds.name); if (p.pose.paw === 'hat') seen.add('greeting'); };
  let high = 0;
  see('kangaroo', 'bound', (p, w) => { high = Math.max(high, w.floor - p.y); }, 16);
  assert.ok(high > 100, `jumps ${high}`);
  see('koala', 'gumtree', note, 26);
  see('spider', 'web', note, 24);
  see('book', 'tea', note, 16);
  see('book', 'stroll', note, 16);
  assert.ok(['gumtree3', 'web3', 'silk', 'teatable2', 'teacup', 'cane', 'greeting'].every((n) => seen.has(n)), `${[...seen]}`);
  // Two circles around each other, and nobody stays in front or in the air.
  const ball = petWorld(5), [sir, partner] = settled(ball, ['book', 'bunny']);
  begin(sir, ball, 'waltz', ACTS.waltz, partner);
  let swaps = 0, side = 0;
  live(ball, 24, () => { sound(ball, 'waltz'); if (sir.task !== 'waltz') return; const now = Math.sign(sir.x - partner.x); if (side && now && now !== side) swaps++; side = now || side; });
  assert.ok(swaps >= 4 && [sir, partner].every((p) => !p.front && !p.angle), `${swaps}`);
  assert.equal(petSprite('book', { as: 'cat', paw: 'hat' }).width, 48, 'a greeting without a hat');
  // A friend travels in the pouch, small and in front, and comes out as it was.
  const w = petWorld(5), [roo, cat] = settled(w, ['kangaroo', 'cat']);
  begin(roo, w, 'pouch', ACTS.pouch, cat);
  let inside = 0;
  live(w, 22, () => { if (cat.front && cat.size < 1 && w.picture().pets.at(-1).kind === 'cat') inside++; });
  assert.ok(inside > 200 && cat.size === 1 && !cat.front, `${inside}`);
  for (const id of ['kangaroo', 'koala', 'spider', 'book']) {
    const x = petWorld(3), [p] = settled(x, [id]);
    x.poke(p);
    live(x, 6, () => sound(x, id));
    assert.ok(p.task !== 'boop', id);
  }
});

test('the spider and the gentleman fit their picture in every posture, and show what they feel', () => {
  const text = ({ data }) => Buffer.from(data.buffer).toString('base64');
  for (const id of ['spider', 'book']) {
    for (const body of ['stand', 'sit', 'lie', 'back', 'hang', 'climb']) {
      for (const pose of [{ body }, { body, paw: 'up' }, { body, paw: 'wave' }, { body, paw: 'wave2' }, { body, step: 1 }, { body, bob: 1 }]) {
        const { width, height, data } = petSprite(id, pose), solid = (x, y) => data[(y * width + x) * 4 + 3] > 0;
        assert.deepEqual([width, height], [48, 48], 'pixels as large as those of the others');
        for (let i = 0; i < width; i++) assert.ok(![[i, 0], [0, i], [width - 1, i]].some(([x, y]) => solid(x, y)), `${id} is cut off: ${JSON.stringify(pose)}`);
      }
    }
    const eyes = ['open', 'shut', 'happy', 'wide', 'half', 'sad', 'dizzy', 'love'].map((kind) => text(petSprite(id, { eyes: kind })));
    const mouths = ['smile', 'open', 'wow', 'tongue', 'chew', 'flat'].map((kind) => text(petSprite(id, { mouth: kind })));
    assert.deepEqual([new Set(eyes).size, new Set(mouths).size], [8, 6], id);
  }
});

test('a magic hat at the very edge does not stop the world', () => {
  for (const x of [0, 1600]) {
    const w = petWorld(4), pets = settled(w, ['cat', 'dog', 'robot']), hat = w.item('magichat', x, w.floor - 30);
    live(w, 25);
    assert.ok(hat.shows > 0 && pets.every((p) => p.x >= w.left && p.x <= w.right), `${hat.shows} spells at ${x}`);
  }
});

test('spells, sizes and disguises wear off, also when a pet is picked up halfway', () => {
  const plain = (p) => p.size === 1 && !p.guise && !p.spell && p.fade === 1 && Math.abs(p.shown.size - 1) < 0.02 && Math.abs(p.shown.stretch) < 0.35;
  const w = petWorld(3), pets = settled(w, ['cat', 'robot', 'bunny']), hat = w.item('magichat', 800, w.floor - 30);
  live(w, 1);
  w.use(hat);
  live(w, 1);
  assert.deepEqual(pets.map((p) => p.shown.pose.as), ['robot', 'bunny', 'cat'], 'everyone is somebody else');
  w.items = [];
  live(w, 30);
  assert.ok(pets.every(plain), 'and themselves again');
  for (const [k, id] of [...TOY_LIST, ...TREATS, ...PARTY_LIST].map((t) => t.id).entries()) {
    for (const after of [4, 6.5, 9]) {
      const v = petWorld(k + after), all = settled(v, ['dog', 'ninja', 'lamb', 'slime']);
      if (PARTY_LIST.some((g) => g.id === id)) v.play(id); else v.send(id, TREATS.some((t) => t.id === id) ? 'lamb' : null);
      live(v, after);
      v.setCursor({ x: 900, y: 300 });
      v.hold({ pet: all[2] });
      assert.ok(all[2].size === 1 && all[2].fade === 1 && !all[2].holds, `${id} after ${after} s`);
      live(v, 0.5); v.released();
      v.clear();
      assert.ok(!v.scenery.length && !v.items.length && !v.pets.length, id);
    }
  }
});

test('a lesson of forty minutes, and nobody touches the mouse', () => {
  for (const [seed, count, mood] of [[1, 1, 'normal'], [2, 3, 'normal'], [3, 5, 'normal'], [4, 5, 'calm'], [5, 12, 'lively']]) {
    const w = petWorld(seed), what = `${count} ${mood}`;
    Object.assign(w, { surprises: true, mood });
    for (const { id } of [...PETS].reverse().slice(0, count)) w.send(`pet:${id}`);
    w.setCursor({ x: 800, y: w.floor - 20 }); // left lying where they walk
    const seen = { alone: 0, pair: 0, group: 0, toy: 0 }, quarters = [new Set(), new Set(), new Set(), new Set()];
    let hungry = 0, waiting = 0, most = 0, everyone = 0;
    live(w, 2400, (i) => {
      if (i % 30) return;
      if (w.pets.every((p) => p.duo?.members?.length === count)) everyone++;
      most = Math.max(most, w.items.length + w.scenery.length + w.bits.length);
      for (const p of w.pets) {
        quarters[Math.floor(i / 36000)].add(p.task);
        seen[p.duo?.members ? 'group' : p.duo ? 'pair' : p.task.startsWith('toy-') ? 'toy' : 'alone']++;
        if (p.needs.food < 0.02) hungry++;
        if (['attend', 'jealous'].includes(p.task)) waiting++;
      }
    });
    const all = Object.values(seen).reduce((a, b) => a + b), happened = new Set(w.agenda.past);
    assert.equal(w.pets.length, count, what);
    assert.ok(happened.size >= (mood === 'calm' ? 6 : 10), `${what}: ${[...happened]}`);
    assert.ok(quarters.every((q) => q.size >= (count < 3 ? 14 : 25)), `${what}: ${quarters.map((q) => q.size)} different things in each ten minutes`);
    assert.ok(hungry / all < 0.05 && waiting / all < 0.02, `${what}: hungry ${hungry}, waiting for the user ${waiting} of ${all}`);
    assert.ok(seen.alone / all > 0.1 && seen.toy / all > 0.03 && most < 400, `${what}: ${JSON.stringify(seen)} ${most}`);
    if (count >= 3) assert.ok(seen.pair / all > 0.1 && seen.group / all > 0.1 && everyone > 60, `${what}: ${JSON.stringify(seen)}, everyone ${everyone}`);
  }
});

test('a pet on the wall does not stay there when its game ends', () => {
  const w = petWorld(4), [cat, dog] = settled(w, ['cat', 'dog']);
  const duo = { on: true };
  cat.start('climbing', (function* () { cat.mode = 'wall'; for (;;) yield; }()), { duo });
  dog.start('climbing', (function* () { for (;;) yield; }()), { duo });
  live(w, 0.2);
  cat.y -= 200;
  assert.equal(cat.mode, 'wall');
  dog.stop();
  live(w, 4);
  assert.ok(cat.mode === 'ground' && cat.y === w.floor && cat.task, `${cat.mode} ${cat.task}`);
});

test('hide and seek is over when the seeker leaves', () => {
  const w = petWorld(4), pets = settled(w, ['cat', 'dog', 'bunny', 'fox', 'robot']);
  party(w, 'hide');
  live(w, 7);
  const { seeker } = pets.find((p) => p.duo?.members).duo;
  seeker.stop();
  live(w, 12);
  assert.ok(pets.every((p) => p.task !== 'hide' || p.duo?.seeker !== seeker), pets.map((p) => p.task).join());
});

test('what happens by itself keeps out of the way of the user', () => {
  const w = petWorld(3);
  w.surprises = true;
  w.send('pet:cat'); w.send('pet:dog');
  live(w, 200, (i) => { if (i % 600 === 0) w.send('cookie'); });
  assert.deepEqual(w.agenda.past, [], 'not while the user plays with them');
  w.passive = true;
  live(w, 200);
  assert.deepEqual(w.agenda.past, [], 'not while drawing');
  w.passive = false;
  live(w, 120);
  assert.ok(w.agenda.past.length, 'but after that');
  w.clear();
  live(w, 120);
  assert.ok(!w.pets.length && !w.items.length, 'an empty screen stays empty');
  w.surprises = false;
  w.send('pet:cat');
  const { length } = w.agenda.past;
  live(w, 300);
  assert.equal(w.agenda.past.length, length, 'switched off');
});

test('waiting for the trampoline, while whoever is on it finishes', () => {
  const w = petWorld(2), [cat, dog] = settled(w, ['cat', 'dog']), item = w.item('trampoline', 900, w.floor - 5);
  live(w, 0.5);
  for (const p of [cat, dog]) { p.stop(); p.lift = 0; }
  Object.assign(cat, { mode: 'ground', x: 900, y: w.floor });
  Object.assign(dog, { mode: 'ground', x: 300, y: w.floor });
  const waits = playing.trampoline.run(dog, w, item);
  Object.assign(cat, { task: 'toy-trampoline' });
  item.user = cat;
  waits.next(); // on its way there, while the cat jumps
  item.user = null;
  for (let i = 0; i < 1200; i++) waits.next(1 / 60);
});

test('all of them at once, with someone who never leaves them alone', () => {
  for (const [seed, width, height] of [[1, 1920, 1080], [3, 400, 300], [4, 900, 160], [6, 4096, 1152]]) {
    let n = seed * 7919;
    const random = () => (n = (n * 1664525 + 1013904223) >>> 0) / 2 ** 32, pick = (list) => list[Math.floor(random() * list.length)];
    const w = new World({ random });
    w.arrive({ x: 0, y: 0, width, height });
    for (const { id } of PETS) w.send(`pet:${id}`);
    live(w, 240, (i) => {
      const p = pick(w.pets);
      if (i % 90 === 45) [
        () => w.play(pick(PARTY_LIST).id), () => w.send(pick(TOY_LIST).id), () => w.send(pick(TOY_LIST).id), () => w.send(pick(TREATS).id, p.id), () => { if (p.mode === 'ground') w.poke(p); },
        () => { w.setCursor({ x: p.x, y: p.y - 20 }); w.hold({ pet: p }); }, () => { for (const item of [...w.items]) w.use(item); }, () => { if (w.pets.length > 9) w.sendHome(p.id); },
        () => { for (const { id } of PETS) if (!w.pet(id)) w.send(`pet:${id}`); },
      ][Math.floor(random() * 9)]();
      if (w.carry) { w.setCursor({ x: random() * width, y: random() * height }); if (i % 90 === 80) w.released(); }
      if (i % 10 === 0) for (const t of [...w.picture().things, ...w.picture().front]) assert.ok(isThing(t.name), t.name);
      for (const q of w.pets) assert.ok([q.x, q.y, q.lift, q.angle].every(Number.isFinite) && q.x >= w.left - 1 && q.x <= w.right + 1, `${q.id} ${q.task} at ${q.x}, ${q.y}`);
    });
    assert.ok(w.pets.length > 5);
  }
});

test('a dragon poked while flying falls down', () => {
  const w = petWorld(5), dragon = w.add('dragon', 800, 890);
  live(w, 7);
  dragon.stop();
  Object.assign(dragon, { mode: 'ground', y: w.floor });
  begin(dragon, w, 'fly', PASTIMES.fly);
  live(w, 3);
  assert.ok(dragon.lift > 60);
  w.poke(dragon);
  assert.ok(dragon.mode === 'air' && dragon.y < w.floor - 60 && dragon.lift === 0);
  live(w, 3);
  assert.equal(dragon.y, w.floor);
});

test('playing with a pet: treats, stroking, poking, teasing, throwing', () => {
  const w = petWorld(2);
  w.add('cat', 500, 890); w.add('dog', 900, 890);
  live(w, 7);
  const cat = w.pet('cat'), dog = w.pet('dog');
  cat.needs.food = 0.2;
  w.send('fish', 'cat');
  live(w, 8);
  assert.ok(cat.needs.food > 0.45 && !w.items.length, 'eaten by the one it was for');
  // Held up, a treat draws them near; for too long, and they sulk.
  w.take('cookie', { x: 700, y: 500 });
  let sulked = false;
  live(w, 20, () => { sulked ||= w.bits.some((b) => b.name === 'huff'); });
  assert.ok(Math.abs(cat.x - 700) < 90 && Math.abs(dog.x - 700) < 90 && sulked);
  w.clear();
  // Stroking.
  w.add('bunny', 500, 890);
  live(w, 7);
  const bunny = w.pet('bunny');
  let loved = false;
  live(w, 6, (i) => { w.setCursor({ x: bunny.x + Math.sin(i / 4) * 25, y: bunny.y - 40 }); loved ||= bunny.task === 'cuddle'; });
  assert.ok(loved);
  // A click is a poke, a drag picks it up, and it flies when let go in full swing.
  live(w, 4, () => w.setCursor({ x: 10, y: 10 }));
  const on = { x: bunny.x, y: bunny.y - 40 };
  w.setCursor(on); w.pressed(on); w.released();
  assert.ok(['boop', 'startled'].includes(bunny.task));
  live(w, 4, () => w.setCursor({ x: 10, y: 10 }));
  const at = { x: bunny.x, y: bunny.y - 40 };
  w.setCursor(at); w.pressed(at);
  live(w, 0.3, (i) => w.setCursor({ x: at.x + i * 10, y: at.y - i * 10 }));
  assert.equal(bunny.mode, 'held');
  w.released();
  assert.ok(bunny.mode === 'air' && bunny.vx > 100 && bunny.vy < -100);
  w.clear();
  live(w, 2);
  assert.ok(w.empty);
});

test('several drawings added at once are undone at once', () => {
  const s = new Scene();
  s.add({ type: 'pen', points: [{ x: 0, y: 0 }], width: 4 }, 0);
  s.addAll([{ type: 'step', a: { x: 5, y: 5 }, width: 4, number: 1 }, { type: 'emoji', a: { x: 9, y: 9 }, size: 20 }], 0);
  assert.deepEqual(s.objects.map((o) => o.id), [1, 2, 3]);
  s.undo(0);
  assert.equal(s.objects.length, 1);
  s.redo(0);
  assert.deepEqual(s.objects.map((o) => o.type), ['pen', 'step', 'emoji']);
});

test('a pasted copy lies next to the original, or in the middle of another picture', () => {
  const page = { left: 0, top: 0, right: 400, bottom: 300 };
  assert.deepEqual(pasted({ left: 10, top: 20, right: 60, bottom: 40 }, 18, page), { left: 28, top: 38, right: 78, bottom: 58 });
  assert.deepEqual(pasted({ left: 900, top: 20, right: 1000, bottom: 120 }, 18, page), { left: 150, top: 100, right: 250, bottom: 200 });
  assert.deepEqual(next({ left: 10, top: 20, right: 60, bottom: 40 }, [page], 12), { left: 412, top: 0, right: 462, bottom: 20 }, 'pictures do not overlap');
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
  assert.deepEqual(l.sections.more, ['pets', 'pen', 'openSettings']);
  assert.ok(!l.sections.tools.includes('pen'));
  assert.deepEqual(cleanLayout('toolbar', l), l, 'survives saving');
  l = hide(l, 'pets');
  assert.deepEqual(shown(l, 'more'), ['pen', 'openSettings']);
  assert.deepEqual(shown(hide(l, 'pets', false), 'more'), ['pets', 'pen', 'openSettings'], 'back in its place');
  const older = structuredClone(cleanLayout('editor', null));
  older.sections.tools = older.sections.tools.filter((id) => id !== 'emoji');
  assert.deepEqual(cleanLayout('editor', older), cleanLayout('editor', null), 'a new tool appears in its usual place');
});

/** Reads a GIF back: [{ time (1/100 s), pixels (0xBBGGRR) }], each picture as it looks on the screen. */
function readGif(file) {
  const u16 = (i) => file[i] | (file[i + 1] << 8);
  assert.equal(String.fromCharCode(...file.subarray(0, 6)), 'GIF89a');
  const width = u16(6), height = u16(8), screen = new Uint32Array(width * height), pictures = [];
  let i = 13, time = 0, clear = -1;
  const blocks = () => {
    const data = [];
    while (file[i]) { data.push(...file.subarray(i + 1, i + 1 + file[i])); i += file[i] + 1; }
    i++;
    return data;
  };
  for (;;) {
    const kind = file[i++];
    if (kind === 0x3b) { assert.equal(i, file.length); return { width, height, pictures }; }
    if (kind === 0x21) {
      if (file[i] === 0xf9) { time = u16(i + 3); clear = file[i + 2] & 1 ? file[i + 5] : -1; }
      i++;
      blocks();
      continue;
    }
    assert.equal(kind, 0x2c);
    const [x, y, w, h] = [u16(i), u16(i + 2), u16(i + 4), u16(i + 6)], colors = 2 << (file[i + 8] & 7);
    const table = file.subarray(i + 9, i + 9 + colors * 3);
    i += 9 + colors * 3;
    const depth = file[i++], data = blocks(), out = [];
    const CLEAR = 1 << depth;
    let bit = 0, size = depth + 1, words = [], before = null;
    for (;;) {
      let code = 0;
      for (let b = 0; b < size; b++, bit++) code |= ((data[bit >> 3] >> (bit & 7)) & 1) << b;
      if (code === CLEAR) { words = Array.from({ length: CLEAR + 2 }, (_, c) => [c]); size = depth + 1; before = null; continue; }
      if (code === CLEAR + 1) break;
      assert.ok(code < words.length || (before && code === words.length), 'a code that makes sense');
      const word = words[code] ?? [...before, before[0]];
      out.push(...word);
      if (before && words.length < 4096) words.push([...before, word[0]]);
      if (words.length === 1 << size && size < 12) size++;
      before = word;
    }
    assert.equal(out.length, w * h);
    out.forEach((c, n) => {
      if (c === clear) return;
      screen[(y + Math.floor(n / w)) * width + x + (n % w)] = table[c * 3] | (table[c * 3 + 1] << 8) | (table[c * 3 + 2] << 16);
    });
    pictures.push({ time, box: [x, y, w, h], pixels: screen.slice() });
  }
}
const opaque = (pixels) => new Uint8Array(Uint32Array.from(pixels, (c) => c | 0xff000000).buffer);

test('a GIF shows each picture as it was, for as long as it was there', () => {
  const [w, h] = [70, 40], first = new Uint32Array(w * h).fill(0xffffff);
  for (let i = 0; i < 200; i++) first[i * 13] = i * 991;
  const second = first.slice();
  second[3 * w + 5] = 0x2d32e5;
  second[9 * w + 60] = 0x010203;
  const gif = new GifWriter(w, h);
  assert.ok(gif.add(opaque(first), 0));
  assert.ok(!gif.add(opaque(first), 67), 'nothing new');
  assert.ok(gif.add(opaque(second), 133));
  assert.ok(gif.add(opaque(first), 200));
  const { width, height, pictures } = readGif(gif.finish(1000));
  assert.deepEqual([width, height], [w, h]);
  assert.deepEqual(pictures.map((p) => p.time), [13, 7, 80]);
  assert.deepEqual(pictures.map((p) => p.pixels), [first, second, first]);
  assert.deepEqual(pictures[1].box, [5, 3, 56, 7], 'only the part that changed');
});

test('a GIF plays at the speed it was recorded, at every frame rate', () => {
  for (const fps of GIF_RATES) {
    const gif = new GifWriter(2, 1);
    for (let i = 0; i < fps * 4; i++) gif.add(opaque([i, 0]), (i * 1000) / fps);
    const times = readGif(gif.finish(4000)).pictures.map((p) => p.time);
    assert.equal(times.length, fps * 4);
    assert.equal(times.reduce((a, b) => a + b), 400, `${fps} per second`);
    assert.ok(Math.min(...times) >= 3, 'viewers slow down anything faster than 2');
  }
});

test('a GIF of many colours stays close, and flat colours stay exact', () => {
  const [w, h] = [200, 120], pixels = new Uint32Array(w * h);
  let noise = 1;
  for (let i = 0; i < pixels.length; i++) {
    const x = i % w, y = Math.floor(i / w);
    noise = (noise * 1103515245 + 12345) >>> 0;
    pixels[i] = y < 40 ? 0xffffff : y < 60 ? 0xfafafa : (x | ((y * 2) << 8) | (((noise >>> 16) & 63) << 16));
  }
  const gif = new GifWriter(w, h);
  gif.add(opaque(pixels), 0);
  const [{ pixels: got }] = readGif(gif.finish(100)).pictures;
  assert.ok(got.subarray(0, 40 * w).every((c) => c === 0xffffff), 'white');
  assert.ok(got.subarray(40 * w, 60 * w).every((c) => c === 0xfafafa), 'nearly white');
  let off = 0;
  for (let i = 60 * w; i < got.length; i++) for (const s of [0, 8, 16]) off += Math.abs(((got[i] >> s) & 255) - ((pixels[i] >> s) & 255));
  assert.ok(off / (60 * w * 3) < 8, `off by ${off / (60 * w * 3)} on average`);
});

test('recording settings', () => {
  const clean = (gif) => sanitizeSettings({ gif }, false).gif;
  assert.deepEqual(clean(undefined), { fps: 15 });
  assert.deepEqual(clean({ fps: '30' }), { fps: 30 }, 'as a menu sends it');
  assert.deepEqual(clean({ fps: 1000 }), { fps: 15 });
  const video = (raw) => sanitizeSettings({ video: raw }, false).video;
  assert.deepEqual(video(undefined), { fps: 30, sound: true, microphone: false });
  assert.deepEqual(video({ fps: '60', sound: false, microphone: true }), { fps: 60, sound: false, microphone: true });
  assert.deepEqual(video({ fps: 7, sound: 'no', microphone: 'yes' }), { fps: 30, sound: true, microphone: false });
});

/** The boxes in an MP4 file, by path, such as 'moov/trak/mdia'; each a list of { at, body }. */
function mp4Boxes(file, base = 0, path = '', found = {}) {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  for (let at = 0; at < file.length;) {
    let size = view.getUint32(at), head = 8;
    const name = path + String.fromCharCode(...file.subarray(at + 4, at + 8));
    if (size === 1) { size = Number(view.getBigUint64(at + 8)); head = 16; }
    assert.ok(size >= head && at + size <= file.length, `${name} fits`);
    const body = file.subarray(at + head, at + size);
    (found[name] ??= []).push({ at: base + at + head, body });
    if (/(^|\/)(moov|trak|mdia|minf|stbl)$/.test(name)) mp4Boxes(body, base + at + head, `${name}/`, found);
    at += size;
  }
  return found;
}

test('an MP4 can be written bit by bit, and says where everything is', () => {
  const mp4 = new Mp4Writer(320, 200), disk = [];
  const save = () => disk.push(...mp4.take());
  const pictures = [[1, 1, 1], [2, 2], [3], [4, 4, 4, 4]], sounds = [[101], [102, 102], [103]];
  const add = (i) => mp4.addPicture(Uint8Array.from(pictures[i]), Math.round((i * 1e6) / 30), i % 2 === 0);
  add(0);
  mp4.addSound(Uint8Array.from(sounds[0]));
  mp4.addSound(Uint8Array.from(sounds[1]));
  save();
  add(1);
  add(2);
  mp4.addSound(Uint8Array.from(sounds[2]));
  save();
  add(3);
  const start = mp4.finish(200, { description: Uint8Array.of(1, 100, 0, 31), colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false } },
    { description: Uint8Array.of(0x11, 0x90).buffer, sampleRate: 48000, numberOfChannels: 2 });
  save();
  start.data.forEach((byte, i) => { disk[start.at + i] = byte; });
  const file = Uint8Array.from(disk), boxes = mp4Boxes(file);
  assert.equal(file.length, mp4.size);
  assert.deepEqual(Object.keys(boxes).filter((name) => !name.includes('/')), ['ftyp', 'free', 'mdat', 'moov']);
  const numbers = (name, track) => { const { body } = boxes[`moov/trak/mdia/minf/stbl/${name}`][track]; const v = new DataView(body.buffer, body.byteOffset); return Array.from({ length: body.length / 4 - 1 }, (_, i) => v.getUint32(4 + i * 4)); };
  // Read every sample back by following the tables, as a player does.
  const samples = (track) => {
    const [, , ...sizes] = numbers('stsz', track), [, ...places] = numbers('stco', track), [, ...perChunk] = numbers('stsc', track), out = [];
    places.forEach((place, i) => {
      let count = 0;
      for (let k = 0; k < perChunk.length; k += 3) if (perChunk[k] <= i + 1) count = perChunk[k + 1];
      for (; count > 0; count--) { const size = sizes[out.length]; out.push([...file.subarray(place, place + size)]); place += size; }
    });
    return out;
  };
  assert.deepEqual(samples(0), pictures);
  assert.deepEqual(samples(1), sounds);
  assert.deepEqual(numbers('stts', 0), [2, 3, 3000, 1, 9000], 'the last picture stays until the end');
  assert.deepEqual(numbers('stss', 0), [2, 1, 3]);
  assert.deepEqual(numbers('stts', 1), [1, 3, AAC_FRAME]);
  assert.equal(new DataView(boxes['moov/mvhd'][0].body.buffer, boxes['moov/mvhd'][0].body.byteOffset).getUint32(16), 200, 'ms');

  const silent = new Mp4Writer(16, 16);
  silent.addPicture(Uint8Array.of(1), 0, true);
  silent.finish(10, { description: new Uint8Array(4) });
  assert.equal(String.fromCharCode(...silent.take()).split('trak').length, 2, 'no sound track');
});

test('running at startup follows the system', () => {
  const make = (platform, answer = {}, env = {}, isPackaged = true) => {
    const calls = [];
    const app = { isPackaged, getLoginItemSettings: (o) => { calls.push(['get', o]); return answer; }, setLoginItemSettings: (o) => calls.push(['set', o]) };
    return { calls, startup: createStartup(app, { platform, env }) };
  };
  // Windows: also off if the user turned it off in Task Manager.
  assert.deepEqual(make('win32', { openAtLogin: true, executableWillLaunchAtLogin: true }).startup.read(), { on: true, blocked: false });
  assert.equal(make('win32', { openAtLogin: true, executableWillLaunchAtLogin: false }).startup.read().on, false);
  // The portable app registers the file the user started, not its temporary copy.
  const file = 'D:\\My tools\\Portable.exe', portable = make('win32', {}, { PORTABLE_EXECUTABLE_FILE: file });
  portable.startup.set(true);
  portable.startup.read();
  assert.deepEqual(portable.calls, [['set', { openAtLogin: true, path: file }], ['get', { path: file }]]);
  // macOS may want the user's permission first.
  assert.deepEqual(make('darwin', { openAtLogin: true, status: 'enabled' }).startup.read(), { on: true, blocked: false });
  assert.deepEqual(make('darwin', { openAtLogin: false, status: 'requires-approval' }).startup.read(), { on: false, blocked: true });
  // Run from source, it would register Electron itself: leave the system alone.
  const source = make('darwin', {}, {}, false);
  source.startup.set(true);
  assert.deepEqual([source.startup.available, source.startup.read().on, source.calls], [false, false, []]);
});

test('pictures of an HDR monitor get their ordinary colours back', () => {
  assert.deepEqual([0x3c00, 0xc000, 0x3555, 0x0001].map(fromHalf), [1, -2, 0.333251953125, 2 ** -24]);
  const toHalf = (v) => { // nearest one, by trying them all
    let best = 0;
    for (let bits = 1; bits < 0x7c00; bits++) if (Math.abs(fromHalf(bits) - v) < Math.abs(fromHalf(best) - v)) best = bits;
    return best;
  };
  const linear = (n) => (n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4);
  for (const white of [1, 3, 6]) { // 80, 240 and 480 nits
    const table = toneTable(white);
    for (let n = 0; n < 256; n += 15) assert.equal(table[toHalf(linear(n) * white)], n, `${n} at ${white}`);
    assert.equal(table[toHalf(white * 4)], 255, 'brighter than white');
    assert.deepEqual([table[0xbc00], table[0x7c00], table[0x7e00]], [0, 255, 0], 'negative, infinite, not a number');
  }
  // Rows can be longer than the picture, and the order of the colours differs.
  const one = 0x3c00, pixels = new Uint16Array([one, 0, 0, one, 9, 9, 9, 9, 0, 0, one, 0]);
  assert.deepEqual([...toOrdinary(pixels, 8, 1, 2, toneTable(1))], [255, 0, 0, 255, 0, 0, 255, 255]);
  assert.deepEqual([...toOrdinary(pixels, 8, 1, 2, toneTable(1), true)], [0, 0, 255, 255, 255, 0, 0, 255]);
});

test('undo remembers many steps, but not everything ever drawn', () => {
  const s = new Scene();
  for (let i = 0; i < 1000; i++) { s.add({ type: 'pen', points: [{ x: i, y: 0 }] }, i); if (i % 10 === 9) s.clear(); }
  assert.equal(s.undoStack.length, 200);
  for (let i = 0; i < 200; i++) s.undo(0);
  assert.equal(s.undoStack.length, 0);
  for (let i = 0; i < 200; i++) s.redo(0);
  assert.equal(s.objects.length, 0, 'as it was');
});

test('clearing treats and toys leaves the pets, whatever they were doing with them', () => {
  const toys = TOY_LIST.map((t) => t.id), treats = TREATS.map((t) => t.id);
  for (const what of [...toys, ...treats]) {
    let n = 7919 * (what.length + 1);
    const w = new World({ random: () => (n = (n * 1664525 + 1013904223) >>> 0) / 2 ** 32 });
    w.arrive({ x: 0, y: 0, width: 1200, height: 800 });
    for (const id of ['cat', 'dog', 'ghost', 'slime']) w.add(id, w.someX(), 700);
    const live = (seconds) => { for (let i = 0; i < seconds * 60; i++) w.step(1 / 60); };
    live(8);
    for (const seconds of [0.1, 1.5, 4, 9]) {
      w.send(what);
      live(seconds);
      if (seconds === 1.5) w.use(w.items.at(-1));
      const eating = w.items.map((i) => w.pet(i.eater)).filter(Boolean);
      w.tidy();
      assert.deepEqual([w.items.length, w.pets.length], [0, 4], what);
      assert.ok(eating.every((p) => p.task !== 'eat'), `nobody eats ${what} that is gone`);
      const seen = new Set(); // a ghost may be invisible for a moment, but nobody stays away
      for (let i = 0; i < 24; i++) { live(0.5); for (const p of w.pets) if (p.fade > 0.9 && p.size > 0.9) seen.add(p.id); }
      assert.equal(seen.size, 4, `${what}: only ${[...seen]} came back`);
      assert.ok(w.pets.every((p) => [p.x, p.y, p.lift, p.angle].every(Number.isFinite) && p.y <= w.floor), what);
    }
    w.take(what, { x: 400, y: 300 });
    w.tidy();
    assert.ok(!w.carry && !w.items.length, `${what} in the hand`);
    w.released();
    live(1);
  }
});

test('an expired drawing leaves the history of what moved with it in step', () => {
  const s = new Scene(), at = (x) => ({ x, y: 0 });
  const line = s.add({ type: 'line', a: at(0), b: at(5), width: 1 }, 0, { delay: 10, duration: 10 });
  const picture = s.add({ type: 'image', a: at(100), b: { x: 200, y: 50 }, width: 0 }, 0);
  const objs = [line, picture], before = objs.map(snapshot);
  objs.forEach((o, i) => reshape(o, before[i], 1, 7, 0));
  s.change(objs, before);
  s.expire(1000);
  s.undo(1000);
  assert.deepEqual(picture.a, at(100));
  s.redo(1000);
  assert.deepEqual(picture.a, at(107));
});

test('a picture on the screen goes in the middle, and keeps its proportions', () => {
  const page = { width: 1000, height: 500 };
  assert.deepEqual(centred(200, 100, page, 0), { left: 400, top: 200, right: 600, bottom: 300 });
  assert.deepEqual(centred(200, 100, page, 28), { left: 428, top: 228, right: 628, bottom: 328 });
  assert.deepEqual(centred(6000, 1000, page, 0), { left: 200, top: 200, right: 800, bottom: 300 });
  const box = { left: 100, top: 100, right: 300, bottom: 200 };
  assert.deepEqual(resized(box, 'se', 200, 100, 24), { left: 100, top: 100, right: 500, bottom: 300 });
  assert.deepEqual(resized(box, 'nw', 100, 50, 24), { left: 200, top: 150, right: 300, bottom: 200 });
  assert.deepEqual(resized(box, 'se', -900, -900, 25), { left: 100, top: 100, right: 150, bottom: 125 }, 'not too small');
});

test('the changelog covers this version, newest first, and says something about each', () => {
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(CHANGELOG[0].version, version, 'add an entry for this version to src/shared/changelog.js');
  const order = CHANGELOG.map((entry) => entry.version.split('.').reduce((n, part) => n * 1000 + Number(part), 0));
  assert.deepEqual(order, [...new Set(order)].sort((a, b) => b - a));
  for (const { version: v, date, title, added = [], better = [], fixed = [] } of CHANGELOG) {
    assert.ok(title && [...added, ...better, ...fixed].length && !Number.isNaN(Date.parse(date)), v);
  }
});

test('the library of shapes: complete, searchable, and placed exactly where it is asked', () => {
  const all = SHAPES.flatMap((g) => g.list);
  assert.equal(new Set(all.map((s) => s.id)).size, all.length, 'every id is used once');
  assert.equal(new Set(all.map((s) => s.name)).size, all.length, 'and every name');
  assert.ok(all.length > 650);
  for (const g of SHAPES) assert.ok(g.list.some((s) => s.id === g.face), `${g.name} has a picture of its own`);
  for (const s of all) {
    assert.ok(/^[MLHVCQZ\d\s.-]*$/.test(s.body + s.lines), `${s.id}: only known commands`);
    assert.ok(s.w > 0 && s.h > 0, s.id);
    for (let turn = 0; turn < 4; turn++) {
      const points = outlineOf({ shape: s.id, a: { x: 310, y: 90 }, b: { x: 10, y: 40 }, turn }).flat();
      const x = points.map((p) => p.x), y = points.map((p) => p.y);
      [[Math.min(...x), 10], [Math.max(...x), 310], [Math.min(...y), 40], [Math.max(...y), 90]]
        .forEach(([got, want]) => assert.ok(Math.abs(got - want) < 1e-6, `${s.id} turned ${turn}: ${got}, not ${want}`));
    }
  }
  const first = (query) => searchShapes(query)[0]?.id;
  assert.deepEqual(['heart', 'Database', 'resis', 'and gate', 'stick figure', 'if', 'nonsense'].map(first), ['heart', 'database', 'resistor', 'andGate', 'actor', 'decision', undefined]);
  assert.ok(searchShapes('flowchart').length > 30);
  assert.deepEqual(['thumbs up', 'pie chart', 'warning', 'foreign key', 'crow', 'flask', 'sofa', 'wifi', 'dollar', 'venn'].map(first),
    ['thumbsUp', 'pieChart', 'warning', undefined, 'crowOne', 'flask', 'planSofa', 'wifiRouter', 'dollar', 'venn2']);
});

test('a shape is hit on its lines, and anywhere when it is filled', () => {
  const o = { type: 'shape', shape: 'circle', a: { x: 0, y: 0 }, b: { x: 100, y: 100 }, width: 4, fill: 'none', turn: 0 };
  assert.ok(hits(o, { x: 100, y: 50 }, 3) && !hits(o, { x: 50, y: 50 }, 3) && !hits(o, { x: 2, y: 2 }, 3));
  assert.ok(hits({ ...o, fill: 'tint' }, { x: 50, y: 50 }, 3));
  assert.ok(!hits({ ...o, shape: 'ground', fill: 'solid' }, { x: 5, y: 95 }, 2), 'lines alone cannot be filled');
  assert.equal(grabbed([o], { x: 50, y: 50 }, 1), null);
  assert.equal(grabbed([o], { x: 50, y: 50 }, 1, o), o, 'once selected, by its middle too');
  const r = { type: 'rectangle', a: { x: 0, y: 0 }, b: { x: 100, y: 100 }, width: 4 };
  assert.ok(!hits(r, { x: 50, y: 50 }, 3) && !hits({ ...r, fill: 'none' }, { x: 50, y: 50 }, 3) && hits({ ...r, fill: 'solid' }, { x: 50, y: 50 }, 3));
  const t = turned({ a: { x: 0, y: 0 }, b: { x: 100, y: 40 }, turn: 3 });
  assert.deepEqual(t, { turn: 0, a: { x: 30, y: -30 }, b: { x: 70, y: 70 } });
});

test('handles resize a drawing, and keep the other side where it is', () => {
  const pulled = (o, grip, dx, dy, options) => { const copy = structuredClone(o); pull(copy, snapshot(o), grip, dx, dy, options); return copy; };
  const at = (x, y) => ({ x, y });
  const rectangle = { type: 'rectangle', a: at(10, 10), b: at(110, 60), width: 4 };
  assert.deepEqual(gripsOf(rectangle).map((g) => g.id), ['nw', 'ne', 'sw', 'se']);
  let r = pulled(rectangle, 'se', 50, 25);
  assert.deepEqual([r.a, r.b, r.width], [at(10, 10), at(160, 85), 4], 'the thickness stays');
  r = pulled(rectangle, 'nw', 20, -10);
  assert.deepEqual([r.a, r.b], [at(30, 0), at(110, 60)]);
  r = pulled(rectangle, 'se', -500, -500);
  assert.deepEqual([r.a, r.b], [at(10, 10), at(18, 18)], 'never inside out');
  r = pulled(rectangle, 'se', 100, 0, { even: true });
  assert.deepEqual(r.b, at(210, 110), 'Shift: in proportion');
  const drawnBackwards = { ...rectangle, a: at(110, 60), b: at(10, 10) };
  r = pulled(drawnBackwards, 'se', 10, 10);
  assert.deepEqual([Math.round(r.a.x), Math.round(r.a.y), r.b], [120, 70, at(10, 10)]);

  const arrow = { type: 'arrow', a: at(0, 0), b: at(100, 0), width: 4 };
  assert.deepEqual(gripsOf(arrow).map((g) => g.id), ['a', 'b']);
  r = pulled(arrow, 'a', 5, 7);
  assert.deepEqual([r.a, r.b], [at(5, 7), at(100, 0)]);
  const { b } = pulled(arrow, 'b', 0, 5, { even: true });
  assert.ok(Math.abs(b.y) < 1e-9, 'Shift: straight');

  const stroke = { type: 'pen', points: [at(0, 0), at(50, 0), at(100, 0)], width: 4 };
  assert.deepEqual(pulled(stroke, 'se', 100, 30).points, [at(0, 0), at(100, 0), at(200, 0)], 'a flat stroke stays flat');
  const emoji = { type: 'emoji', a: at(50, 50), size: 40 };
  r = pulled(emoji, 'se', 20, 20);
  assert.deepEqual([r.size, r.a], [60, at(60, 60)]);
  assert.deepEqual(gripsOf({ type: 'step', a: at(0, 0), width: 4 }), []);

  const text = { type: 'text', a: at(100, 20), w: 200, h: 25, size: 20, wrap: 0, text: 'hello', lines: ['hello'] };
  r = pulled(text, 'se', -80, 300);
  assert.deepEqual([r.wrap, r.a], [120, at(100, 20)], 'text only changes its width');
  r = pulled(text, 'nw', 50, 5);
  assert.deepEqual([r.wrap, r.a], [150, at(150, 20)]);
  assert.equal(pulled(text, 'se', -900, 0).wrap, 30, 'room for a letter');
});

test('undo covers the look of a drawing, and text without a box stays without one', () => {
  const s = new Scene();
  const o = s.add({ type: 'text', a: { x: 0, y: 0 }, text: 'a', lines: ['a'], bold: true, size: 20, w: 10, h: 25, wrap: 0, color: '#111111', width: 4 }, 0);
  const before = snapshot(o);
  Object.assign(o, { text: 'b', lines: ['b'], bold: false, wrap: 90, color: '#ffffff' });
  s.change([o], [before]);
  s.undo(0);
  assert.deepEqual([o.text, o.lines, o.bold, o.wrap, o.color], ['a', ['a'], true, 0, '#111111']);
  s.redo(0);
  assert.deepEqual([o.text, o.bold, o.wrap], ['b', false, 90]);
  s.undo(0);
  reshape(o, snapshot(o), 2, 0, 0);
  assert.equal(o.wrap, 0);
});

test('the button to select moves to the top of a saved toolbar, unless the user has put it elsewhere', () => {
  const usual = defaultSettings(false).layout.toolbar.sections.tools;
  assert.deepEqual(usual.slice(0, 3), ['mouse', 'move', 'pen']);
  const old = usual.filter((id) => id !== 'move');
  old.splice(old.indexOf('image') + 1, 0, 'move');
  const after = (tools, version = 3) => sanitizeSettings(migrate({ ...defaultSettings(false), version, layout: { toolbar: { sections: { tools }, hidden: ['laser'] } } }, false), false).layout.toolbar;
  assert.deepEqual(after(old).sections.tools, usual);
  assert.deepEqual(after(old).hidden, ['laser']);
  assert.deepEqual(after(old, 4).sections.tools, old, 'only once');
  const own = [...old.filter((id) => id !== 'move'), 'move'];
  assert.deepEqual(after(own).sections.tools, own);
});

test('a window is chosen by pointing at it, unless the user prefers the list', () => {
  const clean = (screenshot) => sanitizeSettings({ screenshot }, false).screenshot.windowPicker;
  assert.deepEqual([clean({}), clean({ windowPicker: 'x' }), clean({ windowPicker: 'list' })], ['point', 'point', 'list']);
});

test('settings of Save as', () => {
  const clean = (screenshot) => { const { rememberFolder, saveAsFolder } = sanitizeSettings({ screenshot }, false).screenshot; return [rememberFolder, saveAsFolder]; };
  assert.deepEqual(clean({}), [true, null]);
  assert.deepEqual(clean({ rememberFolder: 'x', saveAsFolder: 5 }), [true, null]);
  assert.deepEqual(clean({ rememberFolder: false, saveAsFolder: 'D:\\Slides' }), [false, 'D:\\Slides']);
});

test('settings of text, shapes and transparency', () => {
  const clean = (raw) => { const { text, shapes, toolbar } = sanitizeSettings(raw, false); return { text, shapes, see: toolbar.transparency }; };
  const usual = { text: { font: 'system', size: null, bold: true, italic: false, underline: false, strike: false, align: 'left' }, shapes: { shape: 'heart', fill: 'none' }, see: 0 };
  assert.deepEqual(clean({}), usual);
  assert.deepEqual(clean({ text: { font: 'x', size: 'big', bold: 1, align: 'up' }, shapes: { shape: 'x', fill: 'x' }, toolbar: { transparency: 'x' } }), usual);
  assert.deepEqual(clean({ text: { font: 'georgia', size: 1000, italic: true, align: 'right' }, shapes: { shape: 'diode', fill: 'solid' }, toolbar: { transparency: 1 } }),
    { text: { ...usual.text, font: 'georgia', size: 300, italic: true, align: 'right' }, shapes: { shape: 'diode', fill: 'solid' }, see: 0.8 });
  assert.deepEqual([nextSize(29, 1), nextSize(29, -1), nextSize(128, 1), nextSize(12, -1), nextSize(20, 1)], [32, 28, 128, 12, 24]);
});
