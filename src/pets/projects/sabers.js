// The light side against the dark side. Together they build both bases, the great walker and the little
// fighter; then they put on their robes and capture each other's flag, three times. Nobody is ever hurt,
// only dizzy, and it ends as it should: helmets off, and everybody dances.
import { alive, clamp, ease, face, groove, wave } from '../moves.js';
import { confetti } from '../group.js';
import { firework } from '../friends.js';
import { X, at, bring, once, part, rope, scene, seen, still, toward, wield } from './site.js';

const POLE = 108, PARK = 116, LANES = [0, -46, 46, -88];
const LEGS = [[-14, 5], [40, 5], [-28, 0], [26, 0]]; // of the walker, the far ones first

const team = (g, p) => g.crew.indexOf(p) % 2, rank = (g, p) => Math.floor(g.crew.indexOf(p) / 2), sideOf = (g, p) => (team(g, p) ? 1 : -1);
const side = (g, dark) => g.members.filter((m) => team(g, m) === dark).sort((a, b) => rank(g, a) - rank(g, b));
const shoots = (g, p) => rank(g, p) % 2 === 1, laneOf = (g, p) => LANES[Math.floor(rank(g, p) / 2) % 4];
const isDown = (g, p) => (g.hits.get(p) ?? 0) > g.clock;
const costume = (g, p) => (g.bare === p ? null : team(g, p) ? (shoots(g, p) ? 's-troop' : 's-dark') : shoots(g, p) ? 's-pilot' : 's-hood');

export const sabers = {
  doing: 'playing light against dark', hat: (g, p) => (g.ready.has(p) ? costume(g, p) : 'hardhat'), wide: 370, high: 164, near: 60, thoughts: ['sabers', 's-flag1', 's-flag2', 's-hood', 's-dark', 's-blaster'],
  plan(g, w, { phase, all }) {
    Object.assign(g, { ready: new Set(), lit: new Set(), hits: new Map(), bolts: [], score: [0, 0, 0], loops: 0, fall: 0, stride: 0, night: 0 });
    g.base = [part('s-ltower', -168, 0, 26, 68), part('s-dtower', 168, 0, 30, 72), part('s-lwall', -138, 0, 44, 32), part('s-dwall', 138, 0, 44, 32)];
    g.flags = [{ name: 's-flag1', home: -POLE }, { name: 's-flag2', home: POLE }].map((o) => ({ ...o, dx: o.home, dy: 0, part: part('s-pole', o.home, 0, 6, 50) }));
    g.boxes = [part('crate', -76, 0, 20, 20), part('crate', 76, 0, 20, 20)];
    g.walker = { dx: PARK, legs: LEGS.map(([dx, dy]) => part('s-leg', PARK + dx, dy, 18, 62)), body: part('s-body', PARK + 6, 53, 86, 40), head: part('s-head', PARK - 54, 62, 46, 28) };
    g.fighter = { dx: -PARK + 12, dy: 3, dir: 1, angle: 0, wing2: part('s-fwing', -PARK + 26, 11, 38, 17), body: part('s-fbody', -PARK + 12, 3, 70, 18), wing: part('s-fwing', -PARK + 4, 0, 38, 17) };
    const { walker: { legs, body, head }, fighter: f } = g, [lt, dt, lw, dw] = g.base, fix = (o, seconds = 1.2) => bring(o, { from: 56, seconds });
    phase(28, [lt, dt, lw, dw, ...g.flags.map((o) => o.part), ...g.boxes].map((o) => fix(o)));
    phase(30, [legs[0], f.body, legs[1], legs[2], f.wing2, legs[3], f.wing, body, head].map((o) => fix(o)));
    all(12, scene(dressing, dusk));
    all(33, scene(fight(1), first));
    all(34, scene(fight(2), second));
    all(58, scene(fight(3), third));
  },
  step(g, w, dt) {
    const u = w.scale * g.z;
    for (const b of g.bolts) {
      b.dx += b.vx * dt; b.dy += b.vy * dt; b.age += dt;
      if (b.gone || b.vy) continue;
      for (const m of g.members) { // either a saber is in the way, or a nose
        if (team(g, m) === b.team || isDown(g, m) || Math.abs(at(m, w, g) - b.dx) > 9 || m.lift > (b.dy + 6) * u || m.fade < 1) continue;
        if (!shoots(g, m) && !b.big && g.lit.has(m)) { b.vx *= -0.9; b.vy = w.between(20, 70); b.team = team(g, m); w.bit('flash', g.x + b.dx * u, w.floor - b.dy * u, { vy: 0, life: 0.18 }); } else if (b.big || b.aimed) { b.gone = true; g.hits.set(m, g.clock + w.between(1.6, 2.6)); for (let i = 0; i < 5; i++) w.bit(i % 2 ? 'star' : 'dust', m.x, m.y - m.lift - 14 * w.scale, { vx: w.between(-40, 40), vy: w.between(-50, -10), gravity: 90, life: 0.8 }); }
        break;
      }
    }
    g.bolts = g.bolts.filter((b) => !b.gone && b.age < 2.4 && Math.abs(b.dx) < 184 && b.dy < 160);
    if (g.fall >= 1 && w.random() < dt * 2.5) w.bit('smoke', g.x + (g.walker.dx + w.between(-60, 20)) * u, w.floor - w.between(20, 50) * u, { vy: -14, wave: 4, life: 1.8 });
  },
  back(g, w) {
    const list = [], a = g.night;
    if (a) {
      for (let i = 0; i < 16; i++) if ((w.time * 1.1 + i * 0.7) % 3 > 0.3) list.push(g.dot(i % 4 ? 'spark' : 'star', ((i * 0.381) % 1) * 350 - 175, 104 + ((i * 0.618) % 1) * 52, { alpha: a }));
      list.push(g.dot('s-station', 54, 104, { alpha: a * 0.85 }), g.dot('planet', -96, 120, { alpha: a }));
      for (let i = 0; i < 3; i++) list.push(g.dot(`s-pip${g.score[i]}`, (i - 1) * 12, 140, { alpha: a, size: g.z * (g.score[i] ? 1.2 : 1) }));
    }
    list.push(...machinery(g, w, false));
    for (const o of [...g.base, ...g.boxes]) list.push(seen(g, o));
    return list;
  },
  front(g, w) {
    const list = [];
    for (const f of g.flags) if (f.part.on) { const q = w.time * 5 + f.home; list.push(g.dot('s-pole', f.dx, f.dy), g.dot(f.name, f.dx + (f.home < 0 ? 14 : -14), f.dy + 31 + Math.sin(q), { flip: f.home > 0, angle: Math.sin(q * 0.7) * 0.06 })); } else list.push(seen(g, f.part));
    list.push(...machinery(g, w, true));
    for (const b of g.bolts) list.push(g.dot(b.team ? 's-bolt1' : 's-bolt2', b.dx, b.dy, { foot: false, size: g.z * (b.big ? 1.7 : 1), angle: -Math.atan2(b.vy, b.vx) }));
    if (g.helmet) list.push(g.dot('s-dark', g.helmet.dx, g.helmet.dy, { angle: g.helmet.angle }));
    return list;
  },
};

/** The walker and the fighter, as they stand, walk, fly or have fallen. */
function machinery(g, w, front) {
  const list = [], { walker: k, fighter: f } = g, whole = k.head.on && k.body.on, q = ease(g.fall), mix = (a, b) => a + (b - a) * q;
  if (!front && !whole) for (const o of [...k.legs, k.body, k.head]) list.push(seen(g, o));
  if (whole && !front) {
    k.legs.forEach((o, i) => { const s = g.stride * 2 * Math.PI + [0, Math.PI, Math.PI, 0][i], [dx, dy] = LEGS[i]; list.push(g.dot('s-leg', k.dx + mix(dx + Math.sin(s) * 7, dx * 1.7 - 10), mix(dy + 31 + Math.max(0, Math.cos(s)) * 5, 13), { foot: false, angle: mix(Math.sin(s) * -0.08, dx < 0 ? 1.25 : -1.25) })); });
    const bob = Math.abs(Math.sin(g.stride * 2 * Math.PI)) * 2;
    list.push(g.dot('s-body', k.dx + mix(6, -10), mix(73 + bob, 31), { foot: false, angle: q * -0.26 }), g.dot('s-head', k.dx + mix(-54, -72), mix(76 + bob * 1.5 + (g.nod ?? 0), 15), { foot: false, angle: mix(0, -0.42) }));
    for (let i = 0; i < Math.floor(g.loops * 8); i++) { const n = i % 8, row = Math.floor(i / 8); if (g.fall < 0.6) list.push(g.dot('cord', k.dx - 34 + n * 9.4, 16 + row * 7 - Math.sin((n / 7) * Math.PI) * 3, { foot: false, size: g.z * 1.4 })); }
  }
  if (front === Boolean(f.near)) {
    if (!f.body.on || !f.wing.on || !f.wing2.on) for (const o of [f.wing2, f.body, f.wing]) list.push(seen(g, { ...o, flip: true }));
    else for (const [name, dx, dy] of [['s-fwing', -14, 14], ['s-fbody', 0, 9], ['s-fwing', -8, 3]]) { const c = Math.cos(f.angle), s = Math.sin(f.angle), x = dx * f.dir; list.push(g.dot(name, f.dx + x * c + dy * s, f.dy + dy * c - x * s, { foot: false, flip: f.dir > 0, angle: f.angle, alpha: 1 })); }
    if (g.cable && f.body.on) for (const c of rope(g, w, g.x + f.dx * g.z * w.scale, w.floor - (f.dy + 6) * g.z * w.scale, g.x + (k.dx - 20) * g.z * w.scale, w.floor - 26 * g.z * w.scale, 5)) list.push(c);
  }
  return list;
}

// ----------------------------------------------------------------- robes on

function dusk(w, g, t) { g.night = clamp(t / 3, 0, 1); }
/** What it wears and what it holds, besides the helmet. */
function outfit(g, p, angle = -0.5, extra = {}) {
  const dark = team(g, p), list = [{ name: `s-cloak${dark + 1}`, x: -9, y: -9, size: 0.95, angle: 0.12 }];
  if (shoots(g, p)) list.push({ name: 's-blaster', x: 14, y: -11, angle: extra.kick ?? 0 }); else if (g.lit.has(p)) list.push(wield(`s-saber${dark ? (rank(g, p) % 4 ? 4 : 3) : rank(g, p) % 4 ? 2 : 1}`, angle, extra));
  p.gear = list;
}
const homeOf = (g, p) => sideOf(g, p) * (34 + rank(g, p) * 15);

function dressing(p, w, g, t, dt) {
  const s = sideOf(g, p), k = rank(g, p), u = w.scale;
  if (!toward(p, w, g, homeOf(g, p), dt) && t < 5) return;
  p.dir = -s;
  if (t < 3.6 + k * 0.3) { p.gear = [{ name: costume(g, p), x: 11, y: -10 }]; p.pose = { body: 'stand', headY: 1, eyes: 'wide', mouth: 'open', paw: 'wave' }; return; }
  once(g, `robe${g.crew.indexOf(p)}`, true, () => { g.ready.add(p); w.puff(p.x, p.y - 10 * u, 10); p.squash = 0.6; });
  const on = 6.4 + k * 0.4;
  if (t > on && !g.lit.has(p)) { g.lit.add(p); if (!shoots(g, p)) for (let i = 0; i < 9; i++) w.bit(i % 2 ? 'spark' : 'star', p.x + p.dir * 10 * u, p.y - (12 + i * 3) * u, { vx: w.between(-30, 30), vy: w.between(-20, 10), life: 0.5 }); }
  outfit(g, p, t < on ? 0 : t < on + 1.4 ? 0.1 : -0.4 + Math.sin(t * 4) * 0.7);
  p.pose = { body: 'stand', paw: 'wave', eyes: s > 0 ? 'half' : 'open', mouth: s > 0 ? 'flat' : 'smile', headX: 1 };
}

// --------------------------------------------------------------- the rounds

/** Along the ground: [when, where] and [when, where] and so on. */
function path(t, ...points) {
  let last = points[0];
  for (const one of points) { if (t < one[0]) return last[1] + (one[1] - last[1]) * clamp((t - last[0]) / (one[0] - last[0]), 0, 1); last = one; }
  return last[1];
}
const RUNS = { 1: [[12, -36], [18, POLE - 2], [18.6, POLE - 2], [26, -POLE + 12]], 2: [[15, 40], [21, -POLE + 2], [21.6, -POLE + 2], [28.5, POLE - 12]] };
const GRAB = { 1: 18.4, 2: 21.4 }, WON = { 1: 26, 2: 28.5 };

/** Whose turn it is to run for it. */
const runner = (g, n) => side(g, n - 1).at(-1);

function flags(g, t, n) {
  const [ours, theirs] = n === 1 ? [g.flags[1], g.flags[0]] : [g.flags[0], g.flags[1]];
  for (const f of g.flags) if (t < 2.4) { f.dx += (f.home - f.dx) * Math.min(1, t / 2.4); f.dy = 0; }
  if (t > 2.4) theirs.dx = theirs.home;
  if (t > GRAB[n]) { ours.dx = path(t, ...RUNS[n]); ours.dy = t < WON[n] ? 6 + Math.abs(Math.sin(t * 9)) * 3 : 0; }
}
function shot(w, g, from, big = false) {
  const s = team(g, from), way = s ? -1 : 1;
  g.bolts.push({ dx: at(from, w, g) + way * 16, dy: from.lift / (w.scale * g.z) + 11 / g.z, vx: way * 150, vy: 0, team: s, age: 0, big, aimed: w.random() < 0.4 });
}
const score = (w, g, n, who) => once(g, `score${n}`, true, () => { g.score[n - 1] = who; confetti(w, g.x, w.floor - 130 * w.scale * g.z, 14); });

function first(w, g, t) { flags(g, t, 1); if (t > WON[1]) score(w, g, 1, 1); }

/** The walker comes, one great step after the other. */
function second(w, g, t, dt) {
  const k = g.walker, was = Math.floor(g.stride * 2), u = w.scale * g.z;
  flags(g, t, 2);
  if (t > 2.5 && t < 17) { k.dx = PARK - ((t - 2.5) / 14.5) * (PARK - 34); g.stride += dt * 0.5; }
  if (Math.floor(g.stride * 2) > was) { for (const x of [-30, 26]) w.puff(g.x + (k.dx + x) * u, w.floor, 4); for (const m of g.members) if (m.lift < 1) m.squash = 0.35; }
  g.nod = Math.sin(t * 2) * 2;
  if (t > 5 && t < 25 && Math.floor(t / 1.15) > Math.floor((t - dt) / 1.15)) { // it aims at someone, and it does not miss
    const target = w.pick(side(g, 0).filter((m) => !isDown(g, m)));
    if (target) { const dx = at(target, w, g), x = k.dx - 78, y = 66; for (const q of [0, 1]) g.bolts.push({ dx: x, dy: y - q * 4, vx: (dx - x) * 1.7, vy: (14 - y) * 1.7, team: 1, age: 0, big: true, falls: true, target }); }
  }
  for (const b of g.bolts) if (b.falls && b.dy < 15) { b.gone = true; w.puff(g.x + b.dx * u, w.floor, 4); if (b.target && !isDown(g, b.target) && g.members.includes(b.target)) { g.hits.set(b.target, g.clock + 2); for (let i = 0; i < 6; i++) w.bit(i % 2 ? 'star' : 'flame', g.x + b.dx * u, w.floor - 10 * u, { vx: w.between(-50, 50), vy: w.between(-60, -10), gravity: 120, life: 0.7 }); } }
  if (t > WON[2]) score(w, g, 2, 2);
}

/** Round and round its legs with a cable. Then the last two, face to face. */
const WIND = [6, 15], FALL = 15.6, DUEL = [20, 35], PEACE = 38, DANCE = 44;
function third(w, g, t, dt, job) {
  const { walker: k, fighter: f } = g, u = w.scale * g.z;
  for (const o of g.flags) { const goal = t > DANCE - 2 ? Math.sign(o.home) * 5 - 46 : o.home; o.dx += clamp(goal - o.dx, -110 * dt, 110 * dt); o.dy = Math.abs(goal - o.dx) > 1 ? 8 : 0; }
  if (t < 5) { k.dx += clamp(88 - k.dx, -26 * dt, 26 * dt); if (Math.abs(88 - k.dx) > 1) g.stride += dt * 0.5; }
  if (t > 2.4 && t < 19) {
    if (t < WIND[0]) { const q = ease((t - 2.4) / (WIND[0] - 2.4)); f.dx = -PARK + 12 + (k.dx + 62 + PARK - 12) * q; f.dy = 3 + Math.sin(q * Math.PI) * 76 + 24 * q; f.dir = 1; f.angle = -Math.cos(q * Math.PI) * 0.4; f.near = true; } else if (t < WIND[1]) {
      const a = ((t - WIND[0]) / (WIND[1] - WIND[0])) * 6 * Math.PI, x = Math.cos(a);
      f.dx = k.dx + x * 62; f.dy = 27 + Math.sin(a) * 9; f.dir = -Math.sin(a) > 0 ? 1 : -1; f.angle = 0; f.near = Math.sin(a) < 0; g.cable = true; g.loops = a / (2 * Math.PI);
    } else { const q = clamp((t - WIND[1]) / 3, 0, 1); f.near = true; g.cable = false; f.dir = -1; f.dx = k.dx + 62 - (k.dx + 62 + PARK - 12) * ease(q); f.dy = 27 + Math.sin(q * Math.PI) * 78 - 24 * q; f.angle = Math.cos(q * Math.PI) * 0.4; if (q === 1) Object.assign(f, { dir: 1, angle: 0, near: false }); }
    if (w.random() < 0.5) w.bit('flame', g.x + (f.dx - f.dir * 32) * u, w.floor - (f.dy + 9) * u, { vx: -f.dir * 30, vy: 0, life: 0.25 });
  }
  if (t > FALL) g.fall = clamp((t - FALL) / 1.5, 0, 1);
  once(g, 'crash', t > FALL + 1.2, () => { for (let i = 0; i < 26; i++) w.bit(i % 3 ? 'bigsmoke' : 'star', g.x + (k.dx + w.between(-90, 50)) * u, w.floor - w.between(0, 30) * u, { vx: w.between(-50, 50), vy: w.between(-40, -5), life: w.between(0.7, 1.6) }); for (const m of g.members) m.squash = 1; });
  once(g, 'score3', t > DUEL[1] + 1, () => { g.score[2] = 1; });
  if (g.helmet) { const h = g.helmet; if (h.dy > 0 || h.v > 0) { h.v -= 260 * dt; h.dy += h.v * dt; h.dx += 16 * dt; h.angle += 5 * dt; if (h.dy < 0) Object.assign(h, { dy: 0, v: 0, angle: 0 }); } }
  if (t > DANCE + 1 && w.random() < dt * 1.3) firework(w, g.x + w.between(-150, 150) * u, w.floor - w.between(110, 156) * u);
  once(g, 'end', t > job.seconds - 3, () => confetti(w, g.x, w.floor - 100 * u, 30));
}

const fight = (n) => (p, w, g, t, dt) => {
  const i = g.crew.indexOf(p), s = sideOf(g, p), k = rank(g, p), gun = shoots(g, p), u = w.scale, z = u * g.z, done = n === 3 ? 999 : WON[n];
  g.ready.add(p); g.lit.add(p); p.size = 1;
  if (n === 3 && t > 2) { const all = side(g, 0), flies = all.find((m) => shoots(g, m)) ?? all[0]; if (p === flies && t < 19.4) return pilot(p, w, g, t, dt); }
  if (n === 3 && t > FALL) return finale(p, w, g, t, dt);
  if (isDown(g, p)) { p.lift = Math.max(0, p.lift - 200 * u * dt); p.pose = { body: 'back', eyes: 'dizzy', mouth: 'tongue', step: wave(t, 3) }; if (w.random() < 0.05) w.above(p, 'star'); return; }
  if (t > done) { // one side dances, and the other one cannot believe it
    const won = (n === 1) === (s < 0);
    toward(p, w, g, s * (44 + k * 14), dt);
    outfit(g, p, won ? Math.sin(t * 7) * 0.7 : -2.4);
    if (won) { p.lift = Math.abs(Math.sin(t * 5 + i)) * 12 * u; p.dir = -s; p.pose = { body: 'stand', paw: 'up', eyes: 'happy', mouth: 'open' }; } else { p.dir = -s; p.pose = { body: 'sit', eyes: 'sad', mouth: 'flat', headY: 2, ears: 1 }; once(g, `huff${n}${i}`, true, () => w.above(p, 'huff', { wave: 0 })); }
    return;
  }
  if (n < 3 && p === runner(g, n) && t > RUNS[n][0][0]) {
    const dx = path(t, ...RUNS[n]), was = p.x;
    p.x = X(g, w, dx); if (Math.abs(p.x - was) > 0.1 * u) p.dir = Math.sign(p.x - was);
    const over = Math.abs(((dx + 400) % 60) - 30) < 9 ? 1 : 0; // a somersault now and then
    p.lift = Math.abs(Math.sin(t * 9)) * 4 * u + over * 6 * u;
    outfit(g, p, 0.9); p.pose = { body: 'stand', run: 1 + wave(t * 3, 6, 6), eyes: t > GRAB[n] ? 'happy' : 'open', mouth: 'open', paw: 'up' };
    if (w.random() < 0.2) w.puff(p.x, p.y, 1);
    return;
  }
  if (n === 2 && s > 0 && gun && k < 5) { // up on its back
    const dx = g.walker.dx - 4 + (k === 1 ? 0 : 24), up = clamp((t - 1) / 1.5, 0, 1);
    if (t < 1) { toward(p, w, g, PARK - 40, dt); return; }
    p.x = X(g, w, at(p, w, g) + (dx - at(p, w, g)) * Math.min(1, dt * 6)); p.lift = (92 * ease(up) + Math.sin(up * Math.PI) * 20 + Math.abs(Math.sin(g.stride * 2 * Math.PI)) * 2) * z; p.dir = -1;
    outfit(g, p); p.pose = { body: up < 1 ? 'hang' : 'sit', eyes: 'happy', mouth: 'open', paw: wave(t, 3) ? 'up' : 'wave' };
    return;
  }
  // back to back, blade to blade
  const push = n === 2 && s < 0 ? Math.min(0, g.walker.dx - 96 - Math.max(0, laneOf(g, p))) : 0, lane = laneOf(g, p);
  if (gun) {
    const dx = clamp(s * (66 + Math.floor(k / 2) * 15) + push * 0.4, -128, 128), pace = 1.5 + (i % 3) * 0.2, beat = (t + i * 0.43) / pace, ducks = beat % 3 < 0.8;
    if (!toward(p, w, g, dx, dt)) { outfit(g, p); return; }
    p.dir = -s; const fired = Math.floor(beat) > Math.floor(beat - dt / pace), k2 = beat % 1;
    if (fired && t > 3) shot(w, g, p);
    outfit(g, p, 0, { kick: k2 < 0.12 ? -0.5 : 0 }); p.pose = { body: ducks && k2 > 0.3 ? 'sit' : 'stand', paw: 'wave', eyes: k2 < 0.12 ? 'shut' : 'open', mouth: 'flat', headX: k2 < 0.12 ? -1 : 1 };
    return;
  }
  duel(p, w, g, t, dt, lane + push, s, i);
};

/** Blade on blade, with sparks, and sometimes over the other's head. */
function duel(p, w, g, t, dt, middle, s, i, pace = 1.7) {
  const u = w.scale, beat = t * pace + Math.abs(middle) * 0.05, b = beat % 1, n = Math.floor(beat), hit = b > 0.8, sway = Math.sin(beat * 0.9) * 7, gap = 13 / g.z;
  if (Math.abs(at(p, w, g) - (middle + sway + s * gap)) > 16) { toward(p, w, g, middle + sway + s * gap, dt, { speed: 80 }); outfit(g, p, 0.3); return; }
  p.x = X(g, w, middle + sway + s * gap); p.dir = -s; p.lift = Math.max(0, p.lift - 160 * u * dt);
  const angle = hit ? 0.85 : 0.85 - 1.7 * Math.sin((b / 0.8) * Math.PI) * (n % 2 ? 1 : 0.6), jumps = n % 6 === (s > 0 ? 2 : 5) && !hit;
  if (jumps) { const k = b / 0.8; p.lift = Math.sin(k * Math.PI) * 20 * u; p.angle = -s * k * 2 * Math.PI; }
  outfit(g, p, angle);
  p.pose = { body: jumps ? 'hang' : 'stand', paw: 'wave', step: n % 2, eyes: hit ? 'shut' : 'open', mouth: hit ? 'open' : 'flat', headX: hit ? 2 : 0, headY: hit ? 1 : 0 };
  if (b > 0.8 && b - dt * pace <= 0.8 && s < 0) { const x = g.x + (middle + sway) * u * g.z, y = p.y - 22 * u; w.bit('flash', x, y, { vy: 0, life: 0.14 }); for (let q = 0; q < 5; q++) w.bit('spark', x, y, { vx: w.between(-60, 60), vy: w.between(-60, 10), gravity: 130, life: 0.5 }); }
}

function pilot(p, w, g, t, dt) {
  const f = g.fighter, z = w.scale * g.z;
  if (t < 2.4) { toward(p, w, g, -PARK + 6, dt, { speed: 110 }); outfit(g, p); return; }
  p.size = g.z * 0.62; p.x = g.x + (f.dx + f.dir * 5) * z; p.lift = (f.dy + 9) * z; p.dir = f.dir; p.fade = f.near === false && t < WIND[1] ? 0.6 : 1;
  p.pose = { body: 'sit', eyes: t > WIND[0] && t < WIND[1] ? 'wide' : 'happy', mouth: 'open' };
}

function finale(p, w, g, t, dt) {
  const s = sideOf(g, p), k = rank(g, p), i = g.crew.indexOf(p), u = w.scale, mid = -46;
  p.fade = 1;
  const boss = side(g, team(g, p))[0] === p, alone = !side(g, 1 - team(g, p)).length, place = mid + s * ((boss ? 14 : 34 + k * 13) / g.z);
  if (t < DUEL[0]) { toward(p, w, g, place, dt); outfit(g, p); if (t < FALL + 3) { p.dir = g.walker.dx > at(p, w, g) ? 1 : -1; p.pose.eyes = 'wide'; p.pose.mouth = 'wow'; if (s < 0 && t > FALL + 1.4) p.pose = { body: 'stand', paw: 'up', eyes: 'happy', mouth: 'open' }; } else p.dir = -s; return; }
  if (t < DUEL[1]) {
    if (boss && !alone) return duel(p, w, g, t, dt, mid, s, i, t > 29 ? 2.6 : 1.7);
    if (toward(p, w, g, place, dt)) { face(p, X(g, w, mid)); alive(p, w, { body: 'sit', eyes: 'wide', mouth: wave(t + i, 1) ? 'open' : 'wow', paw: wave(t + i * 0.4, 2) ? 'up' : '' }, still); }
    return;
  }
  if (t < PEACE) { // stuck. And now? A blade, a nose, a nose, a blade
    if (boss) { toward(p, w, g, place, dt); p.dir = -s; outfit(g, p, 0.85); p.pose = { body: 'stand', paw: 'wave', eyes: 'wide', headX: 3, mouth: 'flat', bob: wave(t, 13) }; if (s < 0 && w.random() < 0.3) w.bit('spark', X(g, w, mid), p.y - 22 * u, { vx: w.between(-50, 50), vy: w.between(-40, 10), gravity: 120, life: 0.4 }); } else { face(p, X(g, w, mid)); p.pose = { body: 'stand', eyes: 'wide', mouth: 'wow' }; }
    return;
  }
  const dark = side(g, 1)[0];
  once(g, 'helmet', t > PEACE && Boolean(dark), () => { g.bare = dark; g.helmet = { dx: at(dark, w, g), dy: 28 / g.z, v: 70, angle: 0 }; w.above(dark, 'alert', { wave: 0 }); });
  if (t < DANCE) {
    const near = boss && t > PEACE + 1.6;
    toward(p, w, g, near ? mid + s * 7 / g.z : place, dt, { speed: 30 }); p.dir = -s;
    p.pose = near ? { body: 'stand', paw: 'up', eyes: 'love', mouth: 'smile', headX: 2 } : { body: 'sit', eyes: t > PEACE + 1.6 ? 'happy' : 'wide', mouth: 'open', paw: t > PEACE + 1.6 && wave(t, 4) ? 'up' : '' };
    if (near && w.random() < 0.06) w.above(p, 'heart');
    return;
  }
  const n = g.members.length, spot = -118 + (170 * g.members.indexOf(p)) / Math.max(1, n - 1);
  if (!toward(p, w, g, spot, dt, { gap: 8 })) return;
  groove(p, w);
  if (!shoots(g, p)) p.gear = [wield(`s-saber${s > 0 ? 3 + (k % 4 ? 1 : 0) : 1 + (k % 4 ? 1 : 0)}`, Math.sin(w.time * 6 + i) * 0.8)];
}
