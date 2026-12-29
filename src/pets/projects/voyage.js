// A voyage. First they build the ship, then the tide comes in. There is fishing, a storm, somebody
// large with eight arms, and at the end of the red line on the map an island with a cross on it.
import { alive, clamp, ease, face, groove, wave } from '../moves.js';
import { confetti } from '../group.js';
import { X, clockOf, labour, load, overhead, rope, still, trek } from './site.js';

const MID = 26, STERN = 40, BOW = 44, DECK = 15, SAILING = 126; // seconds on the water

export const voyage = {
  doing: 'at sea', hat: (g, p) => (p === captain(g) ? 'captain' : 'sailor'), wide: 270, high: 190, near: 118, thoughts: ['galleon', 'fish', 'chest2', 'cross'],
  plan(g, w, { phase, all }) {
    const mids = clamp(Math.ceil((g.members.length * 15 - 40) / MID), 2, 5), long = STERN + mids * MID + BOW;
    Object.assign(g, { mids, long, mast: 0, sail: 0, nest: 0, flag: 0, wheel: 0, tide: 0, dx: 0, heave: 0, tilt: 0, rough: 0.35, afloat: false, trip: 0, hull: [], things: [] });
    const at = (k) => -long / 2 + (k < 0 ? STERN / 2 : k >= mids ? long - BOW / 2 : STERN + (k + 0.5) * MID);
    for (let k = -1; k <= mids; k++) g.hull.push({ name: k < 0 ? 'stern' : k >= mids ? 'bow' : 'hull', dx: at(k), on: 0 });
    const inner = g.hull.filter((o) => o.name === 'hull');
    phase(29, [...inner.map((o) => plank(o, 1)), ...inner.map((o) => plank(o, 2)), plank(g.hull[0], 2), plank(g.hull.at(-1), 2)]);
    phase(8, [{ run: raise, hands: 6 }]);
    phase(11, [fit('sail', 0, 3), fit('nest', 6, 1.6), fit('wheel', -long / 2 + 26, 1.4), fit('flag', -10, 1.4)]);
    all(8, embark);
    all(28, aboard(fishing));
    all(32, aboard(storm));
    all(34, aboard(monster));
    all(37, treasure);
  },
  /** On the sand at the end. */
  ground: (g, dx) => (g.chest ? Math.max(0, 17 * Math.sqrt(Math.max(0, 1 - ((dx - g.island) / 54) ** 2)) - 2) : 0),
  step(g, w, dt) {
    const t = w.time, wild = g.rough;
    if (g.tide > 0) g.tide = Math.min(1, g.tide + dt * 0.3);
    g.heave = g.tide * (Math.sin(t * 1.5) * 4 * wild + 1); g.tilt = g.tide * Math.sin(t * 1.15 + 0.6) * 0.17 * wild;
    if (g.afloat && g.members.length) g.trip = Math.min(1, g.trip + dt / SAILING);
    g.things = g.things.filter((o) => { o.age += dt; o.step?.(o, dt); return !o.gone; });
  },
  back(g, w) {
    const list = [], high = Math.min(w.area.height / w.scale / g.z - 8, 188);
    list.push(...g.things.filter((o) => o.far).map((o) => g.dot(o.name, o.dx, o.dy, { alpha: o.alpha ?? 1, flip: Boolean(o.flip), foot: false, angle: o.angle ?? 0, size: g.z * (o.size ?? 1) })));
    if (g.tide) list.push(...waves(g, w, g.storm ? 'storm2' : 'sea2', 9, 6, -5));
    list.push(...g.things.filter((o) => o.near).map((o) => g.dot(o.name, o.dx, o.dy, { flip: Boolean(o.flip), foot: false, angle: o.angle ?? 0, size: g.z * (o.size ?? 1) })));
    if (g.island !== undefined) { list.push(g.dot('island', g.island, 0), g.dot('palm', g.island + 34, 14)); if (g.cross) list.push(g.dot('cross', g.island - 14, 14)); if (g.chest) list.push(g.dot(g.chest > 1 ? 'chest2' : 'chest1', g.island - 14, 10 + g.chestUp)); }
    // The mast, in the middle of the ship.
    if (g.mast) {
      const lying = (1 - ease(g.mast)) * 1.45, foot = (up, side = 0) => { const a = g.tilt + lying, [x, y] = [side * Math.cos(a) + up * Math.sin(a), up * Math.cos(a) - side * Math.sin(a)]; return [g.dx + x, 14 + g.heave + y]; }, piece = (name, up, side = 0) => { const [x, y] = foot(up, side); return g.dot(name, x, y, { foot: false, angle: g.tilt + lying }); };
      list.push(piece('mast', 52));
      if (g.flag) list.push(piece(wave(w.time, 4) ? 'pennant1' : 'pennant2', 98, 12));
      if (g.sail > 0) { list.push(piece('yard', 74)); if (g.sail > 0.3) list.push({ ...piece('sail', 50 + (1 - g.sail) * 22), alpha: 1 }); }
    } else if (g.hull[0]) list.push(g.dot('mast', 0, 14, { alpha: 0.12 }), g.dot('sail', 0, 38, { alpha: 0.12 }));
    if (g.wheel) list.push(hang(g, 'wheel', -g.long / 2 + 38, 40));
    if (g.trip || g.tide > 0.5) { // how far it is
      const way = (k) => [(-38 + 72 * k), 13 + Math.sin(k * Math.PI * 2.2) * 6], top = high - 34;
      list.push(g.dot('parchment', 0, top));
      for (let i = 0; i <= Math.floor(g.trip * 16); i++) { const [x, y] = way(i / 16); list.push(g.dot('puff1', x, top + y)); }
      const [x, y] = way(g.trip); list.push(g.dot('galleon', x, top + y - 1, { size: g.z * 0.5 }));
    }
    return list;
  },
  front(g, w) {
    const list = [];
    for (const o of g.hull) {
      const base = o.name === 'hull' ? 27 : o.name === 'bow' ? 40 : 46;
      if (o.on) list.push(hang(g, o.on < 1.5 && o.name === 'hull' ? 'ribs' : o.name, o.dx, base / 2 - 3));
      else list.push({ ...hang(g, o.name, o.dx, base / 2 - 3), alpha: 0.14 });
    }
    if (g.nest) { const a = g.tilt; list.push(g.dot('nest', g.dx + 84 * Math.sin(a), 14 + g.heave + 84 * Math.cos(a), { foot: false, angle: a })); }
    if (g.line) list.push(...rope(g, w, ...g.line, 3));
    list.push(...g.things.filter((o) => !o.near && !o.far).map((o) => g.dot(o.name, o.dx, o.dy, { flip: Boolean(o.flip), foot: false, angle: o.angle ?? 0, size: g.z * (o.size ?? 1) })));
    if (g.tide) list.push(...waves(g, w, g.storm ? 'storm1' : 'sea1', -14, 1, -5));
    return list;
  },
};

/** Something fixed to the ship, which rocks. */
const hang = (g, name, dx, dy) => { const x = dx, y = dy - 8, s = Math.sin(g.tilt), c = Math.cos(g.tilt); return g.dot(name, g.dx + x * c + y * s, 8 + g.heave - x * s + y * c, { foot: false, angle: g.tilt }); };
function waves(g, w, name, speed, up, low) {
  const wide = 48, u = w.scale * g.z, n = Math.ceil(w.area.width / (wide * u)) + 1, shift = (((w.time * speed) % wide) + wide) % wide, left = (w.area.x - g.x) / u;
  return Array.from({ length: n + 1 }, (_, i) => g.dot(name, left + (i - 0.5) * wide + shift, low + up + Math.sin(w.time * 1.5 + i) * 1.2 * g.rough - (1 - g.tide) * 18));
}
const captain = (g) => (g.members.includes(g.lead) ? g.lead : g.members[0]);

// --------------------------------------------------------------- building

const plank = (o, stage) => function* (p, w, g) {
  const side = o.dx < 0 ? -1 : 1;
  yield* trek(p, w, g, side * 116, { run: true, patience: 6 });
  p.squash = 0.4; p.gear = load(p, 'yard', { up: 4 });
  yield* trek(p, w, g, o.dx + side * 8, { patience: 7, pose: { paw: 'up' } });
  p.gear = null; p.dir = -side;
  yield* labour(p, w, g, 2.3, { beat: 3, each: (n) => { w.bit('spark', p.x - side * 14 * w.scale, p.y - 8 * w.scale, { life: 0.3 }); if (n > 2) o.on = Math.max(o.on, stage === 1 ? 1 : 1.6); } });
  o.on = Math.max(o.on, stage);
};

/** Heave… ho! */
function* raise(p, w, g, job) {
  const u = w.scale, team = () => [...g.doing].filter(([, j]) => j === job).map(([m]) => m), place = () => -g.long / 2 - 12 - (team().indexOf(p) * 17) / g.z;
  yield* trek(p, w, g, place, { run: true, patience: 5 });
  while (g.mast < 1) {
    const dt = yield, all = team(), pull = Math.sin(w.time * 4.5);
    if (all[0] === p) { g.mast = Math.min(1, Math.max(0.01, g.mast) + (dt / 5) * (0.7 + pull * 0.5) * (1 + g.rush)); const a = (1 - ease(g.mast)) * 1.45, z = u * g.z; g.line = [g.x + Math.sin(a) * 96 * z, w.floor - (14 + Math.cos(a) * 96) * z, Math.min(...all.map((m) => m.x)), w.floor - 12 * u]; }
    p.dir = 1; p.angle = -0.22 - pull * 0.08; p.x = clamp(p.x + (X(g, w, place()) + pull * 2 * u - p.x) * 0.2, w.left, w.right);
    p.pose = { body: 'stand', paw: 'wave2', walk: 1 + wave(w.time, 6, 8), eyes: pull > 0 ? 'shut' : 'open', mouth: pull > 0 ? 'open' : 'flat' };
  }
  g.line = null; p.angle = 0;
}
const fit = (what, dx, seconds) => function* (p, w, g) {
  yield* trek(p, w, g, dx, { run: true, patience: 5 });
  yield* labour(p, w, g, seconds, { beat: 3, during: (k) => { if (what === 'sail') g.sail = Math.max(g.sail, k); } });
  g[what] = 1; w.bit('star', p.x, p.y - 40 * w.scale, { life: 0.6 });
};

// ---------------------------------------------------------------- on board

/** Who stands where: the captain at the wheel, one in the crow's nest, and the others along the deck. */
function post(p, g) {
  const boss = captain(g), rest = g.members.filter((m) => m !== boss);
  if (p === boss) return { role: 'captain', dx: -g.long / 2 + 22, dy: 32, k: 0 };
  const up = rest.length > 2 ? rest[0] : null;
  if (p === up) return { role: 'lookout', dx: 0, dy: 92, k: 0 };
  const deck = rest.filter((m) => m !== up), k = deck.indexOf(p), from = -g.long / 2 + STERN + 4, to = g.long / 2 - 24;
  return { role: 'deck', dx: from + ((k + 0.5) / deck.length) * (to - from), dy: DECK, k, many: deck.length };
}
/** Where that is on the screen now. */
function spot(g, w, dx, dy) {
  const u = w.scale * g.z, y = dy - 8, s = Math.sin(g.tilt), c = Math.cos(g.tilt);
  return { x: clamp(g.x + (g.dx + dx * c + y * s) * u, w.left, w.right), lift: Math.max(0, 8 + g.heave - dx * s + y * c) * u };
}

/** A scene on the ship: `act` says what someone does at each moment. From the water or the shore they hop on first. */
const aboard = (act) => function* (p, w, g, job) {
  const from = { x: p.x, lift: p.lift };
  let boarded = 0;
  g.afloat = true;
  while (!job.done) {
    const me = post(p, g), to = spot(g, w, me.dx, me.dy), t = clockOf(g, job);
    if (p === g.members[0]) act.world?.(w, g, t);
    boarded = Math.min(1, boarded + 1 / 50);
    p.gear = null; p.dir = me.role === 'captain' ? 1 : p.dir;
    const k = ease(boarded), far = Math.abs(from.x - to.x) + Math.abs(from.lift - to.lift) > 12 * w.scale;
    p.angle = g.tilt * 0.8; p.pose = { body: 'stand', eyes: 'open' };
    const own = act(p, w, g, t, me) ?? {};
    const x = own.x ?? to.x, lift = own.lift ?? to.lift + (own.up ?? 0) * w.scale;
    Object.assign(p, { x: from.x + (x - from.x) * k, lift: from.lift + (lift - from.lift) * k + (far ? Math.sin(k * Math.PI) * 24 * w.scale : 0) });
    if (me.role === 'captain' && !own.pose) p.pose = { body: 'stand', paw: wave(t, 0.8) ? 'wave2' : 'wave', eyes: wave(t, 0.3) ? 'half' : 'open', mouth: 'smile', headX: 1, ...p.pose };
    yield;
  }
};

/** The tide comes in, all aboard! */
function* embark(p, w, g, job) {
  g.tide ||= 0.01;
  p.think('galleon', 1.4);
  while (clockOf(g, job) < 1.5 + g.members.indexOf(p) * 0.15 && !job.done) { face(p, g.x); alive(p, w, { body: 'stand', eyes: 'wide', paw: 'up', mouth: 'open', bob: wave(w.time, 5) }, still); yield; }
  yield* aboard((q, _w, _g, t) => { q.pose = { body: 'stand', paw: wave(t + q.x, 4) ? 'up' : 'wave', eyes: 'happy', mouth: 'open' }; return {}; })(p, w, g, job);
}

const add = (g, what) => { const o = { age: 0, angle: 0, ...what }; g.things.push(o); return o; };
const once = (g, name, when, make) => { if (when && !g.here[name]) { g.here[name] = true; make(); } };
const edge = (g, w) => w.area.width / w.scale / g.z / 2 + 30;

/** Fair weather: a song, a fishing rod, and dolphins. */
function fishing(p, w, g, t, { role, k }) {
  const bite = t > 8 && t < 11 ? 'boot' : t > 17 && t < 20 ? 'fish' : null, u = w.scale;
  if (role === 'lookout') { p.dir = wave(t, 0.4) ? 1 : -1; p.pose = { body: 'sit', paw: 'up', eyes: 'half', headX: 1 }; return null; }
  if (role === 'deck' && k === 0) {
    p.dir = -1; p.gear = [{ name: 'rod', x: 18, y: -18 - (bite ? 6 : 0), angle: bite ? -0.3 : 0 }];
    if (bite) p.gear.push({ name: bite, x: 28, y: -24 - (t % 3) * 2, angle: Math.sin(t * 14) * 0.3 });
    p.pose = { body: 'sit', paw: 'wave2', eyes: bite === 'boot' ? 'half' : bite ? 'love' : 'open', mouth: bite === 'boot' ? 'flat' : bite ? 'open' : 'smile' };
    return null;
  }
  const seen = g.things.find((o) => o.name === 'dolphin');
  if (seen && role === 'deck') { p.dir = seen.dx * u * g.z + g.x > p.x ? 1 : -1; p.pose = { body: 'stand', eyes: 'love', paw: wave(t, 4) ? 'wave' : 'up', mouth: 'open' }; return null; }
  p.angle += Math.sin(t * 3.2) * 0.1; // a shanty
  p.pose = { body: 'stand', paw: wave(t, 1) ? 'up' : 'wave2', eyes: 'shut', mouth: wave(t, 3) ? 'open' : 'wow' };
  if (w.random() < 0.012) w.above(p, 'note', { wave: 8 });
  return null;
}
fishing.world = (w, g, t) => {
  g.rough = 0.35; g.dx = Math.sin(t * 0.22) * 6;
  const far = edge(g, w);
  for (const [i, at] of [0, 9, 18].entries()) once(g, `cloud${i}`, t > at, () => add(g, { name: 'snowcloud', far: true, dx: i ? far : far * 0.3, dy: 128 + i * 9, step(o, dt) { o.dx -= 9 * dt; o.gone = o.dx < -far; } }));
  for (const [i, at] of [11.5, 12.4, 21, 21.8, 22.6].entries()) {
    once(g, `dolphin${i}`, t > at, () => add(g, { name: 'dolphin', dx: far * 0.6 - i * 9, dy: -10, flip: true, step(o, dt) { o.dx -= 34 * dt; const q = (o.age * 0.62) % 1; o.dy = Math.sin(q * Math.PI) * 48 - 12; o.angle = Math.cos(q * Math.PI) * 0.8; if (q < 0.04 || q > 0.97) w.bit('splash', g.x + o.dx * w.scale * g.z, w.floor - 12 * w.scale * g.z, { vy: -20, gravity: 80, life: 0.5 }); o.gone = o.age > 6; } }));
  }
};

/** Hold on to something! Buckets, thunder, and one overboard. */
function storm(p, w, g, t, { role, k, many }) {
  const u = w.scale, out = role === 'deck' && k === many - 1 && t > 11 && t < 20.5, calm = t > 26;
  if (calm) { p.pose = { body: 'stand', paw: 'up', eyes: 'love', lookY: -1, mouth: 'open' }; return null; }
  if (role === 'captain') { p.x += Math.sin(t * 20) * 0.3; return { pose: p.pose = { body: 'stand', paw: wave(t, 5) ? 'wave' : 'wave2', eyes: g.flash ? 'shut' : 'half', mouth: 'flat', headX: Math.round(Math.sin(t * 3) * 2) } }; }
  if (role === 'lookout') { p.pose = { body: 'sit', eyes: g.flash ? 'shut' : 'wide', ears: 1, mouth: 'wow', bob: wave(t, 12) }; return null; }
  if (out) {
    const s = t - 11, side = spot(g, w, g.long / 2 + 26 / g.z, 0).x, back = ease((s - 6.4) / 2.6);
    p.angle = Math.sin(t * 3) * 0.2; p.pose = { body: 'hang', paw: 'up', eyes: s < 5 ? 'wide' : 'happy', mouth: 'wow', step: wave(t, 5) };
    if (s > 4.4) p.gear = [{ name: 'lifebuoy', x: 0, y: -8 }];
    if (w.random() < 0.1) w.bit('splash', p.x, p.y - 8 * u, { vy: -25, gravity: 90, life: 0.5 });
    const home = spot(g, w, g.long / 2 - 24, DECK), a = ease(s / 1);
    g.line = s > 3 && s < 9 ? [home.x - 12 * u, w.floor - home.lift - 14 * u, s < 4.4 ? home.x + (side - home.x) * ((s - 3) / 1.4) : p.x, w.floor - (s < 4.4 ? 10 : p.lift / u + 9) * u] : null;
    return { x: home.x + (side - home.x) * a * (1 - back), lift: home.lift * (1 - a) + home.lift * back + Math.sin(a * Math.PI) * 26 * u + Math.sin(back * Math.PI) * 22 * u + (a === 1 && !back ? Math.sin(t * 2.4) * 2 * u : 0) };
  }
  if (t > 13.5 && t < 20 && k >= many - 3) { p.dir = 1; p.angle -= 0.2; p.pose = { body: 'stand', paw: 'wave2', eyes: wave(t, 3) ? 'shut' : 'wide', mouth: 'open', walk: 1 + wave(t, 8, 8) }; return null; } // pull!
  const q = (t * 0.8 + k * 0.37) % 1, scoop = q < 0.5;
  p.dir = k % 2 ? 1 : -1;
  p.gear = [{ name: 'bucket', x: scoop ? 11 : 15, y: scoop ? -5 : -22, angle: scoop ? 0 : 1.1 }];
  p.pose = { body: 'stand', headY: scoop ? 3 : -1, paw: scoop ? 'wave2' : 'up', eyes: g.flash ? 'shut' : 'open', mouth: scoop ? 'flat' : 'open' };
  if (!scoop && w.random() < 0.5) w.bit('drop', p.x + p.dir * 16 * u, p.y - p.lift - 24 * u, { vx: p.dir * w.between(20, 60), vy: -20, gravity: 160, life: 0.8 });
  return null;
}
storm.world = (w, g, t) => {
  const far = edge(g, w), wild = clamp(Math.min(t / 5, (27 - t) / 4), 0, 1);
  g.rough = 0.35 + wild * 0.85; g.storm = t > 2.5 && t < 25; if (t > 22) g.line = null;
  for (let i = 0; i < 4; i++) once(g, `dark${i}`, t > i * 0.4, () => add(g, { name: 'raincloud', far: true, size: 2, dx: far + i * 34, dy: 146 - (i % 2) * 12, step(o, dt) { const goal = (i - 1.5) * 62; if (g.storm || o.age < 3) o.dx += (goal - o.dx) * dt * 0.9; else { o.dx -= 90 * dt; o.gone = o.dx < -far - 40; } } }));
  if (g.storm) for (let i = 0; i < 2; i++) w.bit('rain', g.x + w.between(-130, 130) * w.scale * g.z, w.floor - 134 * w.scale * g.z, { vx: -25, vy: 150, life: 0.8 });
  g.flash = false;
  for (const at of [7, 10.8, 16, 21]) { if (t > at && t < at + 0.45) g.flash = true; once(g, `bolt${at}`, t > at, () => { add(g, { name: 'bolt', far: true, size: 3, dx: (at % 2 ? -1 : 1) * 60 + at, dy: 112, step(o) { o.gone = o.age > 0.4; } }); for (const m of g.members) { m.squash = 0.6; if (w.random() < 0.5) w.above(m, 'alert', { wave: 0 }); } }); }
  once(g, 'bow', t > 26, () => add(g, { name: 'rainbow2', far: true, size: 1.6, dx: 20, dy: 80, step(o) { o.alpha = Math.min(1, o.age / 2, (9 - o.age) / 2); o.gone = o.age > 9; } }));
};

/** Eight arms, two big eyes, and all it wanted was a biscuit. */
function monster(p, w, g, t, { role, k }) {
  const u = w.scale, there = g.things.find((o) => o.head), way = there && there.dx * u * g.z + g.x < p.x ? -1 : 1;
  if (t < 4) { p.pose = { body: 'stand', eyes: t > 2 ? 'wide' : 'half', headX: wave(t, 1) ? 2 : -1, bob: t > 2.5 ? wave(t, 10) : 0, mouth: 'flat' }; return role === 'captain' ? { pose: p.pose } : null; }
  p.dir = way;
  if (t < 13) { p.pose = wave(t + k * 0.4, 0.6) && role === 'deck' ? { body: 'lie', eyes: 'shut', ears: 1, bob: wave(t, 13) } : { body: 'stand', paw: 'up', eyes: 'wide', mouth: 'wow', bob: wave(t + k, 9) }; return { pose: p.pose }; }
  if (t < 19) { // here, have this
    const q = (t * 0.7 + k * 0.29) % 1;
    if (q < 0.55) p.gear = [{ name: k % 2 ? 'fish' : 'cookie', x: 8, y: overhead(p) - 2 }];
    else if (p.fed !== Math.floor(t * 0.7 + k * 0.29) && there) { p.fed = Math.floor(t * 0.7 + k * 0.29); const sx = (p.x - g.x) / (u * g.z), sy = p.lift / (u * g.z) + 22; add(g, { name: k % 2 ? 'fish' : 'cookie', dx: sx, dy: sy, step(o) { const s = o.age / 0.7; o.dx = sx + (there.dx - sx) * s; o.dy = sy + (there.dy - 6 - sy) * s + Math.sin(s * Math.PI) * 26; o.angle = o.age * 8; if (s >= 1) { o.gone = true; w.bit('crumb', g.x + there.dx * u * g.z, w.floor - there.dy * u * g.z, { gravity: 90 }); } } }); }
    p.pose = { body: 'stand', paw: 'up', eyes: 'half', mouth: q < 0.55 ? 'smile' : 'open' };
    return { pose: p.pose };
  }
  if (t < 30) { const b = (t - 19) * 2; p.angle += Math.sin(b * Math.PI) * 0.12; p.pose = { body: 'stand', paw: Math.floor(b) % 2 ? 'up' : 'wave', eyes: 'happy', mouth: 'open', walk: 1 + wave(b, 4, 8) }; if (w.random() < 0.012) w.above(p, w.random() < 0.5 ? 'note' : 'heart'); return { pose: p.pose, up: Math.abs(Math.sin(b * Math.PI)) * 4 }; }
  p.pose = { body: 'stand', paw: wave(t, 5) ? 'wave' : 'wave2', eyes: 'happy', mouth: 'open' };
  return { pose: p.pose };
}
monster.world = (w, g, t) => {
  const glad = t > 19, up = ease((t - 4) / 2.5) * (1 - ease((t - 31) / 2)), beat = (t - 19) * 2 * Math.PI, half = g.long / 2;
  g.rough = t < 4 ? 0.2 : glad ? 0.45 : 0.35 + up * 0.6;
  if (t > 4 && t < 18 && w.random() < 0.15) w.bit('splash', g.x + w.between(-half, half) * w.scale * g.z, w.floor - 12 * w.scale * g.z, { vy: -30, gravity: 90, life: 0.5 });
  once(g, 'moon', true, () => add(g, { name: 'fullmoon', far: true, dx: -96, dy: 100, step(o, dt) { o.dy += (140 - o.dy) * dt; o.alpha = Math.min(1, o.age / 2, g.here.dawn ? 0 : 1); o.gone = Boolean(g.here.dawn); } }));
  once(g, 'arms', t > 3, () => {
    add(g, { name: 'kraken1', near: true, head: true, dx: half * 0.62, dy: -30, step(o) { const s = g.monster; o.name = s.glad ? 'kraken2' : 'kraken1'; o.dy = -30 + s.up * (s.glad ? 74 + Math.sin(s.beat) * 3 : 70); o.angle = s.glad ? Math.sin(s.beat / 2) * 0.1 : Math.sin(o.age * 2) * 0.05; o.gone = s.over; } });
    for (const [i, dx] of [-half - 18, -half * 0.45, half * 0.86, half + 20].entries()) for (let n = 0; n < 9; n++) add(g, { name: `coil${5 - Math.floor(n / 2)}`, near: i % 3 !== 0, dx, dy: -20, step(o) { const s = g.monster, bend = s.glad ? Math.sin(s.beat / 2 + i * 0.7) * 1.1 : Math.sin(o.age * 1.7 + i * 2 + n * 0.25) * 0.8; o.dx = dx + Math.sin(bend * (n / 8) ** 1.4) * n * 7.4 * (i > 1 ? -1 : 1); o.dy = -14 + s.up * (n * 7.6 * Math.max(0.5, Math.cos(bend * 0.6)) + 8) - (1 - s.up) * 30; o.gone = s.over; } });
  });
  g.monster = { up, glad, beat, over: t > 33.4 };
  once(g, 'loves', glad, () => { for (let i = 0; i < 6; i++) w.bit('heart', g.x + half * 0.42 * w.scale * g.z + w.between(-20, 20) * w.scale, w.floor - 80 * w.scale * g.z, { vy: -18, wave: 6, life: 1.8 }); });
};

/** Land! And a cross. */
function* treasure(p, w, g, job) {
  const u = w.scale, z = u * g.z, t = () => clockOf(g, job), sand = (dx) => 17 * Math.sqrt(Math.max(0, 1 - ((dx - g.island) / 54) ** 2));
  const arrive = aboard(landing);
  const script = arrive(p, w, g, job);
  for (let s = script.next(); !s.done && t() < 9;) s = script.next(yield);
  p.gear = null;
  const from = { x: p.x, lift: p.lift }, i = g.members.indexOf(p), n = g.members.length, side = i % 2 ? 1 : -1, dx = () => g.island - 14 + side * (17 / g.z + (Math.floor(i / 2) * 30) / Math.max(1, Math.ceil(n / 2) - 0.5));
  const wait = 9 + i * 0.12;
  while (t() < job.seconds - 2.2) {
    const s = t(), k = ease((s - wait) / 1.1), to = { x: X(g, w, dx()), lift: Math.max(0, sand(dx()) - 2) * z };
    g.afloat = false;
    if (g.members[0] === p) {
      g.rough = 0.25; g.cross = s < 19; g.trip = 1;
      g.chest = s > 26 ? 2 : s > 18.5 ? 1 : 0; g.chestUp = -8 + 8 * ease((s - 18.5) / 3);
      if (s > 26 && !g.here.open) { g.here.open = true; confetti(w, X(g, w, g.island - 14), w.floor - 30 * z, 24); }
      if (s > 26 && w.random() < 0.12) w.bit(w.pick(['gem', 'star', 'spark']), X(g, w, g.island - 14), w.floor - 34 * z, { vx: w.between(-45, 45), vy: -w.between(60, 100), gravity: 130, life: 1.3 });
    }
    p.angle = 0;
    p.x = from.x + (to.x - from.x) * k; p.lift = from.lift + (to.lift - from.lift) * k + Math.sin(k * Math.PI) * 24 * u;
    if (k < 1) p.pose = { body: 'hang', paw: 'up', eyes: 'happy', mouth: 'open' };
    else if (s < 12) { face(p, X(g, w, g.island - 14)); alive(p, w, { body: 'stand', eyes: 'wide', mouth: 'open', paw: 'up' }, still); } else if (s < 18.5) { // dig!
      const q = (s * 1.5 + i * 0.3) % 1;
      face(p, X(g, w, g.island - 14));
      p.gear = [{ name: 'spade', x: 13, y: -7 - (q > 0.5 ? 6 : 0), angle: q > 0.5 ? 0.9 : 0.1 }];
      p.pose = { body: 'stand', headY: q > 0.5 ? 0 : 3, paw: 'wave2', eyes: 'open', mouth: 'open' };
      if (w.random() < 0.08) w.bit('dirt', p.x + p.dir * 14 * u, p.y - p.lift - 3 * u, { vx: -p.dir * w.between(10, 50), vy: -w.between(40, 80), gravity: 230, life: 0.8 });
    } else if (s < 26) { p.gear = null; face(p, X(g, w, g.island - 14)); p.pose = { body: 'stand', headX: 2, eyes: 'wide', mouth: s > 24.5 ? 'flat' : 'wow', bob: s > 24.5 ? wave(s, 13) : 0 }; } else {
      const lift = p.lift;
      if (p === captain(g)) p.holds = 'gem';
      groove(p, w); p.lift += lift; // they are rich
    }
    yield;
  }
  Object.assign(p, { angle: 0, stretchTo: 0, holds: null });
}
function landing(p, w, g, t, { role }) {
  if (role === 'lookout' && t < 6) { p.dir = 1; p.pose = { body: 'stand', paw: 'up', eyes: 'wide', mouth: 'wow' }; if (w.random() < 0.02) w.above(p, 'alert', { wave: 0 }); return null; }
  p.dir = 1; p.pose = { body: 'stand', paw: wave(t + p.x, 3) ? 'wave' : 'up', eyes: t > 3 ? 'love' : 'open', mouth: 'open' };
  return { pose: p.pose };
}
landing.world = (w, g, t) => {
  const half = w.area.width / w.scale / g.z / 2, goal = Math.min(half - 56, g.long / 2 + 28), k = ease(t / 7.5);
  g.here.dawn = true; g.rough = 0.3;
  g.island = half + 70 + (goal - half - 70) * k; g.dx = Math.max(-half + g.long / 2 - 8, goal - 50 - g.long / 2) * k; g.cross = true;
  once(g, 'day', true, () => add(g, { name: 'sun', far: true, dx: -90, dy: 60, step(o, dt) { o.dy += (146 - o.dy) * dt * 0.3; o.alpha = Math.min(1, o.age / 2); } }));
};
