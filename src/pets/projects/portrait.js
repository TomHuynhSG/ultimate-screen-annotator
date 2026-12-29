// One of them sits still, and the others paint: a sketch, the sky and the hills, a short war with the
// paint that is left, and then the face. Everyone signs with a paw. At last the cloth comes off.
import { alive, clamp, during, ease, face, groove, hearts, leap, toss, wave } from '../moves.js';
import { cheer, confetti } from '../group.js';
import { SQUARES, figureOf, placeOf } from './gallery.js';
import { X, clockOf, float, gatherRound, labour, rope, still, trek } from './site.js';

const SEAT = 88, POTS = [-74, 66], BLANK = 0, SKETCH = 1, COLOR = 2;
const NAMES = [null, 'sketch', 'color'];
const model = (g) => (g.members.includes(g.lead) ? g.lead : g.members[0]);

export const portrait = {
  doing: 'painting a portrait', hat: (g, p) => (p === model(g) ? 'crown' : 'beret'), wide: 250, high: 148, near: 112, thoughts: ['easel', 'brush1', 'brush4', 'heart', 'splat3', 'bulb'],
  plan(g, w, { phase, all, add }) {
    const kind = g.lead.id, figure = figureOf(kind), squares = Array.from({ length: SQUARES }, (_, i) => i);
    Object.assign(g, { kind, frame: 0, squares: squares.map(() => BLANK), pots: 0, podium: 0, prints: [], drape: null, wink: false, painted: false, spots: [] });
    /** Neighbours belong to the same job. */
    const parts = (list, n) => { const sorted = [...list].sort((a, b) => (Math.floor(a / 24) - Math.floor(b / 24)) || ((a % 12) - (b % 12))); return Array.from({ length: n }, (_, i) => sorted.slice(Math.floor((i * sorted.length) / n), Math.floor(((i + 1) * sorted.length) / n))).filter((l) => l.length); };
    phase(13, [{ run: putUp, hands: 5 }, pot(0), pot(1), seat]);
    add(sit, { only: () => model(g), aside: true });
    phase(32, parts(squares, 8).map((l) => ({ run: brush(l, SKETCH) })));
    phase(38, parts(squares.filter((i) => !figure.has(i)), 9).map((l) => ({ run: brush(l, COLOR) })));
    all(13, war);
    phase(50, parts([...figure], 11).reverse().map((l) => ({ run: brush(l, COLOR) })));
    phase(13, Array.from({ length: Math.min(8, Math.max(4, g.members.length)) }, (_, i) => ({ run: sign(i) })));
    all(33, unveil);
  },
  back(g, w) {
    const list = [];
    if (!g.frame) return list;
    const lying = (1 - ease(g.frame)) * 1.35, high = 116;
    list.push(g.dot('frame', Math.sin(lying) * high * 0.5, (Math.cos(lying) * high) / 2 + Math.sin(lying) * 50, { foot: false, angle: lying }));
    if (g.frame >= 1) {
      if (g.painted) list.push(g.dot(`art-${g.kind}-${g.wink ? 'wink' : 'whole'}`, 0, 27));
      else g.squares.forEach((s, i) => { if (s) { const { dx, dy } = placeOf(i); list.push(g.dot(`art-${g.kind}-${NAMES[s]}-${i}`, dx, dy)); } });
      for (const p of g.prints) list.push(g.dot(p.name, p.dx, p.dy));
      for (const s of g.spots) list.push(g.dot(s.name, s.dx, s.dy, { alpha: 0.9 }));
      if (g.drape) list.push(g.dot('drape', g.drape.dx, g.drape.dy, { angle: g.drape.angle ?? 0 }));
    }
    if (g.pots) list.push(g.dot('pot', POTS[0], 0)); if (g.pots > 1) list.push(g.dot('pot', POTS[1], 0));
    if (g.podium) list.push(g.dot('podium', SEAT + 24, 0));
    if (g.pull) list.push(...rope(g, w, ...g.pull));
    return list;
  },
  /** On the podium one sits higher. */
  ground: (g, dx) => (g.podium && Math.abs(dx - SEAT - 24) < 14 ? 11 : 0),
};

function* putUp(p, w, g, job) {
  const u = w.scale, team = () => [...g.doing].filter(([, j]) => j === job).map(([m]) => m), place = () => -78 - (team().indexOf(p) * 17) / g.z;
  yield* trek(p, w, g, place, { run: true, patience: 5 });
  while (g.frame < 1) {
    const dt = yield, all = team(), pull = Math.sin(w.time * 4.5);
    if (all[0] === p) { g.frame = Math.min(1, Math.max(0.01, g.frame) + (dt / 6) * (0.7 + pull * 0.4) * (1 + g.rush)); const a = (1 - ease(g.frame)) * 1.35, z = u * g.z; g.pull = [g.x + (Math.sin(a) * 112 - Math.cos(a) * 20) * z, w.floor - (Math.cos(a) * 112 + 6) * z, Math.min(...all.map((m) => m.x)), w.floor - 12 * u]; }
    p.dir = 1; p.angle = -0.2 - pull * 0.08; p.x = clamp(p.x + (X(g, w, place()) + pull * 2 * u - p.x) * 0.2, w.left, w.right);
    p.pose = { body: 'stand', paw: 'wave2', walk: 1 + wave(w.time, 6, 8), eyes: pull > 0 ? 'shut' : 'open', mouth: pull > 0 ? 'open' : 'flat' };
  }
  g.pull = null; p.angle = 0; w.puff(g.x, w.floor, 5);
}
const pot = (i) => function* (p, w, g) {
  p.gear = [{ name: 'pot', x: 12, y: -8 }];
  yield* trek(p, w, g, POTS[i] - 12 / g.z, { patience: 6, run: true, pose: { paw: 'wave2' } });
  p.gear = null; g.pots++; w.puff(X(g, w, POTS[i]), w.floor, 3);
};
function* seat(p, w, g) {
  yield* trek(p, w, g, SEAT + 44, { run: true, patience: 6 });
  p.dir = -1;
  yield* labour(p, w, g, 2, { each: () => w.puff(p.x - 14 * w.scale, w.floor, 1) });
  g.podium = 1;
}

/** Sitting still is the hardest part. */
function* sit(p, w, g) {
  const own = p.world.random() * 5;
  yield* trek(p, w, g, SEAT + 24, { run: true, patience: 8, gap: 1 });
  while (g.squares.some((s) => s !== COLOR)) {
    if (g.jobs.some((j) => j.all && j.began !== undefined && !j.done)) return; // paint is flying
    const t = g.clock + own, q = t % 11;
    p.dir = -1;
    if (q < 8) p.pose = { body: 'sit', eyes: q > 7.2 ? 'half' : 'open', mouth: 'smile', headY: -1, lookX: q > 5 && q < 6 ? -1 : 0, tail: 0 };
    else if (q < 9.4) p.pose = { body: 'sit', paw: wave(t, 9) ? 'lick' : 'wave2', eyes: 'shut', headY: 1 }; // an itch
    else if (q < 10) p.pose = { body: 'sit', eyes: 'wide', mouth: 'flat' };
    else p.pose = { body: 'sit', eyes: 'half', mouth: 'open', headY: -2 };
    yield;
  }
}

/** From the pot to the canvas, square by square. */
const brush = (list, layer) => function* (p, w, g) {
  const u = w.scale, places = list.map(placeOf), dx = places.reduce((s, q) => s + q.dx, 0) / list.length, dy = Math.max(...places.map((q) => q.dy)), side = dx < 0 ? -1 : 1, tint = 1 + (list[0] % 5), tool = layer === SKETCH ? 'brush5' : `brush${tint}`;
  yield* trek(p, w, g, POTS[side < 0 ? 0 : 1] + side * 13 / g.z, { run: true, patience: 6 });
  p.dir = -side;
  yield* during(0.6, (t) => { p.gear = [{ name: tool, x: 13, y: -10 + Math.sin(t * 16) * 2, angle: Math.PI }]; p.pose = { body: 'stand', paw: 'wave2', headY: 2 }; });
  const x = (q) => q.dx + side * 17 / g.z, high = Math.max(0, dy - 12);
  if (high > 26) yield* float(p, w, g, () => x(places[0]), high, { more: [{ name: tool, x: 13, y: -12 }] }); else yield* trek(p, w, g, x(places[0]), { patience: 5 });
  p.dir = -side;
  yield* labour(p, w, g, 3.6, { tool, beat: 3, aloft: high > 26, during: (k) => {
    const n = Math.min(list.length - 1, Math.floor(k * list.length));
    for (let i = 0; i <= n; i++) if (g.squares[list[i]] < layer) { g.squares[list[i]] = layer; if (layer === COLOR && w.random() < 0.4) w.bit(`puff${tint}`, X(g, w, places[i].dx), w.floor - places[i].dy * u * g.z, { vx: w.between(-14, 14), vy: 4, gravity: 90, life: 0.6 }); }
    p.x += clamp(X(g, w, x(places[n])) - p.x, -1.1 * u, 1.1 * u);
  } });
  for (const i of list) g.squares[i] = Math.max(g.squares[i], layer);
  if (high > 26) yield* float(p, w, g, side * w.between(64, 84), 0);
};

/** It began with one drop. */
function* war(p, w, g, job) {
  const u = w.scale, i = g.members.indexOf(p), t = () => clockOf(g, job);
  yield* trek(p, w, g, () => ((i + 0.5) / g.members.length - 0.5) * 190, { run: true, gap: 4, patience: 3 });
  const marks = [];
  g.marks ??= new Map(); g.marks.set(p, marks);
  while (t() < job.seconds - 3) {
    const others = g.members.filter((m) => m !== p), o = w.pick(others);
    if (!o) break;
    face(p, o.x);
    p.gear = marks;
    yield* during(w.between(0.25, 0.6), () => { p.pose = { body: 'stand', paw: 'up', eyes: 'half', mouth: 'smile', headX: -1 }; });
    const color = 1 + Math.floor(w.random() * 5);
    toss(w, `splat${color}`, p, o, (q) => { q.squash = 0.8; const all = g.marks.get(q); if (all && all.length < 4) all.push({ name: `splat${color}`, x: w.between(-6, 8), y: -w.between(6, 20), size: 0.6 }); for (let n = 0; n < 5; n++) w.bit(`puff${1 + ((color + n) % 5)}`, q.x, q.y - 14 * u, { vx: w.between(-45, 45), vy: -w.between(10, 50), gravity: 130, life: 0.8 }); });
    yield* during(0.45, () => { p.gear = marks; p.pose = { body: 'stand', paw: 'wave2', eyes: 'happy', mouth: 'open' }; });
    if (w.random() < 0.5) yield* trek(p, w, g, () => ((p.x - g.x) / (u * g.z)) + p.dir * 9, { run: true, patience: 0.4 });
  }
  while (t() < job.seconds - 1.6) { p.gear = marks; p.pose = { body: 'back', eyes: 'happy', mouth: 'open', step: wave(t(), 9), bob: wave(t(), 9) }; yield; }
  yield* during(0.9, (s) => { p.dir = wave(s, 14) ? 1 : -1; p.gear = s < 0.5 ? marks : null; p.pose = { body: 'stand', eyes: 'shut' }; if (w.random() < 0.4) w.bit(`puff${1 + Math.floor(w.random() * 5)}`, p.x, p.y - 14 * u, { vx: w.between(-60, 60), vy: -30, gravity: 150, life: 0.6 }); }); // shakes it off
}

const sign = (i) => function* (p, w, g) {
  const dx = -44 + (i % 8) * 12.4;
  yield* trek(p, w, g, dx - 11 / g.z, { run: true, patience: 6 });
  p.dir = 1;
  yield* during(0.7, (t) => { p.pose = { body: 'sit', paw: 'lick', eyes: 'happy', headY: wave(t, 5) }; });
  p.squash = 0.5;
  g.prints.push({ name: `paw${1 + (i % 6)}`, dx, dy: 18 });
  yield* during(0.7, () => { p.pose = { body: 'stand', paw: 'wave2', eyes: 'happy', mouth: 'open' }; });
  yield* trek(p, w, g, () => (dx < 0 ? -1 : 1) * 74, { run: true, patience: 3 });
};

/** The cloth, the press, the jury. */
function* unveil(p, w, g, job) {
  const u = w.scale, z = u * g.z, t = () => clockOf(g, job), star = () => p === model(g), T = { cover: 3, down: 5.5, off: 9.5, gone: 11.2, look: 12, dance: 22 };
  yield* gatherRound(p, w, g, star() ? SEAT : 72);
  let danced = false;
  while (t() < job.seconds - 2) {
    const s = t();
    if (g.members[0] === p) {
      if (s < T.cover) g.drape = null;
      else if (s < T.down) { const k = ease((s - T.cover) / (T.down - T.cover)); g.drape = { dx: Math.sin(s * 5) * 5 * (1 - k), dy: 17 + (1 - k) * 96 }; } else if (s < T.off) g.drape = { dx: s > T.off - 1.2 ? Math.sin(s * 40) * 1.2 : 0, dy: 17 };
      else if (s < T.gone) { g.painted = true; const k = ease((s - T.off) / 1.7); g.drape = { dx: k * 96, dy: 17 - k * 90, angle: k * 1.1 }; } else g.drape = null;
      if (g.painted && !g.here.shown) { g.here.shown = true; confetti(w, g.x, w.floor - 110 * z, 26); }
      if (s > T.off && s < T.dance && w.random() < 0.05) w.bit('flash', g.x + w.between(-120, 120) * z, w.floor - w.between(14, 34) * u, { vy: 0, life: 0.22 });
      g.wink = g.painted && s > T.look + 3 && s % 4 < 0.8; // did it just…
    }
    if (s < T.off) { face(p, g.x); p.pose = { body: 'sit', paw: s > T.down && wave(s + p.x, 12) ? 'lick' : 'wave2', lookY: -1, eyes: s > T.down ? 'wide' : 'open', mouth: 'smile', bob: s > T.down ? wave(s, 12) : 0 }; } else if (star() && s < T.dance) {
      if (s > T.look && !danced) { danced = true; hearts(w, p, 5); yield* trek(p, w, g, 58, { run: true, patience: 2 }); face(p, g.x); p.lift = 0; yield* leap(p, w, { up: 120, pose: { eyes: 'love', paw: 'up' } }); }
      face(p, g.x);
      p.pose = s < T.look + 6 ? { body: 'stand', eyes: 'love', mouth: 'open', headX: 2, headY: -1, paw: 'up', tail: Math.sin(s * 10) * 2 } : { body: 'back', eyes: 'love', mouth: 'open', step: wave(s, 5) }; // faints
      if (w.random() < 0.03) w.above(p, 'heart');
    } else if (s < T.dance) {
      face(p, g.x);
      const jury = g.crew.indexOf(p) % 3 === 1 && s > T.look + 2;
      p.holds = jury ? { name: 'card10', x: 11, y: -26 } : null;
      p.pose = jury ? { body: 'sit', paw: 'up', eyes: 'happy', mouth: 'open' } : { body: 'sit', paw: wave(s + p.x, 7) ? 'up' : 'wave2', lookY: -1, eyes: s < T.look ? 'wide' : 'happy', mouth: s < T.look ? 'wow' : 'open' };
    } else { p.holds = null; p.lift = 0; groove(p, w); }
    yield;
  }
  Object.assign(p, { holds: null, lift: 0, angle: 0, stretchTo: 0 });
  g.wink = false;
  yield* cheer(p, w, 1);
}
