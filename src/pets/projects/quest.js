// A quest: forge the gear, set out, through the forest with its slimes, over a river without a bridge,
// past a chest that bites, to the castle of the dragon. The dragon is not wicked at all. It has toothache.
import { alive, clamp, ease, face, groove, wave } from '../moves.js';
import { confetti } from '../group.js';
import { firework } from '../friends.js';
import { X, at, labour, load, once, rope, scene, still, toward, trek, wield } from './site.js';

/** Who they are, and what they bring along. */
const ROLES = [{ hat: 'q-helm', arms: 'q-sword' }, { hat: 'q-wizard', arms: 'q-staff' }, { hat: 'q-hood', arms: 'q-bow' }, { hat: 'q-circlet', arms: 'q-wand' }, { hat: 'q-bard', arms: 'guitar' }];
const FOREST = 260, RIVER = 640, CHEST = 1000, CASTLE = 1240; // along the way
const BANK = 22, GAP = 47, BOARDS = 8, WIDE = (2 * GAP) / BOARDS;
const role = (g, p) => g.crew.indexOf(p) % 5;

/** What stands along the road: [name, where, how far behind (1 is right here), size, up]. */
const ROAD = [
  ['q-house1', -128, 1], ['q-house2', 122, 1], ['q-bush', 164, 1], ['q-pine2', 176, 0.8, 0.9],
  ...Array.from({ length: 11 }, (_, i) => [i % 2 ? 'q-pine1' : 'q-pine2', 214 + i * 23, i % 3 ? 0.86 : 1, 0.85 + (i % 4) * 0.12]), ['q-bush', 236, 1], ['q-bush', 330, 1], ['q-rock', 392, 1],
  ['q-pine2', RIVER - 124, 1, 0.8, BANK], ['q-bush', RIVER - 96, 1, 0.8, BANK], ['q-bush', RIVER + 88, 1, 0.8, BANK], ['q-pine1', RIVER + 122, 1, 0.8, BANK],
  ['q-pine2', 500, 0.86], ['q-rock', CHEST - 24, 1, 1.2], ['q-pine2', CHEST - 80, 1], ['q-rock', CHEST + 92, 1], ['q-pine1', CHEST + 112, 0.9], ['q-rock', CHEST + 150, 1, 1.4], ['q-castle', CASTLE + 86, 1], ['q-rock', CASTLE - 128, 1, 1.2],
];

export const quest = {
  doing: 'on a quest', hat: (g, p) => (g.feast ? 'crown' : g.ready.has(p) ? ROLES[role(g, p)].hat : null), wide: 310, high: 156, near: 104, thoughts: ['quest', 'q-sword', 'q-tooth', 'q-blob1', 'chest1', 'q-helm', 'ask'],
  plan(g, w, { phase, all }) {
    Object.assign(g, { way: 0, ready: new Set(), shots: [], foes: [], hp: 1, boards: Array.from({ length: BOARDS }, (_, i) => ({ dx: -GAP + (i + 0.5) * WIDE, on: false })), stakes: 0, dragon: null, chest: null });
    g.rack = ['q-sword', 'q-shield', 'q-staff', 'q-helm', 'q-bow', 'q-wizard', 'q-wand', 'q-hood', 'guitar', 'q-circlet'].map((name, i) => ({ name, dx: 26 + Math.floor(i / 2) * 15, dy: i % 2 ? 3 : 20, on: false }));
    phase(27, g.rack.map((o) => forge(o)));
    all(9, scene(arm));
    all(31, scene(forest, woods));
    all(9, scene(march, (w, g, t) => stroll(g, t, 8, FOREST, RIVER)), () => { g.way = RIVER; g.side = -1; });
    phase(27, [stake, ...g.boards.map((o, i) => lay(o, g.boards[i - 1], i))]);
    all(23, scene(chest, lid));
    all(56, scene(lair, dragon));
    all(19, scene(feast, party));
  },
  ground: (g, dx) => land(g, g.way + dx),
  step(g, w, dt) {
    for (const s of g.shots) { s.age += dt; if (s.age >= s.long) { s.gone = true; const u = w.scale * g.z; for (let i = 0; i < 3; i++) w.bit(i ? 'spark' : 'star', g.x + s.to.dx * u, w.floor - s.to.dy * u, { vx: w.between(-40, 40), vy: w.between(-40, 10), gravity: 90, life: 0.5 }); } }
    g.shots = g.shots.filter((s) => !s.gone);
    if (g.forging > g.clock && w.random() < dt * 14) w.bit('flame', g.x + w.between(-118, -100) * w.scale * g.z, w.floor - 14 * w.scale * g.z, { vy: -26, life: 0.4 });
  },
  back(g, w) {
    const list = [], edge = (dx, half = 0) => clamp((158 - Math.abs(dx) + half * 0.4) / 22, 0, 1), put = (name, dx, dy = 0, extra = {}) => { const alpha = edge(dx, 14); if (alpha > 0.03) list.push(g.dot(name, dx, dy, { alpha, ...extra })); };
    for (const [name, x, deep, size = 1, up = 0] of [...ROAD].sort((a, b) => a[2] - b[2])) put(name, (x - g.way) * deep, up, { size: g.z * size, alpha: edge((x - g.way) * deep, 14) * (deep < 1 ? 0.75 : 1) });
    // the smithy
    if (g.way < 250) {
      put('q-forge', -96 - g.way); put('anvil', -58 - g.way); put('q-rack', 56 - g.way);
      for (const o of g.rack) if (!g.taken) put(o.name, o.dx - g.way, o.dy, o.on ? {} : { alpha: 0.16 * edge(o.dx - g.way) });
    }
    // the river and its bridge
    const r = RIVER - g.way;
    if (Math.abs(r) < 400) {
      for (let i = 0; i < 3; i++) { const dx = r - 48 + i * 48 + Math.sin(w.time * 1.4) * 3; put('q-river', dx, 0); }
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) put('q-cliff', r + s * (GAP + 30 + i * 60), 0);
      if (g.side || g.stakes) { for (const s of [-1, 1]) put('q-stake', r + s * (GAP + 1), BANK - 4, { alpha: g.stakes ? edge(r + s * GAP) : 0.15 }); g.boards.forEach((o) => { if (!o.at) put('q-board', r + o.dx, BANK - 5, { alpha: o.on ? edge(r + o.dx) : 0.15 }); }); }
      if (g.stakes) for (const c of rope(g, w, g.x + (r - GAP) * g.z * w.scale, w.floor - (BANK + 17) * g.z * w.scale, g.x + (r + GAP) * g.z * w.scale, w.floor - (BANK + 17) * g.z * w.scale, 5)) if (Math.abs((c.x - g.x) / (g.z * w.scale)) < 150) list.push(c);
    }
    if (g.dragon) wyrm(g, w, list);
    for (const f of g.foes) if (f.dx < 175) {
      put(`q-blob${(f.big ? 3 : 1) + (wave(w.time + f.dx, 2) ? 1 : 0)}`, f.dx, f.dy ?? 0, { size: g.z * (f.big ? 2 : 1), angle: f.hurt > 0 ? Math.sin(w.time * 40) * 0.12 : 0 });
      put('q-bar2', f.dx, (f.big ? 48 : 26) + (f.dy ?? 0)); for (let i = 0; i < Math.ceil(f.hp * 5); i++) put('q-hp2', f.dx - 9 + i * 4.6, (f.big ? 49.5 : 27.5) + (f.dy ?? 0));
    }
    if (g.chest) put(g.chest.name, g.chest.dx, g.chest.dy, { angle: g.chest.angle ?? 0 });
    // how far they are
    const x = [0, FOREST, RIVER, CHEST, CASTLE], m = [-58, -30, 0, 29, 58], i = Math.max(0, Math.min(3, x.findLastIndex((v) => v <= g.way))), k = clamp((g.way - x[i]) / (x[i + 1] - x[i]), 0, 1);
    list.push(g.dot('q-map', 0, 126), g.dot('q-hero', m[i] + (m[i + 1] - m[i]) * k, 143 + wave(w.time, 2)));
    return list;
  },
  front(g, w) {
    const list = [];
    for (let i = -4; i < 4; i++) { const dx = i * 48 + 24 - (g.way % 48), here = g.way + dx; if (Math.abs(dx) < 158 && Math.abs(here - RIVER) > GAP + 180) list.push(g.dot('q-grass', dx, -4, { alpha: clamp((160 - Math.abs(dx)) / 24, 0, 1) })); }
    for (const o of g.boards) if (o.at) list.push(g.dot('q-board', o.at.dx, o.at.dy));
    for (const s of g.shots) { const k = s.age / s.long, dx = s.from.dx + (s.to.dx - s.from.dx) * k, dy = s.from.dy + (s.to.dy - s.from.dy) * k + Math.sin(k * Math.PI) * s.arc; list.push(g.dot(s.name, dx, dy, { foot: false, size: g.z * (s.name === 'orb' ? 0.4 : 1), angle: s.name === 'q-arrow' ? -Math.atan2((s.to.dy - s.from.dy) + Math.cos(k * Math.PI) * s.arc * 3, s.to.dx - s.from.dx) : w.time * 6 })); }
    if (g.dragon?.bar) { const { bar } = g.dragon; list.push(g.dot('q-bar', 88, 112, { alpha: bar })); for (let i = 0; i < Math.ceil(g.hp * 15); i++) list.push(g.dot(g.dragon.kind ? 'q-hp2' : 'q-hp', 58 + i * 4.1, g.dragon.kind ? 115 : 114, { alpha: bar, size: g.z * (g.dragon.kind ? 1.3 : 1) })); }
    if (g.tooth) { list.push(g.dot('q-tooth', g.tooth.dx, g.tooth.dy, { foot: false, size: g.z * (g.tooth.small ? 0.7 : 1), angle: g.tooth.angle ?? 0 })); if (g.pulls) list.push(...rope(g, w, g.x + g.tooth.dx * g.z * w.scale, w.floor - g.tooth.dy * g.z * w.scale, g.x - 118 * g.z * w.scale, w.floor - 11 * w.scale, 2)); }
    return list;
  },
};

/** How high the land is at this place along the way. */
function land(g, x) {
  const d = Math.abs(x - RIVER);
  if (d >= GAP) return d < GAP + 180 ? BANK : 0;
  return g.boards.some((o) => o.on && Math.abs(RIVER + o.dx - x) <= WIDE * 0.75) ? BANK : 0;
}

// ---------------------------------------------------------------- the smithy

const forge = (o) => function* (p, w, g) {
  const u = w.scale;
  yield* trek(p, w, g, -74, { run: true, patience: 6 });
  p.dir = 1; g.forging = g.clock + 5;
  yield* labour(p, w, g, 2.6, { beat: 3, each: () => { for (let i = 0; i < 3; i++) w.bit(i ? 'spark' : 'star', g.x - 57 * u * g.z, w.floor - 15 * u * g.z, { vx: w.between(-50, 50), vy: w.between(-60, -20), gravity: 170, life: 0.5 }); } });
  p.gear = load(p, o.name, { up: 9 }); p.squash = 0.4;
  yield* trek(p, w, g, o.dx - 8, { run: true, patience: 6, pose: { paw: 'up', eyes: 'happy' } });
  p.gear = null; o.on = true;
  w.bit('star', g.x + o.dx * u * g.z, w.floor - (o.dy + 12) * u * g.z, { life: 0.8 });
  yield* labour(p, w, g, 0.4, { tool: null });
};

/** Everybody takes what is theirs, and up it goes. */
function arm(p, w, g, t, dt) {
  const i = g.crew.indexOf(p), n = g.crew.length, spot = 60 - (120 * i) / Math.max(1, n - 1), when = 2.6 + (i % 8) * 0.35, u = w.scale;
  if (t < when) { if (toward(p, w, g, 26 + (i % 5) * 15, dt, { gap: 5 })) { p.gear = []; p.pose = { body: 'stand', headY: -1, eyes: 'wide', mouth: 'open' }; } return; }
  once(g, `armed${i}`, true, () => { g.ready.add(p); w.puff(p.x, p.y - 12 * u, 8); w.above(p, 'star'); p.squash = 0.6; if (g.ready.size >= Math.min(5, g.members.length)) g.taken = true; });
  if (toward(p, w, g, spot, dt)) { p.dir = 1; p.pose = { body: 'stand', paw: 'up', eyes: 'happy', mouth: 'open' }; if (t > 7) p.lift = Math.abs(Math.sin((t - 7) * 5)) * 12 * u; }
  armed(p, g, t > 6.6 ? 0 : 0.4);
}
/** What it holds. */
function armed(p, g, angle = 0.4, extra = []) {
  const r = role(g, p), list = [];
  if (r === 0) list.push({ name: 'q-shield', x: 5, y: -7, size: 0.8 }, wield('q-sword', angle, { reach: 9 })); else if (r === 2) list.push({ name: 'q-bow', x: 13, y: -10, angle: angle * 0.3 }); else if (r === 4) list.push({ name: 'guitar', x: 5, y: -7, angle: -0.2 + angle * 0.2 }); else list.push(wield(ROLES[r].arms, angle, { x: 11, y: -3, reach: r === 1 ? 11 : 9 }));
  p.gear = [...list, ...extra];
}

// ------------------------------------------------------------------ the road

const file = (g, p) => { const n = g.members.length, i = g.members.indexOf(p); return -16 - i * Math.min(19, 116 / Math.max(1, n - 1)); };
/** The land goes by. */
function stroll(g, t, long, from, to) { if (t < long) g.way = from + (to - from) * clamp(t / long, 0, 1); else g.way = to; }
/** One after the other, on the way to somewhere. */
function walking(p, w, g, t, dt, spot = file(g, p)) {
  const u = w.scale, i = g.members.indexOf(p), beat = t * 1.9 + i * 0.3, hops = p.info.gait === 'hop';
  if (Math.abs(at(p, w, g) - spot) > 5) toward(p, w, g, spot, dt, { high: g.ground(at(p, w, g)), speed: 80 });
  else { const goal = g.ground(at(p, w, g)) * g.z * u + (hops ? Math.abs(Math.sin(beat * Math.PI)) * 7 * u : 0); p.lift = Math.max(0, p.lift + clamp(goal - p.lift, -200 * u * dt, 200 * u * dt)); p.pose = { body: 'stand', eyes: 'happy', mouth: wave(t + i, 1) ? 'open' : 'smile', ...(hops ? { run: 2 * (Math.abs(Math.sin(beat * Math.PI)) > 0.3) } : { run: 1 + wave(beat, 6, 6) }) }; }
  p.dir = 1; armed(p, g, 0.3 + Math.sin(beat * 3) * 0.1);
  if (role(g, p) === 4 && w.random() < 0.03) w.above(p, 'note', { wave: 6 });
}
function march(p, w, g, t, dt) { walking(p, w, g, t, dt, t > 7 ? Math.min(-58, file(g, p) - 40) : file(g, p)); if (t > 8) { armed(p, g); once(g, `river${g.crew.indexOf(p)}`, true, () => w.above(p, 'ask', { wave: 0 })); p.pose = { body: 'stand', eyes: 'wide', mouth: 'wow', headX: 2 }; } }

function shoot(w, g, p, name, to, arc = 14, long = 0.5) { g.shots.push({ name, from: { dx: at(p, w, g) + p.dir * 12 / g.z, dy: p.lift / (w.scale * g.z) + 13 / g.z }, to: { dx: to.dx + w.between(-8, 8), dy: to.dy + w.between(-8, 8) }, arc, long, age: 0 }); }

/** Everyone in its own way. `to` is the enemy: { dx, dy }. */
function attack(p, w, g, t, dt, to, near = 22) {
  const i = g.crew.indexOf(p), r = role(g, p), u = w.scale, pace = 1.7 + (i % 3) * 0.25, beat = t / pace + i * 0.37, b = beat % 1, now = Math.floor(beat) > Math.floor(beat - dt / pace), spot = file(g, p) - 8;
  p.dir = 1;
  if (r === 0) { // there and back
    const goal = b < 0.55 ? to.dx - near : Math.min(spot + 26, to.dx - near - 30), a = b < 0.3 ? -0.9 : b < 0.55 ? -0.9 + 2.4 * ease((b - 0.3) / 0.12) : 0;
    toward(p, w, g, goal, dt, { speed: 130, gap: 3 }); p.dir = 1; armed(p, g, a);
    if (b > 0.3 && b < 0.55) p.pose = { body: 'stand', paw: 'wave', eyes: 'shut', mouth: 'open', headX: 2 };
    if (b > 0.36 && b - dt / pace <= 0.36) for (let k = 0; k < 4; k++) w.bit(k ? 'spark' : 'flash', p.x + 20 * u, p.y - p.lift - 14 * u, { vx: w.between(-40, 40), vy: w.between(-50, 0), gravity: 100, life: 0.4 });
    return;
  }
  if (!toward(p, w, g, spot, dt, { gap: 3 })) { p.dir = 1; armed(p, g); return; }
  p.dir = 1;
  const k = b < 0.18 ? 1 - b / 0.18 : 0;
  if (r === 1) { armed(p, g, k ? 1 : -0.2 - 0.3 * b); p.pose = { body: 'stand', paw: b > 0.6 ? 'up' : 'wave', eyes: b > 0.6 ? 'shut' : 'open', mouth: 'open' }; if (b > 0.6) w.random() < 0.2 && w.bit('glim3', p.x + w.between(4, 16) * u, p.y - p.lift - w.between(16, 34) * u, { vy: -8, life: 0.4 }); if (now) shoot(w, g, p, w.pick(['orb', 'glim2', 'fire1']), to, 18, 0.55); } else if (r === 2) { armed(p, g, 0); p.pose = { body: 'stand', paw: b > 0.4 ? 'wave2' : 'wave', eyes: b > 0.4 ? 'half' : 'open', mouth: 'flat', headX: k ? 1 : -1 }; if (now) shoot(w, g, p, 'q-arrow', to, 10, 0.4); } else if (r === 3) { armed(p, g, Math.sin(t * 5) * 0.6); p.pose = { body: 'stand', paw: 'up', eyes: 'happy', mouth: 'open' }; if (now) for (const m of g.members) if (w.random() < 0.6) w.above(m, w.random() < 0.6 ? 'heart' : 'spark'); if (now && i % 2) shoot(w, g, p, 'flower1', to); } else { armed(p, g, Math.sin(t * 12)); p.pose = { body: 'stand', paw: wave(t, 6) ? 'wave' : 'wave2', eyes: 'shut', mouth: 'open', headX: Math.round(Math.sin(t * 6) * 2), bob: wave(t, 4) }; if (now) shoot(w, g, p, 'note', to, 24, 0.7); if (w.random() < 0.03) w.above(p, 'note', { wave: 8 }); }
}

// ---------------------------------------------------------------- the forest

const HITS = [12.4, 15, 17.6], BIG = 19, BURST = 28;
function woods(w, g, t, dt) {
  const u = w.scale * g.z;
  stroll(g, t, 8, 0, FOREST);
  if (t < 6.5) return;
  if (!g.here.slimes) { g.here.slimes = true; g.foes = [0, 1, 2].map((i) => ({ dx: 190 + i * 26, goal: 44 + i * 30, hp: 1, i })); }
  once(g, 'big', t > BIG, () => { g.foes = [{ dx: 200, goal: 78, hp: 1, big: true }]; for (const m of g.members) w.above(m, 'alert', { wave: 0 }); });
  for (const f of g.foes) {
    const b = (t * (f.big ? 1.1 : 1.5) + (f.i ?? 0) * 0.3) % 1, end = f.big ? BURST : HITS[f.i], start = f.big ? BIG + 2 : f.i ? HITS[f.i - 1] : 8.6;
    f.dy = Math.sin(b * Math.PI) * (f.big ? 12 : 9); f.dx += clamp(f.goal - f.dx, -70 * dt, 70 * dt);
    const was = f.hp; f.hp = clamp(1 - (t - start) / (end - start), 0, 1); f.hurt = Math.ceil(was * 5) > Math.ceil(f.hp * 5) ? 0.3 : (f.hurt ?? 0) - dt;
    if (f.big && was > 0 && b < 0.08) for (const m of g.members) if (m.lift < 1) m.squash = 0.3;
    if (f.hp <= 0) for (let i = 0; i < (f.big ? 30 : 10); i++) w.bit(['gem', 'spark', 'star', 'puff4'][i % 4], g.x + f.dx * u, w.floor - (f.big ? 22 : 10) * u, { vx: w.between(-70, 70), vy: w.between(-90, -20), gravity: 150, life: w.between(0.7, 1.4) });
  }
  g.foes = g.foes.filter((f) => f.hp > 0);
}
function forest(p, w, g, t, dt) {
  if (t < 8) return walking(p, w, g, t, dt);
  const f = g.foes[0];
  if (f && f.dx < 130) return attack(p, w, g, t, dt, { dx: f.dx, dy: f.big ? 22 : 10 }, f.big ? 38 : 24);
  if (!toward(p, w, g, file(g, p), dt)) { p.dir = 1; armed(p, g); return; }
  p.dir = 1; armed(p, g, t > BURST ? 0 : 0.4);
  if (t > BURST) { p.lift = Math.abs(Math.sin(t * 5 + g.crew.indexOf(p))) * 11 * w.scale; p.pose = { body: 'stand', paw: 'up', eyes: 'happy', mouth: 'open' }; } else p.pose = { body: 'stand', eyes: 'wide', mouth: 'wow', headX: 1 };
}

// ---------------------------------------------------------------- the bridge

function* stake(p, w, g) {
  const u = w.scale;
  yield* trek(p, w, g, -GAP - 12, { run: true, patience: 6 });
  p.dir = 1;
  yield* labour(p, w, g, 2, { each: () => w.bit('crumb', p.x + 13 * u, p.y - p.lift - 6 * u, { vx: w.between(-20, 20), vy: -30, gravity: 150, life: 0.5 }) });
  g.stakes = 1; w.above(p, 'star'); // and the rope goes over to the other side
}
const lay = (o, before, i) => function* (p, w, g) {
  const u = w.scale, z = u * g.z;
  yield* trek(p, w, g, -118, { run: true, patience: 6 });
  p.squash = 0.5; p.gear = load(p, 'q-board', { up: 3 });
  const edge = () => -GAP + i * WIDE - 7;
  yield* trek(p, w, g, () => (before && !before.on ? Math.min(edge() - WIDE * 1.4, -GAP - 9) : edge()), { patience: 7, pose: { paw: 'up' } });
  for (let t = 0; before && !before.on && t < 20;) { p.dir = 1; alive(p, w, { body: 'stand', paw: 'up', eyes: 'half' }, still); t += yield; }
  yield* trek(p, w, g, edge, { patience: 4, pose: { paw: 'up' } });
  p.gear = null; p.dir = 1;
  try { for (let k = 0; k < 1;) { k = Math.min(1, k + (yield) * 2.6); o.at = { dx: edge() + (o.dx - edge()) * ease(k), dy: BANK - 5 + (1 - ease(k)) * 24 }; p.pose = { body: 'stand', paw: 'wave2', headY: 1, eyes: 'open', mouth: 'flat' }; } } finally { o.at = null; }
  o.on = true; w.puff(g.x + o.dx * z, w.floor - BANK * z, 3);
  yield* labour(p, w, g, 0.9, { beat: 3.4 });
};

// ------------------------------------------------------------------ the chest

function lid(w, g, t) {
  const u = w.scale * g.z;
  g.side = undefined;
  stroll(g, t, 9, RIVER, CHEST);
  const dx = 62 + CHEST - g.way;
  if (t < 12.4) g.chest = dx < 175 ? { name: 'chest1', dx, dy: 0, angle: t > 11 ? Math.sin(t * 40) * 0.08 : 0 } : null;
  else if (t < 20) { const b = (t * 1.4) % 1; g.chest = { name: 'q-mimic', dx: 62 - Math.sin(clamp((t - 12.6) / 6, 0, 1) * Math.PI * 3) * 14, dy: Math.sin(b * Math.PI) * 13, angle: Math.sin(t * 12) * 0.12 }; } else g.chest = { name: 'chest2', dx: 62, dy: 0 };
  once(g, 'snap', t > 12.4, () => { w.puff(g.x + 62 * u, w.floor - 14 * u, 12); });
  once(g, 'gold', t > 20, () => { for (let i = 0; i < 30; i++) w.bit(i % 3 ? 'gem' : 'star', g.x + 62 * u, w.floor - 18 * u, { vx: w.between(-60, 60), vy: w.between(-130, -50), gravity: 170, life: w.between(0.9, 1.7) }); });
}
function chest(p, w, g, t, dt) {
  const i = g.crew.indexOf(p), first = g.members[0] === p;
  if (t < 9) return walking(p, w, g, t, dt);
  if (t < 12.4) { toward(p, w, g, first ? 34 : file(g, p), dt, { speed: 40 }); p.dir = 1; armed(p, g); p.pose = { ...p.pose, eyes: 'love', mouth: 'open', headX: 2 }; return; }
  if (t < 14.2) { once(g, `bite${i}`, true, () => { w.above(p, 'alert', { wave: 0 }); p.squash = 1; }); toward(p, w, g, file(g, p) - 12, dt, { speed: 130 }); p.gear = null; p.pose = { ...p.pose, eyes: 'wide', mouth: 'wow', paw: 'up' }; return; }
  if (t < 20) return attack(p, w, g, t, dt, { dx: g.chest?.dx ?? 62, dy: 18 }, 30);
  toward(p, w, g, file(g, p) + 16, dt); p.dir = 1; armed(p, g, 0); p.lift = Math.abs(Math.sin(t * 5 + i)) * 9 * w.scale; p.pose = { body: 'stand', paw: 'up', eyes: 'love', mouth: 'open' };
}

// ----------------------------------------------------------------- the dragon

const ROAR = 9, FIGHT = 11, SAD = 27, LOOK = 29.5, PULL = 33, POP = 43;
function dragon(w, g, t, dt) {
  const u = w.scale * g.z;
  g.chest = t < 6 && g.chest ? { name: 'chest2', dx: 62 + CHEST - g.way, dy: 0 } : null;
  stroll(g, t, 6, CHEST, CASTLE);
  if (t < 6) return;
  const d = g.dragon ??= { dx: 210, head: { dx: 0, dy: 0 }, mood: 1 };
  d.dx = 210 - 112 * ease(clamp((t - 6) / 2.6, 0, 1));
  const breath = t > FIGHT && t < SAD - 1 ? (t - FIGHT) % 5 : 9, blows = breath > 2 && breath < 3.7, low = t > SAD ? (t < POP ? 1 : 0) : breath > 1.4 && breath < 4 ? 1 : 0;
  d.low = (d.low ?? 0) + (low - (d.low ?? 0)) * Math.min(1, dt * 4);
  const pulled = t > PULL && t < POP ? Math.sin(t * 3) * 3 - 4 : 0;
  d.head = { dx: d.dx - 76 - d.low * 8 + pulled, dy: 84 - d.low * 42 + Math.sin(t * 1.7) * 3 };
  d.kind = t > POP; d.bar = clamp((t - ROAR) / 0.8, 0, 1);
  d.mood = (t > ROAR && t < FIGHT) || blows || (t > PULL && t < POP) ? 2 : t > POP ? 4 : t > SAD ? 3 : 1;
  g.hp = t > POP ? Math.min(1, g.hp + dt * 0.5) : 1 - 0.74 * clamp((t - FIGHT) / (SAD - FIGHT), 0, 1);
  once(g, 'dragonroar', t > ROAR, () => { for (const m of g.members) { w.above(m, 'alert', { wave: 0 }); m.squash = 1; } for (let i = 0; i < 14; i++) w.bit('huff', g.x + (d.head.dx - 24) * u, w.floor - d.head.dy * u, { vx: w.between(-130, -30), vy: w.between(-30, 30), life: 0.9 }); });
  if (blows) for (let i = 0; i < 2; i++) w.bit(w.pick(['flame', 'fire1', 'fire2', 'flame']), g.x + (d.head.dx - 22) * u, w.floor - (d.head.dy - 12) * u, { vx: w.between(-120, -70), vy: w.between(2, 26), life: w.between(0.5, 0.95) });
  if (t > SAD && t < PULL && w.random() < dt * 5) w.bit('drop', g.x + (d.head.dx + 3) * u, w.floor - (d.head.dy + 2) * u, { vy: 12, gravity: 90, life: 0.8 });
  g.pulls = t > PULL && t < POP;
  if (t > SAD && t < POP) { const q = clamp((t - PULL) / (POP - PULL), 0, 1); g.tooth = { dx: d.head.dx - 18 - q * 9, dy: d.head.dy - 11 - q * 2, angle: Math.sin(t * 20) * 0.1 * q, small: true }; }
  once(g, 'pop', t > POP, () => { Object.assign(g.tooth ??= { dx: d.head.dx - 24, dy: d.head.dy }, { v: 120, small: false }); w.bit('flash', g.x + g.tooth.dx * u, w.floor - g.tooth.dy * u, { vy: 0, life: 0.3 }); for (let i = 0; i < 12; i++) w.bit('star', g.x + g.tooth.dx * u, w.floor - g.tooth.dy * u, { vx: w.between(-80, 80), vy: w.between(-80, 10), gravity: 90, life: 1 }); });
  if (t > POP && g.tooth && (g.tooth.v || g.tooth.dy > 9)) { const q = g.tooth; q.v -= 180 * dt; q.dy += q.v * dt; q.dx -= 16 * dt; q.angle += 6 * dt; if (q.dy < 9) Object.assign(q, { dy: 9, v: 0, angle: 0.3 }); }
  if (t > POP + 1 && w.random() < dt * 3) w.bit('heart', g.x + (d.head.dx + w.between(-20, 20)) * u, w.floor - (d.head.dy + 22) * u, { vy: -20, wave: 4, life: 1.6 });
}
/** The body, the neck in five pieces, and the head. */
function wyrm(g, w, list) {
  const d = g.dragon, near = clamp((230 - d.dx) / 60, 0, 1), from = { dx: d.dx - 28, dy: 58 }, to = { dx: d.head.dx + 18, dy: d.head.dy - 6 }, put = (name, dx, dy, extra) => list.push(g.dot(name, dx, dy, { alpha: near, ...extra }));
  put('q-body', d.dx, Math.sin(w.time * 1.7) * 0.8 - 0.8);
  for (let i = 0; i < 6; i++) { const k = i / 5; put('q-neck', from.dx + (to.dx - from.dx) * k - Math.sin(k * Math.PI) * 6, from.dy + (to.dy - from.dy) * k + Math.sin(k * Math.PI) * (6 + d.low * 12), { foot: false, size: g.z * (1.15 - k * 0.3) }); }
  put(`q-face${d.mood}`, d.head.dx, d.head.dy, { foot: false, angle: Math.sin(w.time * 1.7) * 0.04 });
}
function lair(p, w, g, t, dt) {
  const i = g.crew.indexOf(p), n = g.members.length, k = g.members.indexOf(p), u = w.scale, first = p === (g.members.find((m) => role(g, m) === 3) ?? g.members[0]), d = g.dragon;
  if (t < 6) return walking(p, w, g, t, dt);
  if (t < FIGHT) { toward(p, w, g, file(g, p) - (t > ROAR ? 14 : 0), dt); p.dir = 1; armed(p, g); p.pose = t > ROAR ? { body: 'stand', eyes: 'wide', mouth: 'wow', bob: wave(t, 13), headX: -2, ears: 1 } : { ...p.pose, eyes: 'wide', headY: -1 }; return; }
  if (t < SAD) {
    const breath = (t - FIGHT) % 5, hot = breath > 1.8 && breath < 3.8 && t < SAD - 1;
    if (hot) { // behind the shield, all of you!
      if (role(g, p) === 0) { toward(p, w, g, -20 - k * 3, dt, { speed: 120 }); p.dir = 1; p.gear = [{ name: 'q-shield', x: 12, y: -11, size: 1.3 }]; p.pose = { body: 'stand', eyes: 'shut', mouth: 'flat', paw: 'wave', headX: -1, bob: wave(t, 14) }; if (w.random() < 0.3) w.bit('spark', p.x + 18 * u, p.y - 12 * u, { vx: w.between(-10, 40), vy: w.between(-60, 10), life: 0.4 }); } else { toward(p, w, g, Math.min(-40, file(g, p) - 22), dt, { speed: 120 }); p.dir = 1; armed(p, g, -0.6); p.pose = { body: 'lie', eyes: 'wide', ears: 1, bob: wave(t, 12) }; }
      return;
    }
    return attack(p, w, g, t, dt, { dx: (d?.head.dx ?? 20) + 4, dy: (d?.head.dy ?? 70) - 4 }, 6);
  }
  if (t < PULL) {
    const close = first && t > LOOK - 1.5;
    toward(p, w, g, close ? (d?.head.dx ?? 20) - 34 : file(g, p) - 14, dt); p.dir = 1; p.gear = null;
    if (close && t > LOOK + 0.6) { p.pose = { body: 'stand', headY: -1, lookY: -1, eyes: 'wide', mouth: 'open', paw: 'up' }; once(g, 'seen', true, () => p.think('q-tooth', 2.4)); } else { p.pose = { ...p.pose, eyes: 'sad', mouth: 'flat' }; once(g, `why${i}`, true, () => w.above(p, 'ask', { wave: 0 })); }
    return;
  }
  if (t < POP) { // and pull!
    const heave = Math.sin(t * 3), spot = -34 - (k * 84) / Math.max(1, n - 1);
    if (!toward(p, w, g, spot + Math.min(0, heave) * 4, dt, { gap: 5 })) return;
    p.dir = 1; p.angle = -0.24 - Math.max(0, heave) * 0.16; p.pose = { body: 'stand', paw: 'wave', eyes: heave > 0 ? 'shut' : 'open', mouth: heave > 0 ? 'open' : 'flat', step: wave(t, 3), headX: -1 };
    if (heave > 0.6 && w.random() < 0.05) w.above(p, 'drop');
    return;
  }
  if (t < POP + 1.8) { p.angle = 0; p.pose = { body: 'back', eyes: 'dizzy', mouth: 'tongue', step: wave(t, 3) }; return; }
  if (!toward(p, w, g, file(g, p), dt)) return;
  p.dir = 1; p.lift = t > POP + 4 ? Math.abs(Math.sin(t * 5 + i * 0.7)) * 12 * u : 0;
  p.pose = { body: 'stand', paw: wave(t + i, 3) ? 'up' : 'wave', eyes: i % 2 ? 'love' : 'happy', mouth: 'open' };
}

// ------------------------------------------------------------------- the feast

function party(w, g, t, dt, job) {
  const u = w.scale * g.z, d = g.dragon;
  g.feast = true;
  if (d) { d.head = { dx: d.dx - 76 + Math.sin(t * 2) * 6, dy: 76 + Math.sin(t * 4) * 7 }; d.low += (0.1 - d.low) * dt * 2; d.mood = t % 4 > 3 ? 2 : 4; d.bar = Math.max(0, (d.bar ?? 0) - dt); if (t % 4 > 3 && w.random() < dt * 5) firework(w, g.x + w.between(-120, 60) * u, w.floor - w.between(105, 150) * u); }
  g.chest = { name: 'chest2', dx: -8, dy: 0 };
  if (w.random() < dt * 3) w.bit('gem', g.x + w.between(-14, -2) * u, w.floor - 18 * u, { vx: w.between(-20, 20), vy: -60, gravity: 130, life: 0.9 });
  once(g, 'end', t > job.seconds - 3, () => confetti(w, g.x, w.floor - 90 * u, 30));
}
function feast(p, w, g, t, dt) {
  const n = g.members.length, i = g.members.indexOf(p), spot = -136 + (150 * i) / Math.max(1, n - 1);
  once(g, `crown${g.crew.indexOf(p)}`, true, () => { w.puff(p.x, p.y - 26 * w.scale, 6); p.squash = 0.5; });
  if (!toward(p, w, g, spot, dt, { gap: 8 })) return;
  if (t < 3) { face(p, X(g, w, 20)); p.pose = { body: 'stand', paw: 'up', eyes: 'happy', mouth: 'open' }; return; }
  groove(p, w);
}
