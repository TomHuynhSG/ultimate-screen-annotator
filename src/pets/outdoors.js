// More toys: the weather, a butterfly and a trampoline. See toys.js for how toys work.
import { around, clamp, dancing, down, during, ease, face, goTo, hearts, leap, rest, wave } from './moves.js';

const still = { watch: false, tail: 4 };
const JOY = { body: 'sit', eyes: 'happy', mouth: 'open' };

/** Stays where it was put, but not too low, and drifts a little. */
function hangs(i, w, dt, low) {
  const u = w.scale, edge = 14 * u;
  i.vx *= Math.exp(-dt * 3); i.vy *= Math.exp(-dt * 3);
  i.x = clamp(i.x + i.vx * dt, w.area.x + edge, w.area.x + w.area.width - edge);
  i.y += i.vy * dt;
  const lowest = Math.max(w.area.y + 16 * u, w.floor - low * u);
  if (i.y > lowest) i.y += (lowest - i.y) * (1 - Math.exp(-dt * 2.5));
  i.y = Math.max(i.y, w.area.y + 14 * u);
}

/** Flowers come up under the sun, and in the rain. */
function flower(w, x) {
  if (w.scenery.filter((s) => s.sprouted).length >= 6 || x < w.left || x > w.right) return;
  const f = { name: 'flower1', sprouted: true, rooted: true, x, y: w.floor, age: 0, gone: false, step(dt) { f.age += dt; f.name = `flower${Math.min(4, 1 + Math.floor(f.age / 1.3))}`; f.gone = f.age > 16; } };
  w.scenery.push(f);
}

const under = (p, i, u, wide = 17) => Math.abs(p.x - i.x) < wide * u;

export const OUTDOOR_TOYS = {
  sun: {
    lasts: 32, floats: true,
    step(i, w, dt) {
      hangs(i, w, dt, 85);
      i.look = i.night ? 'fullmoon' : 'sun';
      i.angle = i.night ? 0 : Math.sin(w.time * 0.9) * 0.3;
      if (!i.night && w.random() < dt * 0.6) flower(w, i.x + w.between(-60, 60) * w.scale);
      if (w.random() < dt * 4) w.bit(i.night ? 'star' : 'spark', i.x + w.between(-20, 20) * w.scale, i.y + w.between(-18, 18) * w.scale, { vy: i.night ? -2 : 9, life: 0.8 });
    },
    use(i, w) { // day and night
      i.night = !i.night;
      i.born = w.time;
      for (let k = 0; k < 10; k++) w.bit(i.night ? 'star' : 'spark', i.x, i.y, { vx: w.between(-45, 45), vy: w.between(-45, 45), life: 0.8 });
    },
  },
  raincloud: {
    lasts: 28, floats: true,
    step(i, w, dt) {
      const u = w.scale;
      hangs(i, w, dt, 75);
      const far = w.floor - i.y - 8 * u;
      if (w.random() < dt * 22) w.bit('rain', i.x + w.between(-12, 12) * u, i.y + 7 * u, { vx: 0, vy: 95, life: Math.min(1.6, far / (95 * u)) });
      if (w.random() < dt * 5) w.bit('splash', i.x + w.between(-12, 12) * u, w.floor - 1.5 * u, { vy: -5, life: 0.25 });
      if (w.random() < dt * 0.4) flower(w, i.x + w.between(-14, 14) * u);
      const sun = w.items.find((s) => s.type === 'sun' && !s.night);
      if (sun && !i.bow) { // rain and sun together
        i.bow = { name: 'rainbow2', x: 0, y: 0, gone: false, step() { i.bow.x = (sun.x + i.x) / 2; i.bow.y = w.floor - 28 * u; if (!w.items.includes(sun) || !w.items.includes(i) || sun.night) { i.bow.gone = true; i.bow = null; } } };
        i.bow.step();
        w.scenery.push(i.bow);
      }
    },
    use(i, w) { // thunder!
      const u = w.scale;
      const bolt = { name: 'bolt', x: i.x, y: i.y + 18 * u, front: true, age: 0, gone: false, step(dt) { bolt.age += dt; bolt.gone = bolt.age > 0.28; } };
      w.scenery.push(bolt);
      for (let k = 0; k < 7; k++) w.bit('spark', i.x, i.y + 28 * u, { vx: w.between(-50, 50), vy: w.between(-20, 40), life: 0.4 });
      for (const p of w.pets) if (p.free && !p.duo?.members) p.start('thunder', thunder(p, w, i), { firm: true, doing: 'hearing thunder' });
    },
  },
  butterfly: {
    lasts: 50, floats: true,
    step(i, w, dt) {
      const u = w.scale, c = w.passive || w.overBar || w.mouseLeft ? null : w.cursor;
      i.age = (i.age ?? w.random() * 5) + dt;
      i.look = wave(i.age, i.on ? 2 : 9) ? 'butterfly1' : 'butterfly2';
      if (i.on) { // on somebody's nose
        const p = i.on;
        if (w.time > i.until || !w.pets.includes(p) || p.mode !== 'ground' || p.lift) { i.on = null; i.rested = w.time; i.goal = null; } else { i.x = p.x + p.dir * 4 * u; i.y = p.y - 31 * u; return; }
      }
      const follow = c && Math.hypot(c.x - i.x, c.y - i.y) < 110 * u && w.has(c); // it likes your mouse
      if (!i.goal || Math.hypot(i.goal.x - i.x, i.goal.y - i.y) < 7 * u) i.goal = { x: w.someX(), y: w.floor - w.between(28, 62) * u };
      const to = follow ? { x: c.x + Math.sin(i.age * 3) * 12 * u, y: c.y - 8 * u + Math.cos(i.age * 2.3) * 7 * u } : i.goal, d = Math.hypot(to.x - i.x, to.y - i.y) || 1, speed = (follow ? 55 : 24) * u * Math.min(1, d / (8 * u));
      i.x += ((to.x - i.x) / d) * speed * dt; i.y += ((to.y - i.y) / d) * speed * dt + Math.sin(i.age * 8) * 9 * u * dt;
      i.x = clamp(i.x, w.left, w.right); i.y = clamp(i.y, w.area.y + 6 * u, w.floor - 8 * u);
      if (follow || w.time - (i.rested ?? i.born) < 7) return;
      const seat = w.pets.find((p) => p.task === 'toy-butterfly' && p.mode === 'ground' && !p.lift && Math.abs(p.x - i.x) < 22 * u && i.y > p.y - 60 * u && !w.items.some((o) => o.on === p));
      if (seat) { i.on = seat; i.until = w.time + 3; }
    },
    use(i, w) { // and another one
      if (w.items.filter((o) => o.type === 'butterfly').length < 6) Object.assign(w.item('butterfly', i.x, i.y), { born: i.born });
      for (let k = 0; k < 5; k++) w.bit('spark', i.x, i.y, { vx: w.between(-30, 30), vy: w.between(-30, 10), life: 0.5 });
      i.on = null; i.goal = null;
    },
  },
  trampoline: {
    lasts: 45,
    step(i, w, dt) { i.dent = Math.max(0, (i.dent ?? 0) - dt * 5); i.look = i.dent > 0.4 ? 'trampoline2' : 'trampoline'; },
    use(i, w) { // up with whoever is on it, or near it
      i.dent = 1;
      const u = w.scale;
      w.puff(i.x, w.floor, 5);
      for (const p of w.pets) {
        if (!['ground'].includes(p.mode) || !under(p, i, u, 20) || p.task === 'goodbye') continue;
        const { lift } = p;
        p.lift = 0; p.stop();
        p.y -= Math.max(lift, 1);
        w.dropPet(p);
        Object.assign(p, { vy: -Math.min(w.between(230, 290), Math.sqrt(860 * Math.max(10, w.area.height / u - 60))) * u, vx: w.between(-14, 14) * u });
      }
    },
  },
};

function* thunder(p, w, i) {
  const u = w.scale;
  if (['dragon', 'ninja', 'robot', 'kangaroo', 'spider'].includes(p.id)) { // brave
    yield* leap(p, w, { up: 60, now: true, pose: { eyes: 'wide' } });
    face(p, i.x);
    yield* rest(p, w, 1.3, { body: 'stand', paw: 'up', eyes: 'happy', mouth: 'open', lookY: -1 }, still); // again!
    return;
  }
  w.above(p, 'alert', { vy: -6, wave: 0 });
  yield* leap(p, w, { up: 120, now: true, pose: { eyes: 'wide', mouth: 'wow', ears: 1, paw: 'up' } });
  const friend = w.others(p).filter((o) => o.mode === 'ground').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
  if (friend) yield* goTo(p, w, friend.x + (Math.sign(p.x - friend.x) || 1) * 15 * u, { run: true, gap: 3, patience: 2, pose: { eyes: 'wide' } }); // to be scared together
  yield* during(1.2, (t) => { p.pose = { body: 'lie', eyes: 'shut', ears: 1, bob: wave(t, 14) }; });
}

/** In the sun everyone does what does it good. At night most of them doze off. */
function* bask(p, w, item) {
  const u = w.scale, there = () => w.items.includes(item) && w.carry?.item !== item;
  while (there()) {
    const x = around(p, w, item.x, 13);
    if (Math.abs(p.x - x) > 16 * u) yield* goTo(p, w, () => (there() ? around(p, w, item.x, 13) : null), { run: Math.abs(p.x - x) > 60 * u, gap: 3, patience: 6 });
    if (!there()) break;
    face(p, item.x);
    const was = item.night, seconds = w.between(2.5, 4), on = () => there() && Boolean(item.night) === Boolean(was);
    if (was) {
      if (p.id === 'ghost') yield* during(seconds, (t) => { p.pose = { body: 'stand', paw: wave(t, 2) ? 'up' : 'wave', eyes: 'happy', mouth: 'open', tail: Math.sin(t * 5) * 2 }; p.dir = wave(t, 1) ? 1 : -1; if (w.random() < 0.06) w.bit(w.pick(['wisp1', 'wisp2']), p.x + w.between(-14, 14) * u, p.y - 12 * u, { vy: -14, wave: 9, life: 1.2 }); }); // its time of day
      else if (p.id === 'ninja') yield* during(seconds, (t) => { p.pose = { body: 'stand', paw: wave(t, 3) ? 'wave2' : 'lick', eyes: 'half', tail: Math.sin(t * 4) * 2 }; });
      else {
        yield* during(1.4, () => { p.pose = { body: 'sit', lookY: -1, eyes: 'wide', headY: -1 }; });
        for (let t = 0; on() && t < seconds + 3;) { p.pose = { body: 'lie', headY: 2, eyes: 'shut', ears: 1, mouth: 'flat', bob: wave(t, 0.7) }; p.feel('energy', 0.0008); if (w.random() < 0.012) w.above(p, 'zzz', { vy: -9, wave: 5, life: 2 }); t += yield; }
      }
      continue;
    }
    if (['fox', 'dog', 'cat', 'robot', 'axolotl', 'kangaroo', 'koala', 'spider'].includes(p.id) && !p.wears) p.wears = { name: 'shades', until: w.time + 14 };
    switch (p.id) {
      case 'slime': // melts
        yield* during(seconds, (t) => { p.stretchTo = -0.27 * ease(t / 2); p.pose = { body: 'lie', eyes: t > 1.5 ? 'dizzy' : 'half', mouth: 'tongue' }; if (w.random() < 0.05) w.bit('puff4', p.x + w.between(-12, 12) * u, p.y - 5 * u, { vy: 8, life: 0.4 }); });
        yield* during(0.8, (t) => { p.stretchTo = -0.27 * (1 - ease(t / 0.8)); p.pose = { body: 'sit', eyes: 'happy' }; });
        p.stretchTo = 0;
        break;
      case 'ghost': p.fade = 0.35; yield* during(seconds, (t) => { p.pose = { body: 'sit', eyes: 'happy', headX: Math.round(Math.sin(t * 2) * 2) }; }); break; // one can see right through it
      case 'robot': yield* during(seconds, (t) => { p.pose = { body: 'sit', paw: 'up', eyes: 'happy', tail: wave(t, 3) * 2 }; p.feel('energy', 0.001); if (w.random() < 0.05) w.above(p, 'spark'); }); break; // charges
      case 'penguin': yield* during(seconds, (t) => { p.pose = { body: 'sit', paw: wave(t, 6) ? 'wave' : 'wave2', eyes: 'half', mouth: 'tongue' }; if (w.random() < 0.04) w.above(p, 'drop', { gravity: 60 }); }); break; // so hot
      case 'ninja': yield* during(seconds, (t) => { p.lift = (5 + Math.sin(t * 2.4) * 1.5) * u * Math.min(ease(t), ease(seconds - t)); p.pose = { body: 'sit', eyes: 'shut', mouth: 'flat', paw: 'lick' }; }); p.lift = 0; break; // meditates
      case 'dog': case 'dragon': case 'kangaroo': yield* during(seconds, (t) => { p.pose = { body: 'back', eyes: 'happy', mouth: 'open', step: wave(t, 2) }; }); break;
      case 'book': yield* during(seconds, (t) => { p.pose = { body: 'sit', paw: wave(t, 3) ? 'hat' : 'lick', eyes: 'half' }; if (w.random() < 0.01) w.above(p, 'drop', { gravity: 60 }); }); break; // fans himself with his hat
      case 'bunny': case 'lamb': yield* during(seconds, (t) => { p.pose = { ...JOY, headY: wave(t, 2) * 2, tail: wave(t, 3) }; if (w.random() < 0.01) w.above(p, 'heart'); }); break;
      default: yield* during(seconds, (t) => { p.pose = { body: 'lie', eyes: 'shut', headY: 1, tail: wave(t, 1) * 2, bob: wave(t, 0.6) }; });
    }
    p.fade = 1;
    p.feel('fun', 0.05);
  }
  Object.assign(p, { lift: 0, stretchTo: 0, fade: 1 });
}

/** Some cannot get enough of the rain, some hold an umbrella, and the cat… */
function* wet(p, w, item) {
  const u = w.scale, there = () => w.items.includes(item) && w.carry?.item !== item;
  const loves = ['axolotl', 'penguin', 'dog', 'slime', 'ghost'].includes(p.id), hates = ['cat', 'robot'].includes(p.id);
  while (there()) {
    if (w.scenery.some((s) => s.name === 'rainbow2') && w.random() < 0.4) { p.holds = null; yield* rest(p, w, 2, { body: 'sit', lookY: -1, eyes: 'love', mouth: 'open' }, still); continue; }
    if (hates) {
      if (under(p, item, u, 24)) {
        w.above(p, 'huff');
        const side = p.x + 45 * u > w.right ? -1 : p.x - 45 * u < w.left ? 1 : Math.sign(p.x - item.x) || 1;
        yield* goTo(p, w, item.x + side * 46 * u, { run: true, gap: 3, patience: 3, pose: { eyes: 'wide', ears: 1 } });
        yield* during(0.7, (t) => { p.dir = wave(t, 16) ? 1 : -1; p.pose = { body: 'stand', eyes: 'shut' }; if (w.random() < 0.5) w.bit('drop', p.x, p.y - 14 * u, { vx: w.between(-60, 60), vy: -w.between(10, 40), gravity: 160, life: 0.5 }); }); // shakes it off
      }
      face(p, item.x);
      yield* rest(p, w, 1.4, { body: 'sit', eyes: 'half', mouth: 'flat', lookY: -1 }, still);
      continue;
    }
    const x = around(p, w, item.x, loves ? 6 : 16), spot = loves ? item.x + (x - item.x) * 0.45 : x;
    if (Math.abs(p.x - spot) > 9 * u) yield* goTo(p, w, () => (there() ? spot : null), { run: true, gap: 3, patience: 5 });
    if (!there()) break;
    if (loves) {
      yield* during(0.55 * 4, (t) => { // jumps in the puddles
        const k = (t % 0.55) / 0.55;
        p.lift = Math.sin(k * Math.PI) * 11 * u;
        p.pose = { body: 'stand', paw: 'up', run: k < 0.6 ? 2 : 4, bob: 1, eyes: 'happy', mouth: 'open', tail: k < 0.5 ? 2 : -1 };
        if (k > 0.92 && w.random() < 0.8) { p.squash = 0.3; for (const s of [-1, 1]) w.bit('drop', p.x + s * 6 * u, p.y - 2 * u, { vx: s * w.between(15, 45), vy: -w.between(20, 45), gravity: 170, life: 0.5 }); }
      });
      p.lift = 0;
      if (p.id === 'slime') yield* during(1.6, (t) => { p.stretchTo = 0.24 * Math.sin((t / 1.6) * Math.PI); p.pose = { body: 'sit', mouth: 'wow', eyes: 'happy', lookY: -1, headY: -2 }; }); // drinks it up
      p.stretchTo = 0;
      p.feel('fun', 0.06);
    } else if (p.id === 'dragon' && w.random() < 0.6) { // it is not afraid of a cloud
      yield* during(1.2, () => { p.pose = { body: 'stand', headY: -3, eyes: 'shut', mouth: 'open', wings: 1 }; if (w.random() < 0.3) w.bit('flame', p.x + p.dir * 9 * u, p.y - 27 * u, { vx: w.between(-10, 10), vy: -w.between(40, 80), life: 0.6 }); });
      w.above(p, 'steam', { vy: -20 });
      yield* rest(p, w, 1.2, { body: 'sit', eyes: 'half', mouth: 'flat' }, still);
    } else {
      const top = ['bunny', 'kangaroo', 'spider', 'book'].includes(p.id) ? -37 : -30;
      yield* during(3, (t) => { p.holds = { name: p.id === 'bunny' ? 'leaf' : 'umbrella', x: 12, y: top + wave(t, 1) * 0.5, angle: Math.sin(t * 2) * 0.05 }; p.pose = { body: 'sit', paw: 'wave2', eyes: t % 2 < 1.2 ? 'happy' : 'open', lookY: -1 }; });
    }
  }
  Object.assign(p, { holds: null, lift: 0, stretchTo: 0 });
}

function* flutter(p, w, item) {
  const u = w.scale, all = () => w.items.filter((i) => i.type === 'butterfly' && w.carry?.item !== i);
  while (all().length) {
    const mine = all().find((i) => i.on === p);
    if (mine) { // do. not. move.
      yield* during(0.4, () => { p.pose = { body: 'sit', eyes: 'wide', lookY: -1, mouth: 'wow', tail: 0 }; });
      for (let t = 0; mine.on === p && t < 4;) { p.pose = { body: 'sit', eyes: t % 1.6 < 1 ? 'wide' : 'love', lookY: -1, mouth: 'smile', tail: 0 }; t += yield; }
      hearts(w, p, 2);
      p.feel('fun', 0.2);
      yield* rest(p, w, 0.8, JOY, still);
      continue;
    }
    const near = all().sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[w.pets.indexOf(p) % all().length] ?? item;
    const away = (w.pets.indexOf(p) - (w.pets.length - 1) / 2) * 13 * u;
    yield* goTo(p, w, () => (w.items.includes(near) && !near.on ? near.x + away : null), { run: Math.abs(near.x - p.x) > 50 * u, gap: 7, patience: 2, pose: { lookY: -1, eyes: 'wide' } });
    if (!w.items.includes(near)) continue;
    face(p, near.x);
    if (w.random() < 0.45 && near.y < p.y - 34 * u && !near.on) yield* leap(p, w, { up: 95, along: 8, pose: { paw: 'up', eyes: 'wide', lookY: -1 } });
    else yield* rest(p, w, w.between(0.8, 1.6), { body: 'sit', lookY: -1, eyes: 'wide', mouth: 'open', paw: w.random() < 0.3 ? 'up' : '' }, still);
  }
}

function* bounce(p, w, item) {
  const u = w.scale, there = () => w.items.includes(item) && w.carry?.item !== item;
  const turns = item.turns ??= {};
  while (there()) {
    const busy = item.user && item.user !== p && item.user.task === 'toy-trampoline' && w.pets.includes(item.user);
    const next = !busy && item.resting && !w.pets.some((o) => o !== p && o.task === 'toy-trampoline' && o.mode === 'ground' && (turns[o.id] ?? 0) < (turns[p.id] ?? 0));
    if (!next) { // waits for its turn, and cheers
      const x = around(p, w, item.x, 30);
      if (Math.abs(p.x - x) > 12 * u) yield* goTo(p, w, () => (there() ? x : null), { run: true, gap: 3, patience: 4 });
      face(p, item.x);
      yield* rest(p, w, 0.7, { body: 'sit', lookY: item.user?.lift > 20 * u ? -1 : 0, eyes: 'happy', mouth: 'open', paw: w.random() < 0.4 ? 'up' : '' }, still);
      continue;
    }
    item.user = p;
    turns[p.id] = (turns[p.id] ?? 0) + 1;
    const near = item.x + (Math.sign(p.x - item.x) || 1) * 22 * u;
    yield* goTo(p, w, () => (there() ? near : null), { run: true, gap: 3, patience: 6 });
    if (!there()) break;
    const from = p.x, mat = 7;
    yield* during(0.45, (t) => { const k = ease(t / 0.45); p.x = from + (item.x - from) * k; p.lift = (mat * k + Math.sin(k * Math.PI) * 14) * u; p.pose = { body: 'stand', run: 2, bob: 1, eyes: 'happy' }; });
    for (const [n, wish] of [20, 36, 54, 72, 90].entries()) {
      const high = Math.min(wish, w.area.height / u - 55);
      if (!there() || high < 10) break;
      item.dent = 1; p.squash = 0.7;
      const seconds = 2 * Math.sqrt((2 * high) / 430), tuck = n > 2;
      yield* during(seconds, (t) => {
        const k = Math.min(1, t / seconds);
        p.x = item.x; p.lift = (mat + 4 * high * k * (1 - k)) * u;
        p.angle = tuck ? ease(k) * 2 * Math.PI * p.dir * (n === 4 ? 2 : 1) : 0;
        p.pose = { body: tuck ? 'hang' : 'stand', run: tuck ? 0 : k < 0.5 ? 1 : 4, paw: 'up', eyes: k > 0.5 && n > 3 ? 'wide' : 'happy', mouth: 'open', tail: k < 0.5 ? -1 : 2 };
      });
      p.angle = 0;
    }
    p.dir = Math.sign(near - item.x) || 1;
    const start = p.x, end = clamp(item.x + p.dir * 26 * u, w.left, w.right);
    yield* during(0.45, (t) => { const k = ease(t / 0.45); p.x = start + (end - start) * k; p.lift = (mat * (1 - k) + Math.sin(k * Math.PI) * 16) * u; p.pose = { body: 'stand', run: 4, bob: 1, eyes: 'happy', mouth: 'open' }; });
    p.lift = 0; p.squash = 0.6;
    item.user = null;
    p.feel('fun', 0.25);
    yield* rest(p, w, 0.9, { ...JOY, paw: 'up' }, still);
  }
  if (p.lift) yield* down(p, w);
}

export const outdoors = {
  sun: { doing: 'enjoying the weather', run: bask },
  raincloud: { doing: 'out in the rain', run: wet },
  butterfly: { doing: 'after a butterfly', run: flutter },
  trampoline: { doing: 'on the trampoline', run: bounce },
};

/** What the new treats do. */
export const outdoorEffects = {
  /** So good, so cold. */
  * icecream(p, w) {
    const u = w.scale;
    if (p.id === 'penguin') { hearts(w, p, 4); yield* during(2, (t) => dancing(p, w, t)); Object.assign(p, { lift: 0, angle: 0, stretchTo: 0 }); return; } // not cold at all
    yield* during(0.9, (t) => { p.angle = Math.sin(t * 45) * 0.05; p.pose = { body: 'sit', eyes: 'shut', mouth: 'flat', paw: 'up', headY: 1 }; }); // brain freeze
    p.angle = 0;
    const ice = { name: 'ice', x: p.x, y: p.y - 14 * u, front: true, age: 0, angle: 0, gone: false, step(dt) { ice.age += dt; if (p.task !== 'eat' || ice.age > 5) ice.gone = true; } };
    w.scenery.push(ice);
    p.squash = 0.4;
    const seconds = p.id === 'dragon' ? 0.9 : 2.4;
    yield* during(seconds, (t) => { p.pose = { body: 'sit', eyes: 'wide', mouth: 'wow', lookX: wave(t, 1) ? 1 : -1 }; ice.angle = t > seconds - 0.8 ? Math.sin(t * 40) * 0.05 : 0; p.angle = ice.angle; });
    ice.gone = true; p.angle = 0;
    for (let i = 0; i < 12; i++) w.bit(i % 2 ? 'shard' : 'puff3', p.x + w.between(-10, 10) * u, p.y - w.between(4, 26) * u, { vx: w.between(-60, 60), vy: -w.between(10, 70), gravity: 190, life: 0.8 });
    if (p.id === 'dragon') for (let i = 0; i < 6; i++) w.above(p, 'flame', { vx: w.between(-25, 25), vy: -30 });
    yield* leap(p, w, { up: 100, now: true, pose: { eyes: 'happy', paw: 'up' } });
    yield* rest(p, w, 1.2, { ...JOY, mouth: 'tongue' }, still); // worth it
    p.feel('fun', 0.2);
  },
  /** Power! For a few seconds nothing can stop it. */
  * candy(p, w) {
    const u = w.scale;
    const aura = { name: 'aura1', rooted: true, x: p.x, y: p.y, age: 0, gone: false, step(dt) { aura.age += dt; aura.name = wave(aura.age, 10) ? 'aura1' : 'aura2'; aura.x = p.x; aura.y = p.y - p.lift + 3 * u; if (p.task !== 'eat' || aura.age > 12) aura.gone = true; } };
    w.scenery.push(aura);
    const glow = () => { if (w.random() < 0.35) w.bit(w.pick(['spark', 'star', 'puff2']), p.x + w.between(-14, 14) * u, p.y - p.lift - w.between(0, 18) * u, { vy: -w.between(35, 70), life: 0.6 }); };
    yield* during(1.8, (t) => { p.lift = ease(t / 1.6) * 13 * u; p.stretchTo = 0.08 + Math.sin(t * 30) * 0.03; p.pose = { body: 'stand', paw: 'up', eyes: t < 1.2 ? 'shut' : 'wide', mouth: t < 1.2 ? 'flat' : 'open', tail: Math.sin(t * 20) }; glow(); });
    p.stretchTo = 0;
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * Math.PI; w.bit(i % 2 ? 'star' : 'puff2', p.x, p.y - p.lift - 12 * u, { vx: Math.cos(a) * 75, vy: Math.sin(a) * 75, life: 0.6 }); }
    for (let i = 0; i < 4; i++) { // too fast to see
      const from = p.x, to = clamp(from + (from > (w.left + w.right) / 2 ? -1 : 1) * w.between(90, 170) * u, w.left, w.right), seconds = 0.4, trail = [];
      p.dir = Math.sign(to - from) || p.dir;
      yield* during(seconds, (t) => {
        trail.unshift(p.x);
        p.x = from + (to - from) * ease(t / seconds);
        p.lift = (13 + Math.sin((t / seconds) * Math.PI) * 14) * u;
        p.clones = [3, 6, 9].filter((k) => trail[k] !== undefined).map((k) => ({ x: trail[k] - p.x, lift: 0, dir: p.dir, alpha: 0.6 - k * 0.05 }));
        p.pose = { body: 'stand', run: 5, paw: 'wave2', eyes: 'half', mouth: 'open' };
        glow();
      });
      p.clones = null;
      yield* during(0.35, () => { p.pose = { body: 'stand', paw: 'lick', eyes: 'half', mouth: 'flat' }; glow(); });
    }
    yield* during(1.1, (t) => { p.angle = ease(t / 0.8) * 2 * Math.PI * p.dir; p.pose = { body: 'stand', paw: 'up', eyes: 'happy', mouth: 'open' }; glow(); });
    p.angle = 0;
    aura.gone = true;
    yield* down(p, w, { eyes: 'dizzy' }); // and it is over
    yield* rest(p, w, 1.8, { body: 'lie', eyes: 'half', mouth: 'tongue' }, still);
    p.feel('fun', 0.35);
  },
};
