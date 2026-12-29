// A giant robot. First the hangar, then the bones, lifted by a crane that runs on whoever is in the
// wheel; over them the armour, plate by plate; and when it opens its eyes, somebody is at the controls.
import { alive, clamp, ease, face, groove, wave } from '../moves.js';
import { cheer, confetti } from '../group.js';
import { firework } from '../friends.js';
import { BOT, LAYERS, placeOf } from './armour.js';
import { X, clockOf, corner, float, gatherRound, labour, still, trek } from './site.js';

const ROOF = 188, POST = 106, WHEEL = -84, PICK = 72, LEVELS = [42, 82, 122], EDGE = 52; // platforms, and where they end
const SHOULDER = { left: { dx: -24, dy: 140 }, right: { dx: 24, dy: 140 }, head: { dx: 0, dy: 147 } };
const BONES = [{ names: ['bones1'], low: 0, tall: 102 }, { names: ['bones2'], low: 96, tall: 54 }, { names: ['bonesL', 'bonesR'], low: 86, tall: 61 }, { names: ['bones4'], low: 144, tall: 22 }];
const PLATES = ['footL', 'footR', 'shinL', 'shinR', 'ankleL', 'ankleR', 'thighL', 'thighR', 'skirt', 'belly', 'chest', 'pack', 'vents', 'forearmL', 'forearmR', 'shoulderL', 'shoulderR', 'helmet', 'fin'];
const captain = (g) => (g.members.includes(g.lead) ? g.lead : g.members[0]);

export const mecha = {
  doing: 'building a giant robot', hat: 'hardhat', wide: 250, high: 200, near: 74, thoughts: ['mecha', 'gadget', 'bulb', 'bolt', 'star', 'heart'],
  plan(g, w, { phase, all, add }) {
    const parts = Object.fromEntries(LAYERS.map((name) => [name, { name, ...placeOf(name), on: false, at: null }]));
    Object.assign(g, { parts, posts: 0, roof: 0, floors: 0, wheel: 0, spin: 0, apart: 0, open: 0, hook: { dx: PICK, dy: ROOF - 26 }, bot: { dx: 0, dy: 0, tilt: 0, left: 0, right: 0, head: 0 }, awake: false });
    phase(14, [post(-1), post(1), { run: roof, hands: 2 }, floors(1), floors(2), { run: putWheel }]);
    const ready = [...g.jobs], each = 12.5;
    let before = ready, start = g.jobs.at(-1).from + 3.5;
    for (const o of BONES) {
      const roll = add(haul(o), { from: start, after: before, hands: 2 });
      before = [add(hoist(o), { from: start + each * 0.42, after: [roll], hands: 2 })];
      start += each;
    }
    phase(start + 1 - 15.5, []); // the clock of the planner follows
    phase(68, PLATES.map((name) => ({ run: put(name) })));
    phase(13, [{ run: put('rifle', 1.8) }, { run: put('shield', 1.8) }, { run: put('badge', 1) }, { run: put('crest', 1) }]);
    all(38, awake);
  },
  step(g, w, dt) {
    const u = w.scale * g.z;
    if (g.weapons) g.apart = Math.min(1, g.apart + dt * 0.5);
    if (g.awake && !g.over && g.clock < g.awake + 4 && w.random() < 0.4) w.bit('smoke', g.x + w.between(-34, 34) * u, w.floor - w.between(10, 120) * u, { vx: w.between(-20, 20), vy: -4, life: 1.1 });
    if (g.over) { const s = w.time - g.finished; Object.assign(g.bot, { dx: 0, dy: 0, tilt: 0, head: Math.sin(s * 1.6) * 0.08, left: 0, right: -0.25 - Math.sin(s * 1.6) * 0.08 }); }
  },
  back(g, w) {
    const list = [], gone = g.open, up = (k) => Math.min(1, Math.max(0, k));
    // The hangar.
    if (g.roof) for (let i = -4; i <= 4; i++) for (let k = 0; k < 7; k++) if (k < g.roof * 7) list.push(g.dot('panel', i * 24, 4 + k * 24, { alpha: 0.42 * (1 - gone * 0.6) }));
    for (let i = -4.5; i <= 4.5; i++) if (g.posts) list.push(g.dot('hazard', i * 24, 0));
    for (const side of [-1, 1]) {
      const tall = side < 0 ? g.posts : g.posts2 ?? 0;
      for (let k = 0; k < Math.ceil((ROOF / 24) * tall); k++) list.push(g.dot('post', side * POST, k * 24));
      LEVELS.forEach((y, k) => { const there = up(g.floors * LEVELS.length - k); if (there) list.push(g.dot('catwalk', side * (EDGE + 24 + 22 * ease(g.apart) + 30 * (1 - ease(there))), y - 5, { alpha: there })); });
      for (let i = 0; i < 5; i++) if (i / 5 < g.roof) list.push(g.dot('beam', side * (12 + i * 24 + gone * 130), ROOF - 4, { alpha: 1 - gone })); // it slides open
      if (g.roof >= 1) list.push(g.dot('lamp', side * 62, ROOF - 13, { alpha: 1 - gone }));
      if (g.floors >= 1) { list.push(g.dot('crate', side * (POST + 20), 0)); if (g.progress < 0.7) list.push(g.dot('crate', side * (POST + 20), 17)); }
    }
    if (g.roof >= 1 && !gone) {
      list.push(g.dot('trolley', g.hook.dx, ROOF - 10));
      for (let y = ROOF - 10; y > g.hook.dy + 10; y -= 24) list.push(g.dot('cable', g.hook.dx, Math.max(g.hook.dy + 9, y - 24)));
      list.push(g.dot('hook', g.hook.dx, g.hook.dy));
    }
    if (g.wheel) list.push(g.dot('wheelstand', WHEEL, 0), g.dot('runwheel', WHEEL, 22, { foot: false, angle: g.spin }));
    // The robot. Arms and head turn about their joints, and all of it about its feet.
    const { bot } = g, c = Math.cos(bot.tilt), n = Math.sin(bot.tilt);
    const place = (o) => {
      const joint = SHOULDER[o.limb], a = joint ? bot[o.limb] : 0;
      let { dx: x, dy: y } = o;
      if (a) { const [p, q] = [x - joint.dx, y - joint.dy]; x = joint.dx + p * Math.cos(a) + q * Math.sin(a); y = joint.dy - p * Math.sin(a) + q * Math.cos(a); }
      return [bot.dx + x * c + y * n, bot.dy - x * n + y * c, a + bot.tilt];
    };
    if (g.jets) for (const o of [g.parts.footL, g.parts.footR]) { const [x] = place(o); list.push(g.dot('jet', x, bot.dy - 25 - wave(w.time, 18) * 3)); }
    for (const name of LAYERS) {
      const o = g.parts[name], sprite = `bot-${name}`;
      if (name === 'eyes') { if (g.awake) { const [x, y, angle] = place(o); list.push(g.dot(sprite, x, y, { foot: false, angle })); if (g.glare > 0) for (const s of [-1, 1]) list.push(g.dot('glim1', x + s * 3.6, y, { foot: false, size: g.z * 3 * g.glare, alpha: 0.8 })); } continue; }
      if (o.at) list.push(g.dot(sprite, o.at.dx, o.at.dy, { foot: false }));
      else if (o.on) { const [x, y, angle] = place(o); list.push(g.dot(sprite, x, y, { foot: false, angle })); } else if (g.posts && !name.startsWith('bones') && name !== 'badge' && name !== 'crest') list.push(g.dot(sprite, o.dx, o.dy, { foot: false, alpha: 0.12 })); // how it is going to be
    }
    if (g.cart !== undefined) list.push(g.dot('dolly', g.cart, 0));
    return list;
  },
};

// -------------------------------------------------------------- the hangar

const post = (side) => ({ run: function* (p, w, g) {
  const what = side < 0 ? 'posts' : 'posts2';
  yield* trek(p, w, g, side * (POST - 18 / g.z), { run: true, patience: 6 });
  p.dir = side;
  yield* labour(p, w, g, 3, { beat: 3, during: (k) => { g[what] = Math.max(g[what] ?? 0, k); }, each: () => w.puff(X(g, w, side * POST), w.floor, 1) });
  g[what] = 1;
} });
function* roof(p, w, g, job) {
  const side = [...g.doing].some(([m, j]) => j === job && m !== p && m.x < g.x) ? 1 : -1;
  yield* trek(p, w, g, side * 60, { run: true, patience: 4 });
  yield* float(p, w, g, side * 40, ROOF - 40, { pace: 1.6 });
  yield* labour(p, w, g, 2.6, { aloft: true, during: (k) => { g.roof = Math.max(g.roof, k); }, each: () => w.bit('spark', p.x, p.y - p.lift - 24 * w.scale, { gravity: 90, life: 0.4 }) });
  g.roof = 1;
}
const floors = (n) => function* (p, w, g) {
  const side = n % 2 ? -1 : 1, from = g.floors;
  yield* trek(p, w, g, side * 66, { run: true, patience: 5 });
  yield* labour(p, w, g, 2.4, { beat: 3, during: (k) => { g.floors = Math.max(g.floors, from + (n / 2 - from) * k); } });
  g.floors = Math.max(g.floors, n / 2);
};
function* putWheel(p, w, g) {
  p.gear = [{ name: 'gadget', x: 12, y: -10 }];
  yield* trek(p, w, g, WHEEL + 26 / g.z, { run: true, patience: 6 });
  p.dir = -1;
  yield* labour(p, w, g, 1.8);
  g.wheel = 1; w.puff(X(g, w, WHEEL), w.floor, 6);
}

// --------------------------------------------------------------- the bones

const middle = (o, name) => placeOf(name).dy - o.low;
/** Holds a load by its middle, `dy` above the ground. */
const hold = (g, o, dx, dy) => { for (const name of o.names) g.parts[name].at = { dx: dx + placeOf(name).dx, dy: dy + middle(o, name) }; };

const haul = (o) => function* (p, w, g, job) {
  const far = Math.min(PICK + 110, (w.area.x + w.area.width - g.x) / (w.scale * g.z) + 10);
  job.dx ??= far;
  const rank = () => [...g.doing].filter(([, j]) => j === job).findIndex(([m]) => m === p), mine = () => job.dx + 32 + 15 * rank();
  yield* trek(p, w, g, () => Math.min(mine(), (w.right - g.x) / (w.scale * g.z)), { run: true, patience: 5 });
  while (job.dx > PICK && !job.done) {
    const dt = yield;
    if (rank() === 0) job.dx = Math.max(PICK, job.dx - 30 * (1 + g.rush) * dt);
    g.cart = job.dx; hold(g, o, job.dx, 8);
    p.x += (X(g, w, mine()) - p.x) * 0.3; p.dir = -1; p.angle = -0.16;
    p.pose = { body: 'stand', walk: 1 + wave(w.time, 9, 8), paw: 'wave2', eyes: wave(w.time, 0.7) ? 'shut' : 'open', mouth: 'open', headY: 1 };
  }
  p.angle = 0;
};

/** One runs, and the other goes up with it to see that it fits. */
const hoist = (o) => function* (p, w, g, job) {
  const u = w.scale, z = u * g.z, runs = () => [...g.doing].find(([, j]) => j === job)?.[0] === p, over = Math.min(o.low + 14, ROOF - 24 - o.tall);
  if (runs()) yield* trek(p, w, g, WHEEL, { run: true, patience: 5, gap: 1 }); else yield* trek(p, w, g, PICK - 22 / g.z, { run: true, patience: 4 });
  while (job.t < 1 && !job.done) {
    const dt = yield;
    if (job.t >= 1) break;
    if (runs()) {
      if (Math.abs(X(g, w, WHEEL) - p.x) > 5 * u || p.lift > 6 * u) { yield* trek(p, w, g, WHEEL, { run: true, patience: 4, gap: 1 }); p.gear = null; }
      job.t = Math.min(1, job.t + (dt / 6.2) * (1 + g.rush * 0.6));
      const t = job.t, k1 = ease(t / 0.14), k2 = ease((t - 0.16) / 0.4), k3 = ease((t - 0.54) / 0.26), k4 = ease((t - 0.82) / 0.18), high = 8 + (Math.max(over, 8) - 8) * k2, dx = PICK * (1 - k3), dy = high + (o.low - high) * k4;
      if (t > 0.14) { hold(g, o, dx, dy); if (t > 0.2) g.cart = undefined; g.hook = { dx, dy: dy + o.tall - 4 }; } else g.hook = { dx: g.hook.dx + (PICK - g.hook.dx) * k1, dy: ROOF - 26 + (4 + o.tall - ROOF + 26) * k1 };
      g.spin -= dt * 7;
      p.x += (X(g, w, WHEEL) - p.x) * 0.3; p.lift = 3 * z; p.dir = 1; p.angle = 0;
      p.pose = { body: 'stand', run: 1 + wave(w.time, 13, 6), eyes: wave(w.time, 0.8) ? 'shut' : 'open', mouth: 'tongue', ears: 1 };
      if (w.random() < 0.03) w.above(p, 'drop');
    } else if (job.t > 0.16 && job.t < 0.98) { // going up!
      const spotAt = g.parts[o.names[0]].at, top = (g.hook.dy + 2) * z, k = 0.14;
      if (spotAt) { p.x += (X(g, w, g.hook.dx + 9 / g.z) - p.x) * k; p.lift += (top - p.lift) * k; }
      p.dir = -1; p.angle = Math.sin(w.time * 2) * 0.05;
      p.pose = { body: 'sit', paw: wave(w.time, 3) ? 'up' : 'wave', eyes: 'happy', mouth: 'open' };
    } else { p.dir = 1; p.pose = { body: 'stand', paw: wave(w.time, 4) ? 'up' : 'wave', eyes: 'open', mouth: 'open' }; }
  }
  p.angle = 0;
  if (job.done || g.parts[o.names[0]].on) return;
  for (const name of o.names) Object.assign(g.parts[name], { on: true, at: null });
  g.cart = undefined; g.hook = { dx: PICK, dy: ROOF - 26 };
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) w.bit('spark', X(g, w, s * 10), w.floor - o.low * z, { vx: s * w.between(10, 50), vy: -w.between(5, 40), gravity: 130, life: 0.6 });
  p.lift = Math.max(0, p.lift);
};

// -------------------------------------------------------------- the armour

/** Whoever works at the side stands on a platform; for the middle one needs a balloon. */
const put = (name, seconds = 1.6) => function* (p, w, g) {
  const o = g.parts[name], side = o.dx < -1 ? -1 : o.dx > 1 ? 1 : g.members.indexOf(p) % 2 ? 1 : -1, u = w.scale, z = u * g.z;
  if (name === 'rifle' || name === 'shield') g.weapons = true;
  const outside = Math.abs(o.dx) > 12, level = outside ? LEVELS.findLast((y) => y <= o.dy + 6) ?? 0 : null;
  const dx = outside ? side * ((level ? EDGE + 5 : Math.abs(o.dx) + o.width / 2) + (g.weapons ? 12 : 0) + (level ? 0 : 9 / g.z)) : side * Math.max(9, o.width / 2 + 3), dy = level ?? o.dy - 12 / g.z;
  yield* trek(p, w, g, side * 82, { run: true, patience: 5 });
  const held = () => { o.at = { dx: (p.x - g.x) / z - (side * (12 + o.width * g.z * 0.3)) / g.z, dy: Math.max(o.height / 2, p.lift / z + 14 / g.z) }; };
  const walk = level === 0 ? trek(p, w, g, dx, { patience: 5, pose: { paw: 'wave2' } }) : float(p, w, g, dx, dy);
  let k = 0;
  try {
    for (let s = walk.next(); !s.done;) { held(); s = walk.next(yield); }
    p.dir = -side; p.gear = null;
    const from = { ...(o.at ?? o) }; // hands it over
    while (k < 1) { const dt = yield; k = Math.min(1, k + dt * 2.4); o.at = { dx: from.dx + (o.dx - from.dx) * ease(k), dy: from.dy + (o.dy - from.dy) * ease(k) }; if (!outside) p.gear = lifted(p); p.pose = { body: outside ? 'stand' : 'hang', paw: 'up', eyes: 'open', mouth: 'open' }; }
  } finally { o.at = null; }
  o.on = true;
  w.puff(X(g, w, o.dx), w.floor - o.dy * z, 3);
  yield* labour(p, w, g, seconds, { tool: wave(o.dy, 0.1) ? 'torch' : 'hammer', aloft: !outside, each: () => { for (let i = 0; i < 3; i++) w.bit(i ? 'spark' : 'star', p.x - side * 13 * u, p.y - p.lift - 10 * u, { vx: -side * w.between(-10, 40), vy: -w.between(0, 35), gravity: 130, life: 0.45 }); } });
  if (level !== 0) yield* float(p, w, g, side * w.between(70, 92), 0, { pace: 1.3 });
};
const lifted = (p) => (['dragon', 'ghost', 'robot'].includes(p.id) ? [] : [{ name: 'balloon', x: 7, y: -38 }]);

// ------------------------------------------------------------ it is alive!

const T = { eyes: 6.5, open: 8.5, step: 11, hover: 15, land: 20, shots: 21.5, dance: 26 };
/** What the robot does at each moment. */
function drive(g, w, s) {
  const { bot } = g, z = w.scale * g.z;
  Object.assign(bot, { dx: 0, dy: 0, tilt: 0, left: 0, right: 0, head: 0 });
  if (s > T.eyes - 1 && s < T.eyes) g.awake = s % 0.4 < 0.12 ? g.clock : false; else if (s >= T.eyes && !g.here.awake) { g.here.awake = true; g.awake = g.clock; }
  g.glare = s > T.eyes ? Math.max(0, 1.6 - (s - T.eyes) * 0.9) : 0;
  g.open = ease((s - T.open) / 2.2);
  g.apart = 1;
  const thump = (name) => { if (g.here[name]) return; g.here[name] = true; g.jolt = g.clock; for (const x of [-34, -18, 18, 34]) w.puff(X(g, w, x), w.floor, 5); };
  if (s > T.eyes + 0.8 && s < T.step) bot.head = Math.sin((s - T.eyes - 0.8) * 2.6) * 0.16; // looks about
  else if (s >= T.step && s < T.hover) { // left, right
    const k = (s - T.step) / 1, swing = Math.sin(k * Math.PI);
    bot.tilt = swing * 0.07; bot.dy = Math.abs(swing) * 4; bot.left = Math.max(0, swing) * 0.7; bot.right = Math.min(0, swing) * 0.5; bot.head = -swing * 0.06;
    for (const i of [1, 2, 3]) if (k > i) thump(`step${i}`);
  } else if (s >= T.hover && s < T.land) {
    const k = (s - T.hover) / (T.land - T.hover), high = Math.min(74, w.area.height / z - BOT.height - 4);
    g.jets = k < 0.97; bot.dy = Math.max(0, high) * Math.sin(Math.min(1, k * 1.02) * Math.PI) ** 0.8 || 0; bot.tilt = Math.sin(k * Math.PI * 4) * 0.07; bot.left = 0.35 * Math.sin(k * Math.PI); bot.right = -bot.left;
    if (w.random() < 0.5) w.bit('bigsmoke', g.x + w.between(-34, 34) * z, w.floor, { vx: w.between(-60, 60), vy: -8, life: 0.8 });
  } else if (s >= T.land && s < T.dance) {
    g.jets = false; thump('land');
    bot.left = 2.2 * ease((s - T.land - 0.4) / 0.9) * (1 - ease((s - T.dance + 0.8) / 0.8));
    [0, 1.1, 2.2].forEach((at, i) => { const since = s - T.shots - at; if (since > 0 && since < 0.3) bot.left += 0.12; if (since > 0 && !g.here[`shot${i}`]) { g.here[`shot${i}`] = true; const [x, y] = [clamp(g.x + (-104 + i * 34) * z, w.left, w.right), Math.max(w.area.y + 14 * w.scale, w.floor - (226 + (i % 2) * 14) * z)]; for (let n = 0; n < 5; n++) w.bit('heart', g.x - 86 * z, w.floor - 214 * z, { vx: w.between(-50, 10), vy: -w.between(20, 60), life: 0.9 }); firework(w, x, y); } });
  } else if (s >= T.dance) { // it knows how to dance as well
    const b = (s - T.dance) * 2, swing = Math.sin(b * Math.PI / 2), arms = Math.floor(b / 4) % 2;
    bot.dy = Math.abs(Math.sin(b * Math.PI)) * 4; bot.tilt = swing * 0.06; bot.head = -swing * 0.14;
    bot.left = arms ? 0.5 + swing * 0.45 : 0.9 + Math.sin(b * Math.PI) * 0.25; bot.right = arms ? -0.5 + swing * 0.45 : -0.9 - Math.sin(b * Math.PI) * 0.25;
    if (!g.here.party) { g.here.party = true; confetti(w, g.x, w.floor - 150 * z, 26); }
  }
}

function* awake(p, w, g, job) {
  const u = w.scale, z = u * g.z, t = () => clockOf(g, job), pilot = () => captain(g) === p;
  if (pilot() && t() < 4) { yield* trek(p, w, g, 30, { run: true, patience: 2.4 }); yield* float(p, w, g, 0, 118, { pace: 2 }); } else yield* gatherRound(p, w, g, 88);
  while (t() < job.seconds - 2) {
    const s = t(), { bot } = g;
    if (g.members[0] === p) drive(g, w, s);
    const jolt = g.jolt === undefined ? 9 : g.clock - g.jolt;
    if (pilot()) {
      p.gear = null; p.angle = 0;
      if (s < T.land + 0.6) { // in through the hatch
        const k = ease((s - 4.2) / 1.2);
        Object.assign(p, { x: g.x + bot.dx * z, lift: (118 + bot.dy) * z, size: 1 - 0.6 * k, fade: 1 - ease((k - 0.6) / 0.4), front: true });
        p.pose = { body: 'sit', paw: wave(s, 5) ? 'up' : 'wave', eyes: 'happy', mouth: 'open' };
      } else { // and out on top
        const k = ease((s - T.land - 0.6) / 0.8), top = Math.min(BOT.height - 4, w.area.height / z - 30 / g.z), a = bot.head + bot.tilt;
        Object.assign(p, { x: g.x + (bot.dx + Math.sin(bot.tilt) * top + Math.sin(bot.head) * 14) * z, lift: (118 + (top - 118) * k + bot.dy + Math.sin(k * Math.PI) * 14) * z, size: 0.4 + 0.6 * k, fade: Math.min(1, k * 4), front: true, angle: a });
        const b = s * 2;
        p.pose = { body: 'stand', paw: Math.floor(b) % 2 ? 'up' : 'wave', eyes: s < T.dance ? 'love' : 'happy', mouth: 'open' };
      }
      yield; continue;
    }
    face(p, g.x); p.angle = 0;
    if (s >= T.dance) { p.lift = 0; groove(p, w); yield; continue; }
    p.lift = jolt < 0.5 ? Math.sin((jolt / 0.5) * Math.PI) * 13 * u : 0; // the ground shakes
    if (jolt < 0.5) p.pose = { body: 'hang', paw: 'up', eyes: 'wide', mouth: 'wow' };
    else if (s < T.eyes) p.pose = { body: 'sit', lookY: -1, eyes: 'wide', mouth: s > T.eyes - 1.4 ? 'flat' : 'open', paw: 'wave2', bob: wave(s, 8) };
    else if (s < T.eyes + 1.6) p.pose = { body: 'stand', eyes: 'wide', mouth: 'wow', paw: 'up', lookY: -1, bob: wave(s, 11) };
    else alive(p, w, { body: 'stand', lookY: -1, headY: -1, eyes: 'love', mouth: 'open', paw: wave(s + p.x, 3) ? 'up' : 'wave' }, still);
    yield;
  }
  const high = p.lift;
  Object.assign(p, { size: 1, fade: 1, angle: 0, stretchTo: 0, front: false });
  if (pilot() && high > 20 * u) yield* float(p, w, g, (corner(p, w, g) - g.x) / z, 0, { pace: 3 }); else { p.lift = 0; yield* cheer(p, w, 1); }
}
