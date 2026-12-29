// A spaceship as high as the screen allows, of steel rings that come one by one: rolled in, lifted by
// the crane with everyone on the rope, and welded. Then flaps, windows, black tiles, and off it goes.
import { alive, clamp, ease, face, wave } from '../moves.js';
import { cheer, confetti } from '../group.js';
import { X, clockOf, corner, float, gatherRound, labour, rope, still, trek } from './site.js';

const RING = 28, NOSE = 58, MOUNT = 12, TOWER = -64, PICK = 62; // where the crane stands, and where it picks things up

export const starship = {
  doing: 'building a spaceship', hat: 'hardhat', wide: 250, high: 2 * RING + NOSE + MOUNT + 34, near: 92, thoughts: ['starship', 'star', 'planet', 'bulb', 'earth'],
  plan(g, w, { phase, all, add }) {
    const rings = clamp(Math.floor((w.area.height / w.scale / g.z - NOSE - MOUNT - 34) / RING), 2, 7), top = rings * RING;
    Object.assign(g, { rings, top: MOUNT + top + NOSE, tower: 0, mount: 0, hook: { dx: PICK, dy: 0 }, ship: { dx: 0, dy: MOUNT, angle: 0 }, parts: [] });
    const part = (name, dx, dy, extra = {}) => { const o = { name, dx, dy, on: 0, ...extra }; g.parts.push(o); return o; };
    const steel = [...Array.from({ length: rings }, (_, k) => part('barrel', 0, k * RING, { tall: RING })), part('nosecone', 0, top, { tall: NOSE })];
    const flaps = [['aftflap', -27, 1, false], ['aftflap', 27, 1, true], ['foreflap', -25, top - 4, false], ['foreflap', 25, top - 4, true]].map(([name, dx, dy, flip]) => part(name, dx, dy, { flip }));
    const details = [...Array.from({ length: rings - 1 }, (_, k) => part('raceway', -8, 8 + k * RING)), part('porthole', 6, 12), part('porthole', 6, top - 12), part('bigport', 0, top + 10)];
    const tiles = Array.from({ length: rings + 1 }, (_, k) => part(k < rings ? 'shield' : 'cap', 0, k * RING, { stages: 3 }));

    // The place first: a launch table, and a crane that grows.
    phase(14, [...[0, 1, 2].map(() => ({ run: table })), ...[1, 2, 3, 4].map((k) => ({ run: crane(k / 4) }))]);
    const each = clamp(82 / steel.length, 10, 15);
    let before = null, start = g.jobs.at(-1).from + 3.5, up = null;
    const ready = [...g.jobs];
    for (const o of steel) {
      const roll = add(haul(o), { from: start, after: before ? [before] : ready, hands: 2 });
      const weld = up && add(welder(up.part), { from: start + 0.3, after: [up], hands: 2 });
      up = add(hoist(o), { from: start + each * 0.42, after: [roll], hands: 6, part: o });
      if (weld) weld.part = o;
      before = up; start += each;
    }
    add(welder(up.part), { from: start, after: [up], hands: 2 });
    // The clock of the planner follows.
    phase(start + 2 - 15.5, []);
    phase(12, flaps.map((o) => ({ run: carryUp(o, 1.4) })));
    phase(27, tiles.flatMap((o, i) => [{ run: tiler(o) }, details[i] && { run: carryUp(details[i], 1) }, details[i + tiles.length] && { run: carryUp(details[i + tiles.length], 1) }]));
    all(31, launch, () => { g.ship.dy = MOUNT; });
  },
  step(g, w) {
    const u = w.scale * g.z, { ship } = g;
    if (g.vents && w.random() < 0.25) w.bit('smoke', g.x + (w.random() < 0.5 ? -1 : 1) * 20 * u, w.floor - (MOUNT + 8 + w.random() * 40) * u, { vx: w.between(-14, 14), vy: 5, life: 1.2 });
    if (g.burns) for (let i = 0; i < 2; i++) { const low = ship.dy < 60; w.bit('bigsmoke', g.x + (ship.dx + w.between(-10, 10)) * u, w.floor - Math.max(4, ship.dy - 40) * u, { vx: low ? w.between(-90, 90) : w.between(-12, 12), vy: low ? -w.between(2, 16) : 26, life: w.between(0.9, 1.6) }); }
  },
  back(g, w) {
    const { ship } = g, list = [], half = (g.top + 24) / 24, tall = Math.ceil(half);
    for (let k = 0; k < tall * g.tower; k++) list.push(g.dot('truss', TOWER, 10 + k * 24));
    if (g.tower > 0) list.push(g.dot('cab', TOWER, 0));
    if (g.mount) list.push(g.dot('mount', 0, 0, { alpha: Math.min(1, g.mount) }));
    if (g.tower >= 1) {
      const high = 10 + tall * 24 - 6;
      for (let k = 0; k < 6; k++) list.push(g.dot('jib', TOWER + 6 + k * 24, high));
      for (let y = high; y > g.hook.dy + 10; y -= 24) list.push(g.dot('cable', g.hook.dx, Math.max(g.hook.dy + 9, y - 24)));
      list.push(g.dot('hook', g.hook.dx, g.hook.dy));
    }
    // Everything on the ship turns with it.
    const middle = (g.rings * RING + NOSE) / 2, tilt = ship.angle, sin = Math.sin(tilt), cos = Math.cos(tilt);
    const put = (name, dx, dy, high, extra = {}) => {
      if (!tilt) return g.dot(name, ship.dx + dx, ship.dy + dy, extra);
      const x = dx, y = dy + high / 2 - middle;
      return g.dot(name, ship.dx + x * cos + y * sin, ship.dy + middle - x * sin + y * cos, { ...extra, foot: false, angle: tilt });
    };
    if (g.burns) list.push(put(wave(w.time, 16) ? 'plume1' : 'plume2', 0, -78, 70));
    if (g.parts[0].on) list.push(put('engines', 0, -8, 9));
    for (const o of g.parts) {
      const high = { barrel: RING, shield: RING, raceway: RING, nosecone: NOSE, cap: NOSE, aftflap: 56, foreflap: 33, porthole: 10, bigport: 17 }[o.name], name = o.stages ? `${o.name}${Math.max(1, Math.ceil(o.on * 3))}` : o.name;
      if (o.at) list.push(g.dot(name, o.at.dx, o.at.dy, { flip: o.flip }), o.rolls && g.dot('dolly', o.at.dx, 0));
      else if (o.on) list.push(put(name, o.dx, o.dy, high, { flip: o.flip }));
      else if (g.mount && ['barrel', 'nosecone', 'aftflap', 'foreflap'].includes(o.name)) list.push(put(name, o.dx, o.dy, high, { flip: o.flip, alpha: 0.13 })); // how it is going to be
    }
    if (g.pulling) { const { from, to } = g.pulling; list.push(...rope(g, w, g.x + (TOWER - 8) * g.z * w.scale, w.floor - 9 * w.scale, from, w.floor - 11 * w.scale, 1), ...rope(g, w, from, w.floor - 11 * w.scale, to, w.floor - 9 * w.scale)); }
    return list;
  },
  front(g) {
    if (!g.count) return [];
    return [g.dot(`count${g.count}`, 52, 60)];
  },
};

/** Bolting the launch table together. */
function* table(p, w, g) {
  const dx = w.between(-26, 26);
  yield* trek(p, w, g, dx, { run: true });
  yield* labour(p, w, g, 2.6, { during: () => { g.mount = Math.min(1, g.mount + 0.008); }, each: () => w.bit('spark', p.x + p.dir * 14 * w.scale, p.y - 6 * w.scale, { life: 0.3 }) });
  g.mount = Math.min(1, g.mount + 0.34);
}
const crane = (goal) => function* (p, w, g) {
  yield* trek(p, w, g, TOWER - 16, { run: true });
  p.dir = 1;
  const from = g.tower;
  yield* labour(p, w, g, 2.4, { beat: 3, during: (k) => { g.tower = Math.max(g.tower, from + (goal - from) * k); }, each: () => w.puff(X(g, w, TOWER), w.floor, 2) });
  g.tower = Math.max(g.tower, goal);
};

/** Rolled in from the right, by one or two. */
const haul = (o) => function* (p, w, g, job) {
  const far = Math.min(PICK + 110, (w.area.x + w.area.width - g.x) / (w.scale * g.z) + 10);
  job.dx ??= far;
  const rank = () => [...g.doing].filter(([, j]) => j === job).findIndex(([m]) => m === p), mine = () => job.dx + 30 + 15 * rank();
  yield* trek(p, w, g, () => Math.min(mine(), (w.right - g.x) / (w.scale * g.z)), { run: true, patience: 5 });
  while (job.dx > PICK && !job.done) {
    const dt = yield;
    if (rank() === 0) job.dx = Math.max(PICK, job.dx - 30 * (1 + g.rush) * dt);
    Object.assign(o, { at: { dx: job.dx, dy: 8 }, rolls: true });
    p.x += (X(g, w, mine()) - p.x) * 0.3; p.dir = -1;
    p.angle = -0.16;
    p.pose = { body: 'stand', walk: 1 + wave(w.time, 9, 8), paw: 'wave2', eyes: wave(w.time, 0.7) ? 'shut' : 'open', mouth: 'open', headY: 1 };
    if (w.random() < 0.02) w.above(p, 'drop');
  }
  p.angle = 0;
};

/** Up by crane: the more of them pull, the quicker it goes. */
const hoist = (o) => function* (p, w, g, job) {
  const u = w.scale, team = () => [...g.doing].filter(([, j]) => j === job).map(([m]) => m), place = () => X(g, w, TOWER) - (26 + team().indexOf(p) * 17) * u;
  yield* trek(p, w, g, () => (place() - g.x) / (u * g.z), { run: true, patience: 4 });
  const high = MOUNT + o.dy, over = high + 16;
  while (job.t < 1 && !job.done) {
    const dt = yield, all = team(), pull = Math.sin(w.time * 5);
    if (job.t >= 1) break; // somebody else just did it
    if (all[0] === p) {
      job.t = Math.min(1, job.t + (dt / 7.2) * (0.75 + Math.min(5, all.length) * 0.09) * (1 + g.rush * 0.6));
      const t = job.t, k1 = ease(t / 0.12), k2 = ease((t - 0.14) / 0.42), k3 = ease((t - 0.56) / 0.24), k4 = ease((t - 0.82) / 0.18);
      const dx = PICK * (1 - k3), dy = 8 + (over - 8) * k2 - 16 * k4;
      const rest = g.rest ?? g.top;
      if (t > 0.12) { Object.assign(o, { at: { dx, dy }, rolls: false }); g.hook = { dx, dy: dy + o.tall }; } else g.hook = { dx: g.hook.dx + (PICK - g.hook.dx) * k1, dy: rest + (8 + o.tall - rest) * k1 };
      g.pulling = { from: Math.max(...all.map((m) => m.x)), to: Math.min(...all.map((m) => m.x)) - 5 * u };
    }
    p.x = clamp(p.x + (place() + pull * 2.5 * u - p.x) * 0.25, w.left, w.right); p.dir = 1;
    p.angle = -0.2 - pull * 0.08;
    p.pose = { body: 'stand', paw: 'wave2', walk: 1 + wave(w.time + p.x, 8, 8), eyes: pull > 0 ? 'shut' : 'open', mouth: pull > 0 ? 'flat' : 'open', headY: 1 };
    if (w.random() < 0.012) w.above(p, 'drop');
  }
  p.angle = 0;
  if (job.done || o.on) return;
  Object.assign(o, { on: 1, at: null });
  g.pulling = null; g.rest = high + o.tall + 8; g.hook = { dx: 0, dy: g.rest };
  for (const s of [-1, 1]) w.puff(X(g, w, s * 20), w.floor - high * g.z * u, 5);
};

/** Sparks fly on both sides of the seam. */
const welder = (o) => function* (p, w, g, job) {
  const side = [...g.doing].filter(([m, j]) => j === job && m !== p).some(([m]) => m.x > g.x) ? -1 : 1, u = w.scale;
  yield* trek(p, w, g, side * 50, { run: true, patience: 3 });
  yield* float(p, w, g, side * (22 + 12 / g.z), MOUNT + o.dy - 8);
  p.dir = -side;
  yield* labour(p, w, g, 2.4, { tool: 'torch', beat: 1.5, aloft: true, during: () => {
    if (w.random() < 0.6) w.bit(w.random() < 0.3 ? 'star' : 'spark', p.x - side * 13 * u, p.y - p.lift - 10 * u, { vx: w.between(-30, 30), vy: w.between(-35, 5), gravity: 130, life: 0.5 });
  } });
  yield* float(p, w, g, side * 62, 0);
};

/** Someone flies up with it and holds it in place until it sits. */
const carryUp = (o, seconds) => function* (p, w, g) {
  const side = o.dx < 0 ? -1 : 1, u = w.scale;
  yield* trek(p, w, g, side * 70, { run: true, patience: 4 });
  const held = () => { o.at = { dx: (p.x - g.x) / (u * g.z) - side * 11, dy: p.lift / (u * g.z) + 4 }; };
  const fly = float(p, w, g, o.dx + side * 11, MOUNT + o.dy - 4);
  try { for (let s = fly.next(); !s.done;) { held(); s = fly.next(yield); } } finally { o.at = null; }
  o.on = 1; p.dir = -side;
  yield* labour(p, w, g, seconds, { aloft: true, each: () => w.bit('spark', p.x - side * 12 * u, p.y - p.lift - 10 * u, { life: 0.3 }) });
  yield* float(p, w, g, side * w.between(56, 76), 0);
};

const tiler = (o) => function* (p, w, g) {
  yield* trek(p, w, g, 66, { run: true, patience: 4 });
  yield* float(p, w, g, 21 + 12 / g.z, MOUNT + o.dy - 2);
  p.dir = -1;
  yield* labour(p, w, g, 3, { beat: 2, aloft: true, during: (k) => { o.on = Math.max(o.on, 0.05 + k * 0.95); }, each: () => w.bit('dust', p.x - 12 * w.scale, p.y - p.lift - 10 * w.scale, { gravity: 90, life: 0.4 }) });
  o.on = 1;
  yield* float(p, w, g, w.between(56, 78), 0);
};

/** Three, two, one. It goes up, turns round somewhere behind the stars, and comes back to land on its tail. */
function* launch(p, w, g, job) {
  const u = w.scale, z = g.z * u, t = () => clockOf(g, job), high = w.area.height / z;
  if (!g.pilot || !g.members.includes(g.pilot)) if (t() < 3) g.pilot = g.members.includes(g.lead) ? g.lead : p;
  const pilot = () => g.pilot === p, window_ = MOUNT + g.rings * RING + 10;
  if (pilot() && t() < 4) { yield* trek(p, w, g, 40, { run: true, patience: 3 }); yield* float(p, w, g, 0, window_, { pace: 1.8 }); } else if (!pilot()) yield* gatherRound(p, w, g);
  const T = { count: 7, up: 10, gone: 15.5, back: 17, down: 24 };
  while (t() < job.seconds - 2) {
    const s = t(), { ship } = g;
    if (g.members[0] === p) { // the ship itself
      g.vents = s < T.up;
      g.count = s > T.count && s < T.up ? 3 - Math.min(2, Math.floor(s - T.count)) : 0;
      g.hook = { dx: PICK, dy: g.top + 8 };
      if (s < T.up - 1) Object.assign(ship, { dx: 0, dy: MOUNT, angle: 0 });
      else if (s < T.up + 0.6) { g.burns = true; ship.dx = Math.sin(s * 60) * 0.8; } else if (s < T.gone) { ship.dx = 0; ship.dy = MOUNT + 27 * (s - T.up - 0.6) ** 2 * Math.max(1, high / 330); } else if (s < T.back) { g.burns = false; ship.dy = high + 400; } else if (s < T.down) {
        const k = (s - T.back) / (T.down - T.back), flip = ease((k - 0.42) / 0.24);
        ship.angle = -1.45 * (1 - flip); ship.dx = 70 * (1 - ease(k / 0.75));
        ship.dy = MOUNT + (high + 20) * (1 - k) ** 1.7;
        g.burns = k > 0.45;
      } else { if (g.burns) { g.burns = false; confetti(w, g.x, w.floor - g.top * 0.6 * z, 20); for (const m of g.members) if (m !== g.pilot) m.squash = 0.8; } Object.assign(ship, { dx: 0, dy: MOUNT, angle: 0 }); g.vents = s < T.down + 2; }
    }
    if (pilot()) { // waves from the big window
      const y = (ship.dy + g.rings * RING + 12) * z, there = Math.abs(ship.angle) < 0.05 && y < w.area.height - 6 * u;
      if (s > T.down + 2.4) break;
      Object.assign(p, { x: g.x + ship.dx * z, lift: there ? y : 0, size: 0.42 * g.z, fade: there ? 1 : 0, front: true, angle: 0, gear: null, dir: 1 });
      p.pose = { body: 'sit', paw: wave(s, 4) ? 'wave' : 'up', eyes: s > T.up - 1 && s < T.up + 2 ? 'wide' : 'happy', mouth: 'open' };
    } else {
      face(p, g.x);
      if (s > T.count && s < T.up) p.pose = { body: 'stand', paw: 'up', bob: s % 1 < 0.3 ? 2 : 0, eyes: 'wide', mouth: s % 1 < 0.5 ? 'wow' : 'open' };
      else if (s > T.up - 0.2 && s < T.up + 1.8) { p.angle = -p.dir * 0.12; p.pose = { body: 'stand', eyes: 'shut', ears: 1, paw: 'wave', bob: wave(s, 14) }; } else { p.angle = 0; alive(p, w, { body: 'sit', lookY: -1, headY: -1, eyes: s > T.gone && s < T.back + 1 ? 'open' : 'love', mouth: 'open', paw: wave(s + p.x, 3) ? 'up' : 'wave' }, still); }
    }
    yield;
  }
  if (pilot()) { Object.assign(p, { size: 1, fade: 1, front: false }); yield* float(p, w, g, (corner(p, w, g) - g.x) / z, 0, { pace: 2 }); } else { p.angle = 0; yield* cheer(p, w, 1); }
}
