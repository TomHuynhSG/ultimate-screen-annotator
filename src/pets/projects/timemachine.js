// A time machine: rings within rings, two coils, a clock and a lever. The first try only gives a bang;
// then it goes to the dinosaurs, to the knights and to a city of the future, and something comes home from each.
import { alive, clamp, ease, face, groove, wave } from '../moves.js';
import { confetti } from '../group.js';
import { firework } from '../friends.js';
import { X, bring, labour, once, part, scene, seen, still, toward, trek } from './site.js';

const DECK = 14, HUB = 66; // the platform, and the middle of the rings
const now = () => new Date().getFullYear();
const ERAS = [
  { name: 'dino', year: -66000000, hat: 't-bonehat' }, { name: 'castle', year: 1348, hat: 'q-helm' }, { name: 'city', year: 3026, hat: 't-visor' },
];
const TRIP = 25, SPIN = 3, LAND = 6.5, LEAVE = 21; // when what happens on a trip

export const timemachine = {
  doing: 'building a time machine', hat: (g) => g.hat, wide: 300, high: 152, near: 92, thoughts: ['timemachine', 't-clock', 'gadget', 'bolt', 'ask', 'egg'],
  plan(g, w, { phase, all }) {
    Object.assign(g, { hat: 't-goggles', year: now(), turn: 0, speed: 0, era: null, k: 0, took: [] });
    g.base = part('t-base', 0, 0, 124, 14); g.panel = part('t-panel', 0, 0, 56, 14);
    g.rings = [1, 2, 3].map((n) => part(`t-ring${n}`, 0, HUB - 52 + (n - 1) * 10, 104 - n * 20, 104 - (n - 1) * 20));
    g.parts = [part('t-dish', -78, 0, 24, 26), part('t-pipes', 77, 0, 30, 34, { flip: true }), part('t-coil', -53, DECK, 20, 56), part('t-coil', 53, DECK, 20, 56), part('t-sofa', -4, DECK, 70, 17), part('t-console', 39, DECK, 26, 28)];
    g.lever = part('t-lever', 33, DECK + 25, 6, 18); g.core = part('t-core', 0, HUB - 12, 16, 24); g.clock_ = part('t-clock', 0, HUB + 38, 30, 30);
    const [dish, pipes, left, right, sofa, desk] = g.parts, fix = (o, more) => bring(o, { from: 96, seconds: 1.5, ...more });
    phase(9, [fix(g.base, { seconds: 2.6 }), fix(dish), fix(pipes)]);
    phase(50, [fix(left), fix(right), fix(g.rings[0], { seconds: 2 }), fix(desk), fix(g.panel), fix(g.rings[1], { seconds: 2 }), fix(sofa, { tool: null }), fix(g.rings[2], { seconds: 2 }), fix(g.lever), fix(g.clock_), fix(g.core, { tool: 'wand' })]);
    all(11, scene(bang, tries));
    phase(8, [repair(-40), repair(0), repair(40)]);
    for (const [n, era] of ERAS.entries()) all(TRIP, scene({ dino, castle, city }[era.name], travel(n)), () => { g.took.push(era.name); });
    all(19, scene(back, homeward));
  },
  ground: (g, dx) => (g.base?.on && Math.abs(dx) < 58 ? DECK : 0),
  step(g, w, dt) {
    const u = w.scale * g.z;
    g.turn += g.speed * dt;
    if (g.speed > 1.5 && w.random() < dt * g.speed * 1.4) { const side = w.random() < 0.5 ? -1 : 1; w.bit(w.random() < 0.3 ? 'bolt' : 'spark', g.x + (side * 53 + w.between(-8, 8)) * u, w.floor - (DECK + w.between(40, 58)) * u, { vx: -side * w.between(5, 40), vy: w.between(-20, 12), life: 0.4 }); }
    if (g.broken && w.random() < dt * 5) w.bit('smoke', g.x + w.between(-30, 30) * u, w.floor - w.between(30, 70) * u, { vy: -16, wave: 4, life: 1.5 });
  },
  back(g, w) {
    const list = [], k = g.k, add = (name, dx, dy = 0, extra = {}) => list.push(g.dot(name, dx, dy, { ...extra, alpha: k * (extra.alpha ?? 1) }));
    if (g.era && k > 0.02) scenery[g.era](g, w, add);
    for (const [i, o] of g.rings.entries()) if (o.on) list.push(g.dot(o.name, 0, HUB, { foot: false, angle: g.turn * [1, -1.5, 2.2][i] })); else list.push(seen(g, o));
    list.push(seen(g, g.core, g.core.on ? { alpha: g.broken ? 0.4 : 1 } : {}));
    if (g.core.on && g.speed > 1) list.push(g.dot(`glim${3 + wave(w.time, 12)}`, 0, HUB, { foot: false, size: g.z * (2 + Math.min(4, g.speed * 0.5)), alpha: 0.7 }));
    for (const o of [g.clock_, ...g.parts, g.base, g.lever]) list.push(seen(g, o, o === g.lever && o.on ? { angle: g.pulled ? 0.8 : -0.5 } : {}));
    if (g.clock_.on) { const a = g.turn * 3 + w.time * 0.3; for (const [name, q, r] of [['t-hand', a, 4], ['t-hand2', a / 12 + 1, 2]]) list.push(g.dot(name, Math.sin(q) * r, HUB + 53 + Math.cos(q) * r, { foot: false, angle: q })); }
    list.push(seen(g, g.panel));
    if (g.panel.on) { const text = String(Math.round(g.year)); for (let i = 0; i < text.length; i++) list.push(g.dot(`t-${text[i] === '-' ? 'minus' : text[i]}`, (i - (text.length - 1) / 2) * 5, 3)); }
    // what they brought home
    if (g.took.includes('dino') && !g.baby) list.push(g.dot('egg', -58, DECK + 57, { angle: Math.sin(w.time * 9) * 0.12 * (g.hatching ? 2.4 : 1) }));
    if (g.took.includes('castle')) list.push(g.dot('t-banner', 58, DECK + 50, { size: g.z * 0.7 }));
    if (g.took.includes('city')) list.push(g.dot('t-holo', 0, HUB + 70 + Math.sin(w.time * 2) * 2));
    return list;
  },
  front(g, w) {
    const list = [], k = g.k;
    if (g.era === 'dino' && k > 0.02) for (const [dx, size] of [[-136, 1], [-112, 0.7], [138, 1.1]]) list.push(g.dot('t-fern', dx, 0, { size: g.z * size, alpha: k }));
    if (g.baby) list.push(g.dot('t-longneck', g.baby.dx, g.baby.dy, { size: g.z * 0.32, flip: g.baby.dir < 0 }));
    if (g.flash > 0) list.push(g.dot('glim3', 0, HUB, { foot: false, size: g.z * 22 * (1.2 - g.flash * 0.4), alpha: g.flash * 0.75 }), g.dot('flash', 0, HUB, { foot: false, size: g.z * 7 * g.flash, alpha: g.flash }));
    return list;
  },
};

/** What stands around in every time. */
const scenery = {
  dino(g, w, add) {
    add('t-volcano', -94, 0); add('palm', 60, 0); add('palm', -140, 0);
    add('t-longneck', 118 + (1 - ease(g.k)) * 40, wave(w.time, 1.2), { flip: true });
    if (g.rex) add(g.rex.roars ? 't-rex2' : 't-rex1', g.rex.dx, wave(w.time, g.rex.walks ? 5 : 1) * 1.4, {});
  },
  castle(g, w, add) {
    add('t-castle', -104, 0); add('t-castle', 106, 0, { flip: true, size: g.z * 0.8 }); add('t-banner', -70, 0); add('t-banner', 72, 0); add('t-knight', -138, wave(w.time, 1)); add('t-knight', 138, wave(w.time + 0.5, 1), { flip: true });
  },
  city(g, w, add) {
    add('t-city', -88, 0); add('t-city', 88, 0, { flip: true });
    for (const [i, high] of [[0, 122], [1, 104], [2, 136]]) { const q = ((w.time * (0.1 + i * 0.03) + i * 0.4) % 1) * 2 - 1, way = i % 2 ? -1 : 1; add('t-hover', q * way * 140, high + Math.sin(w.time * 3 + i) * 2, { flip: way < 0, size: g.z * (0.9 - i * 0.15), alpha: Math.min(1, (1 - Math.abs(q)) * 6) }); }
  },
};

/** Its place on the machine. */
const seat = (g, p) => { const n = g.members.length, i = g.members.indexOf(p); return n < 2 ? 0 : -44 + (88 * i) / (n - 1); };
const aboard = (p, w, g, t, dt, pose = {}) => { if (toward(p, w, g, seat(g, p), dt, { high: DECK, gap: 1.5 })) { p.dir = seat(g, p) > 30 ? -1 : 1; alive(p, w, { body: 'sit', eyes: 'happy', mouth: 'open', ...pose }, still); } };
/** Everything turns, it flashes, and one holds on. */
const shaken = (p, w, g, t) => { p.lift = (DECK + wave(t * 13 + p.x, 1) * 1.4) * g.z * w.scale; p.angle = Math.sin(t * 17 + p.x) * 0.09; p.pose = { body: 'sit', eyes: g.speed > 7 ? 'dizzy' : 'wide', mouth: 'wow', paw: 'up', ears: 1 }; };

// ------------------------------------------------------------ the first try

function tries(w, g, t, dt) {
  const u = w.scale * g.z;
  g.pulled = t > 3 && t < 6;
  g.speed = t < 3 ? 0 : t < 6 ? (t - 3) * 3.4 : Math.max(0, g.speed - dt * 14);
  if (t > 3 && t < 6) g.year = now() + Math.round(Math.sin(t * 30) * 900);
  once(g, 'bang', t > 6, () => { g.broken = true; g.flash = 1; g.year = 0; for (let i = 0; i < 26; i++) w.bit(i % 3 ? 'smoke' : i % 2 ? 'spark' : 'star', g.x + w.between(-40, 40) * u, w.floor - w.between(20, 90) * u, { vx: w.between(-50, 50), vy: w.between(-50, 10), life: w.between(0.8, 2) }); });
  g.flash = Math.max(0, (g.flash ?? 0) - dt * 1.6);
}
function bang(p, w, g, t, dt) {
  if (t < 3.4) aboard(p, w, g, t, dt, { eyes: 'wide' });
  else if (t < 6) shaken(p, w, g, t);
  else if (t < 8.4) { p.lift = DECK * g.z * w.scale; p.pose = { body: 'back', eyes: 'dizzy', mouth: 'tongue', step: wave(t, 3) }; if (w.random() < 0.05) w.above(p, 'smoke'); } else { p.lift = DECK * g.z * w.scale; p.dir = wave(t, 1.5) ? 1 : -1; alive(p, w, { body: 'sit', eyes: 'sad', mouth: 'flat', paw: 'lick' }, still); once(g, `huff${g.crew.indexOf(p)}`, true, () => w.above(p, w.random() < 0.5 ? 'huff' : 'ask', { wave: 0 })); }
}
const repair = (dx) => function* (p, w, g) {
  yield* trek(p, w, g, Math.sign(dx || 1) * 92, { run: true, patience: 4 });
  p.gear = [{ name: dx ? 'gadget' : 'gem', x: 12, y: -9 }];
  yield* trek(p, w, g, dx, { run: true, patience: 5 });
  yield* labour(p, w, g, 2.4, { each: () => w.bit('spark', p.x + p.dir * 13 * w.scale, p.y - p.lift - 10 * w.scale, { vx: w.between(-24, 24), vy: -24, gravity: 100, life: 0.5 }) });
  if (!dx) { g.broken = false; g.year = now(); w.above(p, 'bulb', { wave: 0 }); }
};

// --------------------------------------------------------------- the trips

const travel = (n) => (w, g, t, dt) => {
  const era = ERAS[n], from = n ? ERAS[n - 1].year : now(), going = t > SPIN && t < LAND, q = clamp((t - SPIN) / (LAND - SPIN), 0, 1), u = w.scale * g.z;
  g.pulled = going;
  g.speed = going ? Math.sin(q * Math.PI) * 11 : Math.max(0.25, g.speed - dt * 6);
  g.year = q >= 1 ? era.year : q <= 0 ? from : Math.abs(era.year) > 1e6 ? from - (10 ** (q * 7.8) - 1) : from + (era.year - from) * ease(q);
  const change = SPIN + (LAND - SPIN) * 0.6;
  g.flash = Math.max(0, 1 - Math.abs(t - change) / 0.7);
  if (t > change) { g.era = era.name; g.k = clamp((t - change) / 1.4, 0, 1); g.hat = era.hat; } else if (g.era) g.k = clamp((change - t) / 1.2, 0, 1);
  if (going && w.random() < dt * 40) { const a = w.random() * 6.28; w.bit(w.random() < 0.3 ? 'star' : 'spark', g.x + Math.cos(a) * 20 * u, w.floor - (HUB + Math.sin(a) * 20) * u, { vx: Math.cos(a) * 120, vy: Math.sin(a) * -120, life: 0.6 }); }
  if (era.name === 'dino' && t > LAND) dinosaurs(w, g, t);
};

/** Someone large comes to see who that is. It is only hungry. */
function dinosaurs(w, g, t) {
  const u = w.scale * g.z;
  if (t < 10) { g.rex = null; return; }
  const k = clamp((t - 10) / 2, 0, 1);
  g.rex = { dx: -178 + ease(k) * 76, walks: k < 1, roars: (t > 12 && t < 14) || (t > 17.4 && t < 18 && wave(t, 5)) };
  once(g, 'roar', t > 12, () => { for (let i = 0; i < 12; i++) w.bit('huff', g.x - 74 * u, w.floor - 50 * u, { vx: w.between(30, 110), vy: w.between(-30, 30), life: 0.8 }); });
  once(g, 'yum', t > 17.4, () => { for (let i = 0; i < 6; i++) w.bit('heart', g.x + w.between(-100, -70) * u, w.floor - 62 * u, { vx: w.between(-14, 14), vy: -24, wave: 3, life: 1.5 }); });
}
function dino(p, w, g, t, dt) {
  const i = g.crew.indexOf(p), first = g.members[0] === p;
  if (t < SPIN) return aboard(p, w, g, t, dt);
  if (t < LAND) return shaken(p, w, g, t);
  if (t < 10.4) { // out, and look at that
    const dx = i % 2 ? 70 + (i % 5) * 9 : -66 - (i % 4) * 9;
    if (toward(p, w, g, dx, dt)) { p.dir = i % 2 ? 1 : -1; alive(p, w, { body: 'stand', headY: -1, lookY: -1, eyes: 'love', mouth: 'open', paw: 'up' }, still); }
    return;
  }
  if (first && t > 14) { // there you are, big one
    if (t < 17.4) p.gear = [{ name: 'bone', x: 12, y: -14 }];
    if (toward(p, w, g, t < 19.4 ? -62 : seat(g, p), dt, { high: t < 19.4 ? 0 : DECK, speed: t < 19.4 ? 40 : 64 })) { p.dir = -1; p.pose = { body: 'stand', paw: 'up', eyes: t < 17.4 ? 'wide' : 'love', mouth: t < 17.4 ? 'flat' : 'open', bob: t < 17 ? wave(t, 9) : 0 }; }
    if (t > 17.8 && t < LEAVE) p.gear = [{ name: 'egg', x: 11, y: -10 }];
    return;
  }
  once(g, `eek${i}`, t > 12, () => { w.above(p, 'alert', { wave: 0 }); p.squash = 0.8; });
  if (toward(p, w, g, seat(g, p), dt, { high: DECK, speed: 84, pose: t > 12 && t < 17.4 ? { eyes: 'wide', mouth: 'wow' } : {} })) { p.dir = -1; p.pose = t < 17.4 ? { body: 'lie', eyes: 'wide', ears: 1, bob: wave(t, 12) } : { body: 'sit', eyes: 'happy', mouth: 'open', paw: wave(t, 5) ? 'wave' : 'up' }; }
  if (t < 12) p.pose.eyes = 'open';
}

/** Two of them on horseback, everybody else with flags in their paws. */
function castle(p, w, g, t, dt) {
  const i = g.members.indexOf(p), u = w.scale, z = u * g.z;
  if (t < SPIN) return aboard(p, w, g, t, dt);
  if (t < LAND) return shaken(p, w, g, t);
  if (i < 2 && t < LEAVE - 0.6) {
    const side = i ? 1 : -1, start = 9.4, clash = 13.4;
    if (t < start) { if (toward(p, w, g, side * 128, dt, { speed: 80 })) p.dir = -side; return; }
    if (t < 17) {
      const k = t < clash ? ((t - start) / (clash - start)) ** 2 : 1, off = Math.max(0, t - clash), dx = side * (128 - 104 * k + Math.min(26, off * 40)), gallop = t < clash;
      p.x = X(g, w, dx); p.dir = -side;
      if (t < clash + 0.05 || off < 0.2) { p.lift = (17 + Math.abs(Math.sin(t * 9)) * 3 * k) * z + (1 - g.z) * 2; p.gear = [{ name: wave(t, gallop ? 6 : 1) ? 't-horse1' : 't-horse2', x: 0, y: 4 }, { name: 't-lance', x: 22, y: -9, angle: gallop ? 0.06 : -0.4 }]; p.pose = { body: 'sit', eyes: 'open', mouth: 'flat', headY: 1 }; } else { // both of them are on the grass
        const fall = clamp(off / 0.6, 0, 1); p.lift = Math.max(0, 18 * (1 - fall) + Math.sin(fall * Math.PI) * 14) * z; p.angle = side * fall * 6.28 * (fall < 1 ? 1 : 0); p.pose = { body: fall < 1 ? 'hang' : 'back', eyes: 'dizzy', mouth: 'tongue', step: wave(t, 3) };
      }
      if (!i) once(g, 'clash', t > clash, () => { for (let n = 0; n < 18; n++) w.bit(n % 3 ? 'star' : 'puff3', g.x, w.floor - 26 * z, { vx: w.between(-80, 80), vy: w.between(-80, 0), gravity: 110, life: 1 }); });
      return;
    }
    if (toward(p, w, g, side * 14, dt)) { p.dir = -side; p.pose = { body: 'stand', paw: wave(t, 4) ? 'up' : 'wave', eyes: 'happy', mouth: 'open' }; if (w.random() < 0.02) w.above(p, 'heart'); }
    return;
  }
  if (t > LEAVE - 0.6) return aboard(p, w, g, t, dt, { paw: wave(t, 5) ? 'wave' : 'up' });
  const cheers = t > 9 && t < 17;
  if (toward(p, w, g, seat(g, p), dt, { high: DECK })) { p.gear = i % 2 ? [{ name: 'pennant1', x: 12, y: -24 + wave(t, 5) * 3 }] : []; if (cheers) p.lift = DECK * z + Math.abs(Math.sin(t * 5 + i)) * 7 * u; p.pose = { body: 'stand', paw: 'up', eyes: t > 13.4 && t < 14.6 ? 'wide' : 'happy', mouth: t > 13.4 && t < 14.6 ? 'wow' : 'open' }; }
}

/** A board for everyone, and not one of them touches the road. */
function city(p, w, g, t, dt) {
  const i = g.crew.indexOf(p), u = w.scale, z = u * g.z;
  if (t < SPIN) return aboard(p, w, g, t, dt);
  if (t < LAND) return shaken(p, w, g, t);
  if (t > LEAVE - 0.4) return aboard(p, w, g, t, dt, { eyes: 'love' });
  const on = clamp((t - LAND - (i % 8) * 0.25) / 1.4, 0, 1), off = clamp((LEAVE - 0.4 - t) / 1.2, 0, 1), k = ease(Math.min(on, off)), a = (t - LAND) * (0.9 + (i % 3) * 0.12) + i * 2.4;
  const x = seat(g, p) * (1 - k) + Math.sin(a) * (128 - (i % 4) * 14) * k, high = DECK + (26 + (i % 4) * 17 + Math.sin(t * 2 + i) * 9) * k, was = p.x;
  p.x = X(g, w, x); if (Math.abs(p.x - was) > 0.05 * u) p.dir = Math.sign(p.x - was);
  p.lift = high * z;
  const loops = (t + i * 1.7) % 6 < 0.9 && k > 0.95; // look at me!
  p.angle = loops ? -((t + i * 1.7) % 6 / 0.9) * 2 * Math.PI : Math.cos(a) * 0.12;
  p.gear = k > 0.02 ? [{ name: 't-board', x: 0, y: 2 }] : [];
  p.pose = { body: 'stand', paw: loops || i % 2 ? 'up' : 'wave', eyes: loops ? 'happy' : 'wide', mouth: 'open', ears: 1 };
  if (k > 0.5 && w.random() < 0.12) w.bit('glim3', p.x - p.dir * 13 * u, p.y - p.lift, { vx: -p.dir * 20, vy: 4, life: 0.4 });
}

// ------------------------------------------------------------- home again

function homeward(w, g, t, dt, job) {
  const q = clamp((t - 2) / 3, 0, 1), u = w.scale * g.z;
  g.pulled = t > 2 && t < 5; g.speed = t < 2 ? 0.3 : t < 5 ? Math.sin(q * Math.PI) * 11 : Math.max(0.35, g.speed - dt * 6);
  g.year = 3026 + (now() - 3026) * ease(q);
  g.flash = Math.max(0, 1 - Math.abs(t - 4) / 0.7);
  g.k = clamp((4 - t) / 1.2, 0, 1); if (t > 4) { g.era = null; g.hat = 'partyhat'; }
  g.hatching = t > 6 && !g.baby;
  once(g, 'hatch', t > 8, () => { g.baby = { dx: -58, dy: DECK + 56, dir: 1 }; for (let i = 0; i < 9; i++) w.bit('crumb', g.x - 58 * u, w.floor - (DECK + 62) * u, { vx: w.between(-40, 40), vy: w.between(-50, 0), gravity: 160, life: 0.8 }); });
  if (g.baby) { const k = clamp((t - 8.4) / 1.2, 0, 1), dance = Math.max(0, t - 10); g.baby.dx = k < 1 ? -58 - 20 * k : Math.sin(dance * 0.9 - 0.9) * 78; g.baby.dir = k < 1 || Math.cos(dance * 0.9 - 0.9) > 0 ? 1 : -1; g.baby.dy = k < 1 ? (DECK + 56) * (1 - k * k) : Math.abs(Math.sin(dance * 6)) * 6; }
  if (t > 11 && w.random() < dt * 1.1) firework(w, g.x + w.between(-110, 110) * u, w.floor - w.between(110, 145) * u);
  once(g, 'party', t > job.seconds - 3, () => confetti(w, g.x, w.floor - 90 * u, 26));
}
function back(p, w, g, t, dt) {
  const i = g.crew.indexOf(p);
  if (t < 2) return aboard(p, w, g, t, dt);
  if (t < 5) return shaken(p, w, g, t);
  if (t < 10) { if (toward(p, w, g, (i % 2 ? 1 : -1) * (72 + Math.floor(i / 2) * 9), dt)) { face(p, g.x); alive(p, w, { body: 'sit', lookY: -1, eyes: t > 8 ? 'love' : 'wide', mouth: 'open' }, still); if (t > 8 && w.random() < 0.02) w.above(p, 'heart'); } return; }
  if (!toward(p, w, g, (i % 2 ? 1 : -1) * (72 + Math.floor(i / 2) * 9), dt, { gap: 9 })) return;
  groove(p, w);
}
