// A roller coaster: a station, posts, and then the track, rail by rail, over the hill, through the loop
// and up the ramp at the end. The first passenger is a rubber duck. Then all of them ride, there and back.
import { alive, clamp, ease, face, wave } from '../moves.js';
import { confetti } from '../group.js';
import { firework } from '../friends.js';
import { X, bring, float, labour, once, part, scene, seen, still, toward, trek } from './site.js';

const LOW = 14, TOP = 112, R = 28, soft = (k) => k * k * (3 - 2 * k);
/** The line of the track, piece by piece: how it goes from 0 to 1. */
const LINE = [
  (k) => [-158 + 62 * k, LOW], (k) => [-96 + 72 * k, LOW + (TOP - LOW) * soft(k)], (k) => [-24 + 60 * k, TOP - (TOP - LOW) * soft(k)],
  (k) => [36 + 16 * k + R * Math.sin(k * 2 * Math.PI), LOW + R - R * Math.cos(k * 2 * Math.PI)], (k) => [52 + 54 * k, LOW + 32 * Math.sin(k * Math.PI) ** 2], (k) => [106 + 54 * k, LOW + 74 * k ** 2.1],
];
/** The same by its length: a place, and which way it goes there. */
const TRACK = (() => {
  const list = [];
  let s = 0, last = null;
  for (const [n, f] of LINE.entries()) for (let i = last ? 1 : 0; i <= 160; i++) { const [x, y] = f(i / 160); if (last) s += Math.hypot(x - last.x, y - last.y); last = { s, x, y, n }; list.push(last); }
  return list;
})();
const LONG = TRACK.at(-1).s, HILL = TRACK.find((q) => q.n === 2).s, DROP = TRACK.find((q) => q.n === 3).s, HUMP = TRACK.find((q) => q.n === 4).s;
function spot(s) {
  if (s <= 0) return { x: TRACK[0].x + s, y: LOW, a: 0 };
  let lo = 0, hi = TRACK.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (TRACK[m].s > s) hi = m; else lo = m; }
  const p = TRACK[lo], q = TRACK[hi], k = clamp((s - p.s) / (q.s - p.s || 1), 0, 1);
  return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, a: Math.atan2(q.y - p.y, q.x - p.x) };
}
const PIECES = 15, STEP = 8, CAR = 24, HOLD = 66; // how far the first car stands in the station
const bits = Array.from({ length: Math.floor(LONG / STEP) + 1 }, (_, i) => ({ ...spot(i * STEP), piece: Math.min(PIECES - 1, Math.floor((i * STEP / LONG) * PIECES)) }));
const POSTS = [-80, -62, -44, -24, -6, 12, 79, 122, 138, 154].map((x) => ({ x, y: TRACK.filter((q) => q.n !== 3).reduce((best, q) => (Math.abs(q.x - x) < Math.abs(best.x - x) ? q : best)).y }));
const LOST = bits.find((b) => b.x > 76 && b.n !== 3 && b.y > LOW + 20)?.piece ?? 11; // the piece that is not fixed well

export const coaster = {
  doing: 'building a roller coaster', hat: (g) => (g.free ? null : 'hardhat'), wide: 340, high: 158, near: 60, thoughts: ['coaster', 'c-car1', 'c-rail', 'duck1', 'fizz', 'alert'],
  plan(g, w, { phase, all }) {
    const many = clamp(Math.ceil(g.members.length / 2), 2, 4);
    Object.assign(g, { s: HOLD, v: 0, way: 1, lap: 0, ride: false });
    g.deck = part('c-deck', -128, 4, 70, 9); g.roof = part('c-station', -128, 0, 70, 56); g.booth = part('c-booth', -66, 0, 32, 42); g.sign = part('c-sign', -118, 58, 84, 26);
    g.posts = POSTS.map(({ x, y }) => part('c-foot', x, 0, 11, y, { built: 0 }));
    g.rails = Array.from({ length: PIECES }, (_, n) => { const own = bits.filter((b) => b.piece === n), mid = own[own.length >> 1]; return { n, own, dx: mid.x, dy: mid.y, on: false, at: null }; });
    g.cars = Array.from({ length: many }, (_, i) => part(`c-car${i + 1}`, spot(HOLD - i * CAR).x, LOW + 1, 26, 16));
    phase(14, [g.deck, g.roof, g.booth].map((o) => bring(o, { from: 70, seconds: 1.6 })));
    phase(26, g.posts.map((o) => post(o)));
    phase(54, g.rails.map((o) => rail(o)));
    phase(12, [...g.cars.map((o) => bring(o, { from: 70, seconds: 0.8 })), bring(g.sign, { from: 60 })]);
    all(15, scene(looking, test), () => { g.duck = null; });
    phase(9, [rail(g.rails[LOST], true), wreck]);
    all(45, scene(riding, ride));
  },
  step(g, w, dt) {
    const u = w.scale * g.z;
    if (g.over && w.random() < dt * 0.3) firework(w, g.x + w.between(-120, 120) * u, w.floor - w.between(120, 150) * u);
  },
  back(g, w) {
    const list = [];
    for (const o of g.posts) { for (let top = o.tall - 5; top > 0; top -= 15) { const y = Math.max(0, top - 16); list.push(g.dot('c-post', o.dx, y, { alpha: y < o.built ? 1 : 0.13 })); } list.push(g.dot('c-foot', o.dx, 0, { alpha: o.built ? 1 : 0.13 })); }
    for (const o of g.rails) {
      const c = Math.cos(o.at?.angle ?? 0), s = Math.sin(o.at?.angle ?? 0);
      o.own.forEach((b) => { const x = b.x - o.dx, y = b.y - o.dy, dx = o.at ? o.at.dx + x * c + y * s : b.x, dy = o.at ? o.at.dy + y * c - x * s : b.y; list.push(g.dot(o.n > 5 && o.n < 11 ? 'c-rail2' : 'c-rail', dx, dy - 2, { foot: false, angle: -b.a + (o.at?.angle ?? 0), alpha: o.on || o.at ? 1 : 0.13 })); });
    }
    list.push(seen(g, g.booth), seen(g, g.sign));
    if (g.sign.on) for (let i = 0; i < 13; i++) list.push(g.dot((i + Math.floor(w.time * 4)) % 3 ? 'c-bulb2' : 'c-bulb1', -156 + i * 6.4, 84, { foot: false }));
    return list;
  },
  front(g, w) {
    const list = [];
    g.cars.forEach((o, i) => {
      if (!o.on) { list.push(seen(g, o)); return; }
      const q = g.wrecked && i === 0 ? g.wrecked : { ...spot(g.s - i * CAR) };
      const n = 6.5; // it stands on the rail
      if (g.duck && i === 0 && !g.duck.off) list.push(g.dot('duck1', q.x - Math.sin(q.a) * 17, q.y + Math.cos(q.a) * 17, { foot: false, angle: -q.a, size: g.z * 0.9 }));
      list.push(g.dot(o.name, q.x - Math.sin(q.a) * n, q.y + Math.cos(q.a) * n, { foot: false, angle: -q.a, size: g.z * 0.9 }));
    });
    if (g.duck?.off) list.push(g.dot('duck1', g.duck.dx, g.duck.dy, { foot: false, angle: g.duck.angle }));
    list.push(seen(g, g.deck), seen(g, g.roof));
    return list;
  },
};

/** One post, put up from the ground, stone upon stone. */
const post = (o) => function* (p, w, g) {
  const u = w.scale, z = u * g.z, side = o.dx < 0 ? 1 : -1;
  yield* trek(p, w, g, side * -20, { run: true, patience: 5 });
  p.gear = [{ name: 'c-post', x: 2, y: -34, angle: 1.57 }];
  yield* trek(p, w, g, o.dx + side * 12, { run: true, patience: 6, pose: { paw: 'up' } });
  p.dir = -side; p.gear = null;
  const steps = Math.ceil(o.tall / 26);
  for (let i = 1; i <= steps; i++) {
    const high = (i - 1) * 26 > 20;
    if (high) yield* float(p, w, g, o.dx + side * 12, (i - 1) * 26, { pace: 1.4 });
    p.dir = -side;
    yield* labour(p, w, g, 0.75, { aloft: high, each: () => w.bit('spark', p.x - side * 13 * u, p.y - p.lift - 10 * u, { vx: w.between(-24, 24), vy: -20, gravity: 110, life: 0.4 }) });
    o.built = Math.min(o.tall, i * 26);
    w.puff(X(g, w, o.dx), w.floor - o.built * z, 2);
  }
  o.on = true;
};

/** One piece of the track, carried to its place and bolted down. `again`: the one that came off. */
const rail = (o, again = false) => function* (p, w, g) {
  const u = w.scale, z = u * g.z, dy = Math.max(0, o.dy - 6 - 14 / g.z), high = dy > 16;
  yield* trek(p, w, g, again ? 128 : clamp(o.dx + (o.dx < 0 ? 40 : -40), -150, 150), { run: true, patience: 5 });
  p.squash = 0.4;
  const held = () => { o.at = { dx: (p.x - g.x) / z, dy: p.lift / z + 32 / g.z, angle: Math.sin(w.time * 3) * 0.08 }; };
  const way = high ? float(p, w, g, o.dx, dy, { pace: 1.15 }) : trek(p, w, g, o.dx, { patience: 7, pose: { paw: 'up' } });
  o.on = false;
  try {
    for (let s = way.next(); !s.done;) { held(); s = way.next(yield); }
    const at = { ...(o.at ?? { dx: o.dx, dy: o.dy, angle: 0 }) };
    for (let k = 0; k < 1;) { k = Math.min(1, k + (yield) * 2.4); const q = ease(k); o.at = { dx: at.dx + (o.dx - at.dx) * q, dy: at.dy + (o.dy - at.dy) * q, angle: at.angle * (1 - q) }; }
  } finally { o.at = null; }
  o.on = true;
  yield* labour(p, w, g, again ? 2.6 : 1.5, { aloft: high, beat: again ? 4 : 2.6, each: () => w.bit(w.random() < 0.4 ? 'star' : 'spark', p.x + p.dir * 12 * u, p.y - p.lift - 12 * u, { vx: w.between(-30, 30), vy: -24, gravity: 120, life: 0.5 }) });
  if (again) w.above(p, 'bulb', { wave: 0 });
  if (high) yield* float(p, w, g, clamp(o.dx + (o.dx < 0 ? 26 : -26), -150, 150), 0, { pace: 1.4 });
};
/** The car goes back to the station, and there is a plaster on it. */
function* wreck(p, w, g) {
  yield* trek(p, w, g, () => (g.wrecked ? g.wrecked.x - 16 : 0), { run: true, patience: 5 });
  yield* labour(p, w, g, 1.6, { each: () => w.bit('spark', p.x + p.dir * 12 * w.scale, p.y - 9 * w.scale, { vx: w.between(-24, 24), vy: -20, gravity: 110, life: 0.4 }) });
  const from = g.wrecked ? { ...g.wrecked } : null, goal = spot(HOLD);
  if (from) for (let k = 0; k < 1;) { k = Math.min(1, k + (yield) / 2.6); g.wrecked = { x: from.x + (goal.x - from.x) * ease(k), y: from.y + (goal.y - from.y) * ease(k) + Math.sin(k * Math.PI) * 26, a: 0 }; p.x = X(g, w, g.wrecked.x - 14); p.dir = -1; p.lift = 0; p.pose = { body: 'stand', paw: 'up', run: 1 + wave(k * 14, 1, 6), eyes: 'open', mouth: 'open' }; }
  g.wrecked = null; g.s = HOLD;
}

// ---------------------------------------------------------------- it moves

const HURRY = 640, height = (s) => spot(clamp(s, 0, LONG)).y;
/** Up on the chain, and down on its own. */
function roll(g, dt, many) {
  const mid = g.s - ((many - 1) * CAR) / 2, y = height(mid), free = Math.sqrt(Math.max(0, 2 * HURRY * 0.055 * (TOP + 6 - y))) * 13;
  const chain = g.way > 0 ? mid < HILL - 4 : mid > HILL && mid < DROP - 26 && g.v < 60, want = chain ? (g.way > 0 ? 30 : 46) : clamp(free, 40, 215);
  g.v += (want - g.v) * Math.min(1, dt * (chain ? 2.6 : 5));
  g.s += g.way * g.v * dt;
}

function test(w, g, t, dt) {
  const u = w.scale * g.z, o = g.rails[LOST], gap = o.own[0].x;
  g.duck ??= { off: false };
  if (t < 0.6) { g.s = HOLD; g.v = 0; g.way = 1; return; }
  if (!g.wrecked) {
    if (t > 2.2) roll(g, dt * 1.12, 1);
    once(g, 'loose', g.s > HILL, () => { o.falling = 0; w.bit('alert', g.x + o.dx * u, w.floor - (o.dy + 14) * u, { vy: -4, life: 1 }); });
    const front = spot(g.s);
    if (g.s > HUMP && front.x > gap - 4) { g.wrecked = { x: front.x, y: front.y + 2, a: front.a, vx: 80, vy: 74 }; Object.assign(g.duck, { off: true, dx: front.x, dy: front.y + 18, vx: 52, vy: 130, angle: 0 }); g.v = 0; }
  } else {
    const c = g.wrecked; g.s += (HOLD - g.s) * Math.min(1, dt * 2);
    if (c.vx) { c.vy -= 210 * dt; c.x = Math.min(152, c.x + c.vx * dt); c.y += c.vy * dt; c.a -= 4 * dt; if (c.y < 1 && c.vy < 0) { c.y = 1; if (c.vy < -60) { c.vy *= -0.4; c.vx *= 0.5; w.puff(g.x + c.x * u, w.floor, 6); } else Object.assign(c, { vx: 0, vy: 0, a: 0 }); } }
    const d = g.duck; if (d && !d.down) { d.vy -= 190 * dt; d.dx = Math.min(158, d.dx + d.vx * dt); d.dy += d.vy * dt; d.angle += 7 * dt; if (d.dy < 9 && d.vy < 0) { d.dy = 9; if (d.vy < -70) { d.vy *= -0.55; d.vx *= 0.4; w.bit('note', g.x + d.dx * u, w.floor - 20 * u, { life: 1.2 }); } else Object.assign(d, { down: true, angle: 0 }); } }
  }
  if (o.falling !== undefined && o.falling < 3) { o.falling += dt; const k = o.falling, dy = Math.max(6, o.dy - 90 * k * k); o.on = false; o.at = { dx: o.dx + Math.min(k, 1) * 26, dy, angle: Math.min(k * 3, 3.1) }; }
}
function looking(p, w, g, t, dt) {
  const i = g.crew.indexOf(p), n = g.crew.length, dx = -40 + (150 * i) / Math.max(1, n - 1);
  if (!toward(p, w, g, dx, dt)) return;
  const look = g.wrecked ? g.wrecked.x : spot(g.s).x;
  face(p, X(g, w, look));
  if (!g.wrecked) alive(p, w, { body: 'sit', lookY: -1, headY: -1, eyes: t > 7 ? 'wide' : 'happy', mouth: t > 7 ? 'wow' : 'open', paw: t < 2.2 ? 'up' : '' }, still);
  else { once(g, `oh${i}`, true, () => { w.above(p, 'alert', { wave: 0 }); p.squash = 0.8; }); alive(p, w, { body: 'stand', eyes: g.duck?.down ? 'half' : 'wide', mouth: g.duck?.down ? 'smile' : 'wow', paw: g.duck?.down ? 'lick' : 'up' }, still); }
}

const BOARD = 4.5, LAPS = 3;
function ride(w, g, t, dt, job) {
  const u = w.scale * g.z, many = g.cars.length;
  g.free = t > 1; g.wrecked = null; g.duck = null;
  if (t < BOARD) { g.s = HOLD; g.v = 0; g.way = 1; g.ride = false; return; }
  if (g.lap >= LAPS || t > job.seconds - 5) { g.ride = false; g.s += (HOLD - g.s) * Math.min(1, dt * 3); if (w.random() < dt * 1.6) firework(w, g.x + w.between(-120, 140) * u, w.floor - w.between(110, 150) * u); once(g, 'done', true, () => confetti(w, g.x - 120 * u, w.floor - 70 * u, 26)); return; }
  g.ride = true;
  roll(g, dt, many);
  if (g.way > 0 && g.s > LONG - 4) { g.s = LONG - 4; g.way = -1; g.v = 0; w.bit('star', g.x + 154 * u, w.floor - 96 * u, { life: 0.8 }); }
  if (g.way < 0 && g.s < HOLD + 34) g.v = Math.min(g.v, Math.max(14, (g.s - HOLD) * 3.4));
  if (g.way < 0 && g.s <= HOLD + 1) { g.s = HOLD; g.way = 1; g.v = 0; g.lap++; }
  if (g.v > 120 && w.random() < 0.4) { const q = spot(g.s - many * CAR * (g.way > 0 ? 1 : 0)); w.bit('spark', g.x + q.x * u, w.floor - q.y * u, { vx: w.between(-20, 20), vy: 10, life: 0.4 }); }
}
function riding(p, w, g, t, dt) {
  const i = Math.max(0, g.members.indexOf(p)), many = g.cars.length, car = i % many, row = Math.floor(i / many), rows = Math.ceil(g.members.length / many), z = w.scale * g.z, size = 0.72 * g.z;
  const s = g.s - car * CAR + (rows > 1 ? (row / (rows - 1) - 0.5) * -13 : 0), q = spot(s), on = clamp((t - 2.6) / 0.8, 0, 1), h = 13;
  if (t < 2.6) { toward(p, w, g, -84 - (i % 5) * 9, dt, { speed: 90 }); return; }
  const x = g.x + (q.x - Math.sin(q.a) * h) * z, lift = (q.y + Math.cos(q.a) * h) * z - 13 * size * w.scale;
  Object.assign(p, { size: 1 + (size - 1) * on, dir: 1, angle: -q.a * on });
  if (on < 1) { p.x += (x - p.x) * Math.min(1, dt * 7); p.lift = lift * on + Math.sin(on * Math.PI) * 18 * w.scale; p.pose = { body: 'hang', eyes: 'happy', mouth: 'open', paw: 'up' }; return; }
  p.x = x; p.lift = lift;
  const up = g.way > 0 && g.s < HILL - 6, fast = g.v > 95;
  p.pose = !g.ride ? { body: 'sit', eyes: g.lap ? (wave(t + i, 1) ? 'dizzy' : 'happy') : 'happy', mouth: 'open', paw: wave(t + i * 0.3, 3) ? 'up' : 'wave' }
    : fast ? { body: 'sit', eyes: ['wide', 'happy', 'shut', 'love'][(i + g.lap) % 4], mouth: i % 3 ? 'open' : 'wow', paw: 'up', ears: 1, bob: wave(t, 14) }
      : { body: 'sit', eyes: up && g.s > HILL - 70 ? 'wide' : 'open', mouth: up && g.s > HILL - 70 ? 'flat' : 'smile', headY: up ? -1 : 0, bob: up ? wave(t, 7) : 0 };
  if (fast && w.random() < 0.012) w.above(p, w.pick(['alert', 'heart', 'star', 'note']));
}
