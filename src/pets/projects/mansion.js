// A mansion with twelve rooms, open at the front like a doll's house: the footing, brick upon brick, the
// paper on the walls, a roof with two towers, and then all the furniture. At night they move in.
import { alive, clamp, ease, face, wave } from '../moves.js';
import { confetti } from '../group.js';
import { firework } from '../friends.js';
import { X, bring, float, labour, load, once, part, scene, seen, still, toward, trek } from './site.js';

const BAY = 42, FLOOR = 38, BASE = 8, ATTIC = BASE + 2 * FLOOR;
/** Which room, what stands in it, and what one does there. */
const ROOMS = [
  ['m-kitchen', 0, 0, 'm-stove', 'cooks'], ['m-dining', 1, 0, 'm-table', 'eats'], ['m-hall', 2, 0, 'm-door', 'waves'], ['m-lounge', 3, 0, 'm-hearth', 'warms'], ['m-library', 4, 0, 'm-shelves', 'reads'],
  ['m-bath', 0, 1, 'm-tub', 'bathes'], ['m-bedroom', 1, 1, 'm-bed', 'sleeps'], ['m-cinema', 2, 1, 'm-screen', 'looks'], ['m-music', 3, 1, 'm-piano', 'plays'], ['m-play', 4, 1, 'm-arcade', 'games'],
  ['m-stars', 0, 2, 'm-telescope', 'gazes'], ['m-green', 4, 2, 'm-plants', 'waters'],
];
const WHO = [6, 8, 1, 5, 9, 4, 0, 3, 7, 10, 11, 2]; // who gets which room

export const mansion = {
  doing: 'building a mansion', hat: (g) => (g.night > 0.5 ? null : 'hardhat'), wide: 330, high: 170, near: 128, thoughts: ['mansion', 'm-bricks', 'm-trowel', 'candle', 'm-bed', 'gem'],
  plan(g, w, { phase, all }) {
    const at = (bay) => (bay - 2) * BAY;
    g.base = [2, 1, 3, 0, 4].map((bay) => part('m-base', at(bay), 0, BAY, BASE));
    g.rooms = ROOMS.map(([name, bay, floor, thing, does]) => ({ name, bay, floor, does, dx: at(bay), dy: BASE + floor * FLOOR, stage: 0, dark: 0, thing: part(thing, at(bay), BASE + floor * FLOOR + 3, 34, 24) }));
    g.roof = [part('m-chimney', 30, ATTIC + 20, 14, 26), part('m-roofL', at(1), ATTIC, 44, 32), part('m-roofR', at(3), ATTIC, 44, 32), part('m-roofM', 0, ATTIC, 44, 32), part('m-cone', at(0), ATTIC + 34, 52, 38), part('m-cone', at(4), ATTIC + 34, 52, 38)];
    g.lights = part('m-chandelier', 0, BASE + FLOOR - 15, 22, 13);
    g.garden = [part('m-hedge', -152, 0, 28, 20), part('m-lamp', -128, 0, 12, 38), part('m-fountain', 142, 0, 46, 31), part('m-lamp', 115, 0, 12, 38), part('m-hedge', -114, 0, 24, 20)];
    g.night = 0;
    phase(12, g.base.map((o) => bring(o, { from: 128, seconds: 1.2, tool: 'spade' })));
    phase(64, g.rooms.map((o) => ({ run: wall(o), room: o })));
    for (const j of g.jobs) if (j.room?.floor) j.after = [...j.after, ...g.jobs.filter((o) => o.room?.bay === j.room.bay && o.room.floor === j.room.floor - 1)];
    phase(20, g.roof.map((o) => bring(o, { from: 128 })));
    phase(40, [...g.rooms.map((o) => o.thing), g.lights].map((o) => bring(o, { from: 132, seconds: 0.9, tool: null })));
    phase(12, g.garden.map((o) => bring(o, { from: 134, seconds: 1.2, tool: 'spade' })));
    all(38, scene(home, evening));
  },
  step(g, w, dt) {
    const u = w.scale * g.z, there = (dx, dy) => [g.x + dx * u, w.floor - dy * u];
    if (g.garden[2].on && w.random() < dt * 14) w.bit('drop', ...there(142 + w.between(-3, 3), 29), { vx: w.between(-13, 13) * g.z, vy: -26 * g.z, gravity: 90 * g.z, life: 0.75 });
    if (g.roof[0].on && g.rooms[3].thing.on && w.random() < dt * 1.6) w.bit('smoke', ...there(30, ATTIC + 47), { vx: 4, vy: -12, life: 2, wave: 3 });
    if (g.over && w.random() < dt * 0.35) firework(w, g.x + w.between(-120, 120) * u, w.floor - w.between(130, 165) * u);
  },
  back(g, w) {
    const list = [], night = g.night, high = Math.min(172, w.area.height / w.scale / g.z - 14);
    if (night) {
      list.push(g.dot('fullmoon', 122, high - 40 + night * 14, { alpha: night }));
      for (let i = 0; i < 12; i++) if ((w.time * 1.3 + i * 0.7) % 3 > 0.4) list.push(g.dot(i % 3 ? 'spark' : 'star', ((i * 0.381) % 1) * 310 - 155, high - 6 - ((i * 0.618) % 1) * 40, { alpha: night }));
    }
    for (const o of g.base) list.push(seen(g, o));
    for (const o of g.rooms) {
      if (o.stage < 3) list.push(g.dot(o.name, o.dx, o.dy, { alpha: 0.13 }));
      if (o.stage) list.push(g.dot(o.stage < 3 ? `m-bricks${o.stage}` : o.name, o.dx, o.dy));
    }
    for (const o of g.roof) list.push(seen(g, o));
    for (const o of g.rooms) if (o.stage === 3 && (o.thing.on || o.thing.at)) list.push(seen(g, o.thing));
    if (g.rooms[3].thing.on) list.push(g.dot(`fire${1 + wave(w.time, 7, 3)}`, g.rooms[3].dx, BASE + 4, { size: g.z * 0.8 }));
    if (g.lights.on || g.lights.at) list.push(seen(g, g.lights));
    for (const o of g.rooms) if (o.dark > 0.02) list.push(g.dot('m-dark', o.dx, o.dy, { alpha: o.dark }));
    for (const o of g.garden) list.push(seen(g, o));
    if (night) for (const o of g.garden) if (o.name === 'm-lamp') list.push(g.dot('glim1', o.dx, 31, { foot: false, size: g.z * 1.8, alpha: night }));
    return list;
  },
  front(g, w) { return g.rooms?.[5].thing.on && g.inside ? [g.dot('soap1', g.rooms[5].dx - 6, g.rooms[5].dy + 15), g.dot('soap2', g.rooms[5].dx + 6, g.rooms[5].dy + 14 + wave(w.time, 1))] : []; },
};

/** Low, then higher, and then there is paper on it. */
const wall = (o) => function* (p, w, g) {
  const u = w.scale, z = u * g.z, side = o.dx < -3 ? -1 : o.dx > 3 ? 1 : p.x < g.x ? -1 : 1, high = o.dy > 24 / g.z;
  yield* trek(p, w, g, side * 134, { run: true, patience: 6 });
  p.squash = 0.6;
  const bricks = load(p, 'm-bricks', { up: 5 }), dx = o.dx + side * 9;
  if (high) yield* float(p, w, g, dx, o.dy + 4, { more: bricks }); else { p.gear = bricks; yield* trek(p, w, g, dx, { patience: 7, pose: { paw: 'up' } }); p.gear = null; }
  p.dir = -side;
  for (const stage of [1, 2, 3]) {
    yield* labour(p, w, g, 1.3, { tool: stage < 3 ? 'm-trowel' : 'brush4', beat: 3.2, aloft: high, each: () => w.bit(stage < 3 ? 'crumb' : 'spark', p.x - side * 14 * u, p.y - p.lift - 9 * u, { vx: w.between(-18, 18), vy: -20, gravity: 120, life: 0.45 }) });
    o.stage = stage;
    w.puff(X(g, w, o.dx), w.floor - (o.dy + stage * 9) * z, 4);
  }
  if (high) yield* float(p, w, g, side * w.between(118, 138), 0, { pace: 1.3 });
};

// ------------------------------------------------------------ the first night

const DUSK = 3.5, IN = 6, PARTY = 27, OUT = 32.5;

function evening(w, g, t, dt, job) {
  const u = w.scale * g.z;
  g.night = clamp((t - DUSK) / 3, 0, 1);
  const full = new Set(g.members.map((m) => WHO[g.crew.indexOf(m) % 12]));
  g.rooms.forEach((o, k) => {
    const lit = full.has(k) ? IN + 2.2 + (WHO.indexOf(k) % 12) * 0.7 : 17 + k * 0.7;
    if (t > lit && t - dt <= lit) for (let i = 0; i < 5; i++) w.bit('spark', g.x + (o.dx + w.between(-14, 14)) * u, w.floor - (o.dy + w.between(8, 30)) * u, { vy: -8, life: 0.6 });
    o.dark = t < DUSK ? 0 : t < lit ? clamp((t - DUSK - k * 0.12) / 1.2, 0, 1) : 0;
  });
  g.inside = t > 14 && t < OUT;
  if (t > PARTY && w.random() < dt * 1.7) firework(w, g.x + w.between(-130, 130) * u, w.floor - w.between(125, 165) * u);
  once(g, 'cheer', t > job.seconds - 3, () => confetti(w, g.x, w.floor - 90 * u, 30));
}

function home(p, w, g, t, dt) {
  const i = g.crew.indexOf(p), o = g.rooms[WHO[i % 12]], side = i % 2 ? 1 : -1, before = side * (26 + Math.floor(i / 2) * 13), go = IN + (i % 12) * 0.7;
  const u = w.scale, z = u * g.z, shift = i >= 12 ? 11 : 0;
  Object.assign(p, { size: 1, fade: 1 });
  if (t < go - 1.4) { if (toward(p, w, g, before, dt)) { face(p, g.x); alive(p, w, { body: 'sit', lookY: -1, headY: -1, eyes: t > DUSK ? 'love' : 'happy', mouth: 'open' }, still); } return; }
  if (t < go + 1.2) { // in at the door
    const k = clamp((t - go) / 0.9, 0, 1);
    if (!toward(p, w, g, 0, dt, { gap: 3 })) p.fade = 1; else { p.lift = BASE * z * ease(k); p.fade = 1 - k; p.pose = { body: 'stand', walk: 1 + wave(t, 6, 8), eyes: 'happy' }; }
    return;
  }
  if (t > OUT) { // and out again, to look at it all
    const k = t - OUT;
    if (k < 0.7) { inside(p, w, g, o, t, shift); p.fade = 1 - k / 0.7; return; }
    p.x = X(g, w, before * 1.5); p.lift = 0; p.fade = clamp((k - 0.7) / 0.6, 0, 1); p.dir = -side;
    p.lift = k > 1.6 ? Math.abs(Math.sin((k + i * 0.13) * 6)) * 12 * u : 0;
    p.pose = { body: 'stand', paw: 'up', eyes: 'happy', mouth: 'open' };
    return;
  }
  p.fade = clamp((t - go - 1.4) / 0.6, 0, 1);
  inside(p, w, g, o, t, shift);
}

/** What one does in which room. */
function inside(p, w, g, o, t, shift) {
  const u = w.scale, z = u * g.z, sit = { cooks: -2, eats: -12, waves: 13, warms: -14, reads: 8, bathes: 0, sleeps: 2, looks: 4, plays: -9, games: 0, gazes: -10, waters: 12 }[o.does];
  const lift = { bathes: 6, sleeps: 9, looks: 4 }[o.does] ?? 0, party = t > PARTY;
  p.size = g.z * 0.84; p.x = g.x + (o.dx + clamp(sit - shift, -13, 13)) * z; p.lift = (o.dy + 3 + lift) * z;
  p.dir = { cooks: 1, eats: 1, waves: -1, warms: 1, reads: -1, bathes: 1, sleeps: -1, looks: 1, plays: 1, games: -1, gazes: 1, waters: -1 }[o.does];
  const above = (name, chance, extra) => { if (w.random() < chance) w.bit(name, p.x + w.between(-4, 8) * z, p.y - p.lift - 22 * z, { vy: -9, wave: 3, life: 1.3, ...extra }); };
  if (party && o.does !== 'bathes') { p.dir = wave(t, 1) ? 1 : -1; p.lift += Math.abs(Math.sin(t * 6)) * 4 * z; p.pose = { body: 'stand', paw: wave(t, 3) ? 'up' : 'wave', eyes: 'happy', mouth: 'open' }; return; }
  switch (o.does) {
    case 'cooks': p.gear = [{ name: 'cookie', x: 11, y: -20 - Math.abs(Math.sin(t * 3)) * 9, angle: t * 5 }]; p.pose = { body: 'stand', paw: wave(t, 3) ? 'wave2' : 'wave', lookY: -1, eyes: 'open', mouth: 'smile' }; above('steam', 0.02); break;
    case 'eats': p.pose = { body: 'sit', eyes: 'happy', headY: wave(t, 3), headX: 1, mouth: wave(t, 5) ? 'chew' : 'open' }; above('crumb', 0.03, { gravity: 90 }); break;
    case 'warms': p.pose = { body: 'lie', eyes: wave(t, 0.4) ? 'half' : 'happy', tail: Math.sin(t * 2), mouth: 'smile' }; break;
    case 'reads': p.gear = [{ name: 'book', x: 11, y: -8 }]; p.pose = { body: 'sit', headY: 1, lookY: wave(t, 0.8) ? 1 : 0, eyes: 'open', mouth: wave(t, 0.3) ? 'wow' : 'flat' }; break;
    case 'bathes': p.pose = { body: 'sit', eyes: 'happy', mouth: 'open', paw: wave(t, 2) ? 'up' : 'lick' }; above('soap1', 0.03); break;
    case 'sleeps': p.pose = { body: 'lie', headY: 2, eyes: 'shut', ears: 1, bob: wave(t, 0.7) }; above('zzz', 0.015, { life: 2 }); break;
    case 'looks': p.pose = { body: 'sit', eyes: wave(t, 0.5) ? 'wide' : 'happy', mouth: 'open' }; above('popped', 0.03, { vy: -30, gravity: 100 }); break;
    case 'plays': p.pose = { body: 'sit', paw: wave(t, 5) ? 'wave' : 'wave2', eyes: 'shut', headX: Math.round(Math.sin(t * 3) * 2), mouth: 'smile' }; above('note', 0.04, { life: 1.8 }); break;
    case 'games': p.pose = { body: 'stand', paw: wave(t, 7) ? 'wave' : 'wave2', eyes: 'wide', mouth: wave(t, 1) ? 'tongue' : 'flat', bob: wave(t, 6) }; above('star', 0.015); break;
    case 'gazes': p.pose = { body: 'stand', headY: -1, lookY: -1, eyes: 'wide', mouth: 'wow' }; above('star', 0.012, { life: 1.8 }); break;
    case 'waters': p.gear = [{ name: 'can', x: 12, y: -11, angle: 0.5 }]; p.pose = { body: 'stand', paw: 'wave', eyes: 'happy', mouth: 'smile' }; if (w.random() < 0.15) w.bit('drop', p.x - 17 * z, p.y - p.lift - 8 * z, { vy: 10, gravity: 90, life: 0.4 }); break;
    default: p.pose = { body: 'stand', paw: wave(t, 4) ? 'wave' : 'up', eyes: 'happy', mouth: 'open' };
  }
}
