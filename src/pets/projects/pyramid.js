// A pyramid, block by block and layer by layer: cut out of the rock, carried up the steps on somebody's
// head, and set down. The golden top is handed up from one to the next. And who lives in there?
import { alive, clamp, ease, face, leap, wave } from '../moves.js';
import { confetti } from '../group.js';
import { X, clockOf, gatherRound, labour, load, overhead, still, trek } from './site.js';

const WIDE = 22, TALL = 16;

export const pyramid = {
  doing: 'building a pyramid', hat: 'strawhat', wide: 250, high: 5 * TALL + 58, thoughts: ['pyramid', 'sun', 'fizz', 'ask', 'stone3'],
  plan(g, w, { phase, all }) {
    const room = Math.min((w.area.height / w.scale / g.z - 56) / TALL, (w.area.width / w.scale / g.z - 130) / WIDE), n = clamp(Math.floor(Math.min(room, g.members.length > 5 ? 8 : g.members.length > 3 ? 7 : 6)), 4, 8);
    Object.assign(g, { n, blocks: [], sand: 0, top: null, door: 0, rays: 0, sun: 0 });
    g.half = (n * WIDE) / 2; g.rock = g.half + 34;
    for (let k = 0; k < n; k++) {
      const many = n - k, row = Array.from({ length: many }, (_, i) => i).sort((a, b) => Math.abs(a - (many - 1) / 2) - Math.abs(b - (many - 1) / 2));
      for (const i of row) g.blocks.push({ layer: k, dx: (i - (many - 1) / 2) * WIDE, dy: k * TALL, name: `stone${1 + ((i * 7 + k * 3) % 5 === 0 ? 2 : (i + k) % 2)}`, on: false });
    }
    phase(9, [stakes(-1), stakes(1), stakes(0)]);
    const slips = Math.floor(g.blocks.length * 0.62);
    phase(126, g.blocks.map((o, i) => ({ run: carry(o, i === slips), block: o })));
    // A block can only go where there is something below it.
    const jobs = g.jobs.filter((j) => j.block);
    for (const j of jobs) j.after = [...j.after, ...jobs.filter((o) => o.block.layer === j.block.layer - 1)];
    all(15, relay, () => { g.top = { dx: 0, dy: n * TALL }; g.gold = true; });
    all(31, opening);
  },
  ground(g, dx) { let high = 0; for (const o of g.blocks) if (o.on && Math.abs(dx - o.dx) < WIDE / 2 + 1) high = Math.max(high, o.dy + TALL); return high; },
  step(g, w, dt) {
    if (g.sand > 0 && g.sand < 1) g.sand = Math.min(1, g.sand + dt * 0.4);
    g.sun = Math.min(1, g.clock / 160);
    for (const o of g.blocks) if (o.drop > 0) o.drop = Math.max(0, o.drop - dt * 4);
    if (g.gold && w.random() < 0.08) w.bit('spark', g.x + w.between(-9, 9) * w.scale * g.z, w.floor - (g.n * TALL + w.between(2, 16)) * w.scale * g.z, { vy: -6, life: 0.6 });
  },
  back(g, w) {
    const list = [], high = Math.min(w.area.height / w.scale / g.z - 16, g.n * TALL + 62), span = Math.min(g.half + 60, w.area.width / w.scale / g.z / 2 - 14), a = Math.PI * (0.06 + g.sun * 0.9);
    if (g.sand) {
      const { sand: alpha } = g;
      if (g.sun < 1) list.push(g.dot('sun', -Math.cos(a) * span, Math.sin(a) * high - 20, { alpha: g.sun > 0.94 ? Math.max(0, (1 - g.sun) / 0.06) : alpha }));
      else { list.push(g.dot('fullmoon', span * 0.72, high - 26)); for (let i = 0; i < 9; i++) if ((w.time * 1.4 + i * 0.7) % 3 > 0.4) list.push(g.dot(i % 3 ? 'spark' : 'star', (((i * 0.37) % 1) * 2 - 1) * span, high - 6 - ((i * 0.61) % 1) * 46)); }
      for (const dx of [-g.half - 50, -g.half * 0.3, g.half * 0.5, g.half + 46]) list.push(g.dot('dune', dx, -2, { alpha }));
      list.push(g.dot('palm', -g.rock - 34, 1, { alpha }), g.dot('quarry', -g.rock, 0, { alpha }), g.dot('quarry', g.rock, 0, { alpha, flip: true }));
      list.push(...g.blocks.filter((o) => !o.on).map((o) => g.dot(o.name, o.dx, o.dy, { alpha: 0.14 })));
      if (!g.gold) list.push(g.dot('capstone', 0, g.n * TALL, { alpha: 0.14 }));
    }
    if (g.rays) for (let i = 0; i < 8; i++) { const angle = (i / 8) * 2 * Math.PI + w.time * 0.5; list.push(g.dot('sunray', Math.sin(angle) * 32, g.n * TALL + 8 + Math.cos(angle) * 32, { angle: angle + Math.PI, foot: false, alpha: 0.65 })); }
    for (const o of g.blocks) if (o.on) list.push(g.dot(o.name, o.dx, o.dy + (o.drop ?? 0) * 7)); else if (o.falls) list.push(g.dot(o.name, o.falls.dx, o.falls.dy, { angle: o.falls.angle, foot: false }));
    if (g.door) list.push(g.dot(g.door > 1 ? (g.looks ? 'doorlook' : 'door2') : 'door1', 0, 0));
    return list;
  },
  front(g, w) {
    const list = [];
    if (g.top) list.push(g.dot('capstone', g.top.dx, g.top.dy));
    if (g.mummy) list.push(g.dot(wave(w.time, g.mummy.pace ?? 4) ? 'mummy1' : 'mummy2', g.mummy.dx, g.mummy.dy ?? 0, { flip: g.mummy.dir < 0, angle: g.mummy.angle ?? 0 }));
    return list;
  },
};

/** Marking the place, and with the first one comes the sand. */
const stakes = (side) => function* (p, w, g) {
  yield* trek(p, w, g, side * g.half, { run: true, patience: 5 });
  g.sand ||= 0.01;
  p.think(side ? 'pyramid' : 'bulb', 1.6);
  yield* labour(p, w, g, 2.4, { each: () => w.puff(p.x + p.dir * 14 * w.scale, w.floor, 2) });
};

const carry = (o, slips) => function* (p, w, g) {
  const u = w.scale, side = o.dx > 0 ? 1 : o.dx < 0 ? -1 : p.x < g.x ? -1 : 1;
  const fetch = function* () {
    yield* trek(p, w, g, side * (g.rock - 24), { run: true, patience: 9 });
    p.dir = side;
    yield* labour(p, w, g, 1.3, { tool: 'pick', beat: 3, each: () => { for (let i = 0; i < 3; i++) w.bit('crumb', p.x + side * 15 * u, p.y - 10 * u, { vx: -side * w.between(5, 40), vy: -w.between(20, 60), gravity: 190, life: 0.7 }); } });
    p.squash = 0.6;
  };
  const up = function* () {
    p.gear = load(p, o.name, { up: 8 });
    yield* trek(p, w, g, o.dx + side * (WIDE / 2 + 5), { patience: 14, gap: 3, pose: { paw: 'up', eyes: w.random() < 0.3 ? 'shut' : 'open', mouth: 'flat' } });
    p.dir = -side; p.gear = null;
  };
  yield* fetch(); yield* up();
  if (slips) { // oh no
    const from = o.dx + side * 8;
    o.falls = { dx: from, dy: o.dy + 8, angle: 0 };
    w.above(p, 'alert', { wave: 0 });
    let v = 0;
    for (let t = 0; Math.abs(o.falls.dx) < g.rock - 26 && t < 5;) {
      const dt = yield, f = o.falls;
      t += dt; v -= 190 * dt; f.dx += side * 34 * dt; f.dy += v * dt; f.angle += side * 5 * dt;
      const floor = g.ground(f.dx) + 8;
      if (f.dy < floor) { f.dy = floor; v = 48; w.puff(X(g, w, f.dx), w.floor - (floor - 8) * u * g.z, 3); for (const m of g.members) if (m !== p && Math.abs(m.x - X(g, w, f.dx)) < 26 * u) { m.squash = 1; w.above(m, 'alert', { wave: 0 }); } }
      p.dir = side; p.pose = { body: 'stand', paw: 'up', eyes: 'wide', mouth: 'wow', bob: wave(t, 9) };
    }
    yield* trek(p, w, g, () => o.falls.dx - side * 10, { run: true, patience: 5, pose: { eyes: 'wide' } });
    o.falls = null; w.above(p, 'huff'); p.squash = 0.6;
    yield* up();
  }
  Object.assign(o, { on: true, drop: 1 });
  w.puff(X(g, w, o.dx), w.floor - o.dy * g.z * u, 4);
  p.pose = { body: 'stand', paw: 'wave2', headY: 1, eyes: 'happy' };
  yield* labour(p, w, g, 0.7, { beat: 3.4 });
};

/** Everybody on the steps, and the golden top goes from head to head. */
function* relay(p, w, g, job) {
  const u = w.scale, z = u * g.z, row = g.members, i = row.indexOf(p), many = row.length, high = g.n * TALL;
  const place = (k, n = many) => -g.rock + 22 + ((g.rock - 22 - 13) * k) / Math.max(1, n - 1);
  g.top ??= { dx: -g.rock + 4, dy: 0 };
  yield* trek(p, w, g, place(i), { run: true, patience: 6 });
  p.dir = 1;
  while (clockOf(g, job) < job.seconds - 1.6) {
    const t = clockOf(g, job), k = clamp((t - 6.5) / 5.6, 0, 1) * (many + 1) - 1, now = g.members, at = (n) => (n < 0 ? { dx: -g.rock + 4, dy: 0 } : n >= now.length ? { dx: 0, dy: high } : { dx: (now[n].x - g.x) / z, dy: (now[n].lift + (-overhead(now[n]) - 1) * u) / z });
    if (now[0] === p) { const n = Math.floor(k), a = at(n), b = at(n + 1), q = ease(k - n); g.top = { dx: a.dx + (b.dx - a.dx) * q, dy: a.dy + (b.dy - a.dy) * q + Math.sin(q * Math.PI) * 9 }; }
    const mine = Math.abs(k - now.indexOf(p)) < 0.75;
    if (mine) p.stretchTo = 0.1; else p.stretchTo = 0;
    p.dir = g.top.dx * z + g.x < p.x ? -1 : 1;
    alive(p, w, mine ? { body: 'stand', paw: 'up', eyes: 'wide', mouth: 'open', headY: 1 } : { body: 'stand', eyes: 'happy', mouth: 'open', headX: 1 }, still);
    yield;
  }
  p.stretchTo = 0;
  yield* leap2(p, w);
}
/** A hop on the spot, also on top of something. */
function* leap2(p) {
  const base = p.lift;
  for (let t = 0; t < 1.1;) { p.lift = base + Math.abs(Math.sin((t / 0.55) * Math.PI)) * 14 * p.world.scale; p.pose = { body: 'stand', paw: 'up', eyes: 'happy', mouth: 'open' }; t += yield; }
  p.lift = base;
}

/** Night falls, the top shines, and the door opens by itself. */
function* opening(p, w, g, job) {
  const u = w.scale, z = g.z * u, t = () => clockOf(g, job), T = { shine: 3, door: 7, eyes: 9, out: 11, dance: 16.5, home: 27 };
  yield* trek(p, w, g, () => { const i = g.members.indexOf(p); return (i % 2 ? 1 : -1) * (30 / g.z + Math.floor(i / 2) * 19 / g.z); }, { run: true, gap: 4, patience: 6 });
  yield* gatherRound(p, w, g, 34 / g.z);
  let shocked = false;
  while (t() < job.seconds - 0.5) {
    const s = t(), i = g.members.indexOf(p), first = i === 0;
    if (first) {
      g.rays = s > T.shine ? 1 : 0;
      g.door = s > T.door ? 2 : s > T.shine + 2 ? 1 : 0;
      g.looks = s > T.eyes && s < T.out && wave(s, 1.6);
      if (s > T.out && s < T.home + 2) {
        const go = s - T.out, dance = s > T.dance && s < T.home, k = (s - T.dance) * 2;
        g.mummy = dance ? { dx: Math.sin(k * 0.8) * 10, dy: Math.abs(Math.sin(k * Math.PI)) * 5, dir: Math.floor(k / 2) % 2 ? -1 : 1, angle: Math.sin(k * Math.PI) * 0.12, pace: 6 } : s < T.dance ? { dx: Math.sin(Math.min(1, go / 4) * Math.PI) * 16, dir: go < 2 ? 1 : -1, pace: 3 } : { dx: 0, dir: 1, pace: 3, angle: Math.sin(s * 14) * 0.1 };
        if (dance && w.random() < 0.06) w.bit('note', g.x + w.between(-20, 20) * u, w.floor - 34 * u, { wave: 9, life: 1.5 });
      } else g.mummy = null;
      if (s > T.home + 2) g.door = 1;
    }
    if (s < T.shine) { face(p, g.x); alive(p, w, { body: 'sit', lookY: -1, headY: -1, eyes: 'half', mouth: 'smile' }, still); } else if (s < T.door) { face(p, g.x); alive(p, w, { body: 'sit', lookY: -1, headY: -1, eyes: 'love', mouth: 'open' }, still); } else if (s < T.out) { face(p, g.x); p.pose = { body: 'stand', eyes: 'wide', headX: 2, headY: 1, bob: s > T.eyes ? wave(s, 12) : 0, mouth: 'flat' }; } else if (!shocked) {
      shocked = true;
      w.above(p, 'alert', { wave: 0 });
      if (s < T.dance) { p.lift = 0; yield* leap(p, w, { up: w.between(80, 130), now: true, pose: { eyes: 'wide', mouth: 'wow', paw: 'up' } }); yield* trek(p, w, g, (g.members.indexOf(p) % 2 ? 1 : -1) * w.between(60, 90) / g.z, { run: true, patience: 1.6, pose: { eyes: 'wide', mouth: 'wow', paw: 'up' } }); }
      continue;
    } else if (s < T.dance - 1.5) { face(p, g.x); p.pose = { body: 'lie', eyes: 'wide', ears: 1, bob: wave(s, 13) }; } else if (s < T.dance) { yield* gatherRound(p, w, g, 32 / g.z); } else if (s < T.home) { // walk like an Egyptian
      const k = (s - T.dance) * 2, beat = Math.floor(k);
      p.dir = Math.floor(k / 4) % 2 ? -1 : 1;
      p.lift = Math.abs(Math.sin(k * Math.PI)) * 3 * u;
      p.x = clamp(p.x + p.dir * Math.sin((k % 1) * Math.PI) * 0.3 * u, w.left, w.right);
      p.pose = { body: 'stand', paw: beat % 2 ? 'wave' : 'wave2', headX: beat % 2 ? 3 : -2, eyes: 'half', mouth: beat % 4 < 2 ? 'smile' : 'open', walk: 1 + wave(k, 4, 8), tail: beat % 2 ? 2 : -1 };
    } else { p.lift = 0; face(p, g.x); p.pose = { body: 'sit', paw: wave(s, 5) ? 'wave' : 'up', eyes: 'happy', mouth: 'open' }; }
    yield;
  }
  p.lift = 0; g.mummy = null;
  if (g.members[0] === p) confetti(w, g.x, w.floor - g.n * TALL * z, 22);
}
