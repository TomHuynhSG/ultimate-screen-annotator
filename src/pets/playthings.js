// The wild toys: a flying saucer, two holes in the ground, a cannon… See toys.js for how toys work.
// Pets take turns with some of them: `item.user` is whose turn it is.
import { PETS } from '../shared/pets.js';
import { BEAMS } from './props.js';
import { alive, around, clamp, down, during, ease, face, goTo, groove, headroom, hearts, leap, rest, settle, toss, wave } from './moves.js';

const still = { watch: false, tail: 4 };
const JOY = { body: 'sit', eyes: 'happy', mouth: 'open' };
const BRAVE = ['dragon', 'ninja', 'robot', 'fox', 'dog', 'kangaroo', 'spider'];

const lies = (w, item) => w.items.includes(item) && w.carry?.item !== item; // out there, and not in the user's hand
const damp = (i, dt, much = 3) => { i.vx *= Math.exp(-dt * much); i.vy *= Math.exp(-dt * much); i.x += i.vx * dt; i.y += i.vy * dt; };

/** Glides to a height above the ground, or as high as there is room. */
function hover(i, w, dt, high) {
  const u = w.scale, y = Math.max(w.area.y + 14 * u, w.floor - high * u);
  damp(i, dt);
  i.x = clamp(i.x, w.left, w.right);
  i.y += (y - i.y) * (1 - Math.exp(-dt * 2.2));
}

function confetti(w, x, y, n = 14) {
  for (let k = 0; k < n; k++) w.bit(`puff${1 + (k % 6)}`, x, y, { vx: w.between(-70, 70), vy: -w.between(20, 120), gravity: 130, wave: 8, life: w.between(0.9, 1.8) });
}

/** Whose turn it is: the one who had the fewest. The others wait beside it, and cheer. */
function* turns(p, w, item, task, { near = 32, ready = () => true, ride }) {
  const u = w.scale, had = item.had ??= {}, there = () => lies(w, item);
  while (there()) {
    const taken = item.user && item.user !== p && item.user.task === task && w.pets.includes(item.user);
    const mine = !taken && ready() && !w.pets.some((o) => o !== p && o.task === task && o.mode === 'ground' && (had[o.id] ?? 0) < (had[p.id] ?? 0));
    if (mine) {
      item.user = p;
      had[p.id] = (had[p.id] ?? 0) + 1;
      try { yield* ride(p, w, item, there); } finally { if (item.user === p) item.user = null; }
      if (p.lift) yield* down(p, w);
      Object.assign(p, { fade: 1, size: 1 });
      p.feel('fun', 0.25);
      if (there()) yield* rest(p, w, 0.7, { ...JOY, paw: 'up' }, still);
      continue;
    }
    const x = around(p, w, item.home ?? item.x, near);
    if (Math.abs(p.x - x) > 14 * u) yield* goTo(p, w, () => (there() ? x : null), { run: true, gap: 3, patience: 3 });
    const star = item.user ?? item;
    face(p, star.x);
    yield* rest(p, w, 0.5, { body: 'sit', eyes: item.user?.lift > 25 * u ? 'wide' : 'happy', lookY: item.user?.lift > 20 * u ? -1 : 0, mouth: 'open', paw: w.random() < 0.4 ? 'up' : '' }, still);
  }
}

/** Jump into something: smaller and smaller until it is gone. */
function* into(p, w, x, high = 0) {
  const u = w.scale, from = p.x;
  face(p, x);
  p.squash = 0.5;
  yield* during(0.5, (t) => { const k = ease(t / 0.5); p.x = from + (x - from) * k; p.lift = (Math.sin(k * Math.PI) * 22 + high * k) * u; p.size = 1 - 0.75 * ease(k * 1.6 - 0.6); p.pose = { body: 'hang', eyes: 'wide', mouth: 'open', paw: 'up' }; });
  p.fade = 0;
}

/** Everybody has the body of somebody else, or is tiny, or enormous. */
export function bewitch(w, what, pets = w.pets) {
  const until = w.time + w.between(18, 24), small = headroom(w) < 40, ids = pets.map((p) => p.id), some = PETS.map((p) => p.id);
  pets.forEach((p, i) => {
    w.puff(p.x, p.y - 8 * w.scale, 6);
    for (let k = 0; k < 3; k++) w.above(p, 'star', { vx: w.between(-25, 25), vy: -w.between(8, 26) });
    p.squash = 1;
    if (what === 'swap') p.spell = { as: ids.length > 1 ? ids[(i + 1) % ids.length] : w.pick(some.filter((id) => id !== p.id)), size: 1, until };
    else p.spell = { as: '', size: what === 'tiny' ? 0.45 : small ? 1.2 : 1.7, until };
  });
}

export const PLAYTHINGS = {
  ufo: {
    lasts: 42, floats: true,
    step(i, w, dt) {
      const u = w.scale;
      hover(i, w, dt, 90);
      i.look = wave(w.time, 5) ? 'ufo1' : 'ufo2';
      i.angle = Math.sin(w.time * 2.3) * 0.13;
      if (i.prey && (i.prey.task !== 'toy-ufo' || !w.pets.includes(i.prey))) i.prey = i.beam = null;
      if (!i.prey && w.time - (i.last ?? i.born) > 2.5) { // that one!
        i.prey = w.pets.filter((p) => p.task === 'toy-ufo' && p.mode === 'ground' && !p.lift).sort((a, b) => (i.taken?.[a.id] ?? 0) - (i.taken?.[b.id] ?? 0) || Math.abs(a.x - i.x) - Math.abs(b.x - i.x))[0] ?? null;
        if (i.prey) { (i.taken ??= {})[i.prey.id] = w.time; w.above(i.prey, 'alert', { wave: 0 }); }
      }
      if (i.goal === undefined || (!i.prey && Math.abs(i.goal - i.x) < 5 * u)) i.goal = w.someX();
      const to = i.prey && !i.aboard ? i.prey.x : i.goal, d = to - i.x;
      if (!i.beam || i.aboard) i.x += Math.sign(d) * Math.min(Math.abs(d), (i.prey ? 75 : 28) * u * dt);
      if (i.prey && !i.beam && Math.abs(d) < 3 * u) i.beam = w.time;
      if (i.beam && !i.light) {
        i.light = { name: 'beam0', back: true, x: i.x, y: i.y, gone: false, step() { if (!i.beam || !w.items.includes(i)) { i.light.gone = true; i.light = null; } },
          dots: () => Array.from({ length: Math.min(BEAMS, Math.ceil((w.floor - i.y - 6 * u) / (12 * u))) }, (_, k) => ({ name: `beam${k}`, x: i.x, y: i.y + (12 + k * 12) * u })).filter((d_) => d_.y < w.floor) };
        w.scenery.push(i.light);
      }
    },
    use(i, w) { i.last = -Infinity; confetti(w, i.x, i.y + 6 * w.scale, 10); }, // the next one, now
  },

  portal: {
    lasts: 48,
    step(i, w) {
      const u = w.scale;
      i.look = wave(w.time, 4) ? 'hole1' : 'hole1b';
      if (!i.resting) return;
      i.y = w.floor - 1.5 * u;
      if (i.twin) return;
      const twin = i.twin = { name: 'hole2', x: 0, y: 0, gone: false, step() { // the way out: far away, or right above the way in
        twin.name = wave(w.time, 4) ? 'hole2' : 'hole2b';
        if (!w.items.includes(i) || !i.resting) { twin.gone = true; i.twin = null; return; }
        const high = headroom(w, 120) + 30;
        twin.x = i.above ? i.x : i.far; twin.y = i.above ? w.floor - high * u : w.floor - 1.5 * u;
      } };
      const middle = (w.left + w.right) / 2;
      i.far = clamp(i.x < middle ? Math.max(i.x + 70 * u, w.right - w.between(10, 90) * u) : Math.min(i.x - 70 * u, w.left + w.between(10, 90) * u), w.left, w.right);
      twin.step();
      w.scenery.push(twin);
    },
    use(i, w) { i.above = !i.above; for (const at of [i, i.twin ?? i]) for (let k = 0; k < 8; k++) w.bit('spark', at.x, at.y, { vx: w.between(-40, 40), vy: -w.between(10, 50), life: 0.6 }); },
  },

  cannon: {
    lasts: 50,
    step(i, w, dt) {
      if (i.home === undefined || !i.resting) i.home = i.x;
      if (i.aim === undefined && i.resting) i.aim = i.x > (w.left + w.right) / 2 ? -1 : 1;
      i.flip = i.aim === -1;
      i.recoil = Math.max(0, (i.recoil ?? 0) - dt * 2.5);
      if (i.resting) i.x = i.home - (i.aim ?? 1) * i.recoil * 9 * w.scale;
      i.angle = i.fuse ? Math.sin(w.time * 45) * 0.07 : 0;
      if (i.fuse && w.random() < dt * 40) w.bit('spark', i.x - (i.aim ?? 1) * 11 * w.scale, i.y - 3 * w.scale, { vx: w.between(-15, 15), vy: -w.between(10, 30), life: 0.35 });
    },
    use(i, w) { if (i.fuse) { i.now = true; return; } boom(i, w); confetti(w, i.x + (i.aim ?? 1) * 14 * w.scale, i.y - 10 * w.scale, 26); },
  },

  pinata: {
    lasts: 55, floats: true,
    step(i, w, dt) {
      const u = w.scale, high = Math.min(56, w.area.height / u - 16);
      hover(i, w, dt, high);
      i.push = (i.push ?? 0) + (-(i.angle ?? 0) * 26 - (i.push ?? 0) * 1.1) * dt; // swings
      i.angle += i.push * dt;
      i.look = (i.hits ?? 0) > 3 ? 'pinata2' : 'pinata';
      if (i.cord) return;
      i.cord = { name: 'cord', back: true, x: i.x, y: i.y, gone: false, step() { if (!w.items.includes(i)) i.cord.gone = true; }, dots: () => Array.from({ length: 16 }, (_, k) => ({ x: i.x + Math.sin(i.angle) * (12 + k * 3) * u * (1 - k / 16), y: i.y - (14 + k * 3) * u })).filter((d) => d.y > w.area.y) };
      w.scenery.push(i.cord);
    },
    use(i, w) { whack(i, w, w.random() < 0.5 ? -1 : 1); },
  },

  disco: {
    lasts: 30, floats: true,
    step(i, w, dt) {
      const u = w.scale;
      hover(i, w, dt, 96);
      i.look = wave(w.time, 6) ? 'disco1' : 'disco2';
      if (w.random() < dt * 5) w.bit(w.pick(['spark', 'star', 'note']), i.x + w.between(-60, 60) * u, i.y + w.between(-8, 45) * u, { vy: -6, wave: 6, life: 0.9 });
      if (i.weightless && w.time > i.weightless) i.weightless = 0;
      if (!i.floated && w.time - i.born > 11) { i.floated = true; i.weightless = w.time + 8; } // now it gets strange
      if (i.lights) return;
      i.lights = [1, 2, 3, 4].map((k) => { const s = { name: `spot${k}`, x: i.x, y: w.floor - 2 * u, gone: false, step() { s.x = clamp(i.x + Math.sin(w.time * (0.7 + k * 0.23) + k * 1.7) * 95 * u, w.left, w.right); s.y = w.floor - 2 * u; if (!w.items.includes(i)) s.gone = true; } }; return s; });
      w.scenery.push(...i.lights);
    },
    use(i, w) { i.floated = true; i.weightless = i.weightless ? 0 : w.time + 9; for (let k = 0; k < 12; k++) w.bit('star', i.x, i.y, { vx: w.between(-60, 60), vy: w.between(-50, 50), life: 0.8 }); }, // gravity off, and on again
  },

  snowcloud: {
    lasts: 46, floats: true,
    step(i, w, dt) {
      const u = w.scale;
      hover(i, w, dt, 88);
      if (w.random() < dt * 13) w.bit(w.random() < 0.3 ? 'shard' : 'snowflake', i.x + w.between(-55, 55) * u * (w.random() < 0.6 ? 0.35 : 1), i.y + 8 * u, { vy: 26, wave: 14, life: Math.min(3.4, (w.floor - i.y) / (26 * u)) });
    },
    use(i, w) { // an avalanche
      for (const p of w.pets) for (let k = 0; k < 2; k++) toss(w, 'snowball', { x: i.x, y: i.y + 18 * w.scale, lift: 0, dir: 0 }, p, (o) => splat(i, w, o), { seconds: w.between(0.4, 1.1), high: 14 });
    },
  },

  skateboard: {
    lasts: 48,
    step(i, w, dt) {
      if (i.user || !i.resting) return;
      i.y = w.floor - 4.5 * w.scale; i.angle = 0;
      if (!i.vx) return; // rolls on by itself
      i.x += i.vx * dt; i.vx *= Math.exp(-dt * 0.8);
      if (i.x < w.left || i.x > w.right) { i.x = clamp(i.x, w.left, w.right); i.vx *= -0.6; }
      if (Math.abs(i.vx) < 4 * w.scale) i.vx = 0;
    },
    use(i, w) { if (i.user) i.boost = true; else { i.vx = (w.random() < 0.5 ? -1 : 1) * 130 * w.scale; w.puff(i.x, w.floor, 4); } },
  },

  magichat: {
    lasts: 46,
    step(i, w, dt) {
      if (!i.resting) return;
      i.shake = Math.max(0, (i.shake ?? 0) - dt);
      i.angle = i.shake ? Math.sin(w.time * 34) * 0.16 : 0;
      if (w.random() < dt * 3) w.bit(w.pick(['star', 'spark']), i.x + w.between(-9, 9) * w.scale, i.y - 9 * w.scale, { vy: -w.between(12, 28), wave: 8, life: 1 });
    },
    use(i, w) {
      const u = w.scale, tricks = ['swap', 'tiny', 'giant', 'butterflies', 'treats'];
      i.left = i.left?.length ? i.left : tricks.map((t) => [t === 'swap' && !i.left ? -1 : w.random(), t]).sort((a, b) => a[0] - b[0]).map(([, t]) => t); // the best one first
      const trick = i.left.shift();
      i.shake = 0.5; i.magic = w.time;
      for (let k = 0; k < 18; k++) w.bit(k % 3 ? `puff${1 + (k % 6)}` : 'star', i.x, i.y - 9 * u, { vx: w.between(-45, 45), vy: -w.between(50, 140), gravity: 90, life: w.between(0.8, 1.5) });
      if (trick === 'butterflies') for (let k = 0; k < 4; k++) {
        const b = { name: 'butterfly1', front: true, x: i.x, y: i.y - 10 * u, age: 0, gone: false, step(dt) { b.age += dt; b.name = wave(b.age, 9) ? 'butterfly1' : 'butterfly2'; b.x = clamp(b.x + Math.cos(k * 1.7 + b.age * 0.9) * 32 * u * dt, w.left, w.right); b.y -= (10 + Math.sin(b.age * 5) * 14) * u * dt; b.gone = b.age > 7 || b.y < w.area.y; } };
        w.scenery.push(b);
      }
      else if (trick === 'treats') w.pets.slice(0, 5).forEach((p) => Object.assign(w.item(p.info.favourite, i.x, i.y - 10 * u), { vx: clamp((p.x - i.x) * 1.1, -120 * u, 120 * u), vy: -w.between(110, 160) * u, for: p.id }));
      else bewitch(w, trick, w.pets.filter((p) => p.mode === 'ground'));
    },
  },

  duck: {
    lasts: 46,
    step(i, w, dt) {
      const u = w.scale;
      i.dir ??= i.x > (w.left + w.right) / 2 ? -1 : 1;
      i.flip = i.dir < 0;
      if (!i.resting) return;
      i.wound ??= 9; // seconds until somebody has to wind it up again
      i.wound = Math.max(0, i.wound - dt);
      const pace = i.wound ? (i.fast ? 46 : 22) * Math.min(1, i.wound) : 0;
      i.steps = (i.steps ?? 0) + (pace * dt) / 7;
      i.look = wave(i.steps, 1) ? 'duck1' : 'duck2';
      i.y = w.floor - 15 * u - Math.abs(Math.sin(i.steps * Math.PI)) * 2 * u;
      i.angle = i.winding ? Math.sin(w.time * 40) * 0.12 : pace ? Math.sin(i.steps * Math.PI) * 0.13 : 0.12;
      i.x += i.dir * pace * u * dt;
      if (i.x > w.right - 4 * u || i.x < w.left + 4 * u) { i.x = clamp(i.x, w.left + 4 * u, w.right - 4 * u); i.dir *= -1; }
      if (pace && w.time > (i.quack ?? i.born + 3)) { i.quack = w.time + w.between(3, 5); i.quacked = w.time; for (let k = 0; k < 3; k++) w.bit('note', i.x + i.dir * 15 * u, i.y - 8 * u, { vx: i.dir * w.between(10, 40), vy: -w.between(8, 28), wave: 6 }); }
    },
    use(i, w) { // lays an egg, and look who is in it
      const u = w.scale, late = (i.brood = (i.brood ?? 0) + 1);
      if (late > 6) { i.quack = 0; return; }
      const egg = { name: 'egg', x: i.x - i.dir * 12 * u, y: w.floor - 6 * u, angle: 0, age: 0, gone: false, step(dt) {
        egg.age += dt;
        if (!w.items.includes(i)) { egg.gone = true; w.puff(egg.x, egg.y, 3); return; }
        if (egg.age < 2) { egg.angle = egg.age > 1 ? Math.sin(egg.age * 40) * 0.2 : 0; return; }
        if (egg.name === 'egg') { egg.name = 'duckling'; egg.front = true; egg.angle = 0; for (let k = 0; k < 7; k++) w.bit('puff2', egg.x, egg.y, { vx: w.between(-35, 35), vy: -w.between(10, 50), gravity: 120, life: 0.6 }); }
        const to = i.x - i.dir * (13 + late * 6) * u, d = to - egg.x;
        egg.flip = d < 0;
        if (Math.abs(d) > 3 * u) { egg.x += Math.sign(d) * Math.min(Math.abs(d) * 2, 50 * u) * dt; egg.y = w.floor - 6 * u - Math.abs(Math.sin(egg.age * 11)) * 3 * u; }
      } };
      w.scenery.push(egg);
      w.bit('alert', i.x, i.y - 18 * u, { wave: 0, vy: -6, life: 0.8 });
    },
  },

  bigball: {
    lasts: 48, floats: true, // it has a will of its own
    step(i, w, dt) {
      const u = w.scale, r = 18 * u, lo = w.area.x + r, hi = Math.max(lo, w.area.x + w.area.width - r);
      i.vy += 330 * u * dt;
      i.x += i.vx * dt; i.y += i.vy * dt;
      i.angle = (i.angle + (i.vx / r) * dt) % (2 * Math.PI);
      if (i.x < lo || i.x > hi) { i.x = clamp(i.x, lo, hi); i.vx *= -0.85; }
      if (i.y - r < w.area.y && i.vy < 0) { i.y = w.area.y + r; i.vy *= -0.4; }
      const low = i.y >= w.floor - r - 1;
      if (low) { if (i.vy > 60 * u) w.puff(i.x, w.floor, 5); i.y = w.floor - r; i.vy = i.vy > 45 * u ? i.vy * -0.62 : 0; i.vx *= Math.exp(-dt * 0.25); }
      if (Math.abs(i.vx) < 24 * u) return;
      for (const p of w.pets) { // rolls right over them
        if (p.task !== 'toy-bigball' || p === i.user || p.lift > 8 * u || p.mode !== 'ground' || Math.abs(p.x - i.x) > 9 * u || i.y < w.floor - r - 14 * u || w.time - (i.over?.[p.id] ?? -9) < 4) continue;
        (i.over ??= {})[p.id] = w.time;
      }
    },
    use(i, w) { Object.assign(i, { vy: -w.between(150, 210) * w.scale, vx: (w.random() < 0.5 ? -1 : 1) * w.between(60, 140) * w.scale }); },
  },
};

function boom(i, w) {
  const u = w.scale, dir = i.aim ?? 1, x = i.x + dir * 13 * u, y = i.y - 11 * u;
  i.recoil = 1;
  for (let k = 0; k < 9; k++) w.bit(k % 2 ? 'smoke' : 'flame', x, y, { vx: dir * w.between(10, 80), vy: -w.between(5, 60), life: w.between(0.4, 0.9) });
  for (const p of w.pets) if (p.mode === 'ground' && !p.lift) p.squash = 0.7;
}

/** One hit. Something falls out, and in the end everything. */
function whack(i, w, dir, by = null) {
  const u = w.scale, enough = Math.max(6, Math.min(12, w.pets.length * 2));
  i.hits = (i.hits ?? 0) + 1;
  i.push = (i.push ?? 0) + dir * 4.5;
  confetti(w, i.x, i.y, 6);
  if (i.hits < enough) { if (by && i.hits % 4 === 0) Object.assign(w.item(w.pick(['cookie', 'berry']), i.x, i.y), { vx: dir * 30 * u, vy: -40 * u, for: by.id }); return; }
  i.gone = true;
  confetti(w, i.x, i.y, 40);
  w.pets.slice(0, 9).forEach((p, k) => Object.assign(w.item(p.info.favourite, i.x, i.y), { vx: w.between(-90, 90) * u, vy: -w.between(30, 110) * u, for: p.id, born: w.time + k * 0.12 }));
}

function splat(i, w, p) {
  for (let k = 0; k < 7; k++) w.bit('shard', p.x, p.y - p.lift - 16 * w.scale, { vx: w.between(-45, 45), vy: -w.between(5, 50), gravity: 140, life: 0.6 });
  p.squash = 0.8;
  (i.hit ??= {})[p.id] = w.time;
}

/** Up in the light, aboard for a while, and back somewhere else. Not quite the same as before. */
function* abducted(p, w, i) {
  const u = w.scale, on = () => lies(w, i) && i.prey === p, top = () => Math.max(0, p.y - i.y - 16 * u), loves = BRAVE.includes(p.id);
  let k = 0;
  for (; on() && k < 1; k += (yield) / 2.4) {
    p.x += (i.x - p.x) * 0.1;
    p.lift = ease(k) * top();
    p.size = 1 - 0.55 * ease(k * 2 - 1);
    p.angle = k * k * 9 * p.dir;
    p.pose = { body: 'hang', step: wave(k, 14), eyes: loves ? 'happy' : 'wide', mouth: loves ? 'open' : 'wow', paw: 'up' };
  }
  if (on()) { // what do they do in there?
    p.fade = 0; i.aboard = true; i.goal = clamp(i.x + (i.x > (w.left + w.right) / 2 ? -1 : 1) * w.between(50, 120) * u, w.left, w.right);
    yield* during(2, () => { if (!on()) return; p.x = i.x; p.lift = top(); if (w.random() < 0.12) w.bit(w.pick(['star', 'ask', 'note', 'spark']), i.x + w.between(-10, 10) * u, i.y - 8 * u, { vx: w.between(-20, 20), vy: -20, life: 0.8 }); });
    const change = w.pick(['antennas', 'antennas', 'swap', 'tiny', 'giant']);
    if (change === 'antennas') p.wears = { name: 'antennas', until: w.time + 50 }; else bewitch(w, change, [p]);
  }
  p.fade = 1;
  const from = p.lift;
  for (k = 0; on() && k < 1; k += (yield) / 1.7) { p.x = i.x; p.lift = from * (1 - ease(k)); p.size = 0.45 + 0.55 * ease(k * 2); p.angle = Math.sin(k * 7) * 0.3 * (1 - k); p.pose = { body: 'hang', step: wave(k, 8), eyes: 'dizzy', mouth: 'wow' }; }
  Object.assign(p, { size: 1, angle: 0 });
  if (i.prey === p) { i.prey = i.beam = null; i.aboard = false; i.last = w.time; }
  if (p.lift) yield* down(p, w);
  p.squash = 0.8;
  yield* rest(p, w, 1, { body: 'sit', eyes: 'dizzy', mouth: 'wow' }, still);
  if (loves) { hearts(w, p, 2); yield* leap(p, w, { up: 100, pose: { eyes: 'happy', paw: 'up' } }); } // again!
  else yield* rest(p, w, 1, { body: 'sit', eyes: 'wide', mouth: 'flat', lookY: -1 }, still);
  p.feel('fun', 0.25);
}

function* fallThrough(p, w, i, there) {
  const u = w.scale, side = Math.sign(p.x - i.x) || 1;
  yield* goTo(p, w, () => (there() ? i.x + side * 19 * u : null), { run: true, gap: 3, patience: 6 });
  if (!there() || !i.twin) return;
  yield* rest(p, w, 0.35, { body: 'stand', headY: 3, headX: 2, eyes: 'wide' }, still); // how deep is it?
  if (!there() || !i.twin) return;
  yield* into(p, w, i.x);
  p.lift = 0;
  yield* during(0.35, () => {});
  if (i.above && i.twin) { // out above the way in, and in again, faster and faster
    const high = headroom(w, 120) + 16;
    for (let n = 0, seconds = 0.8; n < 9 && there() && i.above && i.twin; n++, seconds = Math.max(0.24, seconds * 0.82)) {
      p.fade = 1;
      yield* during(seconds, (t) => { p.x = i.x; p.size = 1; p.lift = high * (1 - (t / seconds) ** 1.6) * u; p.pose = { body: 'hang', step: wave(t, 9), eyes: n > 3 ? 'dizzy' : 'wide', mouth: 'wow', paw: 'up' }; p.angle = n > 4 ? Math.sin(w.time * 9) * 0.5 : 0; });
    }
    p.angle = 0; p.lift = 0;
  } else if (i.twin) p.x = clamp(i.twin.x, w.left, w.right);
  Object.assign(p, { fade: 1, size: 1, dir: p.x > (w.left + w.right) / 2 ? -1 : 1 });
  for (let k = 0; k < 6; k++) w.bit('spark', p.x, p.y, { vx: w.between(-30, 30), vy: -w.between(20, 60), life: 0.5 });
  yield* leap(p, w, { up: 60 + headroom(w, 70), along: 26, turn: 1, now: true, pose: { body: 'hang', eyes: 'happy', mouth: 'open' } });
}

function* shot(p, w, i, there) {
  const u = w.scale, dir = i.aim ?? 1;
  yield* goTo(p, w, () => (there() ? i.home - dir * 17 * u : null), { run: true, gap: 3, patience: 6 });
  if (!there()) return;
  yield* into(p, w, i.home + dir * 12 * u, 14);
  p.lift = 0;
  i.fuse = true; i.now = false;
  try { for (let t = 0; t < 1.5 && !i.now && there(); t += yield) p.x = i.home; } finally { i.fuse = false; }
  Object.assign(p, { fade: 1, size: 1 });
  if (!there()) return;
  boom(i, w);
  const from = clamp(i.home + dir * 14 * u, w.left, w.right), wall = dir > 0 ? w.right : w.left, to = from + (wall - from) * w.between(0.55, 1), high = headroom(w, w.between(60, 120)), seconds = 1 + Math.min(0.7, Math.abs(to - from) / u / 500);
  p.dir = dir;
  const spins = w.pick([1, 2, 3]);
  yield* during(seconds, (t) => {
    const k = Math.min(1, t / seconds);
    p.x = from + (to - from) * k; p.lift = (12 * (1 - k) + 4 * high * k * (1 - k)) * u;
    p.angle = ease(k) * spins * 2 * Math.PI * dir;
    p.pose = { body: 'hang', paw: 'up', eyes: k < 0.6 ? 'happy' : 'wide', mouth: 'open' };
    if (w.random() < 0.4) w.bit('smoke', p.x, p.y - p.lift - 8 * u, { vy: -4, life: 0.4 });
  });
  Object.assign(p, { lift: 0, angle: 0, squash: 1 });
  w.puff(p.x, p.y, 8);
  const slid = p.x;
  yield* during(0.6, (t) => { p.x = slid + dir * ease(t / 0.6) * 16 * u; p.pose = { body: 'lie', eyes: 'shut', mouth: 'open' }; }); // on its belly
  for (let k = 0; k < 3; k++) w.above(p, 'star', { wave: 12 });
  yield* rest(p, w, 0.7, { body: 'back', eyes: 'dizzy', mouth: 'tongue' }, still);
}

function* skates(p, w, i, there) {
  const u = w.scale, middle = () => (w.left + w.right) / 2;
  yield* goTo(p, w, () => (there() ? i.x : null), { run: true, gap: 5, patience: 8 });
  if (!there()) return;
  const from = p.x;
  yield* during(0.35, (t) => { const k = ease(t / 0.35); p.x = from + (i.x - from) * k; p.lift = (6 * k + Math.sin(k * Math.PI) * 12) * u; p.pose = { body: 'stand', run: 2, bob: 1, eyes: 'happy' }; });
  let dir = p.x > middle() ? -1 : 1, speed = 20, trick = null, next = 1, tricks = 0;
  const high = headroom(w, 55);
  for (let t = 0; t < 7.5 && there();) {
    const dt = yield;
    t += dt;
    speed += (105 - speed) * dt * 1.2;
    p.x += dir * speed * u * dt;
    if ((p.x >= w.right - 2 && dir > 0) || (p.x <= w.left + 2 && dir < 0)) { dir *= -1; speed = 45; w.bit('star', p.x, p.y - 12 * u); }
    if (i.boost) { i.boost = false; trick = { what: 'loop', t: 0, long: 1.5 }; w.puff(p.x, p.y, 6); }
    if (!trick && t > next) { trick = { what: ['ollie', 'spin', 'flip', 'handstand'][tricks++ % 4], t: 0, long: 0.95 }; }
    p.dir = dir;
    p.angle = -dir * 0.08; p.lift = 6 * u; i.angle = 0;
    let up = 0;
    p.pose = { body: 'stand', step: 0, paw: 'up', bob: wave(t, 8), eyes: 'happy', mouth: 'open', tail: Math.sin(t * 14) };
    if (trick) {
      trick.t += dt;
      const k = Math.min(1, trick.t / trick.long), arc = 4 * k * (1 - k);
      if (trick.what === 'handstand') { p.angle = Math.PI * Math.min(1, arc * 3); p.lift = (6 + arc * 4) * u; } else {
        up = arc * (trick.what === 'loop' ? high * 1.5 : high * 0.7);
        const turn = ease(k) * 2 * Math.PI * dir;
        if (trick.what !== 'ollie') p.angle = trick.what === 'spin' ? turn : -turn;
        if (trick.what === 'loop') p.angle *= 3;
        if (trick.what === 'flip') i.angle = turn * 2; else i.angle = trick.what === 'ollie' ? -dir * 0.4 * (1 - k * 2) : p.angle;
        p.lift = (6 + Math.min(up, headroom(w))) * u;
      }
      if (k >= 1) { trick = null; next = t + w.between(0.5, 1.1); p.squash = 0.5; i.angle = 0; w.above(p, 'star'); }
    }
    i.x = clamp(p.x, w.left, w.right); i.y = w.floor - (4.5 + up) * u;
  }
  Object.assign(i, { y: w.floor - 4.5 * u, angle: 0, vx: dir * 50 * u });
  Object.assign(p, { lift: 0, angle: 0, dir });
  if (w.random() < 0.5) { // showing off never pays
    yield* leap(p, w, { up: 90, along: 60, turn: 1, now: true, pose: { body: 'hang', eyes: 'wide', mouth: 'wow' } });
    yield* rest(p, w, 1, { body: 'back', eyes: 'dizzy' }, still);
  }
}

export const playthings = {
  ufo: {
    doing: 'meeting a flying saucer',
    * run(p, w, item) {
      const u = w.scale, there = () => lies(w, item), brave = BRAVE.includes(p.id);
      while (there()) {
        if (item.prey === p && item.beam) { yield* abducted(p, w, item); continue; }
        if (item.prey === p && !brave) { // not me!
          yield* goTo(p, w, () => (there() && item.prey === p && !item.beam ? p.x + (p.x + 30 * u > w.right ? -40 : p.x - 30 * u < w.left ? 40 : (Math.sign(p.x - item.x) || 1) * 40) * u : null), { run: true, pace: 0.6, patience: 0.5, pose: { eyes: 'wide', mouth: 'wow' } });
          continue;
        }
        face(p, item.x);
        if (brave) { p.pose = { body: 'stand', paw: wave(w.time, 5) ? 'wave' : 'wave2', eyes: 'happy', mouth: 'open', lookY: -1, headY: -1 }; if (w.random() < 0.006) yield* leap(p, w, { up: 80, pose: { paw: 'up', eyes: 'happy' } }); } else alive(p, w, { body: 'lie', eyes: 'wide', ears: 1, lookY: -1, bob: wave(w.time, 9) }, still);
        yield;
      }
      if (p.lift) yield* down(p, w);
    },
  },
  portal: { doing: 'falling through holes', run: (p, w, item) => crowd(p, w, item, fallThrough) },
  cannon: { doing: 'being a cannonball', run: (p, w, item) => turns(p, w, item, 'toy-cannon', { near: 36, ready: () => item.resting, ride: shot }) },
  skateboard: {
    doing: 'skateboarding',
    run: (p, w, item) => turns(p, w, item, 'toy-skateboard', { near: 30, ready: () => item.resting && Math.abs(item.vx) < 40 * w.scale, ride: skates }),
  },
  pinata: {
    doing: 'hitting the piñata',
    * run(p, w, item) {
      const u = w.scale, there = () => lies(w, item);
      while (there()) {
        const x = around(p, w, item.x, 14), rank = w.pets.filter((o) => o.task === 'toy-pinata' && Math.abs(o.x - item.x) < Math.abs(p.x - item.x)).length;
        if (Math.abs(p.x - x) > 12 * u) yield* goTo(p, w, () => (there() ? x : null), { run: true, gap: 3, patience: 4 });
        if (!there()) return;
        face(p, item.x);
        if (rank > 2 || w.random() < 0.35) { yield* rest(p, w, w.between(0.6, 1.2), { body: 'sit', lookY: -1, eyes: 'wide', mouth: 'open', paw: wave(w.time, 3) ? 'up' : '' }, still); continue; }
        // With its eyes shut, as it should be. So it hits the wrong one at times.
        yield* during(0.7, (t) => { p.dir = wave(t, 4) ? 1 : -1; p.pose = { body: 'stand', eyes: 'shut', paw: 'wave', headY: -1, tail: 2 }; });
        const gap = Math.abs(item.x - p.x), wrong = w.others(p).find((o) => o.task === 'toy-pinata' && o.mode === 'ground' && Math.abs(o.x - p.x) < 20 * u);
        face(p, item.x);
        if (wrong && w.random() < 0.22) {
          yield* during(0.25, () => { p.pose = { body: 'stand', eyes: 'shut', paw: 'up' }; });
          wrong.squash = 1.4;
          for (let k = 0; k < 3; k++) w.above(wrong, 'star', { wave: 12 });
          yield* rest(p, w, 0.8, { body: 'sit', eyes: 'wide', mouth: 'wow', paw: 'lick' }, still); // oops
          continue;
        }
        const jump = leap(p, w, { up: 150, along: Math.min(60, gap / u) * 1.4, turn: p.id === 'ninja' ? 1 : 0, pose: { paw: 'up', eyes: 'shut', lookY: -1 } });
        let hit = false;
        for (let next = jump.next(); !next.done; next = jump.next(yield)) if (!hit && there() && Math.abs(item.x - p.x) < 19 * u && p.y < w.floor - 13 * u) { hit = true; whack(item, w, p.dir, p); p.feel('fun', 0.05); }
      }
    },
  },
  disco: {
    doing: 'at the disco',
    * run(p, w, item) {
      const u = w.scale, there = () => lies(w, item), own = w.pets.indexOf(p), high = headroom(w, 58);
      yield* goTo(p, w, () => (there() ? around(p, w, item.x, 13) : null), { run: true, gap: 3, patience: 6 });
      if (!p.wears) p.wears = { name: 'shades', until: w.time + 26 };
      let k = 0; // how weightless
      const { x } = p;
      while (there()) {
        groove(p, w);
        k = clamp(k + (item.weightless ? 0.012 : -0.02), 0, 1);
        if (k > 0) { // nobody told them about gravity
          const t = w.time * 0.8 + own * 1.9, up = ease(k);
          p.lift = p.lift * (1 - up) + (high * (0.55 + 0.4 * Math.sin(t))) * up * u;
          p.x = x + Math.sin(t * 0.7) * 16 * u * up;
          p.angle += Math.sin(t * 0.55) * 2.6 * up;
          p.pose = { ...p.pose, body: 'hang', walk: 0, run: 0, step: wave(w.time, 3), eyes: wave(t, 0.6) ? 'happy' : 'wide' };
        }
        p.feel('fun', 0.0005);
        yield;
      }
      p.angle = 0; p.stretchTo = 0;
      if (p.lift > 2 * u) yield* down(p, w);
      settle(p);
      yield* leap(p, w, { up: 75, pose: { eyes: 'happy', paw: 'up' } });
    },
  },
  snowcloud: {
    doing: 'playing in the snow',
    * run(p, w, item) {
      const u = w.scale, there = () => lies(w, item);
      let seen = 0;
      while (there()) {
        const hit = item.hit?.[p.id] ?? 0;
        if (hit > seen && w.time - hit < 1) { // in the face
          seen = hit;
          yield* during(0.7, () => { p.pose = { body: 'back', eyes: 'dizzy', mouth: 'wow' }; });
          yield* during(0.5, (t) => { p.dir = wave(t, 16) ? 1 : -1; p.pose = { body: 'stand', eyes: 'shut' }; if (w.random() < 0.5) w.bit('shard', p.x, p.y - 14 * u, { vx: w.between(-50, 50), vy: -w.between(10, 40), gravity: 150, life: 0.5 }); });
          continue;
        }
        const built = item.built ?? 0, builders = w.pets.filter((o) => o.task === 'toy-snowcloud').slice(0, 2);
        if (built < 3 && builders.includes(p)) { // rolls the next part of the snowman
          item.site ??= clamp(item.x + (item.x > (w.left + w.right) / 2 ? -30 : 30) * u, w.left, w.right);
          const side = builders.indexOf(p) ? 1 : -1;
          yield* goTo(p, w, item.site + side * 19 * u, { run: true, gap: 3, patience: 4 });
          face(p, item.site);
          yield* during(1.3, (t) => { p.pose = { body: 'stand', step: 1 + wave(t, 8, 4), paw: wave(t, 5) ? 'wave2' : 'lick', headY: 2, eyes: 'happy' }; if (w.random() < 0.15) w.bit('shard', item.site + w.between(-9, 9) * u, w.floor - 6 * u, { vy: -30, gravity: 120, life: 0.5 }); });
          if (!there()) return;
          item.work = (item.work ?? 0) + 1 / builders.length;
          if (item.work >= 1.9) { item.work = 0; item.built = (item.built ?? 0) + 1; snowman(item, w); p.squash = 0.6; }
          continue;
        }
        const others = w.others(p).filter((o) => o.task === 'toy-snowcloud'), what = w.random();
        if (what < 0.5 && others.length) { // snowballs
          const o = w.pick(others);
          face(p, o.x);
          yield* during(0.45, () => { p.pose = { body: 'sit', headY: 4, paw: 'lick', eyes: 'half', mouth: 'smile' }; });
          face(p, o.x);
          p.squash = 0.4;
          if (there()) toss(w, 'snowball', p, o, (q) => splat(item, w, q));
          yield* rest(p, w, 0.6, { body: 'stand', paw: 'up', eyes: 'happy', mouth: 'open' }, still);
        } else if (what < 0.75) { yield* goTo(p, w, item.x + w.between(-50, 50) * u, { run: true, gap: 4, patience: 2 }); yield* rest(p, w, 1.2, { body: 'sit', lookY: -1, headY: -2, eyes: 'shut', mouth: 'tongue' }, still); } // catches them with its tongue
        else if (p.id === 'penguin' || what < 0.85) { const from = p.x, dir = p.x > (w.left + w.right) / 2 ? -1 : 1; p.dir = dir; yield* during(1, (t) => { p.x = from + dir * ease(t) * 70 * u; p.pose = { body: 'lie', eyes: 'happy', mouth: 'open' }; if (w.random() < 0.3) w.bit('shard', p.x, p.y - 2 * u, { vy: -20, gravity: 90, life: 0.4 }); }); } // slides
        else yield* during(1.5, (t) => { p.pose = { body: 'back', step: wave(t, 5), eyes: 'happy', mouth: 'open' }; }); // an angel
      }
    },
  },
  magichat: {
    doing: 'doing magic',
    * run(p, w, item) {
      const u = w.scale, there = () => lies(w, item), side = Math.sign(p.x - item.x) || 1;
      let seen = item.magic;
      while (there()) {
        const all = w.pets.filter((o) => o.task === 'toy-magichat'), magician = all[Math.floor((item.shows ?? 0) % Math.max(1, all.length))] === p;
        if (item.magic !== seen) { // what happened?
          seen = item.magic;
          yield* leap(p, w, { up: 70, now: true, pose: { eyes: 'wide', mouth: 'wow', paw: 'up' } });
          yield* during(1.6, (t) => { p.dir = wave(t, 1.4) ? 1 : -1; p.pose = { body: 'stand', headY: 3, eyes: 'wide', mouth: wave(t, 3) ? 'wow' : 'open' }; }); // looks itself over
          yield* rest(p, w, 1.2, { ...JOY, paw: 'up' }, still);
          continue;
        }
        const beside = item.x + side * 20 * u, x = magician ? (beside < w.left || beside > w.right ? item.x - side * 20 * u : beside) : around(p, w, item.x, 38);
        if (Math.abs(p.x - x) > 12 * u) { yield* goTo(p, w, () => (there() ? x : null), { run: true, gap: 3, patience: 4 }); continue; }
        face(p, item.x);
        if (!magician || !item.resting || w.time - (item.magic ?? 0) < 6) { yield* rest(p, w, 0.4, { body: 'sit', eyes: 'wide', headX: 1, mouth: wave(w.time, 1) ? 'open' : 'smile' }, still); continue; }
        item.shows = (item.shows ?? 0) + 1;
        yield* during(1.7, (t) => { // abraca… something
          p.holds = { name: 'star', x: 15 + Math.sin(t * 7) * 3, y: -16 + Math.cos(t * 7) * 4 };
          p.pose = { body: 'stand', paw: wave(t, 3) ? 'wave' : 'wave2', eyes: t < 1.1 ? 'shut' : 'wide', mouth: wave(t, 5) ? 'open' : 'flat' };
          item.shake = 0.2;
          if (w.random() < 0.3) w.bit('star', p.x + p.dir * 15 * u, p.y - 16 * u, { vx: p.dir * 25, vy: w.between(-10, 10), life: 0.6 });
        });
        p.holds = null;
        if (there()) PLAYTHINGS.magichat.use(item, w);
      }
    },
  },
  duck: {
    doing: 'following the duck',
    * run(p, w, item) {
      const u = w.scale, there = () => lies(w, item);
      while (there()) {
        const line = w.pets.filter((o) => o.task === 'toy-duck'), place = line.indexOf(p);
        if (item.resting && !item.wound && place === 0) { // somebody has to do it
          yield* goTo(p, w, () => (there() ? item.x - (item.dir ?? 1) * 20 * u : null), { run: true, gap: 3, patience: 4 });
          face(p, item.x);
          item.winding = true;
          try { yield* during(1.5, (t) => { p.pose = { body: 'stand', paw: ['wave', 'wave2', 'lick', 'wave2'][wave(t, 9, 4)], eyes: 'shut', mouth: 'flat', bob: wave(t, 5) }; if (w.random() < 0.1) w.above(p, 'drop'); }); } finally { item.winding = false; }
          item.fast = !item.fast; item.wound = item.fast ? 7 : 9; // too much!
          continue;
        }
        const gap = Math.min(18 * u, (w.right - w.left) / (line.length + 2)), x = clamp(item.x - (item.dir ?? 1) * (26 * u + place * gap), w.left, w.right), d = x - p.x;
        if (Math.abs(d) > 45 * u) { yield* goTo(p, w, () => (there() ? clamp(item.x - (item.dir ?? 1) * (26 * u + place * gap), w.left, w.right) : null), { run: true, gap: 8, patience: 1 }); continue; }
        if (item.quacked && w.time - item.quacked < 0.1 + place * 0.07 && w.time - item.quacked > place * 0.07) { yield* leap(p, w, { up: 60, pose: { eyes: 'happy' } }); continue; }
        const steps = item.steps ?? 0, moving = Math.abs(d) > 2 * u; // left, right, left, right
        if (moving) { p.dir = Math.sign(d); p.x += clamp(d * 4, -55 * u, 55 * u) * (yield); } else { p.dir = item.dir ?? 1; yield; }
        p.lift = Math.abs(Math.sin(steps * Math.PI)) * (item.wound ? 3 : 0) * u;
        p.angle = item.wound ? Math.sin(steps * Math.PI) * 0.16 : 0;
        p.pose = { body: item.wound ? 'stand' : 'sit', walk: item.wound ? 1 + (Math.floor(steps * 4) % 8) : 0, paw: 'wave2', eyes: item.fast ? 'wide' : 'happy', mouth: 'open', tail: Math.sin(steps * 6) * 2 };
      }
      settle(p);
    },
  },
  bigball: {
    doing: 'playing with a giant ball',
    * run(p, w, item) {
      const u = w.scale, there = () => lies(w, item);
      let seen = 0;
      while (there()) {
        const over = item.over?.[p.id] ?? 0;
        if (over > seen) { // flat as a pancake
          seen = over;
          p.stretchTo = -0.72; p.lift = 0; p.angle = 0;
          yield* during(1.5, (t) => { p.pose = { body: 'lie', eyes: t < 1 ? 'dizzy' : 'wide', mouth: 'flat' }; });
          p.stretchTo = 0; // plop!
          for (let k = 0; k < 3; k++) w.above(p, 'star', { wave: 12 });
          yield* leap(p, w, { up: 90, now: true, pose: { eyes: 'wide', mouth: 'wow' } });
          continue;
        }
        const low = item.y > w.floor - 24 * u, riding = item.user && item.user.task === 'toy-bigball' && w.pets.includes(item.user);
        if (!riding && low && Math.abs(item.x - p.x) < 34 * u && w.random() < 0.3 && headroom(w) > 30) { // up on top, and run
          item.user = p;
          try {
            const from = p.x;
            yield* during(0.5, (t) => { const k = ease(t / 0.5); p.x = from + (item.x - from) * k; p.lift = (34 * k + Math.sin(k * Math.PI) * 14) * u; p.pose = { body: 'stand', run: 2, bob: 1, paw: 'up', eyes: 'wide' }; });
            for (let t = 0; t < 5.5 && there() && item.y > w.floor - 40 * u;) {
              const want = (item.x > w.right - 45 * u ? -1 : item.x < w.left + 45 * u ? 1 : Math.sign(item.vx) || p.dir) * 52 * u;
              const dt = yield;
              t += dt;
              item.vx += (want - item.vx) * dt * 2;
              p.x = clamp(item.x + Math.sin(t * 3.1) * 4 * u, w.left, w.right); p.lift = w.floor - item.y + 17 * u; p.dir = -Math.sign(item.vx) || 1;
              p.angle = Math.sin(t * 3.1) * 0.22;
              p.pose = { body: 'stand', run: 1 + wave(t, 13, 6), paw: 'up', eyes: t > 4 ? 'wide' : 'happy', mouth: 'open' };
            }
          } finally { item.user = null; }
          p.angle = 0;
          yield* down(p, w);
          p.feel('fun', 0.2);
          continue;
        }
        if (low && Math.abs(item.vx) < 60 * u) { // push!
          const side = Math.sign(p.x - item.x) || 1;
          const at = yield* goTo(p, w, () => (there() ? item.x + side * 22 * u : null), { run: true, gap: 5, patience: 2, pose: { eyes: 'wide' } });
          if (!there() || (item.over?.[p.id] ?? 0) > seen) continue;
          if (at) { p.dir = -side; yield* during(0.3, (t) => { p.pose = { body: 'stand', step: 1 + wave(t, 14, 4), paw: 'wave2', headY: 2, eyes: 'shut' }; }); item.vx = -side * w.between(60, 120) * u; if (w.random() < 0.3) item.vy = -w.between(80, 150) * u; w.puff(p.x, p.y, 3); p.squash = 0.4; }
        }
        face(p, item.x);
        const coming = item.vx * (p.x - item.x) > 0 && Math.abs(p.x - item.x) < 55 * u && Math.abs(item.vx) > 40 * u;
        if (coming && w.random() < 0.5) yield* goTo(p, w, () => (there() && (item.over?.[p.id] ?? 0) <= seen ? p.x + Math.sign(item.vx) * 50 * u : null), { run: true, patience: 0.8, pose: { eyes: 'wide', mouth: 'wow' } }); // run!
        else yield* rest(p, w, 0.3, { body: 'sit', eyes: coming ? 'wide' : 'happy', mouth: 'open', lookY: low ? 0 : -1 }, still);
      }
      p.stretchTo = 0;
      if (p.lift) yield* down(p, w);
    },
  },
};

/** As many at once as want to, only not all in the same moment. */
function* crowd(p, w, item, ride) {
  const there = () => lies(w, item);
  while (there()) {
    if (!item.resting || (item.next ?? 0) > w.time || w.random() < 0.3) {
      const x = around(p, w, item.x, 28);
      if (Math.abs(p.x - x) > 60 * w.scale) yield* goTo(p, w, () => (there() ? x : null), { run: true, gap: 4, patience: 3 });
      face(p, item.x);
      yield* rest(p, w, 0.5, { body: 'sit', headY: 2, eyes: 'wide', mouth: 'open' }, still);
      continue;
    }
    item.next = w.time + 0.9;
    yield* ride(p, w, item, there);
    Object.assign(p, { fade: 1, size: 1 });
    p.feel('fun', 0.15);
    if (there()) yield* rest(p, w, 0.6, JOY, still);
  }
}

/** Three balls of snow. Then it comes alive. */
function snowman(item, w) {
  const u = w.scale;
  w.puff(item.site, w.floor, 7);
  if (item.man) { item.man.name = `snowman${item.built}`; if (item.built === 3) { item.man.awake = 0; confetti(w, item.site, w.floor - 40 * u, 16); } return; }
  const man = item.man = { name: 'snowman1', rooted: true, x: item.site, y: w.floor, angle: 0, gone: false, step(dt) {
    man.y = w.floor;
    if (!w.items.includes(item)) { man.gone = true; for (let k = 0; k < 10; k++) w.bit('drop', man.x + w.between(-9, 9) * u, w.floor - w.between(2, 30) * u, { gravity: 90, life: 0.7 }); return; }
    if (man.awake === undefined) return;
    man.awake += dt;
    if (man.awake < 1) { man.angle = Math.sin(man.awake * 50) * 0.08; return; }
    const beat = (man.awake - 1) * 1.5;
    man.y = w.floor - Math.abs(Math.sin(beat * Math.PI)) * 9 * u; // hops about
    man.angle = Math.sin(beat * Math.PI) * 0.16;
    man.x = clamp(item.site + Math.sin(man.awake * 0.5) * 60 * u, w.left, w.right);
    if (w.random() < dt) w.bit('note', man.x, man.y - 42 * u, { vy: -14, wave: 8 });
  } };
  w.scenery.push(man);
}

/** Everyone nearby gives way, or at least looks up. */
function stir(p, w, reach) {
  for (const o of w.others(p)) {
    if (!o.free || o.duo?.members || Math.abs(o.x - p.x) > reach * w.scale || o.task === 'awe') continue;
    o.start('awe', awe(o, w, p), { firm: true, doing: `amazed by ${w.nameOf(p)}` });
  }
}
function* awe(o, w, p) {
  face(o, p.x);
  w.above(o, 'alert', { wave: 0, vy: -6 });
  yield* leap(o, w, { up: 70, now: true, pose: { eyes: 'wide', mouth: 'wow' } });
  if (!BRAVE.includes(o.id)) yield* goTo(o, w, o.x + (Math.sign(o.x - p.x) || 1) * 55 * w.scale, { run: true, patience: 1.5, pose: { eyes: 'wide', mouth: 'wow' } });
  face(o, p.x);
  yield* rest(o, w, 1.6, { body: 'sit', eyes: 'wide', lookY: -1, headY: -1, mouth: 'open' }, still);
}

/** What the new treats do to whoever eats them. */
export const sweetEffects = {
  /** It goes on popping, inside. */
  * popcorn(p, w) {
    const u = w.scale, pop = (n) => { for (let k = 0; k < n; k++) w.bit('popped', p.x, p.y - p.lift - 14 * u, { vx: w.between(-55, 55), vy: -w.between(40, 110), gravity: 170, life: w.between(0.7, 1.2) }); };
    yield* during(1.2, (t) => { p.stretchTo = Math.sin(t * 40) * 0.05 * t; p.pose = { body: 'sit', eyes: 'wide', mouth: 'flat', headY: 1 }; });
    p.stretchTo = 0;
    for (let i = 0; i < 9; i++) {
      pop(2 + i / 2);
      p.dir = w.random() < 0.5 ? -1 : 1;
      yield* leap(p, w, { up: 50 + i * 9, along: w.between(0, 45), turn: i % 3 === 2 ? 1 : 0, now: true, pose: { body: 'hang', eyes: i % 2 ? 'wide' : 'happy', mouth: 'wow' } });
    }
    pop(24); p.squash = 1;
    yield* rest(p, w, 1.4, { body: 'back', eyes: 'dizzy', mouth: 'tongue' }, still);
    p.feel('fun', 0.25);
  },
  /** So sour that it folds up. */
  * lemon(p, w) {
    const u = w.scale;
    yield* during(0.7, () => { p.pose = { body: 'sit', eyes: 'happy', mouth: 'chew' }; });
    p.stretchTo = -0.6; p.size = 0.7;
    yield* during(1.3, (t) => { p.angle = Math.sin(t * 50) * 0.07; p.pose = { body: 'sit', eyes: 'shut', mouth: 'flat', headY: 2, ears: 1 }; if (w.random() < 0.2) w.above(p, 'drop', { vx: w.between(-30, 30) }); });
    p.stretchTo = 0.25; p.size = 1.15; // and unfolds
    w.above(p, 'alert', { wave: 0 });
    yield* during(1.5, (t) => { p.angle = ease(t / 1.5) * 6 * Math.PI * p.dir; p.lift = Math.sin((t / 1.5) * Math.PI) * headroom(w, 36) * u; p.pose = { body: 'hang', eyes: 'wide', mouth: 'tongue', paw: 'up' }; if (w.random() < 0.3) w.bit('puff2', p.x, p.y - p.lift - 12 * u, { vx: w.between(-60, 60), vy: w.between(-60, 20), life: 0.6 }); });
    Object.assign(p, { lift: 0, angle: 0, stretchTo: 0, size: 1, squash: 0.8 });
    yield* during(1.6, (t) => { p.pose = { body: 'sit', eyes: wave(t, 6) ? 'shut' : 'half', mouth: 'tongue', paw: 'lick', headX: wave(t, 5) }; });
    p.feel('fun', 0.2);
  },
  /** Too many bubbles. They have to get out. */
  * fizz(p, w) {
    const u = w.scale, foam = () => w.bit(w.pick(['soap2', 'puff3', 'soap2']), p.x - p.dir * 9 * u, p.y - p.lift - 8 * u, { vx: -p.dir * w.between(20, 70), vy: w.between(-10, 45), life: 0.7 });
    yield* during(1.6, (t) => { p.size = 1 + 0.25 * ease(t / 1.6); p.angle = Math.sin(t * (10 + t * 18)) * 0.06; p.pose = { body: 'sit', eyes: 'wide', mouth: 'flat', headY: -1 }; if (w.random() < 0.2) w.above(p, 'soap2'); });
    const high = headroom(w, 80), start = p.x;
    let last = start;
    yield* during(4, (t) => { // like a balloon that nobody tied up
      const k = t / 4, up = Math.min(1, k * 5) * Math.min(1, (1 - k) * 4);
      p.x = clamp(start + Math.sin(t * 2.6) * 95 * u * Math.min(1, k * 3) + Math.sin(t * 7) * 14 * u, w.left, w.right);
      p.lift = up * high * (0.6 + 0.4 * Math.sin(t * 4.3)) * u;
      if (Math.abs(p.x - last) > 0.5) p.dir = Math.sign(p.x - last);
      last = p.x;
      p.angle = Math.sin(t * 5.1) * 1.2 + t * 2.2 * Math.min(1, k * 3);
      p.size = 1.25 - 0.25 * k;
      p.pose = { body: 'hang', step: wave(t, 9), eyes: 'wide', mouth: 'wow', paw: 'up' };
      foam(); foam();
    });
    Object.assign(p, { angle: 0, size: 1 });
    yield* down(p, w);
    yield* rest(p, w, 0.8, { body: 'sit', eyes: 'half', mouth: 'flat' }, still);
    p.stretchTo = 0.14; // one more
    yield* during(0.6, () => { p.pose = { body: 'sit', eyes: 'shut', mouth: 'wow', headY: -2 }; });
    p.stretchTo = 0;
    w.above(p, 'rainbow', { vy: -20, vx: p.dir * 14, wave: 0, life: 2 });
    yield* rest(p, w, 1.2, { ...JOY, paw: 'lick' }, still); // excuse me
    p.feel('fun', 0.25);
  },
  /** One slice, and it is as big as a house. */
  * bigcake(p, w) {
    const u = w.scale, most = clamp((w.area.height / u - 8) / 36, 1.2, 3);
    for (let k = 1; k <= 3; k++) { p.size = 1 + ((most - 1) * k) / 3; p.squash = 0.6; w.puff(p.x, p.y, 6); stir(p, w, 120); yield* rest(p, w, 0.55, { body: 'stand', eyes: 'wide', mouth: 'wow', headY: 1 }, still); }
    const dir = p.x > (w.left + w.right) / 2 ? -1 : 1;
    p.dir = dir;
    for (let i = 0; i < 6; i++) { // the ground shakes
      const edge = (most - 1) * 14 * u, from = p.x, to = clamp(from + dir * 26 * u, Math.min(w.left + edge, (w.left + w.right) / 2), Math.max(w.right - edge, (w.left + w.right) / 2)); // all of it stays on the screen
      yield* during(0.55, (t) => { const k = ease(t / 0.55); p.x = from + (to - from) * k; p.lift = Math.sin(k * Math.PI) * 5 * u; p.pose = { body: 'stand', walk: 1 + Math.floor(k * 7), eyes: 'happy', mouth: 'open', paw: 'up' }; });
      p.lift = 0; p.squash = 0.35;
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) w.bit('dust', p.x + s * 16 * u, p.y, { vx: s * w.between(20, 60), vy: -w.between(4, 20), life: 0.6 });
      for (const o of w.pets) if (o !== p && o.mode === 'ground' && !o.lift) o.squash = 0.8;
      if (i % 2 === 0) stir(p, w, 130);
    }
    yield* during(1.5, (t) => { p.stretchTo = 0.08; p.pose = { body: 'stand', eyes: 'happy', mouth: 'wow', paw: 'up', headY: -2 }; if (w.random() < 0.3) w.bit('note', p.x + p.dir * 20 * u, p.y - 22 * most * u, { vx: p.dir * 40, vy: w.between(-20, 10), wave: 5 }); if (wave(t, 10)) p.angle = 0.02; else p.angle = -0.02; }); // RAWR
    Object.assign(p, { stretchTo: 0, angle: 0 });
    while (p.size > 1.02) { w.above(p, 'huff'); p.size = Math.max(1, p.size - most / 5); p.squash = 0.5; yield* rest(p, w, 0.4, { body: 'sit', eyes: 'wide', mouth: 'flat' }, still); } // hic… hic…
    p.size = 1;
    yield* rest(p, w, 1, { ...JOY, mouth: 'tongue' }, still);
    p.feel('fun', 0.35);
  },
  /** Small enough to ride on a friend. */
  * tinytea(p, w) {
    const u = w.scale;
    yield* during(0.8, (t) => { p.size = 1 - 0.65 * ease(t / 0.8); p.pose = { body: 'sit', eyes: 'wide', mouth: 'wow' }; if (w.random() < 0.3) w.bit('star', p.x + w.between(-10, 10) * u, p.y - 12 * u, { life: 0.5 }); });
    p.size = 0.35;
    for (let i = 0; i < 4; i++) { yield* goTo(p, w, clamp(p.x + (i % 2 ? -1 : 1) * w.between(35, 80) * u, w.left, w.right), { run: true, gap: 4, patience: 1.2, pose: { eyes: 'happy' } }); w.above(p, 'note'); } // squeak
    const horse = w.others(p).filter((o) => o.mode === 'ground' && !o.lift && o.task !== 'eat').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    if (horse) {
      yield* goTo(p, w, () => (horse.mode === 'ground' ? horse.x : null), { run: true, gap: 8, patience: 3 });
      const from = p.x, top = () => (['lie', 'back'].includes(horse.pose.body) ? 17 : 28) * horse.shown.size * u + horse.lift, on = () => w.pets.includes(horse) && horse.mode === 'ground' && Math.abs(horse.x - p.x) < 60 * u;
      yield* during(0.4, (t) => { const k = ease(t / 0.4); p.x = from + (horse.x - from) * k; p.lift = k * top() + Math.sin(k * Math.PI) * 10 * u; p.pose = { body: 'hang', eyes: 'wide' }; });
      for (let t = 0; t < 5 && on();) { p.x = horse.x; p.dir = horse.dir; p.lift += (top() - p.lift) * 0.4; p.pose = { body: 'sit', paw: wave(t, 3) ? 'up' : 'wave', eyes: 'happy', mouth: 'open' }; if (w.random() < 0.015) w.above(p, 'heart'); t += yield; }
      w.closer(p, horse, 0.06);
      yield* down(p, w);
    } else yield* during(3, (t) => { p.pose = { body: 'stand', paw: wave(t, 4) ? 'up' : 'wave', eyes: 'happy', mouth: 'open', step: 1 + wave(t, 8, 4) }; });
    p.size = 1; p.squash = 1;
    w.puff(p.x, p.y - 8 * u, 7);
    yield* leap(p, w, { up: 90, now: true, pose: { eyes: 'wide', paw: 'up' } });
    p.feel('fun', 0.25);
  },
  /** Now it is made of rubber. */
  * jelly(p, w) {
    const u = w.scale, high = headroom(w, 95);
    let dir = p.x > (w.left + w.right) / 2 ? -1 : 1;
    yield* during(0.9, (t) => { p.stretchTo = Math.sin(t * 16) * 0.22; p.pose = { body: 'sit', eyes: 'wide', mouth: 'wow' }; });
    for (let i = 0; i < 8; i++) {
      const up = high * Math.min(1, 0.3 + i * 0.13) * (i === 7 ? 0.4 : 1), seconds = 2 * Math.sqrt((2 * Math.max(8, up)) / 520);
      p.squash = 1.2;
      yield* during(seconds, (t) => {
        const k = Math.min(1, t / seconds);
        p.x += dir * 95 * u / 60;
        if (p.x >= w.right || p.x <= w.left) { dir *= -1; p.x = clamp(p.x, w.left, w.right); p.squash = 0.9; w.bit('star', p.x, p.y - p.lift - 10 * u); }
        p.dir = dir;
        p.lift = 4 * up * k * (1 - k) * u;
        p.stretchTo = Math.abs(1 - 2 * k) * 0.25 - 0.05;
        p.angle = i % 3 === 2 ? ease(k) * 2 * Math.PI * dir : 0;
        p.pose = { body: 'hang', eyes: i > 4 ? 'dizzy' : 'happy', mouth: 'open', paw: 'up' };
      });
      p.lift = 0; p.angle = 0;
      for (let k = 0; k < 5; k++) w.bit('puff6', p.x, p.y - 2 * u, { vx: w.between(-45, 45), vy: -w.between(10, 40), gravity: 120, life: 0.5 });
    }
    yield* during(1.6, (t) => { p.stretchTo = Math.sin(t * 18) * 0.2 * (1 - t / 1.6); p.pose = { body: 'sit', eyes: 'dizzy', mouth: 'tongue' }; });
    p.stretchTo = 0;
    p.feel('fun', 0.3);
  },
};
