// A year with a tree. In spring they plant and water it, in summer there are apples, in autumn all the
// leaves have to be raked together (and then jumped into), and in winter it gets lights and a star.
import { alive, clamp, during, ease, face, leap, wave } from '../moves.js';
import { cheer, confetti } from '../group.js';
import { X, clockOf, float, gatherRound, labour, load, still, trek } from './site.js';
import { STAGES, perch } from './works.js';

const APPLES = 9, LIGHTS = 10, RAKES = 6, WATER = 92, BASKET = -74, HEAP = 78;
const YEAR = { spring: 0, summer: 1, autumn: 2, winter: 3 };

export const seasons = {
  doing: 'looking after a tree', wide: 250, high: 186, near: 98, thoughts: ['apple', 'bauble1', 'leafbit1', 'butterfly1', 'heart', 'snowflake'],
  hat: (g, p) => [g.members.indexOf(p) % 2 ? 'wreath' : null, 'strawhat', null, 'beanie'][g.year],
  plan(g, w, { phase, all }) {
    Object.assign(g, { year: YEAR.spring, grown: 0, shown: 0, look: 'spring', mound: 0, apples: [], basket: 0, heap: 0, lights: [], snow: 0, man: 0, star: false, lit: false });
    phase(9, [{ run: dig, hands: 3 }]);
    phase(3, [plant]);
    phase(52, [...Array.from({ length: STAGES }, (_, k) => ({ run: water(k + 1) })), { run: sing, hands: 3 }, { run: sing, hands: 3 }]);
    all(8, turn(() => { g.look = 'blossom'; }));
    all(4, turn(() => { g.year = YEAR.summer; g.look = 'summer'; g.apples = Array.from({ length: APPLES }, (_, i) => ({ i, at: perch(i, APPLES), born: g.clock + i * 0.3, size: 0 })); }));
    phase(29, Array.from({ length: APPLES }, (_, i) => ({ run: pickApple((i * 4) % APPLES) })));
    all(4, turn(() => { g.year = YEAR.autumn; g.look = 'autumn1'; }));
    phase(28, Array.from({ length: RAKES }, (_, i) => ({ run: rake(i) })));
    all(12, jump);
    all(4, turn(() => { g.year = YEAR.winter; g.look = ''; g.heap = 0; }));
    phase(36, Array.from({ length: LIGHTS }, (_, i) => [{ run: hang(i) }, i % 3 === 1 && { run: snowman }]).flat());
    phase(5, [{ run: star, only: () => (g.members.includes(g.lead) ? g.lead : g.members[0]) }]);
    all(17, party);
  },
  step(g, w, dt) {
    const u = w.scale * g.z, any = () => { const [x, y] = perch(Math.floor(w.random() * 30), 30); return [g.x + x * u, w.floor - y * u]; };
    g.shown += clamp(g.grown - g.shown, -dt, dt * 1.6);
    for (const a of g.apples) a.size = clamp(g.clock - a.born, 0, 1);
    if (g.look === 'blossom' && w.random() < 0.2) w.bit('petal', ...any(), { vx: w.between(-12, 4), vy: 14, wave: 14, life: 3 });
    if (g.year === YEAR.autumn && g.look && w.random() < 0.22) w.bit(`leafbit${1 + Math.floor(w.random() * 3)}`, ...any(), { vx: w.between(-14, 8), vy: 17, wave: 18, life: 4 });
    if (g.year === YEAR.winter) { g.snow = Math.min(1, g.snow + dt * 0.12); if (w.random() < 0.3) w.bit('snowflake', w.area.x + w.random() * w.area.width, w.area.y, { vx: -4, vy: w.between(22, 36), wave: 9, life: w.area.height / w.scale / 30 }); if (g.snow > 0.35 && !g.look) g.look = 'snow'; }
  },
  back(g, w) {
    const list = [], stage = Math.min(STAGES, Math.ceil(g.shown)), part = g.shown - Math.floor(g.shown) || 1, size = g.z * (stage > 1 ? 0.93 + 0.07 * ease(part) : ease(part)), u = w.scale * g.z;
    const high = Math.min(w.area.height / w.scale / g.z - 16, 172), half = Math.min(120, w.area.width / w.scale / g.z / 2 - 14);
    if (g.year < YEAR.autumn) list.push(g.dot('sun', half * 0.9, high - 24, { alpha: Math.min(1, g.clock / 4) }));
    if (g.year === YEAR.autumn) list.push(g.dot('snowcloud', half * 0.75 - (g.clock % 60), high - 12));
    if (g.lit) list.push(g.dot('fullmoon', half * 0.9, high - 24));
    if (g.snow) for (const dx of [-80, 0, 84]) list.push(g.dot('snowbank', dx, -1, { alpha: g.snow }));
    if (g.mound) list.push(g.dot('mound', 0, -8 + 7 * g.mound));
    if (g.year === YEAR.spring && g.mound) list.push(g.dot('cask', WATER, 0), g.dot('cask', -WATER, 0));
    if (!g.shown && g.mound && g.look === 'spring') list.push(g.dot(`wood${STAGES}`, 0, 1, { alpha: 0.1 }), g.dot(`spring${STAGES}`, 0, 1, { alpha: 0.1 })); // one day…
    if (stage) {
      list.push(g.dot(`wood${stage}`, 0, 1, { size }));
      if (g.look) list.push(g.dot(g.look === 'spring' ? `spring${stage}` : `${g.look}${STAGES}`, 0, 1, { size }));
    }
    for (const a of g.apples) if (!a.gone) list.push(g.dot('apple', a.at[0], a.at[1] - 8, { size: g.z * (0.3 + 0.7 * a.size) }));
    if (g.year === YEAR.summer) list.push(g.dot(`basket${Math.min(4, Math.ceil(g.basket / 2.25))}`, BASKET, 0));
    g.lights.forEach((l, i) => { if (g.lit && (Math.floor(w.time * 2.4) + i) % 3) list.push(g.dot(`glim${1 + ((i + Math.floor(w.time)) % 4)}`, l.dx, l.dy + 5, { foot: false, size: g.z * 2 })); list.push(g.dot(`bauble${1 + (i % 5)}`, l.dx, l.dy)); });
    if (g.star) { if (g.lit) list.push(g.dot('glim1', 0, 164, { foot: false, size: g.z * (3.4 + Math.sin(w.time * 4) * 0.5) })); list.push(g.dot('topstar', 0, 152)); }
    if (g.man) list.push(g.dot(`snowman${Math.min(3, g.man)}`, -HEAP - 4, 0));
    if (g.gifts) for (let i = 0; i < Math.min(9, g.crew.length); i++) list.push({ ...g.dot('gift', 0, 0), x: g.x + (i - (Math.min(9, g.crew.length) - 1) / 2) * 13 * u });
    return list;
  },
  front: (g) => (g.heap ? [g.dot(`heap${Math.min(RAKES, g.heap)}`, HEAP, 0)] : []),
};

function* dig(p, w, g, job) {
  const side = g.members.indexOf(p) % 2 ? 1 : -1, u = w.scale;
  yield* trek(p, w, g, side * w.between(15, 24) / g.z, { run: true, patience: 5 });
  p.dir = -side;
  if (job.done) return;
  yield* labour(p, w, g, 4.4, { tool: 'spade', beat: 1.8, during: (k) => { g.mound = Math.max(g.mound, k); }, each: () => { for (let i = 0; i < 4; i++) w.bit('dirt', p.x - side * 13 * u, p.y - 3 * u, { vx: side * w.between(5, 45), vy: -w.between(35, 80), gravity: 230, life: 0.8 }); } });
}
function* plant(p, w, g) {
  yield* trek(p, w, g, -13 / g.z, { run: true, patience: 4 });
  p.dir = 1;
  yield* during(1.6, (t) => { p.gear = [{ name: 'seed', x: 14, y: -16 + ease(t / 1.4) * 14 }]; p.pose = { body: 'sit', paw: 'wave2', eyes: 'happy', headX: 1, headY: 1 }; });
  p.gear = null; w.puff(g.x, w.floor, 3);
  yield* during(0.8, (t) => { p.pose = { body: 'stand', paw: wave(t, 5) ? 'wave2' : 'lick', headY: 3, eyes: 'love' }; });
}
const water = (stage) => function* (p, w, g) {
  const side = p.x < g.x ? -1 : 1, u = w.scale;
  yield* trek(p, w, g, side * (WATER - 14 / g.z), { run: true, patience: 6 });
  p.dir = side; p.squash = 0.4;
  yield* during(0.6, () => { p.gear = [{ name: 'can', x: 14, y: -9, angle: 0.4 }]; p.pose = { body: 'stand', headY: 2, paw: 'wave2' }; });
  p.gear = [{ name: 'can', x: 13, y: -8 }];
  yield* trek(p, w, g, side * 24 / g.z, { patience: 8, pose: { paw: 'wave2' } });
  p.dir = -side;
  yield* labour(p, w, g, 2.2, { tool: null, during: (k) => {
    p.gear = [{ name: 'can', x: 14, y: -16, angle: 0.55 }];
    if (w.random() < 0.6) w.bit('drop', p.x - side * w.between(20, 26) * u, p.y - 14 * u, { vx: -side * 8, vy: 10, gravity: 160, life: 0.42 });
    g.grown = Math.max(g.grown, stage - 1 + k);
  } });
  g.grown = Math.max(g.grown, stage);
  if (stage === 1 || stage === STAGES) { confetti(w, g.x, w.floor - 20 * u, 8); w.above(p, 'heart'); }
};
/** Trees like that. */
function* sing(p, w, g) {
  const side = g.members.indexOf(p) % 2 ? 1 : -1;
  yield* trek(p, w, g, side * w.between(38, 60) / g.z, { run: true, patience: 4 });
  face(p, g.x);
  yield* during(4.5, (t) => { p.angle = Math.sin(t * 5) * 0.09; p.pose = { body: 'stand', eyes: 'shut', mouth: wave(t, 3) ? 'wow' : 'open', paw: wave(t, 1.6) ? 'up' : 'wave', headY: -1 }; if (w.random() < 0.03) w.above(p, 'note', { vy: -18, wave: 9 }); });
  p.angle = 0;
}

/** A new season: they stop and look. */
const turn = (change) => function* (p, w, g, job) {
  yield* gatherRound(p, w, g);
  if (!job.turned && !job.done) { job.turned = true; change(); for (let i = 0; i < 14; i++) w.bit('spark', g.x + w.between(-60, 60) * w.scale * g.z, w.floor - w.between(40, 140) * w.scale * g.z, { vy: -5, life: 1 }); }
  while (!job.done) { face(p, g.x); alive(p, w, { body: 'sit', lookY: -1, headY: -1, eyes: 'love', mouth: 'open', paw: wave(w.time + p.x, 2) ? 'up' : '' }, still); yield; }
};

const pickApple = (i) => function* (p, w, g) {
  const a = g.apples[i], u = w.scale, z = u * g.z;
  yield* trek(p, w, g, a.at[0], { run: true, patience: 6 });
  yield* float(p, w, g, a.at[0], a.at[1] - 8 - 30 / g.z);
  a.gone = true; p.squash = 0.4;
  yield* float(p, w, g, a.at[0] * 0.8, 0, { more: load(p, 'apple'), pace: 1.3 });
  p.gear = load(p, 'apple');
  yield* trek(p, w, g, BASKET + 18 / g.z, { run: true, patience: 6, pose: { paw: 'up' } });
  p.dir = -1; p.gear = null; g.basket++;
  w.bit('spark', X(g, w, BASKET), w.floor - 24 * z, { life: 0.4 });
  p.feel('food', 0.1);
  yield* during(0.6, () => { p.pose = { body: 'stand', paw: 'wave2', eyes: 'happy', mouth: 'open' }; });
};

const rake = (i) => function* (p, w, g) {
  const u = w.scale, from = [-90, -30, -64, 20, -12, 44][i];
  yield* trek(p, w, g, from, { run: true, patience: 6 });
  p.dir = 1;
  while ((p.x - g.x) / (u * g.z) < HEAP - 26) { // pushes them along
    const dt = yield, k = (w.time * 1.7) % 1, x = p.x;
    p.x = Math.min(w.right, p.x + 30 * (1 + g.rush) * u * dt * (k < 0.5 ? 1.7 : 0.3));
    p.gear = [{ name: 'rake', x: 15 + (k < 0.5 ? k * 6 : (1 - k) * 6), y: -8, angle: -0.5 }];
    p.pose = { body: 'stand', walk: 1 + wave(w.time, 9, 8), paw: 'wave2', eyes: 'open', mouth: 'smile', headY: 1 };
    if (w.random() < 0.3) w.bit(`leafbit${1 + Math.floor(w.random() * 3)}`, p.x + 20 * u, p.y - 2 * u, { vx: 25, vy: -18, gravity: 60, life: 0.7 });
    if (p.x === x && p.x >= w.right) break;
  }
  p.gear = null;
  g.heap++; g.look = `autumn${Math.min(3, 1 + Math.floor(g.heap / 2.1))}`;
  if (g.heap === RAKES) g.look = '';
  yield* during(0.7, () => { p.pose = { body: 'stand', paw: 'lick', eyes: 'happy', mouth: 'tongue' }; });
};

/** That is what it was for. */
function* jump(p, w, g, job) {
  const u = w.scale, i = g.members.indexOf(p), z = u * g.z;
  yield* trek(p, w, g, () => HEAP - (46 + i * 15) / g.z, { run: true, gap: 4, patience: 4 });
  p.dir = 1;
  const mine = 2.5 + i * Math.min(1, 6 / g.members.length);
  while (clockOf(g, job) < mine) { face(p, X(g, w, HEAP)); alive(p, w, { body: 'lie', eyes: 'wide', bob: wave(w.time, 9) }, still); yield; }
  const from = p.x, to = X(g, w, HEAP) + w.between(-13, 13) * z, seconds = 0.9;
  yield* during(seconds, (t) => { const k = t / seconds; p.x = from + (to - from) * k; p.lift = Math.sin(k * Math.PI) * 52 * u; p.angle = ease(k) * 2 * Math.PI; p.pose = { body: 'hang', paw: 'up', eyes: 'happy', mouth: 'open' }; });
  Object.assign(p, { angle: 0, lift: 0, squash: 1 });
  for (let n = 0; n < 16; n++) w.bit(`leafbit${1 + (n % 3)}`, p.x, p.y - 12 * u, { vx: w.between(-60, 60), vy: -w.between(30, 95), gravity: 70, wave: 14, life: w.between(1, 2) });
  while (!job.done) { const t = w.time + i; p.pose = { body: wave(t, 0.5) ? 'back' : 'sit', eyes: 'happy', mouth: 'open', step: wave(t, 8), paw: 'up', bob: wave(t, 6) }; if (w.random() < 0.03) w.bit('leafbit1', p.x, p.y - 20 * u, { vy: -30, gravity: 50, wave: 12 }); yield; }
}

const hang = (i) => function* (p, w, g) {
  const [x, y] = perch(i * 3 + 1, LIGHTS * 3), side = x < 0 ? -1 : 1, name = `bauble${1 + (g.lights.length % 5)}`;
  yield* trek(p, w, g, side * 84, { run: true, patience: 5 });
  yield* float(p, w, g, x + side * 11 / g.z, y - 12, { more: [{ name, x: -10, y: -8 }] });
  p.dir = -side;
  yield* labour(p, w, g, 0.8, { tool: null, aloft: true });
  g.lights.push({ dx: x, dy: y - 8 });
  w.bit('spark', X(g, w, x), w.floor - y * w.scale * g.z, { life: 0.5 });
  yield* float(p, w, g, side * w.between(70, 96), 0);
};
function* snowman(p, w, g) {
  const u = w.scale;
  yield* trek(p, w, g, -HEAP + 44, { run: true, patience: 5 });
  let size = 0.5;
  yield* during(2.6, (t) => { const k = t / 2.6; size = 0.5 + k * 1.6; p.dir = -1; p.x = X(g, w, -HEAP + 44 - k * 22); p.gear = [{ name: 'snowball', x: 15, y: -4 * size, angle: t * 6, size }]; p.pose = { body: 'stand', walk: 1 + wave(t, 8, 8), paw: 'wave2', headY: 1, mouth: 'open' }; });
  p.gear = null; g.man++; w.puff(p.x - 16 * u, p.y, 5);
  yield* during(0.8, () => { p.pose = { body: 'stand', paw: 'up', eyes: 'happy', mouth: 'open' }; });
}
/** The best part is for the one who had the idea. */
function* star(p, w, g) {
  yield* trek(p, w, g, 20, { run: true, patience: 4 });
  yield* float(p, w, g, 13 / g.z, 146, { more: [{ name: 'topstar', x: -12, y: -14 }], pace: 1.4 });
  p.dir = -1;
  yield* labour(p, w, g, 0.7, { tool: null, aloft: true });
  g.star = true; confetti(w, g.x, w.floor - 160 * w.scale * g.z, 10);
  yield* float(p, w, g, 60, 0, { pace: 1.4 });
}

/** The lights go on, and there is something for everyone underneath. */
function* party(p, w, g, job) {
  const u = w.scale, i = g.crew.indexOf(p), t = () => clockOf(g, job);
  yield* gatherRound(p, w, g, 46 / g.z);
  while (t() < 3.2) { face(p, g.x); alive(p, w, { body: 'sit', lookY: -1, eyes: 'wide', mouth: t() > 2.4 ? 'wow' : 'smile' }, still); yield; }
  if (!g.lit) { g.lit = true; for (let k = 0; k < 24; k++) w.bit('spark', g.x + w.between(-70, 70) * u * g.z, w.floor - w.between(30, 160) * u * g.z, { vy: -8, life: w.between(0.6, 1.4) }); }
  while (t() < 10) { const k = (t() - 3.2) * 2; p.dir = Math.floor(k / 4 + i) % 2 ? 1 : -1; p.lift = Math.abs(Math.sin(k * Math.PI)) * 5 * u; p.angle = Math.sin(k * Math.PI) * 0.1; p.pose = { body: 'stand', paw: Math.floor(k) % 2 ? 'up' : 'wave', eyes: 'happy', mouth: 'open', walk: 1 + wave(k, 4, 8) }; if (w.random() < 0.02) w.above(p, 'note'); if (t() > 7) g.gifts = true; yield; }
  p.lift = 0; p.angle = 0;
  p.holds = ['ball', 'gem', p.info.favourite, 'crown', 'butterfly1', 'heart'][i % 6]; // unpacks it
  w.puff(p.x, p.y - 10 * u, 4); confetti(w, p.x, p.y - 14 * u, 5);
  yield* leap(p, w, { up: 90, pose: { paw: 'up', eyes: 'love' } });
  while (t() < job.seconds - 1.5) { alive(p, w, { body: 'sit', paw: 'up', eyes: 'love', mouth: 'open' }, still); yield; }
  p.holds = null;
  yield* cheer(p, w, 1);
}
