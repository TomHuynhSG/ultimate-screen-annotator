// What pets do to and for each other, two at a time. Every kind has its own idea of fun (ACTS), and
// every kind answers in its own way (answer), so no two friendships look the same.
import { localAnswers } from './locals.js';
import { alive, crowded, down, dancing, during, ease, face, goTo, hearts, leap, meet, prop, rest, sleep, stretch, wave } from './moves.js';

const HAPPY = { body: 'sit', eyes: 'happy', mouth: 'open' };
const still = { watch: false, tail: 4 };

/** How a pet takes a surprise from a friend. */
export function* answer(p, w, o) {
  const u = w.scale;
  face(p, o.x);
  switch (p.id) {
    case 'cat': // nothing happened. Nobody saw that.
      w.above(p, 'huff', { vy: -8 });
      yield* rest(p, w, 0.7, { body: 'stand', eyes: 'wide', ears: 1, headY: -1 }, { watch: false, tail: 9 });
      p.dir *= -1;
      yield* during(1.8, (t) => { p.pose = { body: 'sit', paw: 'lick', eyes: 'shut', mouth: 'tongue', headY: wave(t, 4), tail: wave(t, 2) }; });
      break;
    case 'dog': // best thing ever! Again!
      for (let i = 0; i < 3; i++) { w.above(p, i ? 'note' : 'heart'); p.dir *= -1; yield* leap(p, w, { up: 60, pose: { eyes: 'happy', mouth: 'tongue' } }); }
      yield* rest(p, w, 0.8, { body: 'stand', headY: 4, headX: 2, eyes: 'happy', mouth: 'tongue' }, { watch: false, tail: 7 }); // play bow
      break;
    case 'bunny': // a jump with a twist
      yield* leap(p, w, { up: 150, turn: 1, pose: { body: 'hang', eyes: 'happy' } });
      yield* during(0.8, (t) => { p.pose = { ...HAPPY, step: wave(t, 9) }; if (wave(t, 9) !== wave(t - 0.02, 9)) w.puff(p.x - p.dir * 6 * u, p.y, 1); }); // thump, thump
      break;
    case 'penguin': // flaps, and falls over
      yield* during(0.8, (t) => { p.angle = Math.sin(t * 16) * 0.16; p.pose = { body: 'stand', paw: 'up', eyes: 'wide', mouth: 'open', step: 1 + wave(t, 12, 4) }; });
      p.angle = 0; p.squash = 1;
      w.puff(p.x, p.y, 4);
      yield* rest(p, w, 1.1, { body: 'lie', eyes: 'dizzy', mouth: 'open' }, still);
      yield* rest(p, w, 0.6, HAPPY, still);
      break;
    case 'dragon': // laughs until there is fire
      yield* during(0.9, (t) => { p.pose = { ...HAPPY, headY: wave(t, 9), wings: 1 + wave(t, 9) }; });
      for (let i = 0; i < 5; i++) w.bit('flame', p.x + p.dir * 15 * u, p.y - 16 * u, { vx: p.dir * w.between(20, 60), vy: w.between(-25, 5), gravity: -40, life: 0.6 });
      p.squash = 1;
      yield* rest(p, w, 1, { body: 'sit', eyes: 'wide', mouth: 'wow' }, still); // oops
      break;
    case 'fox': // knew it all along
      for (let i = 0; i < 5; i++) w.above(p, 'spark', { vx: w.between(-22, 22), vy: -w.between(6, 20) });
      yield* rest(p, w, 0.7, { body: 'sit', eyes: 'half', mouth: 'smile', headY: -1 }, { watch: false, tail: 2 });
      yield* leap(p, w, { up: 95, turn: p.dir, pose: { body: 'hang', eyes: 'happy' } });
      break;
    case 'axolotl': // blushes, in bubbles
      hearts(w, p, 2);
      yield* during(1.7, (t) => {
        p.pose = { body: 'sit', eyes: 'love', mouth: 'open', headX: Math.round(Math.sin(t * 6) * 2), tail: Math.sin(t * 9), paw: 'lick' };
        if (w.random() < 0.1) w.bit(w.pick(['soap1', 'soap2']), p.x + w.between(-10, 10) * u, p.y - 20 * u, { vy: -12, wave: 7, life: 1.8 });
      });
      break;
    case 'slime': // falls apart into a puddle, and pulls itself together
      yield* during(1.5, (t) => { p.stretchTo = -0.32 * Math.sin(Math.min(1, t / 1.5) * Math.PI); p.pose = { body: 'lie', eyes: t < 0.7 ? 'wide' : 'happy', mouth: 'wow' }; });
      p.stretchTo = 0; p.squash = -0.8;
      yield* during(1, (t) => { p.angle = Math.sin(t * 16) * 0.14 * (1 - t); p.pose = { body: 'stand', eyes: 'happy', mouth: 'open', tail: Math.sin(t * 16) * 2 }; });
      p.angle = 0;
      break;
    case 'ghost': // goes pale, and through the floor
      yield* during(0.9, (t) => { p.fade = 0.3; p.pose = { body: 'stand', eyes: 'wide', mouth: 'wow', paw: 'up', bob: wave(t, 14) }; });
      p.fade = 0;
      yield* during(0.6, () => { p.pose = { body: 'lie' }; });
      p.fade = 1;
      yield* during(1.2, (t) => { p.angle = ease(t / 1.1) * 2 * Math.PI * p.dir; p.pose = { body: 'hang', eyes: 'happy', mouth: 'open' }; });
      p.angle = 0;
      break;
    case 'robot': // does not compute. Then it does
      yield* during(1.1, (t) => { p.angle = Math.sin(t * 40) * 0.05; p.pose = { body: 'stand', eyes: 'dizzy', mouth: 'flat', headX: wave(t, 14) * 2 - 1, tail: wave(t, 10) * 2 }; });
      p.angle = 0;
      w.above(p, 'bulb', { vy: -6 });
      yield* rest(p, w, 0.7, { body: 'stand', eyes: 'wide', mouth: 'flat' }, still);
      yield* during(1.1, (t) => { p.pose = { body: 'stand', paw: 'up', eyes: 'love', mouth: 'open', bob: wave(t, 5) * 2 }; });
      break;
    case 'ninja': // gone in a puff of smoke, back in another
      for (let i = 0; i < 7; i++) w.bit('smoke', p.x + w.between(-9, 9) * u, p.y - w.between(2, 24) * u, { vy: -10, life: 0.6 });
      p.fade = 0;
      yield* during(0.7, () => { p.pose = { body: 'stand' }; });
      p.fade = 1;
      for (let i = 0; i < 5; i++) w.bit('smoke', p.x + w.between(-9, 9) * u, p.y - w.between(2, 24) * u, { vy: -10, life: 0.5 });
      yield* during(1.1, () => { p.pose = { body: 'stand', paw: 'wave2', eyes: 'half', mouth: 'smile' }; }); // cannot surprise a ninja
      hearts(w, p, 1);
      yield* rest(p, w, 0.6, HAPPY, still);
      break;
    case 'kangaroo': case 'koala': case 'spider': case 'book': yield* localAnswers[p.id](p, w, o); break;
    default: // the lamb hides in its wool, then looks if it is safe
      yield* during(1.2, (t) => { p.stretchTo = -0.12 * ease(t * 4); p.pose = { body: 'lie', eyes: 'shut', headY: 2, headX: -2 }; });
      p.stretchTo = 0;
      yield* rest(p, w, 0.6, { body: 'lie', eyes: 'wide', headY: -1 }, still);
      yield* leap(p, w, { up: 75, pose: { eyes: 'happy' } });
  }
  p.feel('fun', 0.15); p.feel('company', 0.25);
}

/** Sit on a friend: `seat` is how high, in art pixels. Keeps up until told to get off. */
export function* ride(p, w, o, duo, { seat, back = 4, pose }) {
  const u = w.scale, from = p.x;
  yield* during(0.45, (t) => { // hops on
    const k = ease(t / 0.45), x = o.x - o.dir * back * u;
    p.x = from + (x - from) * k;
    p.lift = o.lift + seat * u * k + Math.sin(k * Math.PI) * 14 * u;
    p.dir = o.dir;
    p.pose = { body: 'stand', run: 2, eyes: 'happy', mouth: 'open', bob: 1 };
  });
  p.squash = 0.4;
  duo.on_ = true;
  while (!duo.off) {
    p.x = o.x - o.dir * back * u; p.lift = o.lift + seat * u; p.dir = o.dir; p.angle = o.angle * 0.8;
    p.pose = pose(w.time);
    yield;
  }
  p.angle = 0;
}

const flash = (w, p, n = 7) => { for (let i = 0; i < n; i++) w.above(p, 'star', { vx: w.between(-30, 30), vy: w.between(-30, 5), gravity: 60, life: 0.8 }); };

/** A firework: up, and open. */
export function firework(w, x, y) {
  const u = w.scale, color = `puff${1 + Math.floor(w.random() * 6)}`, n = 24;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, far = [66, 44, 24][i % 3];
    w.bit(i % 4 ? color : 'spark', x, y, { vx: Math.cos(a) * far, vy: Math.sin(a) * far, gravity: 24, life: 1.2 + w.random() * 0.6 });
  }
}

export const ACTS = {
  prank: {
    by: 'cat', doing: 'sneaking up on a friend', other: 'minding its own business', want: (p) => 0.35 + (1 - p.needs.fun) * 0.4,
    * run(p, o, w, duo, first) {
      const u = w.scale;
      if (!first) {
        for (let t = 0; !duo.boo && t < 9;) { alive(p, w, { body: 'sit', headX: Math.round(Math.sin(t * 3)), eyes: t % 3 < 1 ? 'happy' : 'open' }, still); if (w.random() < 0.012) w.above(p, 'note'); t += yield; }
        if (!duo.boo) return;
        w.above(p, 'alert', { vy: -6, wave: 0 });
        yield* leap(p, w, { up: 150, now: true, pose: { eyes: 'wide', mouth: 'wow', paw: 'up' } });
        yield* answer(p, w, o);
        return;
      }
      p.think('star', 1.4);
      yield* rest(p, w, 0.9, { body: 'sit', eyes: 'half' }, still);
      const side = Math.sign(p.x - o.x) || 1;
      o.dir = -side; // its back is turned
      yield* goTo(p, w, () => o.x + side * 40 * u, { run: true, gap: 4, patience: 5 });
      yield* goTo(p, w, () => o.x + side * 19 * u, { gap: 2, patience: 4, pose: { body: 'lie', eyes: 'wide', bob: 0 } }); // on its belly
      face(p, o.x);
      yield* during(0.6, (t) => { p.pose = { body: 'lie', eyes: 'wide', bob: wave(t, 11), tail: wave(t, 9) * 2 }; });
      duo.boo = true;
      yield* leap(p, w, { up: 70, along: 10, pose: { paw: 'up', eyes: 'happy', mouth: 'open' } });
      yield* during(1.6, (t) => { p.pose = { body: 'back', eyes: 'happy', mouth: 'open', step: wave(t, 8), bob: wave(t, 9) }; }); // rolls about laughing
      p.feel('fun', 0.4);
      yield* rest(p, w, 0.7, HAPPY, still);
    },
  },
  tug: {
    by: 'dog', doing: 'playing tug of war', want: (p) => 0.4 + (1 - p.needs.fun) * 0.5,
    * run(p, o, w, duo, first) {
      const u = w.scale, side = first ? duo.side : -duo.side;
      if (first) yield* leap(p, w, { up: 60, pose: { eyes: 'happy', mouth: 'tongue' } });
      if (!(yield* meet(p, o, w, duo, side))) return;
      duo.from ??= w.time;
      if (first) {
        duo.wins = w.random() < 0.5;
        const [a, b] = [p, o];
        prop(w, duo, { name: 'cord', x: p.x, y: w.floor, dots: () => {
          const ax = a.x + a.dir * 10 * u, bx = b.x + b.dir * 10 * u, n = Math.max(2, Math.round(Math.abs(bx - ax) / (2 * u)));
          return duo.snapped ? [] : Array.from({ length: n + 1 }, (_, i) => ({ x: ax + ((bx - ax) * i) / n, y: w.floor - 10 * u + Math.sin(w.time * 30 + i) * 0.4 * u }));
        } });
      }
      const middle = duo.x, near = (p.x - middle) * side;
      while (w.time < duo.from + 5) { // each pull a bit harder
        const t = w.time - duo.from, pull = Math.sin(t * 2.3) * (3 + t * 1.6) * u;
        p.x = Math.max(w.left, Math.min(middle + side * (near + (20 * u - near) * ease(t * 2)) + pull, w.right));
        p.dir = -side;
        const mine = Math.sign(Math.cos(t * 2.3)) === side;
        p.angle = side * (mine ? 0.2 : 0.05);
        p.pose = { body: 'stand', step: 1 + wave(t, mine ? 9 : 5, 4), eyes: mine ? 'shut' : 'wide', mouth: 'flat', headX: 1, ears: 1 };
        if (w.random() < 0.06) w.puff(p.x + side * 5 * u, p.y, 1);
        yield;
      }
      p.angle = 0;
      duo.snapped = true;
      if (first === duo.wins) { // lands on its behind, with the rope
        p.dir = -side; w.above(p, 'star');
        yield* leap(p, w, { up: 55, along: -30, now: true, pose: { body: 'hang', eyes: 'wide', mouth: 'wow' } });
        yield* rest(p, w, 1, { body: 'back', eyes: 'happy', mouth: 'open' }, still);
      } else {
        yield* leap(p, w, { up: 45, along: 22, now: true, pose: { eyes: 'wide', mouth: 'wow' } });
        yield* answer(p, w, o);
      }
      p.feel('fun', 0.4); p.feel('company', 0.25);
    },
  },
  crown: {
    by: 'bunny', doing: 'making a flower crown', other: 'getting a present', want: (p) => 0.4 + (1 - p.needs.company) * 0.4,
    * run(p, o, w, duo, first) {
      const u = w.scale;
      if (first) {
        yield* during(2.2, (t) => {
          p.pose = { body: 'sit', paw: 'lick', headY: 2 + wave(t, 3), lookY: 1, eyes: 'happy' };
          if (w.random() < 0.08) w.bit(w.pick(['puff6', 'puff2', 'puff4']), p.x + p.dir * 9 * u, p.y - 6 * u, { vy: -14, vx: w.between(-10, 10), gravity: 50, life: 0.7 });
        });
        p.holds = 'wreath';
        yield* leap(p, w, { up: 60, pose: { eyes: 'happy', paw: 'up' } });
        p.holds = 'wreath';
      } else yield* rest(p, w, 2.4, { body: 'sit' }, { watch: false });
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      if (first) {
        yield* during(0.7, (t) => { p.pose = { body: 'stand', paw: 'up', headY: -1 - Math.round(t * 2), eyes: 'happy' }; });
        p.holds = null;
        o.wears = { name: 'wreath', until: w.time + 70 };
        duo.given = true;
        yield* rest(p, w, 0.6, { ...HAPPY, eyes: 'love' }, still);
        yield* leap(p, w, { up: 80, pose: { eyes: 'happy' } });
        yield* rest(p, w, 1.2, HAPPY, still);
      } else {
        for (let t = 0; !duo.given && t < 3;) { alive(p, w, { body: 'sit', eyes: 'shut', headY: 1 }, still); t += yield; }
        yield* rest(p, w, 1, { body: 'sit', eyes: 'wide', lookY: -1, mouth: 'open' }, still);
        yield* answer(p, w, o);
      }
      p.feel('company', 0.4);
    },
  },
  sled: {
    by: 'penguin', doing: 'being a sled', other: 'riding a penguin', want: (p) => 0.4 + (1 - p.needs.fun) * 0.5,
    * run(p, o, w, duo, first) {
      const u = w.scale;
      if (!first) {
        if (!(yield* meet(p, o, w, duo, -duo.side))) return;
        yield* rest(p, w, 0.5, { body: 'sit', eyes: 'wide' }, still);
        yield* ride(p, w, o, duo, { seat: 9, back: 2, pose: (t) => ({ body: 'sit', paw: 'up', eyes: 'happy', mouth: 'open', tail: wave(t, 9), ears: 1 }) });
        yield* down(p, w, { eyes: 'happy' });
        yield* answer(p, w, o);
        return;
      }
      if (!(yield* meet(p, o, w, duo, duo.side))) return;
      yield* rest(p, w, 0.4, { body: 'stand', eyes: 'happy', paw: 'up' }, still);
      for (let t = 0; !duo.on_ && t < 3;) { alive(p, w, { body: 'lie', eyes: 'happy' }, still); t += yield; }
      p.dir = p.x > (w.left + w.right) / 2 ? -1 : 1;
      let speed = 0;
      yield* during(5, (t) => {
        speed = 92 * Math.min(ease(t), ease((5 - t) / 1.6));
        p.x += p.dir * speed * u / 60;
        if (p.x <= w.left || p.x >= w.right) { p.x = Math.max(w.left, Math.min(p.x, w.right)); p.dir *= -1; p.squash = 0.6; w.above(p, 'star'); }
        p.pose = { body: 'lie', eyes: speed > 60 ? 'wide' : 'happy', mouth: 'open', step: wave(t, 9) };
        if (w.random() < speed / 400) w.puff(p.x - p.dir * 11 * u, p.y, 1);
      });
      duo.off = true;
      p.feel('fun', 0.4); p.feel('company', 0.3);
      yield* rest(p, w, 1.5, { body: 'lie', eyes: 'happy', mouth: 'open' }, still);
    },
  },
  flight: {
    by: 'dragon', doing: 'giving a friend a flight', other: 'flying on a dragon', want: (p, w) => (w.area.height > 130 * w.scale ? 0.4 + (1 - p.needs.fun) * 0.4 : 0),
    * run(p, o, w, duo, first) {
      const u = w.scale;
      if (!first) {
        if (!(yield* meet(p, o, w, duo, -duo.side))) return;
        yield* ride(p, w, o, duo, { seat: 11, back: 3, pose: (t) => ({ body: 'sit', paw: w.time % 3 < 1.6 ? 'up' : '', eyes: w.time % 4 < 0.8 ? 'wide' : 'happy', mouth: 'open', tail: wave(t, 5) }) });
        yield* down(p, w, { eyes: 'happy' });
        yield* answer(p, w, o);
        return;
      }
      if (!(yield* meet(p, o, w, duo, duo.side))) return;
      for (let t = 0; !duo.on_ && t < 3;) { alive(p, w, { body: 'lie', eyes: 'happy', wings: 0 }, still); t += yield; }
      yield* during(0.6, (t) => { p.pose = { body: 'stand', wings: 1 + wave(t, 9), eyes: 'shut', bob: wave(t, 9) }; });
      w.puff(p.x, p.y, 7);
      const high = Math.min(w.area.height - 62 * u, 85 * u), seconds = 7;
      let speed = 0;
      yield* during(seconds, (t) => {
        const rise = Math.min(ease(t / 1.6), ease((seconds - t) / 1.6));
        p.lift = Math.max(0, rise * high + Math.sin(t * 3.2) * 6 * u * rise);
        if ((p.x > w.right - 25 * u && p.dir > 0) || (p.x < w.left + 25 * u && p.dir < 0)) p.dir *= -1;
        speed += (p.dir * 48 * rise - speed) * 0.05;
        p.x = Math.max(w.left, Math.min(p.x + (speed * u) / 60, w.right));
        p.angle = (speed / 48) * 0.1 - Math.cos(t * 3.2) * 0.07 * p.dir * rise;
        p.pose = { body: 'stand', run: 2, wings: 1 + wave(t, 6), eyes: 'happy', mouth: 'open', tail: Math.sin(t * 5) };
        if (w.random() < 0.05) w.bit('spark', p.x - p.dir * 14 * u, p.y - p.lift - 8 * u, { vy: 8 });
      });
      p.lift = 0; p.angle = 0; p.squash = 0.7;
      duo.off = true;
      p.feel('fun', 0.3); p.feel('company', 0.35);
      yield* rest(p, w, 1.6, { body: 'lie', mouth: 'tongue', eyes: 'happy' }, still); // heavier than it looked
    },
  },
  swap: {
    by: 'fox', doing: 'doing magic on a friend', other: 'part of a magic trick', want: (p) => 0.4 + (1 - p.needs.fun) * 0.4,
    * run(p, o, w, duo, first) {
      const u = w.scale;
      if (first) {
        face(p, o.x);
        yield* during(1.4, (t) => {
          p.pose = { body: 'sit', eyes: 'shut', paw: 'up', bob: wave(t, 6), tail: Math.sin(t * 12) };
          if (w.random() < 0.35) for (const who of [p, o]) w.bit('spark', who.x + Math.cos(t * 9) * 17 * u, who.y - (13 + Math.sin(t * 9) * 12) * u, { vy: -3, life: 0.45 });
        });
        if (o.duo !== duo) return;
        flash(w, p); flash(w, o);
        [p.x, o.x] = [o.x, p.x];
        p.squash = o.squash = 1;
        duo.done = true;
        yield* rest(p, w, 1, { ...HAPPY, paw: 'up' }, still);
        face(p, o.x);
        yield* leap(p, w, { up: 80, turn: 1, pose: { body: 'hang', eyes: 'happy' } });
        yield* during(0.9, () => { p.pose = { body: 'stand', headY: 4, headX: 1, eyes: 'happy' }; }); // thank you, thank you
        return;
      }
      for (let t = 0; !duo.done && t < 4;) { alive(p, w, { body: 'sit', lookY: -1, eyes: t > 0.5 ? 'wide' : 'open' }, still); t += yield; }
      p.think('ask', 1.5);
      for (const dir of [1, -1, 1]) { p.dir = dir; yield* rest(p, w, 0.35, { body: 'stand', eyes: 'wide', mouth: 'wow' }, still); }
      yield* answer(p, w, o);
    },
  },
  bubble: {
    by: 'axolotl', doing: 'blowing a huge bubble', other: 'floating in a bubble', want: (p, w) => (w.area.height > 110 * w.scale ? 0.42 + (1 - p.needs.fun) * 0.4 : 0),
    * run(p, o, w, duo, first) {
      const u = w.scale;
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      if (first) {
        yield* during(1.5, (t) => {
          p.stretchTo = 0.1 * ease(t); p.pose = { body: 'sit', eyes: 'shut', mouth: 'wow', headX: 2 };
          if (w.random() < 0.16) w.bit(w.pick(['soap1', 'soap2']), p.x + p.dir * 14 * u, p.y - 15 * u, { vx: p.dir * 24, vy: -4, wave: 5, life: 0.8 });
        });
        p.stretchTo = 0;
        prop(w, duo, { name: 'orb', x: o.x, y: o.y - 14 * u, front: true, step(s) { s.x = o.x; s.y = o.y - o.lift - 14 * u; s.angle = Math.sin(w.time * 2) * 0.12; if (duo.pop) s.gone = true; } });
        duo.filled = true;
        for (let t = 0; !duo.pop && t < 9;) { face(p, o.x); alive(p, w, { body: 'sit', lookY: -1, eyes: 'wide', mouth: 'open', paw: wave(t, 2) ? 'up' : '' }, still); t += yield; }
        yield* leap(p, w, { up: 70, pose: { eyes: 'happy' } });
        yield* rest(p, w, 1.4, { ...HAPPY, paw: 'up' }, still);
        p.feel('fun', 0.35); p.feel('company', 0.3);
        return;
      }
      for (let t = 0; !duo.filled && t < 4;) { alive(p, w, { body: 'sit', eyes: 'wide' }, still); t += yield; }
      const high = Math.min(w.area.height - 50 * u, 70 * u), from = p.x;
      yield* during(6, (t) => { // up it goes, turning slowly
        p.lift = high * ease(t / 3.5) + Math.sin(t * 2) * 3 * u;
        p.x = Math.max(w.left, Math.min(from + Math.sin(t * 0.8) * 22 * u * ease(t / 2), w.right));
        p.angle = Math.sin(t * 1.3) * 0.45;
        p.pose = { body: 'hang', step: wave(t, 3), eyes: t < 1.2 ? 'wide' : 'happy', mouth: t < 1.2 ? 'wow' : 'open', paw: p.id === 'penguin' ? 'up' : '' };
      });
      duo.pop = true;
      for (let i = 0; i < 9; i++) w.bit('drop', p.x + w.between(-16, 16) * u, p.y - p.lift - w.between(2, 26) * u, { vx: w.between(-30, 30), vy: -w.between(0, 25), gravity: 150, life: 0.7 });
      yield* down(p, w);
      yield* answer(p, w, o);
    },
  },
  trampoline: {
    by: 'lamb', doing: 'being a trampoline', other: 'jumping on a lamb', want: (p) => 0.42 + (1 - p.needs.company) * 0.3,
    * run(p, o, w, duo, first) {
      const u = w.scale;
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      if (first) {
        for (let t = 0; !duo.off && t < 9;) {
          if (duo.bump) { p.squash = 1; duo.bump = false; w.above(p, 'puff3', { vy: -20, gravity: 60 }); }
          p.pose = { body: 'lie', eyes: 'happy', mouth: 'smile', tail: wave(t, 4) };
          t += yield;
        }
        yield* rest(p, w, 1.2, { ...HAPPY, eyes: 'love' }, still);
        p.feel('company', 0.45);
        return;
      }
      const from = p.x;
      yield* during(0.45, (t) => { const k = ease(t / 0.45); p.x = from + (o.x - from) * k; p.lift = (13 * k + Math.sin(k * Math.PI) * 14) * u; p.pose = { body: 'stand', run: 2, bob: 1, eyes: 'happy' }; });
      for (const high of [22, 36, 52, 66]) {
        if (high * u > w.area.height - 60 * u) break;
        duo.bump = true; p.squash = 0.7;
        const seconds = 2 * Math.sqrt((2 * high) / 430);
        yield* during(seconds, (t) => {
          const k = Math.min(1, t / seconds);
          p.x = o.x; p.lift = (13 + 4 * high * k * (1 - k)) * u;
          p.angle = high > 50 ? ease(k) * 2 * Math.PI * p.dir : 0; // the last one with a somersault
          p.pose = { body: high > 50 ? 'hang' : 'stand', run: k < 0.5 ? 1 : 4, paw: 'up', eyes: 'happy', mouth: 'open', tail: k < 0.5 ? -1 : 2 };
        });
        p.angle = 0;
      }
      duo.off = true;
      p.x += duo.side * -4 * u;
      yield* down(p, w, { eyes: 'happy' });
      yield* answer(p, w, o);
    },
  },
  sheep: {
    by: 'lamb', doing: 'helping a friend to sleep', other: 'counting sheep', want: (p, w, o) => (o.needs.energy < 0.6 ? 0.9 : 0),
    * run(p, o, w, duo, first) {
      const u = w.scale;
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      if (!first) {
        yield* rest(p, w, 1.6, { body: 'lie', eyes: 'half' }, still);
        yield* during(5, (t) => { p.pose = { body: 'lie', headY: t > 3 ? 2 : 0, eyes: t > 3.4 ? 'shut' : 'half', lookY: -1, ears: 1, bob: wave(t, 0.7) }; });
        yield* sleep(p, w, 10);
        yield* stretch(p, w);
        p.feel('company', 0.3);
        return;
      }
      for (let i = 1; i <= 5; i++) {
        const side = Math.sign(o.x - p.x) || 1;
        p.dir = side;
        yield* leap(p, w, { up: 135, along: (Math.abs(o.x - p.x) * 2) / u / 0.63, pose: { eyes: 'happy', ears: 1 } });
        w.bit('spark', p.x, p.y - 34 * u, { vy: -8 });
        yield* rest(p, w, 0.35, { body: 'stand', eyes: i > 3 ? 'half' : 'happy' }, still);
        p.dir *= -1;
      }
      yield* rest(p, w, 1, { body: 'sit', eyes: 'half', mouth: 'open' }, still); // it works on sheep as well
      yield* sleep(p, w, 9);
      p.feel('company', 0.3);
    },
  },
  spat: {
    by: 'cat', with: 'dog', doing: 'arguing with the dog', other: 'arguing with the cat', want: (p, w, o) => 0.3 + (1 - w.bond(p, o)) * 0.9,
    * run(p, o, w, duo, first) {
      const u = w.scale, isCat = p.id === 'cat';
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      for (let i = 0; i < 3; i++) { // hiss! woof!
        const mine = (i % 2 === 0) === isCat;
        if (mine) { p.squash = 1; w.above(p, isCat ? 'huff' : 'alert', { vy: -9, wave: 0 }); }
        yield* during(0.7, (t) => { p.pose = { body: 'stand', eyes: mine ? 'half' : 'wide', mouth: mine ? 'open' : 'flat', ears: 1, headX: mine && t < 0.2 ? 4 : -1, tail: isCat ? 2 : 0 }; });
      }
      if (!isCat || w.area.height < 120 * u) {
        const out = () => (duo.up ? duo.wall : o.x);
        yield* goTo(p, w, out, { run: true, gap: isCat ? 2 : 13, patience: 6, pose: { mouth: 'open' } });
        for (let i = 0; i < 3; i++) { yield* leap(p, w, { up: 110, pose: { eyes: 'wide', lookY: -1, paw: 'up' } }); w.above(p, 'alert', { vy: -6 }); }
        yield* rest(p, w, 1.2, { body: 'sit', lookY: -1, eyes: 'half', mouth: 'tongue' }, still);
      } else {
        const right = p.x > o.x;
        duo.wall = right ? w.right : w.left;
        duo.up = true;
        yield* goTo(p, w, duo.wall, { run: true, gap: 0.5, pose: { eyes: 'wide', ears: 1 } });
        p.dir = right ? 1 : -1;
        p.mode = 'wall';
        const top = w.floor - 65 * u;
        while (p.y > top) { const dt = yield; p.y = Math.max(top, p.y - 48 * u * dt); p.pose = { body: 'climb', step: wave(w.time, 11), eyes: 'wide', lookY: -1, tail: 2 }; }
        yield* during(2.6, (t) => { p.pose = { body: 'climb', eyes: 'happy', mouth: 'tongue', headX: -2 - wave(t, 5), tail: wave(t, 4) * 2 }; }); // nyah nyah
        p.dir *= -1;
        yield* leap(p, w, { up: 40, along: 75, now: true, pose: { paw: 'up', eyes: 'happy' } });
      }
      // And then it is over, as quickly as it started.
      duo.here = 0;
      duo.x = (p.x + o.x) / 2; duo.side = p.x < o.x === first ? -1 : 1; duo.run = false;
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      yield* rest(p, w, 0.9, { body: 'sit', eyes: 'half', mouth: 'flat' }, still);
      hearts(w, p, 1);
      yield* rest(p, w, 1.5, { ...HAPPY, paw: 'wave2' }, still);
      w.closer(p, o, 0.08);
      p.feel('fun', 0.3); p.feel('company', 0.3);
    },
  },
  fireworks: {
    by: 'dragon', with: 'fox', doing: 'making fireworks', other: 'making fireworks', want: () => 0.8,
    * run(p, o, w, duo, first) {
      const u = w.scale, isDragon = p.id === 'dragon';
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      p.dir *= -1; // back to back
      const high = Math.min(w.area.height - 30 * u, 95 * u);
      for (let i = 0; i < 5; i++) {
        if (isDragon) { // fire from the one, stars from the other
          duo.at = { x: Math.max(w.left, Math.min(p.x + w.between(-50, 50) * u, w.right)), y: w.floor - high * w.between(0.7, 1) };
          yield* during(0.35, () => { p.pose = { body: 'stand', headY: -3, eyes: 'shut', mouth: 'open', wings: 1 }; });
          const rise = (duo.at.y - (p.y - 24 * u)) / 0.5 / u, across = (duo.at.x - p.x) / 0.5 / u;
          for (let k = 0; k < 4; k++) w.bit('flame', p.x, p.y - (24 - k * 3) * u, { vx: across, vy: rise, life: 0.5 });
          p.squash = 0.6;
          yield* rest(p, w, 1, { body: 'sit', lookY: -1, eyes: 'happy', mouth: 'open' }, still);
        } else {
          yield* rest(p, w, 0.75, { body: 'sit', lookY: -1, paw: 'up', eyes: 'shut' }, still);
          if (duo.at) firework(w, duo.at.x, duo.at.y);
          yield* rest(p, w, 0.6, { body: 'sit', lookY: -1, eyes: 'love', mouth: 'open' }, still);
        }
      }
      yield* leap(p, w, { up: 100, pose: { eyes: 'happy', paw: 'up' } });
      p.feel('fun', 0.4); p.feel('company', 0.3);
    },
  },
  ballet: {
    by: 'penguin', with: 'axolotl', doing: 'sliding in figures', other: 'sliding in figures', want: () => 0.8,
    * run(p, o, w, duo, first) {
      const u = w.scale, side = first ? duo.side : -duo.side;
      if (!(yield* meet(p, o, w, duo, side))) return;
      duo.from ??= w.time;
      const wide = Math.min(75 * u, duo.x - w.left, w.right - duo.x);
      let before = p.x;
      while (w.time < duo.from + 7) { // mirror images that keep crossing, one over the other
        const t = w.time - duo.from, s = side * Math.sin(t * 1.8 + 0.25) * wide * ease(t);
        p.x = duo.x + s;
        p.dir = Math.sign(p.x - before) || p.dir;
        before = p.x;
        const near = Math.max(0, 1 - Math.abs(s) / (24 * u));
        p.lift = first ? ease(near) * 24 * u : 0;
        p.angle = first ? ease(near) * 0.5 * -p.dir : 0;
        p.pose = { body: near > 0.4 && first ? 'stand' : 'lie', paw: near > 0.4 && first ? 'up' : '', eyes: 'happy', mouth: 'open', step: wave(t, 7), run: near > 0.4 && first && p.id !== 'penguin' ? 1 : 0 };
        if (w.random() < 0.15 && !p.lift) w.bit('drop', p.x - p.dir * 11 * u, p.y - 2 * u, { vx: -p.dir * 15, vy: -22, gravity: 130, life: 0.5 });
        yield;
      }
      p.lift = 0; p.angle = 0;
      yield* during(1, (t) => { p.dir = wave(t, 5) ? 1 : -1; p.pose = { body: 'stand', paw: 'up', eyes: 'happy', bob: 1 }; });
      hearts(w, p, 2);
      yield* rest(p, w, 1, HAPPY, still);
      p.feel('fun', 0.4); p.feel('company', 0.3);
    },
  },
};

/** Hello, by how well they know each other. */
export function* greeting(p, w, o, bond) {
  face(p, o.x);
  if (bond < 0.35) { // shy: a careful sniff
    yield* during(1.6, (t) => { p.pose = { body: 'stand', headX: Math.round(ease(t) * 3), headY: 1, eyes: wave(t, 1.4) ? 'open' : 'wide', mouth: 'flat', tail: 0, bob: wave(t, 5) && t > 1 ? 1 : 0 }; });
    return;
  }
  if (bond < 0.65) { yield* during(1, (t) => { p.pose = { body: 'sit', paw: wave(t, 4) ? 'wave' : 'wave2', eyes: 'happy', mouth: 'open', tail: Math.sin(t * 12) }; }); return; }
  hearts(w, p, 2); // old friends: bump, and round we go
  yield* leap(p, w, { up: 75, along: 6, pose: { eyes: 'happy', paw: 'up' } });
  yield* during(1, (t) => dancing(p, w, t));
  Object.assign(p, { lift: 0, angle: 0, stretchTo: 0 });
}

/** Small kindnesses, started by something that happens to a friend. */
export const kindness = {
  * welcome(p, w, friend) {
    p.think('friend', 1.2);
    const side = Math.sign(p.x - friend.x) || 1, place = 1 + w.others(p).filter((o) => o !== friend && o.task === 'welcome').length;
    yield* goTo(p, w, () => (w.pets.includes(friend) ? friend.x + side * (4 + place * 14) * w.scale : null), { run: true, gap: 3, patience: 6 });
    yield* greeting(p, w, friend, w.bond(p, friend));
    w.closer(p, friend);
  },
  * comfort(p, w, friend) {
    w.above(p, 'alert', { vy: -6 });
    const side = Math.sign(p.x - friend.x) || 1;
    yield* goTo(p, w, () => (w.pets.includes(friend) ? friend.x + side * 17 * w.scale : null), { run: true, gap: 3, patience: 5 });
    face(p, friend.x);
    yield* during(1.4, (t) => { p.pose = { body: 'sit', paw: wave(t, 3) ? 'wave2' : 'lick', headX: 2, eyes: 'sad', mouth: 'smile' }; }); // there, there
    hearts(w, p, 2);
    w.closer(p, friend);
    yield* rest(p, w, 1, HAPPY, still);
  },
  * makeRoom(p, w) { const x = crowded(p, w); if (x !== null) yield* goTo(p, w, x, { patience: 3 }); },
};
