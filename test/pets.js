// Pets: from the box onto the screen, played with, and shown in the presentation window.
import { BrowserWindow, app, screen } from 'electron';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { PETS } from '../src/shared/pets.js';
import { it, js, profile, run, shot, sleep, step, until } from './harness.js';

let mouse = { x: 0, y: 0 };
const bounds = () => screen.getPrimaryDisplay().bounds;

/** The mouse, for everything that reads it, moved in steps like a hand would. */
async function moveTo(x, y, steps = 12) {
  const from = mouse;
  for (let i = 1; i <= steps; i++) {
    mouse = { x: Math.round(from.x + ((x - from.x) * i) / steps), y: Math.round(from.y + ((y - from.y) * i) / steps) };
    await sleep(16);
  }
}
const send = (win, type, x, y, extra = {}) => win.webContents.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1, ...extra });
const middleOf = (win, selector) => js(win, `(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);

/** Drag something out of the small window to a place on the screen. */
async function dragOut(selector, x, y) {
  const { bar } = it.pets, [bx, by] = await middleOf(bar, selector), at = bar.getBounds();
  mouse = { x: Math.round(at.x + bx), y: Math.round(at.y + by) };
  send(bar, 'mouseMove', bx, by);
  send(bar, 'mouseDown', bx, by);
  send(bar, 'mouseMove', bx + 10, by + 4, { modifiers: ['leftButtonDown'] });
  await moveTo(x, y);
  await sleep(120);
  send(bar, 'mouseUp', bx + 10, by + 4);
  await sleep(60);
}

/** Who is where, as last painted. */
async function look() {
  return js(it.pets.stage, `import('./stage.js').then((m) => m.world.pets.map((p) => ({ id: p.id, x: p.x, y: p.y, mode: p.mode, task: p.task, food: p.needs.food, box: p.box })))`);
}
const pet = async (id) => (await look()).find((p) => p.id === id);
const items = () => js(it.pets.stage, `import('./stage.js').then((m) => m.world.items.map((i) => i.type))`);
const lands = (id) => until(async () => { const p = await pet(id); return p?.mode === 'ground' && !['landed', ''].includes(p.task) && p; }, `${id} to land`, 9000);

step('setup', async () => { // always, also with ONLY
  it.settingsWindow?.close();
  mouse = { x: bounds().x + 500, y: bounds().y + 100 };
  it.pets.cursor = () => mouse;
  it.store.update({ pets: { surprises: false } }); // has a step of its own
});

step('the box opens from the toolbar', async () => {
  await js(it.toolbar, `document.querySelector('[data-action=pets]').click()`);
  await until(() => it.pets.bar?.isVisible(), 'the pet box');
  assert.equal(it.pets.stage, null, 'nothing over the screen until there is a pet');
});

step('a pet dragged onto the screen falls to the bottom', async () => {
  await dragOut('[data-take="pet:cat"]', bounds().x + 600, bounds().y + 250);
  const falling = await pet('cat');
  assert.equal(falling.mode, 'air');
  assert.ok(Math.abs(falling.x - 600) < 30, `${falling.x}`);
  assert.ok(it.pets.bar.isVisible(), 'the box stays open for the next one');
  const p = await lands('cat');
  assert.equal(p.y, bounds().height, 'on the edge of the screen');
  await dragOut('[data-take="pet:dog"]', bounds().x + 800, bounds().y + 350);
  await lands('dog');
  await shot(it.pets.stage, 'pets-two');
  await shot(it.pets.bar, 'pets-box-out');
  assert.equal(it.pets.state.out, 2);
});

step('a treat is eaten', async () => {
  const before = await pet('cat');
  await dragOut('[data-take=fish]', bounds().x + Math.round(before.x), bounds().y + 500);
  assert.deepEqual(await items(), ['fish']);
  await until(async () => (await look()).some((p) => p.task === 'eat'), 'someone to eat it', 12000);
  await shot(it.pets.stage, 'pets-eating');
  await until(async () => !(await items()).length, 'it to be gone');
});

step('near a pet: its care bar, with treats and a trick', async () => {
  await js(it.toolbar, `document.querySelector('[data-action=pets]').click()`);
  await until(() => !it.pets.bar.isVisible(), 'the box to close');
  await until(async () => {
    const [p, other] = [await pet('cat'), await pet('dog')];
    const crowd = other && Math.abs(other.x - p.x) < 110; // it would be the dog's as well
    if (crowd) await js(it.pets.stage, `import('./stage.js').then(({ world: w }) => { const dog = w.pet('dog'); dog.stop(); dog.x = ${p.x > bounds().width / 2 ? 200 : bounds().width - 200}; })`);
    mouse = crowd ? { x: bounds().x + 300, y: bounds().y + 60 } : { x: Math.round(bounds().x + p.x), y: Math.round(bounds().y + p.y - 20) };
    await sleep(80);
    return !crowd && it.pets.bar.isVisible() && js(it.pets.bar, `document.querySelector('.name')?.textContent === 'Mochi'`);
  }, 'the care bar', 30000);
  await sleep(300);
  await until(async () => (await pet('cat')).task === 'attend', 'it to stay for you').catch(async (e) => { throw new Error(`${e.message}; the mouse is at ${mouse.x}, and ${JSON.stringify(await look())}`); });
  assert.match(await js(it.pets.bar, `document.querySelector('.head').textContent`), /^Mochi · /);
  await shot(it.pets.bar, 'pets-care');
  const at = it.pets.bar.getBounds(), p = await pet('cat');
  assert.ok(at.y + at.height <= bounds().y + p.box.y, 'above the pet');
  // Going there with the mouse keeps it open.
  await moveTo(at.x + 40, at.y + 40);
  await sleep(700);
  assert.ok(it.pets.bar.isVisible());
  await js(it.pets.bar, `document.querySelector('[data-order=trick]').click()`);
  await until(async () => (await pet('cat')).task === 'trick', 'a trick');
  await until(async () => (await pet('cat')).task !== 'trick', 'it to finish');
  const [x, y] = await middleOf(it.pets.bar, '[data-take=cookie]');
  for (const type of ['mouseDown', 'mouseUp']) send(it.pets.bar, type, x, y);
  await until(async () => (await pet('cat')).task === 'eat', 'the cookie to be eaten');
  await moveTo(bounds().x + 300, bounds().y + 60);
  await until(() => !it.pets.bar.isVisible(), 'the care bar to go');
});

step('picked up, carried and thrown', async () => {
  const stage = it.pets.stage;
  await until(async () => {
    const p = await pet('dog');
    if (p.mode !== 'ground') return false;
    const x = Math.round(p.x), y = Math.round(p.y - 20);
    mouse = { x: bounds().x + x, y: bounds().y + y };
    await sleep(60);
    send(stage, 'mouseDown', x, y);
    await sleep(40);
    await moveTo(mouse.x + 10, mouse.y - 60, 4);
    if ((await pet('dog')).mode === 'held') return true;
    send(stage, 'mouseUp', x, y);
    return false;
  }, 'the dog to be held', 10000);
  await moveTo(bounds().x + 700, bounds().y + 300);
  await sleep(200);
  await shot(stage, 'pets-held');
  assert.ok(Math.abs((await pet('dog')).x - 700) < 3);
  await moveTo(bounds().x + 1000, bounds().y + 200, 5);
  send(stage, 'mouseUp', 1000, 200);
  await sleep(150);
  const thrown = await pet('dog');
  assert.equal(thrown.mode, 'air');
  assert.ok(thrown.x > 1020, `flies on: ${thrown.x}`);
  await lands('dog');
});

step('hidden for screenshots and behind them, and quiet while drawing', async () => {
  assert.ok(it.pets.hideForShot(true));
  assert.ok(!it.pets.stage.isVisible());
  it.pets.hideForShot(false);
  assert.ok(it.pets.stage.isVisible());
  it.runAction('pen');
  await until(() => js(it.pets.stage, `import('./stage.js').then((m) => m.world.passive)`), 'the pets to leave the mouse alone');
  it.runAction('exitDraw');
});

step('settings: size, names, and keeping them to yourself', async () => {
  it.runAction('openSettings');
  const w = await until(() => it.settingsWindow?.isVisible() && it.settingsWindow, 'settings');
  await sleep(400);
  await js(w, `document.querySelector('[data-tab=pets]').click()`);
  await sleep(300);
  await shot(w, 'settings-pets');
  const before = (await pet('cat')).box.width;
  const set = (selector, value, event) => js(w, `(() => { const f = document.querySelector(${JSON.stringify(selector)}); f.value = ${JSON.stringify(value)}; f.dispatchEvent(new Event('${event}')); })()`);
  await set('[data-setting="pets.size"]', '2', 'input');
  await until(async () => Math.abs((await pet('cat')).box.width - before * 2) < 3, 'bigger pets');
  await set('[data-setting="pets.mood"]', 'lively', 'input');
  await set('[aria-label="Name of the cat"]', 'Sir Purr', 'change');
  await until(() => it.store.data.pets.names.cat === 'Sir Purr' && it.store.data.pets.mood === 'lively', 'the settings to be kept');
  await until(() => js(it.pets.stage, `import('./stage.js').then((m) => m.world.names.cat === 'Sir Purr' && m.world.mood === 'lively')`), 'the pets to know');
  await js(w, `document.querySelector('[data-setting="pets.shared"]').click()`);
  await until(() => it.pets.stage.isContentProtected(), 'them to be left out of screen shares');
  await js(w, `document.querySelector('main').scrollTop = 9999`);
  await sleep(200);
  await shot(w, 'settings-pets-2');
  await js(w, `document.querySelector('[data-setting="pets.shared"]').click()`);
  await until(() => !it.pets.stage.isContentProtected(), 'them to be shared again');
  await set('[data-setting="pets.size"]', '1', 'input');
  w.close();
});

step('treats and toys can be cleared on their own', async () => {
  await moveTo(bounds().x + 300, bounds().y + 60);
  if (!it.pets.bar?.isVisible()) it.runAction('pets');
  await until(() => it.pets.bar?.isVisible() && js(it.pets.bar, `Boolean(document.querySelector('.tidy'))`), 'the pet box');
  const off = (name) => js(it.pets.bar, `document.querySelector('.${name}').disabled`);
  await until(() => off('tidy'), 'nothing to clear yet', 9000);
  const { out } = it.pets.state;
  for (const id of ['radio', 'duck', 'candy']) await js(it.pets.bar, `window.annotator.pets.order({ order: 'send', what: '${id}' })`);
  await until(async () => (await items()).length === 3 && !await off('tidy'), 'three things and a button for them');
  await shot(it.pets.bar, 'pets-box-clear');
  await js(it.pets.bar, `document.querySelector('.tidy').click()`);
  await until(async () => !(await items()).length && await off('tidy'), 'them to be gone');
  assert.ok(out > 0 && it.pets.state.out === out && !await off('clear'), 'the pets are still there');
  it.runAction('pets');
});

step('a drag that is interrupted does not leave the clear buttons dead', async () => {
  await moveTo(bounds().x + 300, bounds().y + 60);
  it.runAction('pets');
  await until(() => it.pets.bar?.isVisible(), 'the pet box');
  const { bar } = it.pets, off = () => js(bar, `document.querySelector('.tidy').disabled`);
  const click = async (selector) => { const [x, y] = await middleOf(bar, selector); for (const type of ['mouseMove', 'mouseDown', 'mouseUp']) send(bar, type, x, y); await sleep(100); };
  const hand = () => js(it.pets.stage, `import('./stage.js').then((m) => Boolean(m.world.carry))`);
  await sleep(200);
  if (!it.pets.state.out) await click('[data-take="pet:cat"]'); // when run by itself
  await until(async () => it.pets.state.out && await off(), 'a pet, and no toys yet', 9000);
  const { out } = it.pets.state;
  for (const next of ['[data-take=duck]', '[data-take=radio]']) {
    const [x, y] = await middleOf(bar, '[data-take=ball]');
    send(bar, 'mouseMove', x, y);
    send(bar, 'mouseDown', x, y);
    send(bar, 'mouseMove', x + 10, y + 4, { modifiers: ['leftButtonDown'] });
    await until(hand, 'the ball in the hand'); // and the mouse never comes up
    await click(next);
    await until(async () => !await hand() && !await off(), 'the ball to be let go, and a button for the toys');
    await click('.tidy');
    await until(async () => !(await items()).length && await off(), 'the toys to be gone');
  }
  // Even if the box itself never says that the drag is over.
  await js(bar, `annotator.pets.take('ball')`);
  await until(hand, 'the ball in the hand');
  await js(bar, `annotator.pets.order({ order: 'send', what: 'duck' })`);
  await until(async () => !await hand() && !await off(), 'a button for the toys');
  await click('.tidy');
  await until(async () => !(await items()).length && await off(), 'the toys to be gone');
  assert.equal(it.pets.state.out, out, 'the pets are still there');
  it.runAction('pets');
});

step('cost of two pets', async () => {
  app.getAppMetrics();
  await sleep(4000);
  console.log('   CPU %:', app.getAppMetrics().filter((m) => m.cpu.percentCPUUsage > 0.3).map((m) => `${m.type} ${m.cpu.percentCPUUsage.toFixed(1)}`).join(', '));
});

step('five of them: toys, and playing together', async () => {
  await moveTo(bounds().x + 300, bounds().y + 60);
  it.runAction('pets');
  await until(() => it.pets.bar?.isVisible(), 'the pet box');
  await sleep(200);
  const { bar } = it.pets;
  const click = async (selector) => { const [x, y] = await middleOf(bar, selector); for (const type of ['mouseDown', 'mouseUp']) send(bar, type, x, y); };
  assert.equal(await js(bar, `document.querySelector('[data-what=band]').disabled`), it.pets.state.out < 3, 'a band takes three');
  const wanted = ['cat', 'dog', 'bunny', 'fox', 'dragon'], here = (await look().catch(() => [])).map((p) => p.id);
  for (const id of wanted.filter((x) => !here.includes(x))) await click(`[data-take="pet:${id}"]`);
  await until(async () => { const all = await look(); return all.length === 5 && all.every((p) => p.mode === 'ground' && p.task && p.task !== 'landed'); }, 'five pets', 15000);
  await sleep(200);
  await shot(bar, 'pets-box');
  // On a low screen all of it still fits.
  const draw = async (high) => { await js(bar, `Object.defineProperty(screen, 'availHeight', { value: ${high}, configurable: true })`); bar.webContents.send('pets:bar', { mode: 'box', names: Object.fromEntries(PETS.map((p) => [p.id, p.name])), out: wanted }); };
  const { height } = bar.getBounds();
  await draw(600);
  await until(() => bar.getBounds().height <= 601, 'a smaller box');
  const [, low] = await middleOf(bar, '.clear');
  assert.ok(low < 600, `the last button is at ${low}`);
  await shot(bar, 'pets-box-low');
  await draw(2000);
  await until(() => bar.getBounds().height === height, 'the box as it was');
  // A rocket, dragged onto the screen and clicked.
  await dragOut('[data-take=firework]', bounds().x + 900, bounds().y + bounds().height - 60);
  await until(async () => (await look()).every((p) => p.task === 'toy-firework'), 'everyone to watch', 6000);
  const bursts = () => js(it.pets.stage, `import('./stage.js').then((m) => m.world.bursts)`);
  await until(async () => await bursts() > 0, 'the firework');
  await sleep(250);
  await shot(it.pets.stage, 'pets-firework');
  await until(async () => !(await items()).length, 'it to be over');
  // A balloon, popped with a click.
  await dragOut('[data-take=balloon]', bounds().x + 1000, bounds().y + 300);
  await until(() => js(it.pets.stage, `import('./stage.js').then((m) => m.world.wantsMouse)`), 'the balloon to be clickable');
  for (const type of ['mouseDown', 'mouseUp']) send(it.pets.stage, type, 1000, 300);
  await until(async () => !(await items()).length, 'it to pop');
  await until(async () => (await look()).some((p) => p.task === 'shock'), 'them to jump');
  for (const game of ['band', 'tower']) {
    await js(bar, `document.querySelector('[data-what=${game}]').click()`);
    await until(async () => (await look()).filter((p) => p.task === game).length === 5, `the ${game}`, game === 'band' ? 9000 : 2500); // the second one ends the first
    await sleep(game === 'band' ? 7000 : 9500);
    await shot(it.pets.stage, `pets-${game}`);
  }
  app.getAppMetrics();
  await sleep(4000);
  console.log('   CPU % with five:', app.getAppMetrics().filter((m) => m.cpu.percentCPUUsage > 0.3).map((m) => `${m.type} ${m.cpu.percentCPUUsage.toFixed(1)}`).join(', '));
  it.runAction('clearPets');
  await until(() => !it.pets.stage, 'an empty screen');
  it.runAction('pets');
});

step('the special ones, in the sun and in the rain', async () => {
  await moveTo(bounds().x + 300, bounds().y + 60);
  if (!it.pets.bar?.isVisible()) it.runAction('pets');
  await until(() => it.pets.bar?.isVisible(), 'the pet box');
  await sleep(200);
  const wanted = ['slime', 'ghost', 'robot', 'ninja'];
  for (const id of wanted) await js(it.pets.bar, `document.querySelector('[data-take="pet:${id}"]') && 1`).then(() => dragOut(`[data-take="pet:${id}"]`, bounds().x + 450 + wanted.indexOf(id) * 130, bounds().y + bounds().height - 250));
  for (const id of wanted) await lands(id);
  const box = it.pets.bar.getBounds(), beside = box.x + box.width + 70; // the open box would be over the sun
  await dragOut('[data-take=sun]', beside, bounds().y + bounds().height - 420);
  await dragOut('[data-take=raincloud]', beside + 340, bounds().y + bounds().height - 420);
  await until(async () => (await look()).some((p) => p.task === 'toy-sun' || p.task === 'toy-raincloud'), 'them to go there');
  await sleep(4500);
  await shot(it.pets.stage, 'pets-weather');
  const sun = await js(it.pets.stage, `import('./stage.js').then((m) => { const s = m.world.items.find((i) => i.type === 'sun'); return { x: s.x, y: s.y }; })`);
  await moveTo(bounds().x + sun.x, bounds().y + sun.y);
  await until(() => js(it.pets.stage, `import('./stage.js').then((m) => m.world.wantsMouse)`), 'the sun to be clickable');
  for (const type of ['mouseDown', 'mouseUp']) send(it.pets.stage, type, sun.x, sun.y);
  await until(() => js(it.pets.stage, `import('./stage.js').then((m) => m.world.items.some((i) => i.night))`), 'the moon');
  it.runAction('clearPets');
  await until(() => !it.pets.stage, 'an empty screen');
  if (it.pets.bar?.isVisible()) it.runAction('pets');
});

step('the four from Australia', async () => {
  await moveTo(bounds().x + 300, bounds().y + 60);
  if (!it.pets.bar?.isVisible()) it.runAction('pets');
  await until(() => it.pets.bar?.isVisible(), 'the pet box');
  await sleep(200);
  const wanted = ['kangaroo', 'koala', 'spider', 'book'];
  for (const id of wanted) await dragOut(`[data-take="pet:${id}"]`, bounds().x + 700 + wanted.indexOf(id) * 110, bounds().y + bounds().height - 250);
  for (const id of wanted) await lands(id);
  await js(it.pets.stage, `Promise.all([import('./stage.js'), import('./mind.js')]).then(([{ world: w }, m]) => {
    for (const p of w.pets) { p.stop(); p.met = true; }
    for (const [id, what] of [['koala', 'gumtree'], ['spider', 'web'], ['kangaroo', 'bound'], ['book', 'tea']]) m.begin(w.pet(id), w, what, m.PASTIMES[what]);
  })`);
  await until(() => js(it.pets.stage, `import('./stage.js').then((m) => ['gumtree3', 'silk'].every((n) => m.world.scenery.some((s) => s.name === n)))`), 'a tree and a thread');
  await sleep(2500);
  await shot(it.pets.stage, 'pets-australia');
  it.runAction('clearPets');
  await until(() => !it.pets.stage, 'an empty screen');
  if (it.pets.bar?.isVisible()) it.runAction('pets');
});

step('left alone: the screen stays on, and things happen by themselves', async () => {
  if (!it.pets.stage) {
    it.runAction('pets');
    await until(() => it.pets.bar?.isVisible(), 'the pet box');
    await sleep(200);
    for (const id of ['cat', 'robot', 'ghost']) await dragOut(`[data-take="pet:${id}"]`, bounds().x + 700, bounds().y + bounds().height - 200);
    for (const id of ['cat', 'robot', 'ghost']) await lands(id);
    it.runAction('pets');
  }
  it.pets.idle = () => 45 * 60;
  assert.ok(it.pets.awake, 'on, 45 minutes after the last key');
  it.pets.idle = () => 61 * 60;
  assert.ok(!it.pets.awake, 'as usual after an hour');
  it.pets.idle = () => 0;
  assert.ok(it.pets.awake);
  it.store.update({ pets: { keepAwake: false } });
  it.pets.refresh();
  assert.ok(!it.pets.awake, 'switched off');
  it.store.update({ pets: { keepAwake: true, surprises: true } });
  it.pets.refresh();
  assert.ok(it.pets.awake);
  await until(() => js(it.pets.stage, `import('./stage.js').then((m) => m.world.surprises)`), 'the pets to know');
  const past = await js(it.pets.stage, `import('./stage.js').then(({ world: w }) => { for (let i = 0; i < 60 * 600; i++) w.step(1 / 60); return w.agenda.past; })`); // ten minutes
  assert.ok(past.length >= 3, past.join());
  assert.equal((await look()).length, it.pets.state.out);
  console.log('   in ten minutes:', past.join(', '));
  await shot(it.pets.stage, 'pets-alone');
  it.store.update({ pets: { surprises: false } });
  it.runAction('clearPets');
  await until(() => !it.pets.stage, 'an empty screen');
  assert.ok(!it.pets.awake, 'nothing keeps the screen on without pets');
});

step('presenting: they move into the window, and the audience sees them', { skip: process.platform !== 'win32' }, async () => {
  const other = spawn(process.execPath, [path.join(import.meta.dirname, 'other-window.js'), path.join(profile, 'other'), String(bounds().x + 300), String(bounds().y + 150)]);
  if (!it.pets.stage) { // when run by itself
    it.runAction('pets');
    await until(() => it.pets.bar?.isVisible(), 'the pet box');
    await sleep(200);
    await dragOut('[data-take="pet:cat"]', bounds().x + 600, bounds().y + 600);
    await dragOut('[data-take="pet:dog"]', bounds().x + 900, bounds().y + 600);
    it.runAction('pets');
  }
  try {
    it.runAction('present');
    const pick = await until(() => it.screenshots.picker?.windows[0], 'the window picker');
    await until(() => js(pick, `[...document.querySelectorAll('button')].some((b) => b.title === 'Annotator test window')`).catch(() => false), 'the window list', 9000);
    await js(pick, `[...document.querySelectorAll('button')].find((b) => b.title === 'Annotator test window').click()`);
    await until(() => it.presenter.active, 'the presentation window');
    const inside = () => until(async () => {
      const r = it.presenter.region, all = await look();
      return all.length === 2 && all.every((p) => p.mode === 'ground' && Math.abs(p.y + bounds().y - (r.y + r.height)) < 2 && p.x + bounds().x >= r.x && p.x + bounds().x <= r.x + r.width);
    }, 'both to stand in the window', 9000);
    await inside();
    const pixels = () => js(it.presenter.window, `(() => { const c = document.querySelector('#pets'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; })()`);
    assert.ok(await pixels() > 2000, 'in the shared picture');
    await shot(it.presenter.window, 'pets-presented');
    it.runAction('clearPets');
    await until(() => !it.pets.stage, 'the pets to leave');
    await until(async () => await pixels() === 0, 'them to leave the shared picture');
    it.runAction('present');
  } finally { other.kill(); }
});

step('all pets and many toys, cleared: the memory comes back', async () => {
  const graphics = () => app.getAppMetrics().find((m) => m.type === 'GPU').memory.privateBytes / 1024; // MB
  const everything = () => app.getAppMetrics().reduce((sum, m) => sum + m.memory.privateBytes, 0) / 1024;
  const released = async () => { const before = it.memory.released; await until(() => it.memory.released > before, 'memory to be given back', 12000); await sleep(800); };
  it.runAction('pets'); // open and close it, to start from a tidy state
  await until(() => it.pets.bar?.isVisible(), 'the pet box');
  it.runAction('pets');
  await released();
  const before = [graphics(), everything()];
  it.runAction('pets');
  await until(() => it.pets.bar?.isVisible(), 'the pet box');
  await sleep(200);
  const send = (what) => js(it.pets.bar, `window.annotator.pets.order({ order: 'send', what: '${what}' })`);
  for (const { id } of PETS) await send(`pet:${id}`);
  for (const id of ['radio', 'disco', 'trampoline', 'raincloud', 'duck', 'balloon', 'gift', 'bigball']) await send(id);
  await until(() => it.pets.state.out === PETS.length, 'all pets');
  await sleep(4000);
  const during = [graphics(), everything()];
  await js(it.pets.bar, `document.querySelector('.clear').click()`);
  await until(() => !it.pets.stage, 'an empty screen');
  it.runAction('pets');
  await released();
  const after = [graphics(), everything()];
  console.log('   MB (graphics, everything):', [before, during, after].map((v) => v.map(Math.round).join(', ')).join(' -> '));
  assert.ok(after[0] - before[0] < Math.max(50, (during[0] - before[0]) / 2), 'graphics memory');
  assert.ok(after[1] - before[1] < Math.max(70, (during[1] - before[1]) / 3), 'all memory');
});

step('clearing leaves nothing behind', async () => {
  it.runAction('pets');
  await until(() => it.pets.bar?.isVisible(), 'the pet box');
  await sleep(200);
  for (const id of ['bunny', 'penguin']) {
    const [x, y] = await middleOf(it.pets.bar, `[data-take="pet:${id}"]`);
    for (const type of ['mouseDown', 'mouseUp']) send(it.pets.bar, type, x, y);
  }
  await until(() => it.pets.state.out === 2, 'two pets by clicking');
  await js(it.pets.bar, `document.querySelector('.clear').click()`);
  await until(() => !it.pets.stage, 'an empty screen');
  it.runAction('pets');
  await until(() => !it.pets.bar, 'the box to close');
  assert.equal(BrowserWindow.getAllWindows().length, it.overlays.size + 2, 'only overlays, toolbar and its tooltip remain');
});

run();
