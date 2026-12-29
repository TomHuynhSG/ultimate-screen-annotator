// Big projects: minutes of work for everyone, one part after another. A project is a list of jobs, and
// whoever has nothing to do takes the next one. So it goes on when someone is called away, and they
// come back to it afterwards; whoever is let in later helps as well.
//
// Places on a site are in art pixels: `dx` from its middle and `dy` up from the ground. In a small
// window all of it is built smaller (g.z), though the pets stay as they are.
import { alive, clamp, during, ease, face, leap, wave } from '../moves.js';
import { confetti } from '../group.js';
import { HEADS, anatomy, hatOf } from '../sprite.js';

export const still = { watch: false, tail: 4 };
export const JOY = { body: 'sit', eyes: 'happy', mouth: 'open' };
export const BETWEEN = 420; // at least this many seconds from one to the next, unless the user asks for it
const LONELY = 75;  // seconds without anyone before it is given up
const LONGEST = 240; // and it never takes longer than this
const STAYS = 16;   // what they made is there to look at for a while

/**
 * What a project says about itself:
 *   wide, high: the room it needs    hat: what they wear    plan(g, w): makes the list of jobs
 *   back(g, w), front(g, w): what there is to see, behind and before the pets, see g.dot
 *   ground(g, dx): how high one stands there    step(g, w, dt): what moves by itself
 */
export function createProject(w, what, pets, lead) {
  const u = w.scale, room = { x: w.area.width / u, y: w.area.height / u };
  const g = {
    what, lead, on: true, over: false, began: w.time, clock: 0, lonely: 0, order: [...pets].sort((a, b) => a.x - b.x), members: [...pets], crew: [...pets], from: {}, here: {},
    jobs: [], doing: new Map(), did: new Map(), rush: 0,
    z: [1, 2 / 3, 1 / 3].find((z) => room.y >= what.high * z && room.x >= what.wide * z) ?? 1 / 3,
    leave(p) { g.members = g.members.filter((m) => m !== p); g.doing.delete(p); },
    join(p) { if (!g.members.includes(p)) g.members.push(p); if (!g.crew.includes(p)) g.crew.push(p); },
    /** Seconds since someone first asked for this moment. The clock stands still while nobody is there. */
    since(name) { g.from[name] ??= g.clock; return g.clock - g.from[name]; },
    /** How far they are, from 0 to 1. */
    get progress() { const all = g.jobs.filter((j) => !j.aside); return all.filter((j) => j.done).length / Math.max(1, all.length); },
    /** Something on the site, standing with its foot at this place. */
    dot: (name, dx, dy = 0, extra = {}) => ({ name, x: g.x + dx * g.z * w.scale, y: w.floor - dy * g.z * w.scale, foot: true, size: g.z, ...extra }),
    ground: (dx) => what.ground?.(g, dx) ?? 0,
    /** The user moved or resized the place. False if there is no more room for it. */
    settle() {
      const half = ((g.wide ?? what.wide) * g.z * w.scale) / 2, { x, width } = w.area;
      if (w.area.height / w.scale < what.high * g.z * 0.8 || width < half * 1.2) return false;
      g.x = width < 2 * half ? x + width / 2 : clamp(g.x, x + half, x + width - half);
      return true;
    },
    /** Nobody builds here any more. */
    clear() {
      if (!g.on) return;
      g.on = false;
      w.scenery = w.scenery.filter((s) => s.site !== g);
      if (w.project === g) { w.project = null; w.lastParty = w.lastProject = w.time; }
      if (w.site === g) w.site = null;
      const wide = (what.wide * g.z * w.scale) / 2;
      for (let i = 0; i < 9; i++) w.puff(clamp(g.x + (i / 4 - 1) * wide * 0.7, w.left, w.right), w.floor - w.random() * 30 * w.scale, 3);
    },
    step(dt) {
      if (g.over) { if (w.time - g.finished > STAYS) g.clear(); else what.step?.(g, w, dt); return; }
      if (g.members.length) { g.clock += dt; g.lonely = 0; } else g.lonely += dt;
      if (g.lonely > LONELY || g.clock > LONGEST) { g.clear(); return; }
      what.step?.(g, w, dt);
      for (const j of g.jobs) {
        if (j.done) continue;
        if (j.all && j.began !== undefined && g.clock - j.began >= j.seconds) { j.done = true; j.after_?.(); }
      }
      const next = g.jobs.find((j) => !j.done && !j.aside);
      g.rush = next ? clamp((g.clock - next.from - 6) / 14, 0, 1) : 0; // late: everybody hurries
      if (!next) { Object.assign(g, { over: true, finished: w.time }); w.project = null; w.lastParty = w.lastProject = w.time; }
    },
  };
  g.x = clamp(pets.reduce((sum, p) => sum + p.x, 0) / pets.length, w.area.x, w.area.x + w.area.width);
  g.settle();
  planner(g, w, what);
  g.settle();
  for (const back of [true, false]) w.scenery.push({ name: 'spark', site: g, x: g.x, y: w.floor, back, gone: false, dots: () => (back ? what.back : what.front)?.(g, w).filter(Boolean) ?? [] });
  return g;
}

/** The list of jobs. Nobody waits for one that is `aside`, such as sitting for a portrait. Each waits for its moment and for those it depends on; so the work takes as long with three as with ten. */
function planner(g, w, what) {
  let at = 1.5, before = [];
  const add = (run, extra = {}) => { const j = { run, from: at, hands: 1, after: before, done: false, seconds: 0, t: 0, ran: new Set(), ...extra }; g.jobs.push(j); return j; };
  const all = () => g.jobs.filter((j) => !j.aside);
  what.plan(g, w, {
    add,
    get now() { return at; },
    /** Several jobs, begun one after the other in this time. The next phase waits until all of them are done. */
    phase(seconds, jobs) {
      const made = jobs.filter(Boolean).map((j, i, all) => add(j.run ?? j, { from: at + (i / all.length) * seconds, ...(j.run ? j : {}) }));
      at += seconds; before = all();
      return made;
    },
    /** Something for all of them at the same time. */
    all(seconds, run, done) { const j = add(run, { all: true, hands: Infinity, seconds, after_: done }); at += seconds; before = all(); return j; },
  });
}

/** What there is for this pet to do now. */
function next(p, g) {
  for (const j of g.jobs) {
    if (j.done || (j.only && j.only() !== p)) continue;
    if (j.from > g.clock) { if (!j.all) continue; return null; }
    if (j.ran.has(p) || !j.after.every((a) => a.done)) continue;
    let hands = 0;
    for (const [m, job] of g.doing) if (job === j && m !== p) hands++;
    if (hands < j.hands) return j;
  }
  return null;
}

/** The part that each pet plays in every project. */
export function* work(p, w, g) {
  const { hat } = g.what;
  const dress = () => { const name = typeof hat === 'function' ? hat(g, p) : hat; if (name) p.wears = { name, until: w.time + 12 }; };
  let idle = 0;
  while (!g.over) {
    dress();
    p.doing = `${g.what.doing} (${Math.round(g.progress * 100)}%)`;
    const found = next(p, g), more = (g.did.get(p) ?? 0) - Math.min(...g.members.map((m) => g.did.get(m) ?? 0));
    const job = found?.all || g.members.length < 4 || idle > Math.min(1.1, more * 0.4) ? found : null; // whoever did less goes first
    if (job) {
      idle = 0;
      g.doing.set(p, job);
      job.began ??= g.clock;
      const script = job.run(p, w, g, job);
      for (let step = script.next(); !step.done;) { p.wears && (p.wears.until = w.time + 12); step = script.next(yield); }
      g.doing.delete(p);
      job.ran.add(p);
      if (!job.all) { job.done = true; g.did.set(p, (g.did.get(p) ?? 0) + 1); }
      Object.assign(p, { gear: null, angle: 0, stretchTo: 0, size: 1, fade: 1, front: false });
      p.feel('fun', 0.05); p.feel('company', 0.05);
      if (p.lift > 0.5 * w.scale && !g.afloat) yield* down(p, w, g);
    } else if (g.afloat) { // just a moment
      alive(p, w, { body: 'sit' }, still);
      idle += yield;
    } else {
      const script = pause(p, w, g);
      for (let step = script.next(); !step.done;) {
        const dt = yield;
        idle += dt;
        if (g.over || (!p.busy && idle > 0.3 && next(p, g))) { script.return(); break; }
        step = script.next(dt);
      }
      p.busy = false; p.gear = null;
      if (p.lift) yield* down(p, w, g);
      if (idle === 0) idle += yield;
    }
  }
  Object.assign(p, { gear: null, angle: 0, stretchTo: 0 });
  if (p.lift > 0.5 * w.scale) yield* down(p, w, g);
  if (p.lift) yield* trek(p, w, g, () => (corner(p, w, g) - g.x) / (g.z * w.scale), { run: true, gap: 5 });
  p.lift = 0;
  if (p.wears) p.wears.until = Math.min(p.wears.until, w.time + 9);
  for (const m of g.members) if (m !== p) w.closer(p, m, 0.03);
  confetti(w, p.x, p.y - 26 * w.scale, 5);
  yield* leap(p, w, { up: w.between(80, 120), pose: { eyes: 'happy', paw: 'up' } });
  yield* during(1.2, () => alive(p, w, { ...JOY, paw: 'up' }, still));
}

/** Its own place beside the work. */
export function corner(p, w, g) {
  const i = g.crew.indexOf(p), side = g.side ?? (i % 2 ? 1 : -1), near = (g.what.near ?? g.what.wide / 2 - 30) * g.z * w.scale;
  const x = g.side ? g.x + side * near * (0.6 + ((i * 0.618) % 1) * 0.6) : g.x + side * (near + Math.floor(i / 2) * 21 * w.scale); // g.side: all of them on this one
  return x < w.left || x > w.right ? w.left + (((i * 0.618) % 1) * (w.right - w.left)) : x;
}

/** Nothing to do for the moment: a bite to eat, a yawn, a look at the plan, a cheer for the others. */
function* pause(p, w, g) {
  const u = w.scale;
  if (Math.abs(corner(p, w, g) - p.x) > 26 * u) yield* trek(p, w, g, () => (corner(p, w, g) - g.x) / (g.z * u), { gap: 12 });
  face(p, g.x);
  if (p.needs.food < 0.3) {
    p.busy = true;
    yield* during(2.6, (t) => { p.gear = [{ name: p.info.favourite, x: 11, y: -8 - wave(t, 5) }]; p.pose = { body: 'sit', headX: 1, headY: 1 + wave(t, 5), eyes: 'happy', mouth: wave(t, 5) ? 'chew' : 'open' }; if (w.random() < 0.06) w.bit('crumb', p.x + p.dir * 10 * u, p.y - 9 * u, { vy: -14, gravity: 120, life: 0.5 }); });
    p.gear = null; p.feel('food', 0.65);
  } else if (p.needs.energy < 0.12) {
    p.busy = true;
    yield* during(3.5, (t) => { p.pose = { body: 'lie', headY: 2, eyes: 'shut', mouth: 'flat', bob: wave(t, 0.7), ears: 1 }; if (w.random() < 0.015) w.above(p, 'zzz', { vy: -9, wave: 5, life: 2 }); });
    p.feel('energy', 0.55);
  }
  p.busy = false;
  const seconds = w.between(1.6, 3), high = g.what.look?.(g) ?? true;
  switch (w.pick(['watch', 'watch', 'plan', 'cheer', 'talk', 'beat'])) {
    case 'plan': yield* during(seconds + 0.8, (t) => { p.gear = [{ name: 'plan', x: 12, y: -8 }]; alive(p, w, { body: 'sit', headY: 1, lookY: wave(t, 0.8) ? 1 : -1, eyes: wave(t, 0.6) ? 'half' : 'open', mouth: 'flat' }, still); }); break;
    case 'cheer': yield* during(seconds, (t) => alive(p, w, { ...JOY, paw: wave(t, 4) ? 'up' : 'wave', lookY: high ? -1 : 0 }, still)); break;
    case 'talk': p.think(w.pick(g.what.thoughts ?? ['bulb', 'heart', 'star', p.info.favourite]), 1.5); yield* during(seconds, (t) => alive(p, w, { body: 'sit', mouth: wave(t, 6) ? 'open' : 'smile', paw: wave(t, 2) ? 'wave2' : '' }, still)); break;
    case 'beat': yield* during(seconds, (t) => { p.pose = { body: 'stand', paw: 'lick', eyes: 'shut', headY: -1, mouth: 'open' }; if (w.random() < 0.03) w.above(p, 'drop'); if (t > 1) alive(p, w, { body: 'stand', eyes: 'happy' }, still); }); break;
    default: yield* during(seconds, () => alive(p, w, { body: 'sit', lookY: high ? -1 : 0, headY: high ? -1 : 0, eyes: 'wide', mouth: 'open' }, still));
  }
}

// ---------------------------------------------------------------- moving

export const at = (p, w, g) => (p.x - g.x) / (g.z * w.scale);
/** Where that is on the screen, as far as a pet can go there. */
export const X = (g, w, dx) => clamp(g.x + dx * g.z * w.scale, w.left, w.right);
/** How far above its feet a pet carries something on its head. */
export const overhead = (p) => HEADS[anatomy(p.id)].stand[1] - hatOf(p.id);

/** Go somewhere on the site, up and down over whatever is in the way. */
export function* trek(p, w, g, where, { run = false, gap = 2, patience = 12, pose = {} } = {}) {
  const u = w.scale, pick = () => (typeof where === 'function' ? where() : where), hops = p.info.gait === 'hop';
  let phase = 0, base = p.lift;
  for (let t = 0; t < patience;) {
    const dx = pick();
    if (dx === null || !Number.isFinite(dx)) break;
    const d = X(g, w, dx) - p.x, ahead = p.x + Math.sign(d) * Math.min(Math.abs(d), 7 * u);
    const goal = g.ground((ahead - g.x) / (g.z * u)) * g.z * u, up = goal - base;
    if (Math.abs(d) <= gap * u && Math.abs(up) < u) { p.lift = goal; return true; }
    if (Math.abs(d) > gap * u) p.dir = Math.sign(d);
    const far = clamp(Math.abs(d) / (170 * u), 1, 4), speed = (run ? 64 : 36) * (1 + g.rush * 0.8) * far * u;
    const dt = yield;
    t += dt;
    const climbs = Math.abs(up) > 2 * u;
    phase += dt * (climbs ? 3 : (speed / u) / 21);
    base += clamp(up, -130 * u * dt, 85 * u * dt);
    if (Math.abs(d) > gap * u) p.x += Math.sign(d) * Math.min(Math.abs(d), speed * (up > 2 * u ? 0.25 : 1) * dt);
    const hop = climbs ? 0 : hops ? Math.abs(Math.sin(phase * Math.PI)) * 6 * u : p.info.gait === 'waddle' ? 0 : wave(phase, 4) * 0.8 * u;
    p.lift = Math.max(0, base + hop);
    p.angle = p.info.gait === 'waddle' ? Math.sin(phase * 2 * Math.PI) * 0.1 : 0;
    alive(p, w, { ...(climbs ? { run: 1 + wave(phase, 2) } : hops ? { run: hop > 2 * u ? 2 : 0 } : run ? { run: 1 + wave(phase, 6, 6) } : { walk: 1 + wave(phase, 8, 8) }), eyes: 'open', mouth: run ? 'open' : 'smile', ...pose }, still);
  }
  p.angle = 0; p.lift = Math.max(0, base);
  return false;
}

/** Back to the ground, or onto whatever is below. */
export function* down(p, w, g) {
  const u = w.scale;
  let speed = 0;
  for (;;) {
    const goal = g.ground(at(p, w, g)) * g.z * u;
    if (p.lift <= goal + 0.5) { p.lift = goal; break; }
    const dt = yield;
    speed = Math.min(speed + 430 * u * dt, 240 * u);
    p.lift = Math.max(goal, p.lift - speed * dt);
    p.pose = { body: 'stand', run: 4, eyes: 'open', mouth: 'open', paw: p.id === 'penguin' ? 'up' : '' };
  }
  p.squash = Math.min(0.6, speed / (300 * u)); p.angle = 0;
}

/** How this one gets up in the air: on its own, or by balloon. */
function flight(p, w, t) {
  const u = w.scale;
  if (p.id === 'dragon') return { pose: { body: 'stand', step: 2, wings: 1 + wave(t, 9) }, gear: [] };
  if (p.id === 'ghost') return { pose: { body: 'stand' }, gear: [] };
  if (p.id === 'robot') { if (w.random() < 0.5) w.bit('flame', p.x + w.between(-5, 5) * u, p.y - p.lift, { vy: 45, life: 0.3 }); return { pose: { body: 'stand' }, gear: [] }; }
  return { pose: { body: 'hang', step: wave(t, 2), paw: 'up' }, gear: [{ name: 'balloon', x: 7, y: overhead(p) - 13 }] };
}

/** Float up to a place, or stay there and do something with it. `more` is what it holds. */
export function* float(p, w, g, dx, dy, { more = [], pace = 1 } = {}) {
  const u = w.scale, from = { x: p.x, lift: p.lift };
  const goal = () => ({ x: X(g, w, typeof dx === 'function' ? dx() : dx), lift: clamp(dy * g.z, 0, w.area.height / u - 24) * u });
  const { x, lift } = goal(), seconds = Math.max(0.7, Math.hypot(x - from.x, lift - from.lift) / (66 * u * pace * (1 + g.rush * 0.8)));
  face(p, x);
  yield* during(Math.min(seconds, 7), (t) => {
    const k = ease(t / seconds), to = goal(), how = flight(p, w, t);
    p.x = from.x + (to.x - from.x) * k; p.lift = from.lift + (to.lift - from.lift) * k + Math.sin(t * 4) * 1.5 * u * Math.sin(k * Math.PI);
    p.lift = Math.max(0, p.lift);
    p.angle = Math.sin(t * 3) * 0.08;
    p.gear = [...how.gear, ...more];
    p.pose = { eyes: 'open', mouth: 'smile', tail: wave(t, 3), ...how.pose };
  });
}

/** Work with a tool, on the ground or in the air. `each` is called with every stroke. */
export function* labour(p, w, g, seconds, { tool = 'hammer', beat = 2.6, each = null, pose = {}, aloft = false, during: always = null } = {}) {
  const long = seconds * (1 - g.rush * 0.45), lift = p.lift;
  let last = 0;
  yield* during(long, (t) => {
    const k = (t * beat) % 1, swing = k < 0.6 ? -0.9 * ease(k / 0.6) : -0.9 + 1.6 * ease((k - 0.6) / 0.25), hit = Math.floor(t * beat + 0.2);
    const how = aloft ? flight(p, w, t) : { pose: { body: 'stand', step: 0 }, gear: [] };
    if (aloft) p.lift = lift + Math.sin(t * 3) * 1.2 * w.scale;
    p.gear = [...how.gear, ...(tool ? [{ name: tool, x: 14, y: (HEADS[anatomy(p.id)].stand[1] / 2) - 5 + (k < 0.6 ? -4 * k : 0), angle: swing }] : [])];
    alive(p, w, { ...how.pose, headY: k > 0.7 ? 1 : 0, headX: 1, eyes: k > 0.7 ? 'shut' : 'open', mouth: 'flat', ...(aloft ? {} : { paw: k < 0.6 ? 'wave' : 'wave2' }), ...pose }, still);
    always?.(t / long);
    if (hit > last) { last = hit; each?.(hit); }
  });
  p.gear = null;
}

/** On the head, to where it belongs. */
export const load = (p, name, extra = {}) => [{ name, x: 1, y: overhead(p) - (extra.up ?? 6), ...extra }];

/** Walk about with everybody in a row on both sides, looking at the middle. */
export function* gatherRound(p, w, g, near = null) {
  const i = g.crew.indexOf(p), side = i % 2 ? 1 : -1, far = near ?? g.what.near ?? g.what.wide / 2 - 30;
  yield* trek(p, w, g, () => { const dx = side * (far + (Math.floor(i / 2) * 21) / g.z), x = g.x + dx * g.z * w.scale; return x < w.left || x > w.right ? (corner(p, w, g) - g.x) / (g.z * w.scale) : dx; }, { run: true, gap: 3, patience: 4 });
  face(p, g.x);
}

/** What someone who has nothing to do in it does during a scene. */
export function* watch(p, w, g, job, pose = null) {
  while (!job.done && !g.over) { face(p, g.x); alive(p, w, pose?.(g.clock - job.began) ?? { body: 'sit', lookY: -1, eyes: 'wide', mouth: 'open' }, still); yield; }
}

export const clockOf = (g, job) => g.clock - job.began;
/** A piece of rope between two places on the screen. */
export function rope(g, w, ax, ay, bx, by, sag = 0) {
  const u = w.scale, n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / (3.4 * u)));
  return Array.from({ length: Math.min(n, 70) + 1 }, (_, k, all = Math.min(n, 70)) => { const s = k / all; return { name: 'cord', x: ax + (bx - ax) * s, y: ay + (by - ay) * s + Math.sin(s * Math.PI) * sag * u }; });
}

// ---------------------------------------------------------------- scenes and parts

/** A scene, moment by moment: `world` moves what belongs to nobody, `act` says what each of them does. */
export const scene = (act, world = null) => function* (p, w, g, job) {
  for (let dt = 0; !job.done;) {
    const t = clockOf(g, job);
    if (g.members[0] === p) world?.(w, g, t, dt, job);
    const { hat } = g.what, name = typeof hat === 'function' ? hat(g, p) : hat; // it may change on the way
    if (name !== p.wears?.name) p.wears = name ? { name, until: w.time + 12 } : null;
    Object.assign(p, { gear: null, angle: 0, stretchTo: 0 });
    act(p, w, g, t, dt, job);
    dt = yield;
  }
};
/** Something that happens once in a scene. */
export const once = (g, name, when, make) => { if (when && !g.here[name]) { g.here[name] = true; make(); } };

/** One step towards a place in a scene; true once it is there. `high` is how high one stands there. */
export function toward(p, w, g, dx, dt, { speed = 64, high = 0, gap = 2, pose = {}, face: way = 0 } = {}) {
  const u = w.scale, d = X(g, w, dx) - p.x, there = Math.abs(d) <= gap * u, beat = (w.time * speed) / 21, goal = high * g.z * u;
  if (!there) { p.dir = Math.sign(d); p.x += Math.sign(d) * Math.min(Math.abs(d), speed * u * clamp(Math.abs(d) / (150 * u), 1, 4) * dt); } else if (way) p.dir = way;
  const hop = there ? 0 : p.info.gait === 'hop' ? Math.abs(Math.sin(beat * Math.PI)) * 6 * u : wave(beat, 4) * 0.8 * u;
  p.lift = Math.max(0, p.lift + clamp(goal + hop - p.lift, -170 * u * dt, 170 * u * dt));
  p.pose = { body: 'stand', eyes: 'open', mouth: there ? 'smile' : 'open', ...(there ? {} : p.info.gait === 'hop' ? { run: hop > 2 * u ? 2 : 0 } : { run: 1 + wave(beat, 6, 6) }), ...pose };
  return there;
}

/** Something long in the paw, held at its lower end and turned about it. */
export const wield = (name, angle, { x = 10, y = -9, reach = 11, size = 1 } = {}) => ({ name, x: x + Math.sin(angle) * reach * size, y: y - Math.cos(angle) * reach * size, angle, size });

/** A part of something: where its foot belongs, and how big it is. */
export const part = (name, dx, dy, wide, tall, extra = {}) => ({ name, dx, dy, wide, tall, on: false, at: null, ...extra });
/** How it looks now: in its place, on its way, or only an outline of what it is going to be. */
export const seen = (g, o, extra = {}) => g.dot(o.name, o.at?.dx ?? o.dx, o.at?.dy ?? o.dy, { flip: Boolean(o.flip), ...(o.on || o.at ? {} : { alpha: 0.13 }), ...extra });
/** Somebody fetches a part from the side, holds it in its place, by balloon if need be, and fixes it. */
export const bring = (o, { seconds = 1.6, from = 92, tool = 'hammer', then = null } = {}) => function* (p, w, g) {
  const u = w.scale, z = u * g.z, side = o.dx < -3 ? -1 : o.dx > 3 ? 1 : p.x < g.x ? -1 : 1, high = o.dy + o.tall / 2 > 34 / g.z;
  const dx = o.dx + side * (o.wide * 0.4 + 9 / g.z), dy = high ? Math.max(0, o.dy + o.tall / 2 - 14 / g.z) : 0;
  yield* trek(p, w, g, side * Math.max(from, Math.abs(dx) + 10), { run: true, patience: 6 });
  p.squash = 0.4;
  const held = () => { o.at = { dx: (p.x - g.x) / z - side * (8 / g.z + o.wide * 0.25), dy: p.lift / z + 7 / g.z }; };
  const way = high ? float(p, w, g, dx, dy) : trek(p, w, g, dx, { patience: 7, pose: { paw: 'up' } });
  try {
    for (let s = way.next(); !s.done;) { held(); s = way.next(yield); }
    p.dir = -side;
    const at = { ...(o.at ?? o) };
    for (let k = 0; k < 1;) { k = Math.min(1, k + (yield) * 2.6); o.at = { dx: at.dx + (o.dx - at.dx) * ease(k), dy: at.dy + (o.dy - at.dy) * ease(k) }; }
  } finally { o.at = null; }
  o.on = true; then?.(p, w, g);
  w.puff(X(g, w, o.dx), w.floor - o.dy * z, 3);
  yield* labour(p, w, g, seconds, { tool, aloft: high, each: () => w.bit(w.random() < 0.4 ? 'star' : 'spark', p.x - side * 13 * u, p.y - p.lift - 9 * u, { vx: w.between(-20, 20), vy: -22, gravity: 110, life: 0.45 }) });
  if (high) yield* float(p, w, g, side * w.between(from - 14, from + 10), 0, { pace: 1.3 });
};
