// A chain reaction all along the screen: dominoes put up one at a time, with a marble run, a seesaw,
// a bell, a sailing car and an anvil on a string in between. One sneeze is enough… and at last, one push.
import { alive, clamp, during, ease, face, groove, wave } from '../moves.js';
import { confetti } from '../group.js';
import { firework } from '../friends.js';
import { X, clockOf, labour, still, trek } from './site.js';

const STEP = 10, TILES = 4;
const WIDTH = { row: TILES * STEP, ramp: 54, seesaw: 52, bell: 30, car: 70, anvil: 34 };
const TAKES = { row: TILES * 0.17 + 0.1, ramp: 1.7, seesaw: 1.6, bell: 1.3, car: 2.1, anvil: 2 };

export const machine = {
  doing: 'building a chain reaction', hat: 'propcap', wide: 260, high: 88, near: 24, thoughts: ['gadget', 'bell', 'marble', 'slab1', 'bulb', 'toycar'], look: () => false,
  plan(g, w, { phase, all }) {
    const room = w.area.width / w.scale / g.z - 26, gadgets = [], long = (list) => list.reduce((s, x) => s + WIDTH[x] + WIDTH.row, WIDTH.row) + 84;
    for (const x of ['ramp', 'seesaw', 'anvil', 'car', 'bell']) if (long([...gadgets, x]) <= room) gadgets.push(x);
    const order = ['ramp', 'bell', 'seesaw', 'car', 'anvil'].filter((x) => gadgets.includes(x)), kinds = ['row', ...order.flatMap((x) => [x, 'row'])];
    g.wide = Math.max(long(order), 200);
    let dx = -long(order) / 2;
    g.parts = kinds.map((kind, i) => { const o = { kind, i, dx, on: kind === 'row' ? [] : 0, fell: null }; dx += WIDTH[kind]; return o; });
    Object.assign(g, { end: dx + 2, button: 0, box: 0, run: null, puffs: {} });
    const rows = g.parts.filter((o) => o.kind === 'row'), things = g.parts.filter((o) => o.kind !== 'row');
    phase(12, [{ run: finish('button', 14) }, { run: finish('box', 58) }]);
    phase(50, things.map((o) => ({ run: gadget(o), hands: 2 })));
    phase(44, rows.map((o) => ({ run: tiles(o) })));
    g.oops = rows.slice(0, Math.max(1, Math.ceil(rows.length / 2)));
    all(11, sneeze);
    phase(26, g.oops.map((o) => ({ run: tiles(o) })));
    // When each part goes off, once the first tile is pushed.
    let when = 0;
    for (const o of g.parts) { o.at = when; when += TAKES[o.kind]; }
    g.pause = when; // the last one does not want to fall
    all(when + 34, go);
  },
  back(g) { return g.button ? [] : [g.dot('party', g.end + 58, 0, { alpha: 0.12 })]; },
  front(g, w) {
    const list = [], r = g.run ?? -1;
    for (const o of g.parts) {
      const q = clamp((r - o.at) / TAKES[o.kind], 0, 1), x = o.dx, going = r > o.at;
      if (o.kind === 'row') {
        for (let j = 0; j < TILES; j++) {
          const stuck = o === g.parts.at(-1) && j === TILES - 1, name = `slab${1 + ((o.i * 2 + j) % 5)}`, foot = x + (j + 0.5) * STEP;
          if (!o.on[j]) { if (o.fell === null) list.push(g.dot(name, foot, 0, { alpha: 0.14 })); continue; }
          let a = ease((r - o.at - j * 0.17) / 0.26) * (j === TILES - 1 ? 1.45 : 1.12);
          if (o.fell !== null) a = -ease((g.clock - o.fell - (TILES - 1 - j) * 0.12) / 0.3) * (j ? 1.12 : 1.45);
          if (stuck && going) a = r < g.pause ? a * 0.16 : g.tipped ? ease((g.clock - g.tipped) / 0.4) * 1.3 : 0.18 * Math.sin((r - g.pause) * 9) * Math.exp(-(r - g.pause) * 0.9);
          const s = Math.sign(a) || 1, c = Math.cos(a), n = Math.sin(a); // it turns about its lower corner
          list.push(g.dot(name, foot + s * 3 - s * 3 * c + 10 * n, 3 * Math.abs(n) + 10 * c, { foot: false, angle: a }));
        }
        continue;
      }
      if (!o.on) { list.push(...draw(o.kind, x, 0, false, w).map(([name, dx, dy, angle = 0]) => g.dot(name, dx, dy, { foot: false, angle, alpha: 0.13 }))); continue; }
      list.push(...draw(o.kind, x, q, going && q < 1, w).map(([name, dx, dy, angle = 0]) => g.dot(name, dx, dy, { foot: false, angle })));
    }
    if (g.button) list.push(g.dot(g.pushed ? 'plunger2' : 'plunger1', g.end + 14, 0));
    if (g.box) { const up = g.pushed ? ease((g.clock - g.pushed - 0.6) / 1.6) : 0; if (up) list.push(g.dot('party', g.end + 58, 4 + up * 26)); list.push(g.dot(g.pushed ? 'bigbox2' : 'bigbox1', g.end + 58, 0)); }
    if (g.feather) list.push(g.dot('feather', g.feather.dx, g.feather.dy, { foot: false, angle: g.feather.angle, size: g.z * 2 }));
    return list;
  },
};

/** What a part looks like, `q` of the way through what it does: [name, dx, dy, angle]. */
function draw(kind, x, q, going, w) {
  if (kind === 'ramp') { const k = q ** 1.5, dx = 5 + 46 * k; return [['ramp', x + 26, 17], ['marble', x + dx, k < 0.65 ? 34 - dx * 0.63 : Math.max(5, 12.8 - (dx - 35) * 0.4), k * 12]]; }
  if (kind === 'seesaw') {
    const tip = ease(q / 0.14), a = -0.32 + 0.64 * tip, f = clamp((q - 0.1) / 0.9, 0, 1), fly = f > 0;
    return [['pivot', x + 24, 5.5], ['plank', x + 24, 12.5, -a], ['duckling', x + (fly ? 41 + f * 9 : 41), fly ? 8 + Math.sin(f * Math.PI) * 58 : 11, fly ? f * 12.56 : 0]];
  }
  if (kind === 'bell') return [['gong', x + 14, 19], ['bell', x + 14 + Math.sin(q * 30) * 2 * (1 - q), 26, going ? Math.sin(q * 30) * 0.6 * (1 - q) : 0]];
  if (kind === 'car') return [['fanbase', x + 9, 13], ['blades', x + 9, 23, going ? w.time * 22 : 0], ['toycar', x + 32 + 24 * ease((q - 0.25) / 0.75), 12]];
  const burnt = q > 0.62, fall = ease((q - 0.62) / 0.16);
  return [['gibbet', x + 14, 22], ['candle', x + 9, 25], ...(going && !burnt ? [[wave(w.time, 9) ? 'glim1' : 'glim2', x + 9, 33]] : []), ...(burnt ? [] : [['cable', x + 23, 28]]), ['anvil', x + 23, burnt ? 24 - fall * 17.5 : 24]];
}

const finish = (what, dx) => function* (p, w, g) {
  yield* trek(p, w, g, () => g.end + dx - 18 / g.z, { run: true, patience: 7 });
  p.dir = 1;
  yield* labour(p, w, g, 3, { each: () => w.puff(p.x + 14 * w.scale, w.floor, 1) });
  g[what] = 1; w.bit('star', X(g, w, g.end + dx), w.floor - 30 * w.scale * g.z, { life: 0.7 });
};
const gadget = (o) => function* (p, w, g, job) {
  const mates = [...g.doing].filter(([m, j]) => j === job && m !== p).length, side = mates ? 1 : -1, wide = WIDTH[o.kind];
  p.gear = [{ name: 'hammer', x: 12, y: -10 }];
  yield* trek(p, w, g, o.dx + wide / 2 + side * (wide / 2 + 4), { run: true, patience: 8 });
  p.dir = -side;
  if (job.done) return;
  yield* labour(p, w, g, 5.4, { beat: 2.8, each: (n) => { w.bit(n % 3 ? 'spark' : 'star', p.x - side * 14 * w.scale, p.y - 8 * w.scale, { vx: w.between(-20, 20), vy: -20, gravity: 90, life: 0.4 }); if (n % 5 === 2) w.puff(X(g, w, o.dx + wide / 2), w.floor, 2); } });
  if (!o.on) { o.on = 1; w.puff(X(g, w, o.dx + wide / 2), w.floor, 7); }
  p.think('bulb', 1.2);
};

/** On tiptoe, and holding its breath. */
const tiles = (o) => function* (p, w, g) {
  yield* trek(p, w, g, o.dx - 6, { run: true, patience: 8 });
  if (o.fell !== null) { o.fell = null; o.on = []; w.puff(X(g, w, o.dx + 20), w.floor, 4); }
  for (let j = 0; j < TILES; j++) {
    if (o.on[j]) continue;
    const name = `slab${1 + ((o.i * 2 + j) % 5)}`;
    p.gear = [{ name, x: 13, y: -14 }];
    yield* trek(p, w, g, o.dx + (j + 0.5) * STEP - 13 / g.z, { patience: 2, gap: 1, pose: { paw: 'wave2', eyes: 'wide', mouth: 'flat' } });
    p.dir = 1;
    yield* during(0.8 * (1 - g.rush * 0.4), (t) => { p.gear = [{ name, x: 13, y: -14 + ease(t / 0.6) * 4 }]; p.pose = { body: 'stand', paw: 'wave2', headX: 1, headY: 2, eyes: 'wide', mouth: 'tongue' }; });
    p.gear = null; o.on[j] = true;
    yield* during(0.25, () => { p.pose = { body: 'stand', paw: 'wave', eyes: 'wide', mouth: 'flat', headX: -1 }; });
  }
  yield* during(0.6, () => { p.pose = { body: 'stand', paw: 'lick', eyes: 'happy', headY: -1 }; });
};

/** Ah… ah… */
function* sneeze(p, w, g, job) {
  const u = w.scale, t = () => clockOf(g, job), last = g.oops.at(-1), spot = last.dx + WIDTH.row + 12 / g.z;
  g.clumsy ??= g.members.find((m) => m !== g.lead) ?? p;
  const it = () => g.clumsy === p;
  if (it()) { yield* trek(p, w, g, spot, { run: true, patience: 3 }); p.dir = -1; }
  while (!job.done) {
    const s = t();
    if (it()) {
      if (s < 3.4) { face(p, X(g, w, last.dx)); alive(p, w, { body: 'stand', eyes: 'half' }, still); } else if (s < 5.2) p.pose = { body: 'stand', eyes: 'half', mouth: 'wow', headY: -Math.floor((s - 3.4) * 2.4), paw: 'lick' };
      else if (!g.here.achoo) { g.here.achoo = true; p.squash = 1; w.puff(p.x - 14 * u, p.y - 12 * u, 8); g.oops.forEach((o, i) => { o.fell = g.clock + 0.2 + (g.oops.length - 1 - i) * 0.65; }); } else if (s < 6) p.pose = { body: 'stand', eyes: 'shut', headY: 3, headX: 2, mouth: 'open' };
      else p.pose = { body: s > 8 ? 'lie' : 'sit', eyes: s > 8 ? 'sad' : 'wide', mouth: s > 8 ? 'flat' : 'wow', ears: 1 };
    } else if (s < 5.2) { face(p, g.clumsy.x); alive(p, w, s > 3.8 ? { body: 'stand', eyes: 'wide', paw: 'up', mouth: 'wow', headX: 1 } : { body: 'sit' }, still); } else if (s < 7.6) { p.dir = -1; p.pose = { body: 'stand', eyes: 'wide', mouth: 'wow', paw: 'up', bob: wave(s, 10) }; if (w.random() < 0.02) w.above(p, 'alert', { wave: 0 }); } else { // it can happen to anyone
      face(p, g.clumsy.x); p.pose = s < 9 ? { body: 'sit', eyes: 'shut', paw: 'lick', headX: Math.round(Math.sin(s * 9) * 2) } : { body: 'sit', eyes: 'happy', paw: wave(s, 5) ? 'wave' : 'up', mouth: 'open' };
      if (s > 9 && w.random() < 0.01) w.above(p, 'heart');
    }
    yield;
  }
}

/** One push. */
function* go(p, w, g, job) {
  const u = w.scale, z = u * g.z, t = () => clockOf(g, job), first = g.parts[0], START = 5.5, i = g.members.indexOf(p), lead = () => p === (g.members.includes(g.lead) ? g.lead : g.members[0]);
  yield* trek(p, w, g, () => first.dx - (lead() ? 13 : 26 + i * 12) / g.z, { run: true, patience: 4, gap: 3 });
  /** Where it is happening. */
  const action = () => { const now = g.parts.findLast((o) => (g.run ?? -1) >= o.at) ?? first; return now.dx + WIDTH[now.kind] * clamp(((g.run ?? 0) - now.at) / TAKES[now.kind], 0, 1); };
  let speed = 0;
  while (t() < job.seconds - 0.6) {
    const s = t();
    if (g.members[0] === p) {
      if (s > START) { g.run = s - START; const now = g.parts.findLast((o) => g.run >= o.at); if (now && now !== g.now) { g.now = now; ring(now, w, g); } }
      if (g.run > g.pause + 3.5 && !g.pushed) { // and then…
        const k = clamp((g.run - g.pause - 3.5) / 4.2, 0, 1), foot = g.end - 7;
        g.feather = { dx: foot + Math.sin(k * 11) * 16 * (1 - k), dy: 74 - k * 52, angle: Math.sin(k * 11) * 0.6 };
        if (k >= 1) { g.tipped ??= g.clock; if (g.clock - g.tipped > 0.35) { g.pushed = g.clock; g.feather = null; for (const m of g.members) m.squash = 0.7; } }
      }
      if (g.pushed) for (const [n, at] of [0.8, 2, 3, 4.4, 6, 7.4].entries()) if (g.clock - g.pushed > at && !g.puffs[n]) { g.puffs[n] = true; if (n === 1) confetti(w, X(g, w, g.end + 58), w.floor - 60 * z, 26); firework(w, clamp(X(g, w, g.end) - w.between(-10, 130) * u, w.left, w.right), w.floor - w.between(0.5, 0.85) * Math.min(w.area.height, 190 * u)); }
    }
    if (s < START) { p.dir = 1; p.pose = lead() && s > START - 1.6 ? { body: 'stand', paw: s > START - 0.4 ? 'wave2' : 'wave', eyes: s > START - 0.4 ? 'happy' : 'half', mouth: 'smile', headX: s > START - 0.4 ? 2 : -1 } : { body: 'stand', eyes: 'wide', headX: 1, bob: wave(s, 9), mouth: 'flat' }; yield; continue; }
    if (g.pushed && g.clock - g.pushed > 1.2) { p.lift = 0; groove(p, w); yield; continue; }
    const waiting = g.run > g.pause - 0.2, goal = X(g, w, action() - (14 + i * Math.min(11, 90 / g.members.length)) / g.z), dt = yield; // they run along with it
    speed = clamp((goal - p.x) * 4, -115 * u, 115 * u); p.x = clamp(p.x + speed * dt, w.left, w.right); p.dir = 1;
    const fast = Math.abs(speed) > 14 * u;
    if (waiting && !fast) p.pose = g.feather ? { body: 'stand', eyes: 'wide', headX: 2, lookY: -1, mouth: 'flat' } : { body: 'stand', eyes: 'wide', headX: 2, mouth: 'wow', paw: 'lick', bob: wave(s, 12) };
    else p.pose = { body: 'stand', ...(fast ? { run: 1 + wave(s * 2 + i, 6, 6) } : {}), eyes: 'wide', mouth: 'open', paw: 'up' };
  }
  Object.assign(p, { lift: 0, angle: 0, stretchTo: 0 });
}
/** The noise it makes. */
function ring({ kind, dx }, w, g) {
  const x = X(g, w, dx + WIDTH[kind] / 2), y = w.floor - 40 * w.scale * g.z;
  if (kind === 'bell') for (let i = 0; i < 6; i++) w.bit('note', x, y, { vx: w.between(-40, 40), vy: -w.between(10, 35), wave: 8, life: 1.3 });
  else if (kind !== 'row') for (let i = 0; i < 5; i++) w.bit('spark', x + w.between(-14, 14) * w.scale, y + 20 * w.scale, { vy: -16, life: 0.6 });
}
