// Toys that the user brings: what each one does by itself (TOYS), and what pets make of it (playing).
// A click on a toy uses it: lights the rocket, pops the balloon, opens the present.
import { firework } from './friends.js';
import { OUTDOOR_TOYS, outdoorEffects, outdoors } from './outdoors.js';
import { alive, around, clamp, dancing, down, during, ease, face, goTo, hearts, leap, rest, stretch, wave } from './moves.js';

const still = { watch: false, tail: 4 };
const JOY = { body: 'sit', eyes: 'happy', mouth: 'open' };

/** A bubble that drifts off until it bursts, or somebody bursts it. The mouse does too. */
function bubble(w, x, y) {
  const u = w.scale, drift = w.between(-26, 26), rise = w.between(3, 12), life = w.between(4, 8);
  const b = {
    name: w.pick(['soap1', 'soap1', 'soap2']), bubble: true, front: true, x, y, age: 0, gone: false,
    step(dt) {
      b.age += dt;
      b.x = clamp(b.x + (drift + Math.sin(b.age * 2 + drift) * 9) * u * dt, w.left, w.right);
      b.y -= rise * u * dt * (b.age < 0.6 ? 3 : 1);
      const c = w.passive ? null : w.cursor;
      if (b.age > life || b.y < w.area.y || (c && b.age > 0.3 && Math.hypot(c.x - b.x, c.y - b.y) < 7 * u)) b.pop();
    },
    pop() {
      if (b.gone) return;
      b.gone = true;
      for (let i = 0; i < 3; i++) w.bit('drop', b.x, b.y, { vx: w.between(-22, 22), vy: w.between(-24, 4), gravity: 120, life: 0.4 });
    },
  };
  w.scenery.push(b);
}

/** Something loud: everyone jumps, and those who cannot be startled look up at least. */
function bang(w, x, y, name) {
  for (let i = 0; i < 9; i++) w.bit(name, x, y, { vx: w.between(-60, 60), vy: w.between(-60, 20), gravity: 90, life: 0.8 });
  for (const p of w.pets) if (p.free && !p.duo?.members) p.start('shock', shock(p, w, x), { firm: true, doing: 'getting over the shock' });
}

function* shock(p, w, x) {
  face(p, x);
  w.above(p, 'alert', { vy: -6, wave: 0, life: 0.7 });
  yield* leap(p, w, { up: w.between(80, 140), now: true, pose: { eyes: 'wide', mouth: 'wow', paw: 'up', ears: 1 } });
  if (p.id === 'cat' || p.id === 'lamb') { yield* goTo(p, w, p.x + (Math.sign(p.x - x) || 1) * 45 * w.scale, { run: true, patience: 2, pose: { eyes: 'wide', ears: 1 } }); face(p, x); }
  yield* rest(p, w, 0.6, { body: 'sit', eyes: 'wide', mouth: 'flat' }, still);
  yield* rest(p, w, 0.8, { ...JOY, paw: 'lick' }, still); // only a joke
}

/**
 * What toys do.
 *   lasts: seconds until it goes by itself     step(i, w, dt): what it does by itself, after falling to the ground
 *   use(i, w): the user clicks it, or a pet does something to it
 */
export const TOYS = {
  ...OUTDOOR_TOYS,

  firework: {
    lasts: 30,
    step(i, w, dt) {
      const u = w.scale;
      if (i.burst) { if (w.time - i.burst > 2.4) i.gone = true; return; }
      if (i.flying) {
        i.vy -= 520 * u * dt;
        i.x = clamp(i.x + (i.vx + Math.sin(w.time * 25) * 6 * u) * dt, w.left, w.right);
        i.y += i.vy * dt;
        w.bit('spark', i.x, i.y + 9 * u, { vy: 26, vx: w.between(-8, 8), life: 0.35 });
        if (i.y > i.goal && i.y > w.area.y + 12 * u) return;
        Object.assign(i, { burst: w.time, hidden: true });
        w.bursts += 1;
        firework(w, i.x, i.y);
        if (w.random() < 0.6) firework(w, i.x, i.y);
        return;
      }
      if (!i.resting) return;
      i.lit ??= w.time;
      i.angle = Math.sin(w.time * 40) * 0.05;
      if (w.random() < dt * 30) w.bit('spark', i.x + 2 * u, i.y + 9 * u, { vx: w.between(-20, 20), vy: -w.between(5, 20), gravity: 90, life: 0.3 });
      if (w.time - i.lit > 1.7) this.use(i, w);
    },
    use(i, w) {
      if (i.flying || i.burst) return;
      Object.assign(i, { flying: true, resting: false, angle: 0, vy: -40 * w.scale, vx: w.between(-14, 14) * w.scale, goal: w.floor - Math.min(w.area.height - 22 * w.scale, w.between(95, 160) * w.scale) });
      w.puff(i.x, i.y + 8 * w.scale, 7);
    },
  },

  balloon: {
    lasts: 45,
    floats: true,
    step(i, w, dt) {
      const u = w.scale, c = w.cursor;
      i.vy += (15 * u - i.vy) * (1 - Math.exp(-dt * 1.5)); // sinks slowly
      i.vx *= Math.exp(-dt * 0.9);
      if (c && !w.passive && w.lastCursor && Math.hypot(c.x - i.x, c.y - i.y) < 11 * u) { // the mouse bats it
        const dx = c.x - w.lastCursor.x, dy = c.y - w.lastCursor.y;
        if (Math.hypot(dx, dy) > 2 * u) { i.vx = clamp(i.vx + dx * 5, -110 * u, 110 * u); i.vy = clamp(i.vy + dy * 5, -110 * u, 60 * u); }
      }
      i.x += i.vx * dt; i.y += i.vy * dt;
      i.angle = clamp(i.vx / u / 130, -0.5, 0.5);
      const r = 10 * u;
      if (i.x < w.area.x + r || i.x > w.area.x + w.area.width - r) { i.x = clamp(i.x, w.area.x + r, w.area.x + w.area.width - r); i.vx *= -0.8; }
      if (i.y < w.area.y + r) { i.y = w.area.y + r; i.vy = Math.abs(i.vy) * 0.5; }
      if (i.y > w.floor - r) { i.y = w.floor - r; i.vy = -26 * u; }
    },
    use(i, w) { i.gone = true; bang(w, i.x, i.y, 'puff1'); },
  },

  wand: {
    lasts: 11,
    step(i, w, dt) {
      if (!i.resting) return;
      i.angle = Math.sin(w.time * 3) * 0.25;
      if (w.time - i.born < 8 && w.random() < dt * 5) bubble(w, i.x + w.between(-3, 3) * w.scale, i.y - 9 * w.scale);
    },
    use(i, w) { for (let k = 0; k < 8; k++) bubble(w, i.x + w.between(-8, 8) * w.scale, i.y - w.between(6, 18) * w.scale); w.puff(i.x, i.y, 2); },
  },

  radio: {
    lasts: 18,
    step(i, w, dt) {
      if (!i.resting) return;
      i.angle = Math.sin(w.time * 4 * Math.PI) * 0.06;
      if (w.random() < dt * 3.2) w.bit('note', i.x + w.between(-8, 8) * w.scale, i.y - 9 * w.scale, { vx: w.between(-14, 14), vy: -w.between(14, 26), wave: 10, life: 1.7 });
    },
    use(i, w) { i.gone = true; w.puff(i.x, i.y, 4); }, // off
  },

  gift: {
    lasts: 40,
    step(i, w, dt) {
      if (!i.resting) return;
      i.shake = Math.max(0, (i.shake ?? 0) - dt);
      i.angle = i.shake ? Math.sin(w.time * 38) * 0.12 : 0;
    },
    use(i, w) {
      const u = w.scale;
      i.gone = true;
      w.opened = w.time;
      for (let k = 0; k < 16; k++) w.bit(`puff${1 + (k % 6)}`, i.x, i.y - 4 * u, { vx: w.between(-60, 60), vy: -w.between(50, 130), gravity: 120, wave: 8, life: w.between(1.1, 2) });
      const inside = w.pick(['hats', 'hats', 'treats', 'balloon', 'firework', 'butterfly']);
      if (inside === 'hats') for (const p of w.pets) p.wears = { name: w.pick(['partyhat', 'partyhat', 'crown', 'wreath']), until: w.time + 70 };
      else if (inside === 'treats') w.pets.slice(0, 6).forEach((p) => Object.assign(w.item(p.info.favourite, i.x, i.y - 6 * u), { vx: clamp((p.x - i.x) * 1.1, -120 * u, 120 * u), vy: -w.between(110, 170) * u, for: p.id }));
      else for (let k = 0; k < (['firework', 'butterfly'].includes(inside) ? 3 : 1); k++) Object.assign(w.item(inside, i.x, i.y - 8 * u), { vx: w.between(-50, 50) * u, vy: -w.between(60, 120) * u });
      for (const p of w.pets) if (p.free && !p.duo?.members) p.start('surprise', surprise(p, w), { firm: true, doing: 'unwrapping a present' });
    },
  },
};

function* surprise(p, w) {
  yield* leap(p, w, { up: w.between(90, 140), now: true, pose: { eyes: 'wide', mouth: 'open', paw: 'up' } });
  if (p.wears) yield* rest(p, w, 1, { body: 'sit', lookY: -1, eyes: 'wide', mouth: 'wow' }, still); // what is that on my head?
  yield* leap(p, w, { up: 80, pose: { eyes: 'happy', paw: 'up' } });
  p.feel('fun', 0.3);
}

/** How each of them takes a firework. */
function* amazed(p, w) {
  const u = w.scale;
  hearts(w, p, p.id === 'fox' || p.id === 'axolotl' ? 1 : 0);
  switch (p.id) {
    case 'cat': // under cover, until it turns out to be pretty
      yield* leap(p, w, { up: 95, now: true, pose: { eyes: 'wide', ears: 1, mouth: 'wow' } });
      yield* during(1.2, (t) => { p.stretchTo = -0.12; p.pose = { body: 'lie', eyes: t < 0.7 ? 'shut' : 'wide', ears: 1, lookY: -1, bob: wave(t, 14) }; });
      p.stretchTo = 0;
      break;
    case 'dog': // barks at it
      for (let i = 0; i < 3; i++) { w.above(p, 'alert', { wave: 0, vy: -9, life: 0.5 }); yield* leap(p, w, { up: 55, now: true, pose: { eyes: 'wide', mouth: 'open', lookY: -1 } }); }
      break;
    case 'bunny': // thumps along
      yield* leap(p, w, { up: 150, turn: 1, now: true, pose: { body: 'hang', eyes: 'happy' } });
      break;
    case 'penguin': // applause
      yield* during(1.6, (t) => { p.angle = Math.sin(t * 9) * 0.1; p.pose = { body: 'stand', paw: wave(t, 7) ? 'up' : 'wave2', eyes: 'happy', mouth: 'open', lookY: -1 }; });
      p.angle = 0;
      break;
    case 'dragon': // can do that as well!
      yield* during(1.1, (t) => {
        p.pose = { body: 'stand', headY: -3, eyes: 'happy', mouth: 'open', wings: 1 + wave(t, 7) };
        if (w.random() < 0.3) w.bit('flame', p.x + p.dir * 9 * u, p.y - 27 * u, { vx: w.between(-14, 14), vy: -w.between(50, 95), life: 0.7 });
      });
      if (w.random() < 0.4) firework(w, p.x, p.y - 62 * u);
      break;
    case 'fox': // keeps the sparks
      yield* during(1.6, (t) => { p.pose = { body: 'sit', lookY: -1, eyes: 'love', paw: 'up', tail: Math.sin(t * 6) }; if (w.random() < 0.15) w.above(p, 'star', { vy: -5, wave: 8 }); });
      break;
    case 'axolotl':
      yield* during(1.6, (t) => { p.pose = { body: 'sit', lookY: -1, eyes: 'love', mouth: 'wow', headX: Math.round(Math.sin(t * 5) * 2) }; });
      break;
    case 'slime': // the same colours, inside
      yield* during(1.6, (t) => { p.stretchTo = Math.sin(t * 14) * 0.13; p.pose = { body: 'sit', lookY: -1, eyes: 'love', mouth: 'wow' }; if (w.random() < 0.2) w.bit(`puff${1 + Math.floor(w.random() * 6)}`, p.x + w.between(-7, 7) * u, p.y - w.between(4, 14) * u, { vy: -8, life: 0.5 }); });
      p.stretchTo = 0;
      break;
    case 'ghost': // so frightened that it is gone
      p.fade = 0;
      yield* during(0.8, () => { p.pose = { body: 'stand', eyes: 'wide', mouth: 'wow' }; });
      p.fade = 1;
      yield* during(1, (t) => { p.pose = { body: 'stand', paw: 'lick', lookY: -1, eyes: t < 0.5 ? 'wide' : 'love', mouth: 'wow' }; });
      break;
    case 'robot': // keeps the score
      w.above(p, 'star', { wave: 0 });
      yield* during(1.6, (t) => { p.pose = { body: 'stand', paw: 'up', lookY: -1, eyes: 'love', mouth: 'open', tail: wave(t, 6) * 2 }; });
      break;
    case 'ninja': // answers with a throwing star
      yield* leap(p, w, { up: 130, turn: 1, now: true, pose: { body: 'hang', eyes: 'open' } });
      for (let i = 0; i < 3; i++) w.bit('star', p.x, p.y - 20 * u, { vx: w.between(-40, 40), vy: -w.between(90, 140), life: 0.8 });
      break;
    default: // the lamb: into the wool, then one eye, then the other
      yield* during(0.9, (t) => { p.stretchTo = -0.14; p.pose = { body: 'lie', eyes: 'shut', headY: 3, headX: -2, bob: wave(t, 14) }; });
      p.stretchTo = 0;
      yield* rest(p, w, 0.8, { body: 'lie', eyes: 'half', headY: -1, lookY: -1 }, still);
  }
  p.feel('fun', 0.12);
}

/** Everyone has a style of its own, but they keep the same beat. */
function groove(p, w) {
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
    default: p.stretchTo = -hop * 0.16 + 0.06; p.lift = 0; p.pose = { body: 'stand', eyes: 'happy', mouth: 'smile', bob: hop > 0.5 ? 0 : 1, headY: wave(beat, 1) ? -1 : 1, step: 1 + wave(beat, 2, 4) };
  }
}

const settle = (p) => Object.assign(p, { lift: 0, angle: 0, stretchTo: 0 });

/** What a pet does with each toy. They go on until the toy is gone. */
export const playing = {
  ...outdoors,

  firework: {
    doing: 'watching the fireworks',
    * run(p, w) {
      let seen = w.bursts, close = w.items.find((i) => i.type === 'firework' && !i.flying && !i.burst);
      if (close) { // not so near, and with a good view for everyone: half of them on each side, in a row
        const x = around(p, w, close.x, 38);
        if (Math.abs(close.x - p.x) < 45 * w.scale) w.above(p, 'alert', { vy: -6, wave: 0 });
        if (Math.abs(x - p.x) < 170 * w.scale) yield* goTo(p, w, x, { run: true, patience: 2, pose: { eyes: 'wide' } });
      }
      while (w.items.some((i) => i.type === 'firework' && i !== w.carry?.item)) {
        if (w.bursts !== seen) { seen = w.bursts; yield* rest(p, w, w.random() * 0.2, { body: 'sit', lookY: -1, eyes: 'wide' }, still); yield* amazed(p, w); continue; }
        const it = w.items.findLast((i) => i.type === 'firework');
        face(p, it.x);
        alive(p, w, it.flying || it.burst ? { body: 'sit', lookY: -1, headY: -1, eyes: 'wide', mouth: 'wow' } : { body: 'lie', eyes: w.time % 1 < 0.5 ? 'wide' : 'shut', ears: 1 }, still);
        yield;
      }
    },
  },
  balloon: {
    doing: 'keeping a balloon up',
    * run(p, w, item) {
      const u = w.scale, there = () => w.items.includes(item) && w.carry?.item !== item;
      while (there()) {
        const mine = !w.others(p).some((o) => o.task === 'toy-balloon' && Math.abs(o.x - item.x) < Math.abs(p.x - item.x)); // the nearest goes for it
        if (!mine) {
          if (Math.abs(p.x - item.x) > 85 * u) yield* goTo(p, w, () => (there() ? item.x : null), { run: true, gap: 60, patience: 1.5 });
          face(p, item.x);
          yield* rest(p, w, 0.4, { body: 'sit', lookY: -1, eyes: 'happy', mouth: 'open', paw: wave(w.time, 1.5) ? 'up' : '' }, still);
          continue;
        }
        const below = p.y - item.y;
        yield* goTo(p, w, () => (there() ? item.x : null), { run: Math.abs(item.x - p.x) > 25 * u, gap: 5, patience: 0.5, pose: { lookY: -1, eyes: 'wide' } });
        if (!there() || Math.abs(item.x - p.x) > 12 * u) continue;
        if (below > 62 * u) { yield* rest(p, w, 0.15, { body: 'stand', lookY: -1, headY: -1, paw: 'up', eyes: 'wide' }, still); continue; }
        yield* during(0.06, () => { p.pose = { body: 'stand', bob: -1, lookY: -1 }; });
        const jump = leap(p, w, { up: clamp((below - 30 * u) / u * 3 + 45, 45, 135), now: true, pose: { paw: 'up', eyes: 'wide', lookY: -1 } });
        let hit = false;
        for (let next = jump.next(); !next.done; next = jump.next(yield)) {
          if (hit || !there() || Math.hypot(item.x - p.x, item.y - (p.y - 30 * u)) > 16 * u) continue;
          hit = true;
          if (['cat', 'dragon'].includes(p.id) && w.time - item.born > 8 && w.random() < 0.16) { TOYS.balloon.use(item, w); return; } // claws!
          Object.assign(item, { vy: -w.between(62, 92) * u, vx: (Math.sign(item.x - p.x) || p.dir) * w.between(10, 55) * u });
          w.bit('spark', item.x, item.y + 9 * u, { life: 0.3 });
          p.feel('fun', 0.04);
        }
      }
    },
  },
  wand: {
    doing: 'popping bubbles',
    * run(p, w) {
      const u = w.scale;
      for (let idle = 0; idle < 2.5;) {
        const all = w.scenery.filter((s) => s.bubble && !s.gone && p.y - s.y < 85 * u), free = all.filter((s) => !s.wanted || s.wanted === p || s.wanted.task !== 'toy-wand');
        const next = free.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[Math.floor(w.random() * Math.min(2, free.length))];
        if (!next) { const t = 0.3; yield* rest(p, w, t, { body: 'sit', lookY: -1, eyes: 'wide', mouth: 'open' }, still); idle += w.items.some((i) => i.type === 'wand') ? 0 : t; continue; }
        idle = 0;
        next.wanted = p; // the others leave this one
        yield* goTo(p, w, () => (next.gone ? null : next.x), { run: true, gap: 6, patience: 1.5, pose: { lookY: -1, eyes: 'wide' } });
        if (next.gone) continue;
        const jump = leap(p, w, { up: clamp(((p.y - next.y) / u - 24) * 3 + 50, 50, 160), pose: { paw: 'up', eyes: 'wide' } });
        for (let step = jump.next(); !step.done; step = jump.next(yield)) for (const b of all) if (!b.gone && Math.hypot(b.x - p.x, b.y - (p.y - 25 * u)) < 14 * u) { b.pop(); p.feel('fun', 0.03); }
        if (p.id === 'axolotl' && w.random() < 0.5) { yield* during(0.6, () => { p.pose = { body: 'sit', mouth: 'wow', eyes: 'shut' }; }); for (let i = 0; i < 3; i++) bubble(w, p.x + p.dir * 13 * u, p.y - 18 * u); } // more!
        else if (w.random() < 0.25) yield* rest(p, w, 0.6, JOY, still);
      }
    },
  },
  radio: {
    doing: 'dancing to the radio',
    * run(p, w, item) {
      const u = w.scale, on = () => w.items.includes(item) && w.carry?.item !== item;
      const place = () => around(p, w, item.x, 27);
      yield* goTo(p, w, () => (on() ? place() : null), { run: true, gap: 3, patience: 6 });
      face(p, item.x);
      yield* rest(p, w, 0.5, { body: 'sit', headX: 2, eyes: 'wide' }, still); // what is this?
      const base = p.dir;
      while (on()) {
        const all = Math.floor(w.time / 4) % 3 === 2; // now and then they all do the same
        p.dir = base; settle(p);
        if (all) dancing(p, w, w.time); else groove(p, w);
        p.feel('fun', 0.0004);
        yield;
      }
      settle(p);
      yield* leap(p, w, { up: 70, pose: { eyes: 'happy', paw: 'up' } });
    },
  },
  gift: {
    doing: 'curious about the present',
    * run(p, w, item) {
      const u = w.scale, there = () => w.items.includes(item) && w.carry?.item !== item, side = Math.sign(p.x - item.x) || 1;
      const rank = w.others(p).filter((o) => Math.sign(o.x - item.x) === side && Math.abs(o.x - item.x) < Math.abs(p.x - item.x)).length;
      yield* goTo(p, w, () => (there() ? item.x + side * (19 + rank * 19) * u : null), { run: true, gap: 3, patience: 7 });
      while (there()) {
        face(p, item.x);
        const what = w.random();
        if (what < 0.35 && !rank) { // shakes it
          item.shake = 0.9;
          yield* during(0.9, (t) => { p.pose = { body: 'stand', paw: wave(t, 9) ? 'wave' : 'wave2', eyes: 'wide', headX: 2 }; });
          item.tries = (item.tries ?? 0) + 1;
          if (there() && item.tries > 2) { TOYS.gift.use(item, w); return; }
        } else if (what < 0.55) { p.think(w.pick([p.info.favourite, 'ask', 'ball', 'crown']), 1.4); yield* rest(p, w, 1.3, { body: 'sit', eyes: 'wide', headY: 1 }, still); }
        else if (what < 0.75) yield* leap(p, w, { up: 60, pose: { eyes: 'happy' } });
        else yield* during(1, (t) => { p.pose = { body: 'stand', headX: 1 + Math.round(ease(t) * 3), headY: 3, eyes: wave(t, 3) ? 'open' : 'wide', bob: wave(t, 6) }; }); // sniffs
      }
    },
  },
};

/** What some treats do to whoever eats them. */
export const effects = {
  ...outdoorEffects,
  * chili(p, w) {
    const u = w.scale, hot = () => { if (w.random() < 0.4) w.bit('flame', p.x + p.dir * 15 * u, p.y - p.lift - 15 * u, { vx: p.dir * w.between(45, 100), vy: w.between(-22, 12), gravity: -40, life: 0.6 }); };
    yield* during(0.9, (t) => { p.stretchTo = 0.14 * ease(t); p.pose = { body: 'sit', eyes: 'wide', mouth: 'flat', bob: wave(t, 16) }; if (w.random() < 0.12) w.above(p, 'steam', { vy: -22 }); });
    p.stretchTo = 0;
    w.above(p, 'alert', { wave: 0 });
    if (p.id === 'dragon' || p.id === 'robot') { // just what it needed
      yield* during(2.6, (t) => { p.pose = { body: 'stand', eyes: 'happy', mouth: 'open', headY: wave(t, 5) - 1, wings: 1 + wave(t, 7) }; for (let i = 0; i < 2; i++) hot(); });
      yield* leap(p, w, { up: 150, turn: 1, pose: { body: 'hang', eyes: 'love' } });
      return;
    }
    for (let i = 0; i < 5; i++) { // hot hot hot!
      const run = goTo(p, w, i % 2 ? w.left + 25 * u : w.right - 25 * u, { run: true, gap: 6, patience: 1.3, pose: { eyes: 'wide', mouth: 'open' } });
      for (let step = run.next(); !step.done; step = run.next(yield)) hot();
      if (i === 2) yield* leap(p, w, { up: 150, now: true, pose: { eyes: 'wide', mouth: 'wow', paw: 'up' } });
    }
    for (let i = 0; i < 4; i++) w.above(p, 'steam', { vy: -20, vx: w.between(-12, 12) });
    yield* rest(p, w, 1.8, { body: 'lie', eyes: 'half', mouth: 'tongue' }, still);
    p.feel('fun', 0.2);
  },
  /** Blows a bubble. A big one. Too big. */
  * gum(p, w) {
    const u = w.scale, from = p.x;
    const blow = (size) => { p.holds = { name: `gum${size}`, x: 18 + size * 1.5, y: -17 - size }; };
    for (const size of [1, 2, 3]) { p.squash = -0.3; blow(size); yield* during(0.7, () => { p.pose = { body: 'sit', eyes: size < 3 ? 'shut' : 'wide', mouth: 'wow', headY: -1 }; }); }
    const high = clamp(w.area.height - 50 * u, 0, w.between(60, 100) * u);
    w.above(p, 'alert', { wave: 0 });
    yield* during(5, (t) => { // and off we go
      blow(3);
      p.lift = high * ease(t / 3.5) + Math.sin(t * 2.2) * 3 * u * ease(t);
      p.x = clamp(from + Math.sin(t * 0.9) * 28 * u * ease(t / 2), w.left, w.right);
      p.angle = -p.dir * 0.25 * ease(t) + Math.sin(t * 2) * 0.12;
      p.pose = { body: 'hang', step: wave(t, 4), eyes: t < 1.5 ? 'wide' : 'happy', mouth: 'wow', tail: wave(t, 2) };
    });
    p.holds = null;
    for (let i = 0; i < 9; i++) w.bit('puff6', p.x + p.dir * 20 * u, p.y - p.lift - 20 * u, { vx: w.between(-45, 45), vy: w.between(-45, 15), gravity: 110, life: 0.8 });
    yield* down(p, w);
    p.squash = 1;
    w.puff(p.x, p.y, 5);
    yield* during(1.3, (t) => { p.pose = { body: 'sit', eyes: 'dizzy', mouth: 'tongue', headX: Math.round(Math.sin(t * 7) * 2) }; });
    yield* stretch(p, w);
    p.feel('fun', 0.3);
  },
};
