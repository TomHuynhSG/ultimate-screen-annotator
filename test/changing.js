// Changing what is on the page: text boxes, handles, the bar of a selected drawing, and the library of shapes.
import { screen } from 'electron';
import assert from 'node:assert/strict';
import { copies, drag, it, js, key, run, shot, sleep, step, until } from './harness.js';

let overlay, bounds;
const near = (a, b, what, by = 2) => assert.ok(a && b.every((v, i) => Math.abs(v - a[i]) <= by), `${what}: ${a} is not ${b}`);
const rect = (win, selector) => js(win, `(() => { const e = document.querySelector('${selector}'); if (!e || e.hidden) return null;
  const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10); })()`);
const box = (win) => rect(win, '.select-box'), bar = (win) => rect(win, '.style-bar');
const middle = ([x, y, w, h]) => [Math.round(x + w / 2), Math.round(y + h / 2)];
const typed = (win) => js(win, `document.querySelector('#editor').hidden ? null : document.querySelector('#editor').value`);
const editorCss = (win, name) => js(win, `getComputedStyle(document.querySelector('#editor')).${name}`);
/** Press on a button of the bar with the mouse. */
const press = async (win, selector) => { await drag(win, middle(await rect(win, `.style-bar ${selector}`))); };
const grip = async (win, id) => middle(await rect(win, `.select-box [data-grip="${id}"]`));
const by = ([x, y], dx, dy) => [[x, y], [x + Math.round(dx / 2), y + Math.round(dy / 2)], [x + dx, y + dy]];
/** Start a step with an empty whiteboard and this tool. */
async function fresh(tool) {
  it.store.update({ fade: { enabled: false }, last: { size: 1, color: 0 }, shapes: { fill: 'none' } });
  if (it.session.board !== 'white' || !it.session.drawing) it.runAction('whiteboard');
  it.runAction(tool);
  it.runAction('clear');
  await sleep(200);
}
async function type(win, text) {
  for (const c of text) win.webContents.sendInputEvent({ type: 'char', keyCode: c });
  await sleep(150);
}
async function twice(win, [x, y]) {
  for (const clickCount of [1, 2]) for (const t of ['mouseDown', 'mouseUp']) win.webContents.sendInputEvent({ type: t, x, y, button: 'left', clickCount });
  await sleep(200);
}
/** Which rows and columns of a part of the page have something drawn on the canvas: [left, top, right, bottom], or null. */
const inked = (win, [x, y, w, h]) => js(win, `(() => { const c = document.querySelector('#page'), r = c.getBoundingClientRect(), k = c.width / r.width;
  const W = Math.round(${w} * k), H = Math.round(${h} * k), d = c.getContext('2d').getImageData(Math.round((${x} - r.x) * k), Math.round((${y} - r.y) * k), W, H).data;
  let l = W, t = H, e = -1, b = -1; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (d[(j * W + i) * 4 + 3] > 40) { l = Math.min(l, i); e = Math.max(e, i); t = Math.min(t, j); b = Math.max(b, j); }
  return e < 0 ? null : [${x} + l / k, ${y} + t / k, ${x} + e / k, ${y} + b / k]; })()`);

step('setup', async () => { // always, also with ONLY
  it.settingsWindow?.close();
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  ({ bounds } = display);
  overlay = it.overlays.get(display.id);
  await sleep(200);
});

step('live text: a click types on one line, a corner makes it flow, a double-click goes on typing', async () => {
  await fresh('text');
  await drag(overlay, [500, 300]);
  assert.ok(await bar(overlay), 'the bar is there while typing');
  await type(overlay, 'the quick brown fox jumps over the lazy dog');
  const one = await rect(overlay, '#editor'), above = await bar(overlay);
  assert.ok(one[2] > 500 && one[3] < 45, `one line: ${one}`);
  assert.ok(above[1] + above[3] <= one[1] - 8, 'the bar is above it');
  await shot(overlay, 'text-typing');
  await key(overlay, 'Enter');
  assert.equal(await bar(overlay), null);
  const flat = await inked(overlay, [480, 250, 900, 400]);

  await drag(overlay, [600, 300]);
  const before = await box(overlay);
  assert.ok(before && await bar(overlay), 'a click selects it');
  assert.equal(await typed(overlay), null, 'and types nothing');
  await drag(overlay, ...by(await grip(overlay, 'se'), -Math.round(before[2] - 260), 40));
  const after = await box(overlay);
  near([after[0], after[1], after[2]], [before[0], before[1], 260], 'narrower, top left stays');
  assert.ok(after[3] > before[3] * 2.5, `more lines: ${before[3]} -> ${after[3]}`);
  const flowed = await inked(overlay, [480, 250, 900, 400]);
  assert.ok(flowed[2] <= after[0] + 262 && flowed[3] > flat[3] + 60, `flowed: ${flat} -> ${flowed}`);
  await shot(overlay, 'text-narrow');
  await drag(overlay, ...by(await grip(overlay, 'sw'), -100, 0));
  near(await box(overlay), [after[0] - 100, after[1], 360], 'on the left, the right side stays');
  await key(overlay, 'Z', ['control']);
  near(await box(overlay), after, 'undone');

  // Where the letters are must not change between typing and drawing.
  await twice(overlay, [600, 300]);
  assert.equal(await typed(overlay), 'the quick brown fox jumps over the lazy dog');
  assert.equal(await inked(overlay, [480, 250, 900, 400]), null, 'not drawn twice');
  near(await rect(overlay, '#editor'), after, 'the same box');
  const live = (await overlay.webContents.capturePage({ x: 490, y: 270, width: 290, height: 160 })).toBitmap();
  await type(overlay, ' again');
  await key(overlay, 'Enter');
  await twice(overlay, [600, 300]);
  assert.match(await typed(overlay), /lazy dog again$/);
  await key(overlay, 'Escape');
  await key(overlay, 'Z', ['control']);
  await sleep(150);
  const drawn = (await overlay.webContents.capturePage({ x: 490, y: 270, width: 290, height: 160 })).toBitmap();
  const dark = (bits) => Array.from({ length: bits.length / 4 }, (_, i) => bits[i * 4 + 1] < 140);
  const a = dark(live), b = dark(drawn);
  const across = Math.round(290 * await js(overlay, 'devicePixelRatio')), overlap = (dx, dy) => {
    let both = 0, either = 0;
    for (let i = across * 3; i < a.length - across * 3; i++) { const v = a[i], w = b[i + dy * across + dx]; if (v || w) either++; if (v && w) both++; }
    return both / either;
  };
  const shifts = [-2, -1, 0, 1, 2].flatMap((dy) => [-2, -1, 0, 1, 2].map((dx) => ({ dx, dy, share: overlap(dx, dy) }))).sort((p, q) => q.share - p.share);
  console.log(`   letters in the same place, typing and drawn: ${Math.round(overlap(0, 0) * 100)}%; best ${JSON.stringify(shifts[0])}`);
  assert.ok(overlap(0, 0) > 0.7 && !shifts[0].dx && !shifts[0].dy, 'nothing jumps when typing ends');
  // Emptied, it is gone; undo brings it back. A click elsewhere only lets go.
  await twice(overlay, [600, 300]);
  await js(overlay, `(() => { const e = document.querySelector('#editor'); e.value = ''; e.dispatchEvent(new Event('input')); })()`);
  await key(overlay, 'Enter');
  assert.equal(await inked(overlay, [480, 250, 900, 400]), null);
  await key(overlay, 'Z', ['control']);
  assert.ok(await inked(overlay, [480, 250, 900, 400]));
  await drag(overlay, [600, 300]);
  await drag(overlay, [900, 700]);
  assert.ok(!await box(overlay) && await typed(overlay) === null, 'let go');
  await drag(overlay, [600, 300]);
  await key(overlay, 'Delete');
  assert.equal(await inked(overlay, [480, 250, 900, 400]), null, 'deleted');
});

step('live text: dragging draws a box that keeps its width, and the bar changes the look', async () => {
  await fresh('text');
  await drag(overlay, [500, 300], [600, 340], [760, 380]);
  near(await rect(overlay, '#editor'), [500, 300, 260], 'the box');
  await type(overlay, 'words that go on for much longer than this box is wide, averyveryverylongwordwithoutanyspaces');
  const small = await rect(overlay, '#editor');
  near(small, [500, 300, 260], 'still as wide');
  assert.ok(small[3] > 140, `grows down: ${small[3]}`);
  for (const what of ['bold', 'italic', 'underline', 'strike']) await press(overlay, `[data-toggle="${what}"]`);
  assert.equal(await editorCss(overlay, 'fontWeight'), '400');
  assert.equal(await editorCss(overlay, 'fontStyle'), 'italic');
  assert.match(await editorCss(overlay, 'textDecorationLine'), /underline line-through/);
  await key(overlay, 'B', ['control']);
  assert.equal(await editorCss(overlay, 'fontWeight'), '600', 'Ctrl+B');
  await press(overlay, '[data-menu="font"]');
  await shot(overlay, 'text-fonts');
  await press(overlay, '[data-font="georgia"]');
  assert.match(await editorCss(overlay, 'fontFamily'), /Georgia/);
  await press(overlay, '[data-menu="size"]');
  await press(overlay, '[data-size="20"]');
  assert.equal(await editorCss(overlay, 'fontSize'), '20px');
  await press(overlay, '[data-step="1"]');
  assert.equal(await editorCss(overlay, 'fontSize'), '24px');
  await press(overlay, '[data-align="center"]');
  await type(overlay, '!');
  assert.match(await typed(overlay), /spaces!$/, 'the keyboard stays in the text');
  it.runAction('color5'); await sleep(150);
  assert.equal(await editorCss(overlay, 'color'), 'rgb(31, 122, 224)', 'a colour from the toolbar');
  await shot(overlay, 'text-styled');
  const wanted = await rect(overlay, '#editor');
  await key(overlay, 'Enter');
  const got = await inked(overlay, [400, 250, 500, 600]);
  assert.ok(got[0] >= 497 && got[2] <= 763 && got[3] <= wanted[1] + wanted[3] + 2 && got[3] > wanted[1] + wanted[3] - 30, `drawn in the box: ${got}, ${wanted}`);
  await shot(overlay, 'text-styled-drawn');
  const { size, ...look } = it.store.data.text;
  assert.deepEqual([size, look], [24, { font: 'georgia', bold: true, italic: true, underline: true, strike: true, align: 'center' }], 'remembered');
  // On what is selected too, as one step each.
  await drag(overlay, [630, 340]);
  await press(overlay, '[data-step="1"]');
  assert.ok((await box(overlay))[3] > wanted[3], 'bigger');
  await key(overlay, 'Z', ['control']);
  near(await box(overlay), wanted, 'undone');
  await key(overlay, 'Escape');
  assert.ok(it.session.drawing && !await box(overlay), 'Esc lets go first');
  it.runAction('clear');
  it.store.update({ text: { font: 'system', size: null, bold: true, italic: false, underline: false, strike: false, align: 'left' } });
  it.runAction('color1');
  await sleep(150);
});

step('live: any drawing is selected, moved, resized, and gets another thickness, style and colour', async () => {
  await fresh('arrow');
  await drag(overlay, [500, 500], [600, 500], [700, 500]);
  it.runAction('rectangle'); await sleep(100);
  await drag(overlay, [800, 400], [850, 450], [900, 500]);
  it.runAction('pen'); await sleep(100);
  await drag(overlay, [1000, 400], [1050, 480], [1100, 420]);
  await key(overlay, 'D');
  assert.equal(it.store.data.last.tool, 'pen', 'the pen is remembered, not this');
  assert.equal(await js(it.toolbar, `Boolean(document.querySelector('#bar .on[data-action=move]'))`), true);
  await drag(overlay, [600, 500]);
  assert.equal(await js(overlay, `document.querySelectorAll('.style-bar [data-look]').length + ':' + document.querySelectorAll('.style-bar [data-thickness]').length`), '6:5');
  await shot(overlay, 'arrow-selected');
  assert.ok(await js(overlay, `[...document.querySelectorAll('.style-bar [data-look]')].every((b) => { const r = b.getBoundingClientRect(), c = b.firstChild.getBoundingClientRect(); return c.left >= r.left && c.right <= r.right && c.top >= r.top && c.bottom <= r.bottom; })`), 'each style on its own button');
  const area = [450, 300, 320, 400], thin = await inked(overlay, area);
  await press(overlay, '[data-thickness="4"]');
  const thick = await inked(overlay, area);
  assert.ok(thick[3] - thick[1] > (thin[3] - thin[1]) * 1.5, 'thicker');
  await press(overlay, '[data-look="solid"]');
  await drag(overlay, ...by(await grip(overlay, 'b'), 40, -120));
  const bent = await inked(overlay, area);
  assert.ok(bent[1] < 385 && Math.abs(bent[0] - 500) < 5, `one end moved: ${bent}`);
  await drag(overlay, [600, 445], [610, 470], [620, 485]);
  assert.ok(Math.abs((await inked(overlay, area))[1] - bent[1] - 40) <= 2, 'moved');
  await shot(overlay, 'arrow-changed');

  await drag(overlay, [850, 400]);
  const r = await box(overlay);
  await drag(overlay, ...by(await grip(overlay, 'se'), 60, 90));
  near(await box(overlay), [r[0], r[1], r[2] + 60, r[3] + 90], 'resized by a corner');
  await drag(overlay, ...by(await grip(overlay, 'nw'), 30, 20));
  near(await box(overlay), [r[0] + 30, r[1] + 20, r[2] + 30, r[3] + 70], 'and by the opposite one');
  it.runAction('color4'); await sleep(150);
  const px = [...(await overlay.webContents.capturePage({ x: 890, y: 420, width: 1, height: 1 })).toBitmap().subarray(0, 3)];
  near(px, [0x4a, 0xa8, 0x1f], 'green', 12);
  // What suits a rectangle: fill, dashes, colours, a duplicate.
  const at = async (x, y) => [...(await overlay.webContents.capturePage({ x, y, width: 1, height: 1 })).toBitmap().subarray(0, 3)].reverse();
  const inside = [880, 500];
  near(await at(...inside), [255, 255, 255], 'empty');
  await press(overlay, '[data-fill="tint"]');
  near(await at(...inside), [199, 233, 210], 'lightly filled', 6);
  await press(overlay, '[data-fill="solid"]');
  near(await at(...inside), [31, 168, 74], 'filled', 6);
  await key(overlay, 'Z', ['control']); await key(overlay, 'Z', ['control']);
  near(await at(...inside), [255, 255, 255], 'undone');
  await press(overlay, '[data-menu="color"]');
  await shot(overlay, 'rectangle-colours');
  await press(overlay, '.colors button:nth-child(5)');
  near(await at(890, 420), [31, 122, 224], 'blue', 12);
  await press(overlay, '[data-dash]');
  const row = (await overlay.webContents.capturePage({ x: 860, y: 420, width: 80, height: 1 })).toBitmap();
  const clear = Array.from({ length: row.length / 4 }, (_, i) => row[i * 4 + 2] > 200).filter(Boolean).length / (row.length / 4);
  assert.ok(clear > 0.15 && clear < 0.7, `dashed: ${clear}`);
  await press(overlay, '[data-dash]');
  const single = await box(overlay);
  await press(overlay, '[data-duplicate]');
  near(await box(overlay), [single[0] + 18, single[1] + 18, single[2], single[3]], 'a duplicate, selected');
  await shot(overlay, 'rectangle-duplicate');
  await press(overlay, '[data-remove]');
  assert.equal(await box(overlay), null);
  await drag(overlay, [900, 420]);
  near(await box(overlay), single, 'the first is still there');
  it.runAction('thicker'); await sleep(150);
  assert.ok((await box(overlay))[2] > r[2] + 31, 'the shortcut for thicker works on it');

  await drag(overlay, [1050, 478]);
  const p = await box(overlay);
  await drag(overlay, ...by(await grip(overlay, 'ne'), 50, -50));
  near(await box(overlay), [p[0], p[1] - 50, p[2] + 50, p[3] + 50], 'a pen stroke', 3);
  await key(overlay, 'Delete');
  assert.equal(await inked(overlay, [980, 300, 300, 300]), null);
  await key(overlay, 'Escape');
  assert.equal(it.session.drawing, false, 'nothing selected: Esc stops drawing');
  it.runAction('whiteboard'); await sleep(200);
  it.runAction('clear'); await sleep(150);
});

step('live: the select button of the toolbar, next to the mouse, takes hold of a drawing', async () => {
  await fresh('rectangle');
  await drag(overlay, [900, 420], [1000, 480], [1100, 560]);
  const ids = await js(it.toolbar, `[...document.querySelectorAll('#bar [data-action]')].map((b) => b.dataset.action).filter((id) => ['mouse', 'move', 'pen'].includes(id))`);
  assert.deepEqual(ids, ['mouse', 'move', 'pen']);
  await drag(it.toolbar, middle(await rect(it.toolbar, '#bar [data-action="move"]')));
  assert.equal(it.session.placing, 'move');
  await shot(it.toolbar, 'toolbar-select');
  it.toolbar.webContents.sendInputEvent({ type: 'mouseLeave', x: -5, y: -5 }); // it would stay solid under the mouse
  assert.equal(await box(overlay), null);
  await drag(overlay, [900, 480]);
  const was = await box(overlay);
  assert.ok(was && await bar(overlay), 'handles and a bar');
  await drag(overlay, [1000, 480], [1040, 500], [1080, 520]);
  near(await box(overlay), [was[0] + 80, was[1] + 40, was[2], was[3]], 'dragged by its middle');
  await drag(overlay, ...by(await grip(overlay, 'se'), 60, 30));
  near(await box(overlay), [was[0] + 80, was[1] + 40, was[2] + 60, was[3] + 30], 'resized');
  await key(overlay, 'Escape');
  await drag(overlay, [400, 200]);
  assert.equal(await box(overlay), null);
});

step('live shapes: searched, dropped on the screen, resized, turned, filled, drawn', async () => {
  await fresh('pen');
  it.runAction('color1');
  await key(overlay, 'J');
  const list = await until(() => it.shapeList.isOpen && it.shapeList.window.isVisible() && it.shapeList.window, 'the list');
  await until(() => js(list, `document.querySelectorAll('[data-shape]').length > 650`), 'the shapes');
  // The row of groups: one button for each, which goes there.
  const tabs = () => js(list, `(() => { const box = document.querySelector('#shape-list'), top = box.getBoundingClientRect().top, on = [...document.querySelectorAll('nav .on')];
    return { count: document.querySelectorAll('nav button').length, on: on.map((b) => b.title).join(), first: [...box.querySelectorAll('h2')].find((h) => h.getBoundingClientRect().bottom > top)?.textContent }; })()`);
  assert.deepEqual(await tabs(), { count: 21, on: 'Popular', first: 'Popular' });
  for (const name of ['Business and charts', 'Floor plans', 'Popular']) {
    const [tx, ty] = middle(await rect(list, `nav [title="${name}"]`));
    await drag(list, [tx, ty]); await sleep(100);
    assert.equal((await tabs()).on, name);
    if (name !== 'Floor plans') assert.equal((await tabs()).first, name);
    await shot(list, `shapes-${name.toLowerCase().replaceAll(' ', '-')}`);
  }
  assert.ok(list.isContentProtected(), 'left out of screen shares');
  await sleep(200);
  await shot(list, 'shapes-list');
  for (const c of 'database') await key(list, c);
  assert.equal(await js(list, `document.querySelector('[data-shape]').dataset.shape`), 'database');
  await shot(list, 'shapes-search');
  await key(list, 'Escape');
  assert.ok(it.shapeList.isOpen, 'first the search');

  // Dragged out of its window, onto the page.
  const [x, y] = middle(await rect(list, '[data-shape="heart"]')), at = list.getBounds();
  const target = [900, 500];
  const send = (type, px, py, more) => list.webContents.sendInputEvent({ type, x: px - at.x, y: py - at.y, globalX: px, globalY: py, button: 'left', ...more });
  send('mouseMove', at.x + x, at.y + y); send('mouseDown', at.x + x, at.y + y, { clickCount: 1 });
  for (const k of [0.1, 0.5, 1]) {
    send('mouseMove', Math.round(at.x + x + (bounds.x + target[0] - at.x - x) * k), Math.round(at.y + y + (bounds.y + target[1] - at.y - y) * k), { modifiers: ['leftButtonDown'] });
    await sleep(80);
  }
  await shot(overlay, 'shapes-dragging');
  assert.equal(await inked(overlay, [800, 400, 200, 200]), null, 'not there yet');
  send('mouseUp', bounds.x + target[0], bounds.y + target[1], { clickCount: 1 });
  await until(() => !it.shapeList.isOpen, 'the list to close');
  await sleep(200);
  assert.equal(it.store.data.shapes.shape, 'heart');
  const heart = await box(overlay);
  near(middle(heart), target, 'where it was dropped');
  await shot(overlay, 'shapes-dropped');
  await drag(overlay, ...by(await grip(overlay, 'se'), 90, 60));
  near(await box(overlay), [heart[0], heart[1], heart[2] + 90, heart[3] + 60], 'resized at once');
  await press(overlay, '[data-turn]');
  const turned = await box(overlay);
  near([turned[2], turned[3]], [heart[3] + 60, heart[2] + 90], 'turned');
  const pixel = async ([px, py]) => [...(await overlay.webContents.capturePage({ x: px, y: py, width: 1, height: 1 })).toBitmap().subarray(0, 3)].reverse();
  near(await pixel(middle(turned)), [255, 255, 255], 'empty');
  await press(overlay, '[data-fill="solid"]');
  near(await pixel(middle(turned)), [229, 50, 45], 'filled', 12);
  await press(overlay, '[data-fill="tint"]');
  near(await pixel(middle(turned)), [249, 204, 203], 'lightly', 12);
  await shot(overlay, 'shapes-turned');

  // Drawn at any size, and by a click.
  await drag(overlay, [500, 300], [560, 350], [620, 420]);
  near(await box(overlay), [500 - 2.5, 300 - 2.5, 125, 125], 'dragged out');
  await drag(overlay, [1200, 300]);
  near(middle(await box(overlay)), [1200, 300], 'by a click');
  await key(overlay, 'Z', ['control']);
  assert.equal(await box(overlay), null);
  it.runAction('eraser'); await sleep(100);
  await drag(overlay, [560, 360]);
  assert.equal(await inked(overlay, [480, 280, 200, 200]), null, 'the eraser takes a filled one anywhere');

  it.runAction('clear'); it.store.update({ shapes: { fill: 'none' } });
  it.runAction('exitDraw');
  assert.equal(it.shapeList.window, null, 'gone when drawing stops');
});

step('settings: the floating bars can be see-through, and turn solid under the mouse', async () => {
  it.runAction('openSettings');
  const w = await until(() => it.settingsWindow?.isVisible() && it.settingsWindow, 'settings');
  await sleep(400);
  await js(w, `(() => { document.querySelector('[data-tab=toolbar]').click(); const f = document.querySelector('[data-setting="toolbar.transparency"]'); f.value = 0.6; f.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await until(() => it.store.data.toolbar.transparency === 0.6, 'the setting');
  await sleep(300);
  assert.equal(await js(w, `document.querySelector('[data-setting="toolbar.transparency"]').nextElementSibling.textContent`), '60%');
  await shot(w, 'settings-transparency');
  w.close();
  await fresh('text');
  const opacity = (win, what) => js(win, `Number(getComputedStyle(document.querySelector('${what}')).opacity)`);
  await drag(overlay, [500, 300]);
  await type(overlay, 'note'); await sleep(200);
  assert.ok(Math.abs(await opacity(it.toolbar, '#frame') - 0.4) < 0.01, 'the toolbar');
  assert.ok(Math.abs(await opacity(overlay, '.style-bar') - 0.4) < 0.01, 'the bar of the text');
  await shot(it.toolbar, 'toolbar-transparent');
  await shot(overlay, 'bar-transparent');
  const [x, y] = middle(await bar(overlay));
  overlay.webContents.sendInputEvent({ type: 'mouseMove', x, y }); await sleep(400);
  assert.equal(await opacity(overlay, '.style-bar'), 1, 'solid under the mouse');
  it.store.update({ toolbar: { transparency: 0 } });
  await key(overlay, 'Escape');
});

step('auto-fade waits for what is selected, not for what was just placed', async () => {
  await fresh('pen');
  it.store.update({ fade: { enabled: true, delay: 0.8, duration: 0.2, onBoard: true } });
  it.runAction('shape'); await sleep(300);
  it.shapeList.close();
  await sleep(100);
  await drag(overlay, [700, 300], [760, 360], [800, 400]);
  assert.ok(await box(overlay));
  await until(async () => !await box(overlay) && !await inked(overlay, [680, 280, 200, 200]), 'the shape to fade');
  it.runAction('line'); await sleep(100);
  await drag(overlay, [700, 300], [800, 300]);
  it.runAction('move'); await sleep(100);
  await drag(overlay, [750, 300]);
  await sleep(1500);
  assert.ok(await inked(overlay, [680, 280, 200, 60]), 'still there');
  await drag(overlay, [900, 600]);
  await until(async () => !await inked(overlay, [680, 280, 200, 60]), 'it to fade once let go');
  it.store.update({ fade: { enabled: false, delay: 5, duration: 1, onBoard: false } });
  it.runAction('exitDraw');
});

step('editor: text boxes, handles, thickness and shapes', async () => {
  it.runAction('whiteboard'); await sleep(300);
  it.runAction('shotScreen');
  const win = await until(() => it.screenshots.windows()[0], 'the editor');
  await until(() => win.isVisible() && js(win, `document.querySelector('#status').textContent !== ''`), 'the picture');
  await sleep(300);
  let count = copies.length;
  const next = async (what) => { count++; await until(() => copies.length === count, what); await sleep(60); };
  const [sx, sy, sw, sh] = await rect(win, '#live'), at = (fx, fy) => [Math.round(sx + sw * fx), Math.round(sy + sh * fy)];
  await key(win, 'T');
  await drag(win, at(0.3, 0.3), at(0.4, 0.4), at(0.5, 0.45)); // a box
  await type(win, 'a remark that needs several lines in a box like this one');
  assert.ok(await bar(win), 'the bar');
  const wide = await rect(win, '#editor');
  near([wide[2]], [Math.round(sw * 0.2)], 'as wide as drawn');
  await drag(win, middle(await rect(win, '#tools [data-action=color4]'))); // while typing
  assert.equal(await editorCss(win, 'color'), 'rgb(31, 168, 74)');
  await type(win, '!');
  assert.match(await typed(win), /one!$/, 'still typing');
  await shot(win, 'editor-text-box');
  await key(win, 'Enter'); await next('the text');
  const words = middle(wide);
  // With the move tool: handles, the bar, and typing on.
  await key(win, 'D');
  await drag(win, [words[0], Math.round(wide[1] + 14)]);
  const frame = await rect(win, '#frame');
  near(frame, wide, 'selected');
  await drag(win, ...by(await grip(win, 'ne'), 120, 0)); await next('a copy after resizing');
  near([(await rect(win, '#frame'))[2]], [wide[2] + 120], 'the frame follows');
  await press(win, '[data-toggle="underline"]'); await next('a copy after underlining');
  await shot(win, 'editor-text-selected');
  await twice(win, [words[0], Math.round(wide[1] + 14)]);
  assert.match(await typed(win), /one!$/);
  assert.equal(await rect(win, '#frame'), null, 'no frame while typing');
  await type(win, '?'); await key(win, 'Enter'); await next('a copy with more text');
  assert.ok(await rect(win, '#frame'), 'selected again');
  await key(win, 'Escape'); assert.equal(await rect(win, '#frame'), null);

  // The bar at the top sets the thickness of the next one; the one above a drawing changes that.
  await key(win, 'R');
  await js(win, `document.querySelector('#look-bar [data-thickness="3"]').click()`);
  await until(() => it.store.data.last.size === 3, 'the thickness');
  await drag(win, at(0.6, 0.6), at(0.65, 0.65), at(0.7, 0.7)); await next('a rectangle');
  await key(win, 'D');
  await drag(win, at(0.65, 0.6));
  const r = await rect(win, '#frame');
  await drag(win, ...by(await grip(win, 'se'), 40, 50)); await next('a copy after resizing');
  near(await rect(win, '#frame'), [r[0], r[1], r[2] + 40, r[3] + 50], 'resized');
  await press(win, '[data-thickness="0"]'); await next('a copy of a thinner one');
  assert.ok((await rect(win, '#frame'))[2] < r[2] + 40);
  await shot(win, 'editor-rectangle');
  await key(win, 'Z', ['control']); await next('undo');
  near(await rect(win, '#frame'), [r[0], r[1], r[2] + 40, r[3] + 50], 'undone');
  await press(win, '[data-duplicate]'); await next('a copy with a duplicate');
  near(await rect(win, '#frame'), [r[0] + 18, r[1] + 18, r[2] + 40, r[3] + 50], 'the duplicate is selected');
  await press(win, '[data-remove]'); await next('a copy without it');
  assert.equal(await rect(win, '#frame'), null);

  await key(win, 'J');
  assert.ok(await rect(win, '#shape'), 'the library');
  await sleep(200);
  await shot(win, 'editor-shapes');
  for (const c of 'resistor') await key(win, c);
  const from = middle(await rect(win, '[data-shape="resistor"]')), to = at(0.75, 0.35);
  await drag(win, from, [from[0] + 30, from[1] + 5], at(0.6, 0.35), to); await next('a resistor');
  assert.equal(await rect(win, '#shape'), null, 'the list has closed');
  near(middle(await box(win)), to, 'where it was dropped', 3);
  await press(win, '[data-turn]'); await next('a copy after turning');
  await shot(win, 'editor-shape-dropped');
  await key(win, 'C', ['control']);
  await until(() => js(win, `/Copied this drawing/.test(document.querySelector('#status').textContent)`), 'the message');
  await key(win, 'Delete'); await next('a copy without it');
  win.destroy();
  it.runAction('exitDraw');
});

run();
