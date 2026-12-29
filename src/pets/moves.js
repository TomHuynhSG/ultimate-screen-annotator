// The movements that everything pets do is made of. Each is a generator: a `yield` waits for the
// next moment and gives the seconds that passed.

const WALK = { walk: 17, hop: 22, waddle: 13, float: 16, march: 15, dash: 20 }; // art pixels per second
const RUN = { walk: 62, hop: 62, waddle: 48, float: 58, march: 60, dash: 88 };
const JUMP = 130;
export const GRAVITY = 430;

export const wave = (t, speed, n = 2) => Math.floor(t * speed) % n;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
/** From 0 to 1 and gently at both ends. */
export const ease = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };

/** Add the small signs of life to a pose: blinking, breathing, looking at the mouse, a moving tail. */
export function alive(p, w, pose, { watch = true, tail = 1.6 } = {}) {
  const u = w.scale;
  let look = { lookX: 0, lookY: 0 };
  const seen = watch && w.cursor && Math.hypot(w.cursor.x - p.x, w.cursor.y - p.y) < 130 * u ? w.cursor : null;
  if (seen) {
    const ahead = (seen.x - p.x) * p.dir;
    look = { lookX: ahead > 12 * u ? 1 : ahead < -12 * u ? -1 : 0, lookY: seen.y < p.y - 34 * u ? -1 : seen.y > p.y - 6 * u ? 1 : 0 };
  }
  const own = p.id === 'dog' ? tail * 2.2 : tail, eyes = p.blink >= 0 ? 'open' : p.blink < -0.1 || p.blink > -0.03 ? 'half' : 'shut';
  p.pose = { eyes, tail: wave(w.time + p.x, own) * 1.6 - 0.3, bob: wave(w.time + p.x / 50, 1.3), ...look, ...pose };
}

export function* during(seconds, each) {
  for (let t = 0; t < seconds;) { each?.(t); t += yield; }
}

export function* rest(p, w, seconds, pose = { body: 'sit' }, options) {
  yield* during(seconds, () => alive(p, w, pose, options));
}

/**
 * Go to a place on the ground, or to one that moves. False if it was not reached.
 * It takes a moment to get up to speed and to stop, and skids when it turns round at a run.
 */
export function* goTo(p, w, where, { run = false, gap = 2, patience = 14, pace = 1, pose = {} } = {}) {
  const u = w.scale, { gait } = p.info;
  let phase = gait === 'hop' ? 0 : p.phase % 1, there = false, moved = false;
  for (let t = 0; t < patience;) {
    const wanted = typeof where === 'function' ? where() : where;
    if (wanted === null || !Number.isFinite(wanted)) break;
    const d = clamp(wanted, w.left, w.right) - p.x;
    if (Math.abs(d) <= gap * u) { there = true; break; }
    p.dir = Math.sign(d);
    const hurry = run ? clamp(Math.abs(d) / (170 * u), 1, 4) : 1; // wide screens are a long way
    const dt = yield;
    moved = true;
    t += dt;
    let look, going;
    if (gait === 'hop') { // moves only while off the ground
      phase += dt * (run ? 3.2 : 1.9);
      const part = phase % 1, up = part < 0.68 ? Math.sin((part / 0.68) * Math.PI) : 0;
      if (!up && p.lift) p.squash = run ? 0.3 : 0.2;
      p.lift = up * (run ? 9 : 5) * u;
      going = p.dir * (run ? RUN : WALK).hop * pace * hurry * (part < 0.68 ? 1.45 : 0.08) * u;
      look = up ? { run: part < 0.3 ? 1 : part < 0.5 ? 2 : 4 } : { step: 0 };
      look.ears = up > 0.4 && part > 0.34 ? 1 : 0;
      p.speed = 0;
    } else {
      const top = (run ? RUN : WALK)[gait] * pace * hurry * u;
      const goal = p.dir * Math.min(top, Math.max(0, Math.abs(d) - gap * u) * 7 + 9 * u);
      const change = (run ? 330 : 110) * u * dt;
      p.speed = w.time - p.moved > 0.1 ? 0 : p.speed;
      p.speed += clamp(goal - p.speed, -change, change);
      p.moved = w.time;
      going = p.speed;
      const fast = Math.abs(p.speed) / u, before = phase, sliding = p.speed * p.dir < 0;
      if (sliding) { // still going the other way
        if (fast > 25 && gait !== 'float' && w.random() < dt * 25) w.puff(p.x - p.dir * 6 * u, p.y, 1);
        look = { step: 0, bob: -1, eyes: 'wide', headY: 1 };
      } else if (gait === 'waddle') {
        phase += (dt * Math.min(fast, 80)) / 9;
        p.angle = Math.sin(phase * 2 * Math.PI) * 0.12;
        look = { walk: 1 + (Math.floor(phase * 8) % 8), bob: Math.abs(Math.sin(phase * 2 * Math.PI)) > 0.6 ? 1 : 0, paw: run && p.id === 'penguin' ? 'up' : '' };
      } else if (fast > 34) {
        phase += (dt * Math.min(fast, 100)) / 21;
        const q = phase % 1;
        look = { run: 1 + Math.floor(q * 6), bob: q > 0.15 && q < 0.65 ? 1 : 0, ears: p.id === 'dog' && q < 0.5 ? 1 : 0 };
        if (gait !== 'float' && Math.floor(phase) !== Math.floor(before)) w.puff(p.x - p.dir * 8 * u, p.y, 1);
      } else {
        phase += (dt * fast) / 10;
        look = { walk: 1 + (Math.floor(phase * 8) % 8), bob: wave(phase, 4) };
      }
    }
    alive(p, w, { tail: Math.sin(phase * 2 * Math.PI) + 0.5, mouth: run ? 'open' : 'smile', ...look, ...pose });
    p.x += going * dt;
    p.feel('energy', -dt * (run ? 0.008 : 0.002));
  }
  while (gait === 'hop' && p.lift > 0) { // finishes its hop
    const lift = p.lift - 75 * u * (yield);
    p.lift = Math.max(0, lift);
    if (!p.lift) p.squash = 0.2;
    alive(p, w, { ears: 1, ...pose });
  }
  Object.assign(p, { lift: 0, angle: 0, phase });
  if (!moved) yield; // always takes a moment, so that nobody can try forever without time going by
  return there;
}

/** Leave the ground, and wait until it is back. First it crouches, unless there is no time. */
export function* leap(p, w, { up = JUMP, along = 0, pose = {}, turn = 0, now = false } = {}) {
  const u = w.scale;
  if (!now) {
    p.squash = 0.5;
    yield* during(0.1, () => { p.pose = { body: 'stand', bob: -1, headY: 1, eyes: 'open', tail: -1, ...pose, ...(pose.body === 'hang' ? { body: 'stand' } : {}), paw: '' }; });
  }
  Object.assign(p, { mode: 'air', leaping: true, vy: -up * u, vx: along * u * p.dir, speed: 0 });
  const airtime = (2 * up) / GRAVITY;
  for (let t = 0; p.mode === 'air';) {
    p.pose = { body: 'stand', run: p.vy < -20 * u ? 1 : p.vy < 40 * u ? 2 : 4, bob: 1, eyes: 'open', mouth: 'open', tail: p.vy < 0 ? -1 : 2, ears: p.vy > 30 * u ? 0 : 1, paw: p.id === 'penguin' ? 'up' : '', ...pose };
    if (turn) p.angle = ease(t / airtime) * turn * 2 * Math.PI;
    t += yield;
  }
  p.angle = 0;
  yield* during(0.14, () => { p.pose = { body: 'stand', bob: -1, eyes: pose.eyes ?? 'open', mouth: pose.mouth ?? 'smile' }; });
}

/** Down from wherever it was lifted to, such as someone's back. */
export function* down(p, w, pose = {}) {
  if (p.lift > 0) {
    Object.assign(p, { y: p.y - p.lift, lift: 0, mode: 'air', leaping: true, vx: 0, vy: 0, angle: 0 });
    while (p.mode === 'air') { p.pose = { body: 'hang', eyes: 'wide', mouth: 'open', paw: p.id === 'penguin' ? 'up' : '', ...pose }; yield; }
  }
  yield* during(0.12, () => { p.pose = { body: 'stand', bob: -1 }; });
}

export const hearts = (w, p, n = 3) => { for (let i = 0; i < n; i++) w.above(p, 'heart', { vy: -10 - i * 5, life: 1.2 + i * 0.2 }); };
export const face = (p, x) => { if (Math.abs(x - p.x) > 1) p.dir = Math.sign(x - p.x); };

export function* stretch(p, w) {
  yield* during(1.1, (t) => { p.pose = { body: 'stand', headX: 2, headY: t < 0.8 ? 3 : 0, eyes: 'shut', mouth: t < 0.8 ? 'open' : 'smile', tail: 2, bob: 0 }; });
}

export function* sleep(p, w, seconds) {
  p.asleep = p.firm = true;
  let next = 0.5;
  for (let t = 0; t < seconds && !(t > 5 && p.needs.energy >= 0.98);) {
    const dt = yield;
    t += dt;
    p.feel('energy', dt * 0.05);
    p.pose = { body: 'lie', headY: 2, eyes: p.stroked > 20 ? 'happy' : 'shut', mouth: 'flat', bob: wave(t, 0.7), ears: 1 };
    if (t > next) { w.above(p, p.stroked > 20 ? 'heart' : 'zzz', { vy: -9, vx: 4, wave: 5, life: 2.2 }); next += 1.4; }
  }
  p.asleep = p.firm = false;
}

/** Up and down in time with the music. */
export function dancing(p, w, t) {
  const beat = t * 2 * Math.PI; // two bounces a second, swaying over every second one
  p.stretchTo = Math.sin(beat * 2) * 0.07;
  p.lift = Math.max(0, Math.sin(beat * 2)) * 3 * w.scale;
  p.angle = Math.sin(beat) * 0.13;
  p.pose = { body: 'stand', paw: wave(t, 1) ? 'up' : wave(t, 2) ? 'wave' : 'wave2', eyes: 'happy', mouth: wave(t, 2) ? 'open' : 'smile', tail: Math.sin(beat * 2) * 1.5 + 0.5, headX: Math.round(Math.sin(beat) * 2), step: 1 + wave(t, 4, 4) };
  p.dir = wave(t, 0.5) ? 1 : -1;
  if (w.random() < 0.035) w.above(p, 'note', { vy: -16, wave: 10 });
}

export function kick(w, ball, dir, along = w.between(45, 100)) {
  Object.assign(ball, { vx: dir * along * w.scale, vy: -w.between(70, 150) * w.scale, resting: false });
  w.bit('spark', ball.x, ball.y, { vy: -4, life: 0.3 });
}

/** Is another pet sitting right here? Then where there is room, or else null. */
export function crowded(p, w) {
  const u = w.scale, near = (x) => w.others(p).some((o) => o.mode === 'ground' && Math.abs(o.x - x) < 15 * u);
  if (!near(p.x)) return null;
  for (const away of [22, -22, 38, -38, 54, -54, 75, -75]) {
    const x = p.x + away * u;
    if (x >= w.left && x <= w.right && !near(x)) return x;
  }
  return null;
}

/** A place for each of them on both sides of something, as far as there is room. */
export function around(p, w, x, near) {
  const u = w.scale, gap = 26 * u, row = w.pets.filter((o) => o.mode !== 'held').sort((a, b) => a.x - b.x), n = row.length, i = row.indexOf(p);
  const room = (space) => Math.max(0, Math.floor((space - near * u) / gap) + 1);
  const left = clamp(clamp(Math.round(n / 2), n - room(w.right - x), n), 0, Math.min(n, room(x - w.left)));
  return clamp(i < left ? x - near * u - (left - 1 - i) * gap : x + near * u + (i - left) * gap, w.left, w.right);
}

/** Something that belongs to a game, and goes when nobody plays it any more. */
export function prop(w, game, what) {
  const { step, ...rest } = what;
  const thing = {
    angle: 0, ...rest, age: 0, gone: false,
    step(dt) { thing.age += dt; step?.(thing, dt); if (!w.pets.some((p) => p.duo === game)) thing.gone = true; },
  };
  w.scenery.push(thing);
  return thing;
}

/** Wait for each other at a place in between, side by side and face to face. False if that fails. */
export function* meet(p, o, w, duo, side) {
  const middle = () => Math.max(w.left + 12 * w.scale, Math.min(duo.x, w.right - 12 * w.scale));
  yield* goTo(p, w, () => middle() + side * 11 * w.scale, { run: duo.run, gap: 1.5, patience: 8 });
  p.dir = -side;
  duo.here = (duo.here ?? 0) + 1;
  for (let t = 0; duo.here < 2 && t < 8;) { alive(p, w, { body: 'sit' }, { watch: false, tail: 3 }); t += yield; }
  return duo.here >= 2;
}


/** Everyone has a style of its own, but they keep the same beat. */
export function groove(p, w) {
  const u = w.scale, beat = w.time * 2, s = Math.sin(beat * Math.PI), hop = Math.abs(s);
  switch (p.id) {
    case 'cat': p.angle = s * 0.1; p.pose = { body: 'sit', eyes: 'half', headX: Math.round(s * 3), tail: s * 2, paw: wave(beat, 0.5) ? 'wave2' : '' }; break; // too cool to stand up
    case 'dog': p.dir = wave(beat, 1) ? 1 : -1; p.lift = hop * 4 * u; p.pose = { body: 'stand', eyes: 'happy', mouth: 'tongue', walk: 1 + wave(beat, 8, 8), tail: Math.sin(beat * 12) * 2 }; break;
    case 'bunny': p.lift = hop * 13 * u; p.stretchTo = hop * 0.12; p.pose = { body: 'stand', eyes: 'happy', mouth: 'open', paw: 'up', ears: hop > 0.6 ? 0 : 1, run: hop > 0.4 ? 2 : 0 }; break;
    case 'penguin': p.angle = s * 0.28; p.pose = { body: 'stand', eyes: 'happy', paw: s > 0 ? 'up' : '', walk: 1 + wave(beat, 4, 8) }; break;
    case 'dragon': p.angle = 0; p.pose = { body: 'stand', eyes: 'shut', mouth: 'open', headY: wave(beat, 2) ? 4 : -3, headX: wave(beat, 2) ? 2 : 0, wings: 1 + wave(beat, 2), tail: s }; break; // headbanging
    case 'fox': { const k = (beat / 8) % 1; p.angle = k > 0.75 ? ease((k - 0.75) * 4) * 2 * Math.PI : s * 0.12; p.lift = k > 0.75 ? Math.sin((k - 0.75) * 4 * Math.PI) * 16 * u : 0; p.pose = { body: k > 0.75 ? 'hang' : 'stand', eyes: 'happy', mouth: 'smile', paw: 'up', tail: s * 2, walk: k > 0.75 ? 0 : 1 + wave(beat, 4, 8) }; break; }
    case 'axolotl': p.stretchTo = s * 0.1; p.angle = Math.sin(beat * Math.PI / 2) * 0.16; p.pose = { body: 'stand', eyes: 'happy', mouth: 'open', paw: wave(beat, 1, 3) ? 'wave' : 'up', headX: Math.round(s * 2), tail: s * 2 }; break;
    case 'slime': p.stretchTo = s * 0.24; p.angle = Math.sin(beat * Math.PI / 2) * 0.12; p.pose = { body: 'stand', eyes: 'happy', mouth: 'open', headX: Math.round(s * 3), tail: s * 2, paw: wave(beat, 0.5) ? 'up' : '' }; break; // all of it dances
    case 'ghost': p.dir = Math.sin(beat * Math.PI / 4) > 0 ? 1 : -1; p.lift = (6 + Math.sin(beat * Math.PI / 2) * 5) * u; p.angle = Math.sin(beat * Math.PI / 2) * 0.2; p.pose = { body: 'stand', eyes: 'happy', mouth: 'wow', paw: s > 0 ? 'up' : 'wave2', tail: s * 2 }; break;
    case 'robot': { const q = Math.floor(beat * 2) % 8; p.angle = 0; p.dir = q < 4 ? 1 : -1; p.pose = { body: 'stand', eyes: q % 4 === 3 ? 'happy' : 'open', mouth: 'flat', paw: ['', 'wave', 'up', 'wave2'][q % 4], headX: [0, 2, 0, -2][q % 4], tail: q % 2 * 2, bob: q % 2 }; break; } // the robot, of course
    case 'ninja': { const k = (beat / 4) % 1; p.angle = k < 0.5 ? Math.PI + Math.sin(beat * Math.PI) * 0.2 : 0; p.dir = Math.floor(beat * (k < 0.5 ? 3 : 1)) % 2 ? 1 : -1; p.lift = k < 0.5 ? 2 * u : hop * 5 * u; p.pose = { body: k < 0.5 ? 'hang' : 'stand', step: wave(beat, 3), eyes: 'half', mouth: 'smile', paw: k < 0.5 ? '' : 'up', tail: s * 2 }; break; } // breakdance
    case 'kangaroo': p.lift = hop * 15 * u; p.pose = { body: 'stand', eyes: 'happy', mouth: 'open', run: hop > 0.4 ? 2 : 0, paw: s > 0 ? 'wave' : 'wave2', ears: hop > 0.7 ? 1 : 0, tail: s * 2 }; break;
    case 'koala': p.angle = Math.sin(beat * Math.PI / 2) * 0.2; p.pose = { body: 'stand', eyes: wave(beat, 0.25) ? 'shut' : 'half', mouth: 'smile', paw: wave(beat, 0.5) ? 'up' : '', headX: Math.round(Math.sin(beat * Math.PI / 2) * 2) }; break; // at half speed
    case 'spider': p.dir = wave(beat, 0.25) ? 1 : -1; p.stretchTo = s * 0.08; p.pose = { body: 'stand', eyes: 'happy', mouth: 'open', step: 1 + wave(beat, 4, 4), paw: s > 0 ? 'up' : 'wave2', bob: hop > 0.5 ? 1 : 0, tail: s * 2 }; break; // tap dance, times eight
    case 'book': p.angle = s * 0.07; p.pose = { body: 'stand', eyes: hop > 0.5 ? 'happy' : 'shut', mouth: 'smile', step: 1 + wave(beat, 4, 4), paw: s > 0 ? 'hat' : 'wave2', bob: hop > 0.5 ? 1 : 0, tail: s * 2 }; break; // top hat and tap shoes
    default: p.stretchTo = -hop * 0.16 + 0.06; p.lift = 0; p.pose = { body: 'stand', eyes: 'happy', mouth: 'smile', bob: hop > 0.5 ? 0 : 1, headY: wave(beat, 1) ? -1 : 1, step: 1 + wave(beat, 2, 4) };
  }
}

export const settle = (p) => Object.assign(p, { lift: 0, angle: 0, stretchTo: 0 });

/** How far up there is room for a pet, in art pixels. */
export const headroom = (w, most = Infinity) => clamp(w.area.height / w.scale - 48, 0, most);

/** Throw something at someone, in an arc. `hit` is called when it gets there. */
export function toss(w, name, from, to, hit, { seconds = 0.55, high = 30 } = {}) {
  const u = w.scale, x = from.x + from.dir * 8 * u, y = from.y - from.lift - 18 * u;
  const thing = {
    name, front: true, x, y, angle: 0, age: 0, gone: false,
    step(dt) {
      thing.age += dt;
      const k = Math.min(1, thing.age / seconds);
      thing.x = x + (to.x - x) * k;
      thing.y = y + (to.y - to.lift - 15 * u - y) * k - Math.sin(k * Math.PI) * high * u;
      thing.angle += dt * 9;
      if (k < 1) return;
      thing.gone = true;
      if (w.pets.includes(to)) hit(to, thing);
    },
  };
  w.scenery.push(thing);
}
