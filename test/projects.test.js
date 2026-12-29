// The big projects of the pets: minutes of work, which must come to an end whatever happens.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PARTY_LIST, PETS } from '../src/shared/pets.js';
import { World } from '../src/pets/world.js';
import { party } from '../src/pets/mind.js';
import { PARTIES } from '../src/pets/parties.js';
import { PROJECTS } from '../src/pets/projects/index.js';
import { BETWEEN } from '../src/pets/projects/site.js';
import { isThing } from '../src/pets/sprite.js';

const IDS = Object.keys(PROJECTS);
function place(seed, ids, width = 1600, height = 900) {
  let n = seed * 7919;
  const w = new World({ random: () => (n = (n * 1664525 + 1013904223) >>> 0) / 2 ** 32 });
  w.arrive({ x: 0, y: 0, width, height });
  ids.forEach((id, i) => w.add(id, ((i + 1) * width) / (ids.length + 1), height - 10));
  live(w, 7);
  for (const p of w.pets) { p.stop(); Object.assign(p, { mode: 'ground', y: w.floor, vx: 0, vy: 0, met: true }); }
  return w;
}
const live = (w, seconds, each) => { for (let i = 0; i < seconds * 60; i++) { w.step(1 / 60); if (each?.(i) === false) return i / 60; } return seconds; };
const some = (n, from = 0) => PETS.map((_, i) => PETS[(i + from) % PETS.length].id).slice(0, n);
function sound(w, what) {
  for (const p of w.pets) assert.ok([p.x, p.y, p.lift, p.angle, p.size].every(Number.isFinite) && p.x >= w.left - 1 && p.x <= w.right + 1 && p.y - p.lift > w.area.y - 40, `${what}: ${p.id} at ${p.x}, ${p.y - p.lift}`);
  const { things, front, pets } = w.picture();
  for (const t of [...things, ...front, ...pets.flatMap((p) => p.extras)]) assert.ok(isThing(t.name) && [t.x, t.y].every(Number.isFinite), `${what}: ${t.name} at ${t.x}, ${t.y}`);
}
const plain = (p) => p.size === 1 && p.fade === 1 && !p.front && !p.gear;

test('they are in the list, and all their thoughts have a picture', () => {
  assert.deepEqual(PARTY_LIST.filter((g) => g.long).map((g) => g.id), IDS);
  for (const id of IDS) for (const name of PROJECTS[id].thoughts) assert.ok(isThing(name), `${id}: ${name}`);
});

for (const id of IDS) {
  test(`${id}: from three to all pets finish it, bit by bit, within four minutes`, () => {
    for (const n of [3, 5, 8, PETS.length]) {
      const w = place(n, some(n, n * 3)), joined = new Set(), parts = [];
      assert.equal(party(w, id), true);
      const site = w.project;
      const took = live(w, 260, (i) => {
        for (const p of w.pets) if (p.task === id) joined.add(p.id);
        if (i % 1200 === 0) parts.push(site.progress);
        if (i % 7 === 0) sound(w, `${id} with ${n}`);
        return w.project === site;
      });
      assert.ok(site.over && joined.size === n && took > 150 && took < 235, `${id} with ${n}: ${took} s, ${joined.size} joined, ${site.over}`);
      assert.ok(parts.every((v, k) => !k || v >= parts[k - 1]) && new Set(parts).size > 5, `${id}: ${parts}`);
      const busy = new Set(w.pets);
      live(w, 25, (i) => { for (const p of busy) if (p.task !== id) { busy.delete(p); assert.ok(p.task || plain(p), `${id}: ${p.id} is itself again`); assert.ok(!p.gear && !p.front, `${id}: ${p.id} ${p.task}`); } if (i % 7 === 0) sound(w, id); });
      assert.equal(busy.size, 0, id);
      assert.ok(!w.site && !w.scenery.some((s) => s.site), `${id} is cleared away`);
    }
  });

  test(`${id}: goes on when they are taken away, distracted or joined, and in any window`, () => {
    const w = place(5, some(5)), site = (party(w, id), w.project);
    live(w, 20);
    const [first, second] = w.pets;
    w.setCursor({ x: 900, y: 200 }); w.hold({ pet: first });
    assert.ok(!site.members.includes(first) && plain(first), id);
    live(w, 1); w.released();
    live(w, 12);
    assert.ok(site.members.includes(first), `${first.id} comes back to ${id}`);
    w.send('ball'); live(w, 15);
    w.send(`pet:${PETS[9].id}`); live(w, 15);
    assert.ok(site.members.includes(w.pet(PETS[9].id)), `a new one helps with ${id}`);
    w.sendHome(second.id);
    w.setArea({ x: 100, y: 50, width: 1500, height: 850 });
    const took = live(w, 230, (i) => { if (i % 7 === 0) sound(w, id); return w.project === site; });
    assert.ok(site.over, `${id} is finished after all, ${took}`);

    for (const [width, height] of [[420, 240], [900, 160], [400, 300], [5120, 1440]]) {
      const v = place(6, some(5), width, height);
      party(v, id);
      const s = v.project;
      live(v, 250, (i) => { if (i % 7 === 0) sound(v, `${id} in ${width}x${height}`); return v.project === s; });
      assert.ok(s.over, `${id} in ${width}x${height}`);
    }
  });

  test(`${id}: can be ended at any moment`, () => {
    for (const after of [3, 25, 50, 80, 110, 140, 165, 175, 185, 200]) {
      const w = place(after, some(6, after)), site = (party(w, id), w.project);
      live(w, after);
      w.play(IDS[(IDS.indexOf(id) + 1) % IDS.length]);
      live(w, 3, () => sound(w, `${id} after ${after} s`));
      assert.ok(!site.on && w.project && w.project !== site && w.pets.every((p) => p.task === w.project.what.id || p.duo), `${id} after ${after}`);
      w.play('ola');
      live(w, 3);
      assert.ok(!w.project && !w.site && w.pets.every((p) => p.task === 'ola' && plain(p)), `${id} after ${after}: ${w.pets.map((p) => p.task)}`);
      party(w, id); live(w, 5); w.clear();
      assert.ok(!w.scenery.length && !w.pets.length && !w.project && !w.site, id);
    }
  });
}

test('nobody comes back: it is given up', () => {
  const w = place(3, some(3));
  party(w, 'pyramid');
  live(w, 10);
  for (const p of [...w.pets]) w.sendHome(p.id);
  live(w, 90);
  assert.ok(!w.project && !w.site && !w.scenery.length);
});

test('left alone, they start one now and then, but not all the time', () => {
  const w = place(4, some(5));
  Object.assign(w, { surprises: true });
  const starts = [];
  let last = null;
  live(w, 3600, () => { if (w.project && w.project !== last) { last = w.project; starts.push([w.time, Object.keys(PROJECTS).find((id) => PROJECTS[id] === last.what)]); } });
  assert.ok(starts.length >= 2 && starts.length <= 8, `${starts}`);
  assert.ok(starts.every(([at], i) => !i || at - starts[i - 1][0] > BETWEEN) && new Set(starts.map(([, id]) => id)).size > 1, `${starts}`);
  assert.ok(Object.values(PARTIES).filter((what) => what.long).length === IDS.length);
});
