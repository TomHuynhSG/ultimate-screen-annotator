// What only the kangaroo, the koala, the redback spider and the book can do: pastimes, tricks on a
// friend, and what happens when they are poked. The same kinds of scripts as in specials.js.
import { answer, ride } from './friends.js';
import { alive, clamp, down, during, ease, face, goTo, headroom, hearts, leap, meet, prop, rest, wave } from './moves.js';

const still = { watch: false, tail: 4 };
const JOY = { body: 'sit', eyes: 'happy', mouth: 'open' };
/** How a gentleman greets: the hat goes up, and he bows a little. */
const greeting = (t) => ({ body: 'stand', paw: 'hat', headY: t > 0.35 && t < 0.9 ? 2 : 0, eyes: t > 0.35 && t < 0.9 ? 'shut' : 'happy', mouth: 'smile' });

/** Something in the scene that lasts as long as its owner is busy with it. */
function own(w, p, what) {
  const { script } = p, { step, ...rest } = what;
  const thing = { angle: 0, ...rest, age: 0, gone: false, step(dt) { thing.age += dt; step?.(thing, dt); if (p.script !== script || !w.pets.includes(p)) thing.gone = true; } };
  w.scenery.push(thing);
  return thing;
}
/** A thread from one place to another. */
const thread = (w, from, to) => () => { const a = from(), b = to(), n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (2 * w.scale))); return Array.from({ length: n + 1 }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })); };

export const LOCALS = {
  bound: {
    doing: 'showing how far she can jump', want: (p) => (p.id === 'kangaroo' ? 0.38 : 0),
    * run(p, w) {
      const u = w.scale;
      for (let i = 0; i < 5; i++) {
        if (p.dir > 0 ? p.x > w.right - 50 * u : p.x < w.left + 50 * u) p.dir *= -1;
        yield* leap(p, w, { up: Math.min(120 + i * 18, Math.sqrt(860 * Math.max(8, headroom(w)))), along: 95, pose: { eyes: 'happy', mouth: 'open' } });
        p.squash = 0.6; w.puff(p.x, p.y, 4);
      }
      // One, two, and a kick from the tail.
      yield* during(2.4, (t) => { p.pose = { body: 'stand', paw: ['wave2', 'lick', 'wave'][wave(t, 7, 3)], headX: wave(t, 7), eyes: 'half', mouth: 'flat', bob: wave(t, 4) }; if (w.random() < 0.05) w.bit('spark', p.x + p.dir * 18 * u, p.y - w.between(14, 28) * u, { vy: -6, life: 0.3 }); });
      yield* during(0.7, (t) => { const k = Math.sin((t / 0.7) * Math.PI); p.lift = 7 * u * k; p.angle = -0.5 * k * p.dir; p.pose = { body: 'stand', run: 4, eyes: 'shut', mouth: 'open', paw: 'up' }; });
      Object.assign(p, { lift: 0, angle: 0, squash: 0.7 });
      yield* rest(p, w, 1.4, { ...JOY, paw: 'up' }, still);
      p.feel('fun', 0.3);
    },
  },
  gumtree: {
    doing: 'up a gum tree', want: (p, w) => (p.id === 'koala' && w.area.height > 100 * w.scale ? 0.42 : 0),
    * run(p, w) {
      const u = w.scale;
      yield* goTo(p, w, clamp(p.x, w.left + 20 * u, w.right - 20 * u));
      const x = p.x + p.dir * 9 * u, tree = own(w, p, { name: 'gumtree1', rooted: true, back: true, x, y: w.floor });
      for (const n of [1, 2, 3]) { tree.name = `gumtree${n}`; w.puff(x, w.floor, 3); yield* rest(p, w, 0.5, { body: 'stand', eyes: n > 2 ? 'love' : 'wide', lookY: -1, headY: -n }, still); }
      const high = Math.min(30, headroom(w)) * u;
      yield* during(3, (t) => { p.lift = high * clamp(t / 3 - Math.sin(t * 7) * 0.015, 0, 1); p.pose = { body: 'climb', step: wave(t, 4), eyes: 'open', lookY: -1 }; });
      yield* during(2.6, (t) => { p.pose = { body: 'climb', eyes: 'happy', mouth: wave(t, 5) ? 'chew' : 'smile' }; if (w.random() < 0.05) w.bit('gumleaf', p.x + p.dir * 8 * u, p.y - p.lift - 20 * u, { vx: w.between(-10, 10), vy: 5, wave: 9, gravity: 20, life: 1.8 }); });
      p.feel('food', 0.15);
      let next = 0.3;
      yield* during(w.between(5, 8), (t) => { // twenty hours a day, that is the rule
        p.pose = { body: 'climb', eyes: 'shut', mouth: 'flat', headY: 2, bob: wave(t, 0.7) };
        p.angle = Math.sin(t * 1.3) * 0.06;
        p.feel('energy', 0.0006);
        if (t > next) { w.above(p, 'zzz', { vy: -9, wave: 5, life: 2 }); next += 1.5; }
      });
      yield* during(1, (t) => { p.angle = -p.dir * ease(t) * 0.9; p.pose = { body: 'climb', eyes: 'shut', mouth: 'flat' }; }); // slowly…
      p.angle = 0;
      yield* down(p, w, { eyes: 'wide', mouth: 'wow' });
      p.squash = 1; w.puff(p.x, p.y, 5);
      yield* rest(p, w, 2.2, { body: 'lie', eyes: 'shut', headY: 2, mouth: 'smile' }, still); // did not even wake up
      p.feel('fun', 0.25);
    },
  },
  web: {
    doing: 'spinning a web', want: (p, w) => (p.id === 'spider' && w.area.height > 100 * w.scale ? 0.42 : 0),
    * run(p, w) {
      const u = w.scale, r = 17 * u, high = Math.min(62, headroom(w)) * u;
      yield* goTo(p, w, clamp(p.x, w.left + 30 * u, w.right - 30 * u));
      const x = p.x, y = p.y - high - 12 * u, up = () => ({ x: p.x, y: p.y - p.lift - 24 * u });
      own(w, p, { name: 'silk', back: true, x, y, dots: thread(w, () => ({ x, y: w.area.y }), () => (p.lift > 0 ? up() : { x, y: w.floor - 12 * u })) });
      yield* rest(p, w, 0.6, { body: 'stand', eyes: 'open', lookY: -1, paw: 'up' }, still);
      yield* during(2.4, (t) => { p.lift = high * ease(t / 2.4); p.pose = { body: 'hang', step: wave(t, 7), eyes: 'open', lookY: -1 }; });
      const net = own(w, p, { name: 'web1', back: true, x, y });
      yield* during(6, (t) => { // round and round
        const a = t * 2.6, k = Math.min(ease(t), ease(6 - t));
        p.x = x + Math.sin(a) * r * k; p.lift = high + (1 - Math.cos(a)) * r * 0.5 * k - r * 0.4 * k;
        p.dir = Math.cos(a) > 0 ? 1 : -1;
        p.pose = { body: 'hang', step: wave(t, 9), eyes: 'half', mouth: 'smile' };
        net.name = `web${Math.min(3, 1 + Math.floor(t / 2))}`;
        if (w.random() < 0.05) w.bit('spark', p.x, p.y - p.lift, { vy: 0, life: 0.4 });
      });
      p.x = x;
      yield* during(3.6, (t) => { p.lift = high + Math.sin(t * 4) * 3 * u * Math.exp(-t * 0.5); p.pose = { body: 'hang', paw: wave(t, 3) ? 'wave' : 'wave2', eyes: 'happy', mouth: 'open' }; if (w.random() < 0.02) w.above(p, 'heart'); });
      yield* during(1.6, (t) => { p.lift = high * (1 - ease(t / 1.6)); p.pose = { body: 'hang', paw: 'up', eyes: 'happy', mouth: 'open' }; });
      p.lift = 0; p.squash = 0.4;
      yield* rest(p, w, 1, JOY, still);
      p.feel('fun', 0.3);
    },
  },
  tea: {
    doing: 'having afternoon tea', want: (p) => (p.id === 'book' ? 0.4 : 0),
    * run(p, w) {
      const u = w.scale, room = 54 * u;
      if (p.dir > 0 ? p.x + room > w.right : p.x - room < w.left) p.dir *= -1;
      const table = own(w, p, { name: 'teatable1', rooted: true, front: true, flip: p.dir > 0, x: p.x + p.dir * 36 * u, y: w.floor }), steam = (much) => { if (w.random() < much) w.bit('steam', table.x + p.dir * 4.5 * u, w.floor - 26 * u, { vy: -9, wave: 3, life: 1.1 }); };
      w.puff(table.x, w.floor, 4);
      yield* during(1.2, (t) => { p.pose = greeting(t); steam(0.04); });
      yield* during(1.6, (t) => { p.pose = { body: 'sit', paw: 'lick', eyes: 'half', tail: wave(t, 4) }; steam(0.06); }); // it has to draw. Meanwhile, the moustache
      table.name = 'teatable2';
      for (let sip = 0; sip < 3; sip++) {
        yield* during(1.1, (t) => { p.holds = { name: 'teacup', x: 20, y: -21 + Math.sin(t * 3) * 0.5, angle: 0 }; p.pose = { body: 'sit', paw: 'wave2', eyes: 'happy', bob: wave(t, 1.3) }; steam(0.03); });
        yield* during(1.2, (t) => { p.holds = { name: 'teacup', x: 6, y: -10, angle: -0.35 * ease(t * 2) }; p.pose = { body: 'sit', paw: 'lick', eyes: 'shut', mouth: wave(t, 5) ? 'chew' : 'smile' }; });
        yield* during(0.9, () => { p.holds = { name: 'teacup', x: 20, y: -21, angle: 0 }; p.pose = { body: 'sit', paw: 'wave2', eyes: sip === 1 ? 'love' : 'happy', mouth: 'open' }; }); // splendid
        w.above(p, sip === 1 ? 'heart' : 'steam', { vy: -9, wave: 4 });
      }
      p.holds = null;
      table.name = 'teatable1';
      p.feel('food', 0.15);
      yield* during(1.4, (t) => { p.pose = { body: 'sit', paw: 'lick', eyes: 'shut', tail: wave(t, 6) }; }); // dabs his moustache
      yield* rest(p, w, 0.9, JOY, still);
      p.feel('fun', 0.3);
    },
  },
  stroll: {
    doing: 'out for a stroll', want: (p) => (p.id === 'book' ? 0.34 : 0),
    * run(p, w) {
      const u = w.scale, cane = (t) => { p.holds = { name: 'cane', x: 20, y: -11 - Math.abs(Math.sin(t * 4)) * 2, angle: Math.sin(t * 4) * 0.16 }; };
      for (let turn = 0; turn < 2; turn++) {
        const way = p.x + 95 * u > w.right ? -1 : p.x - 95 * u < w.left ? 1 : p.dir, from = p.x, to = clamp(from + way * 90 * u, w.left, w.right);
        p.dir = way;
        yield* during(Math.max(0.5, Math.abs(to - from) / (20 * u)), (t) => { // in no hurry at all
          p.x = from + way * Math.min(Math.abs(to - from), t * 20 * u);
          cane(t);
          p.pose = { body: 'stand', paw: 'wave2', walk: 1 + wave(t, 10, 8), bob: wave(t, 2.5), eyes: wave(t, 0.5) ? 'happy' : 'open' };
          if (w.random() < 0.02) w.above(p, 'note');
        });
        p.holds = null;
        const near = w.pets.filter((o) => o !== p).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
        if (near) face(p, near.x);
        yield* during(1.3, (t) => { p.pose = greeting(t); }); // good day to you
        yield* during(1.2, (t) => { p.holds = { name: 'cane', x: 20, y: -23, angle: ease(t / 1.1) * 4 * Math.PI }; p.pose = { body: 'stand', paw: 'wave2', eyes: 'happy', mouth: 'open' }; }); // still has it
        p.holds = null;
      }
      yield* rest(p, w, 0.8, { body: 'stand', eyes: 'happy' }, still);
      p.feel('fun', 0.3);
    },
  },
};

export const LOCAL_ACTS = {
  pouch: {
    by: 'kangaroo', doing: 'giving a friend a lift', other: 'travelling in a pouch', want: (p) => 0.45 + (1 - p.needs.company) * 0.4,
    * run(p, o, w, duo, first) {
      const u = w.scale;
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      if (!first) {
        yield* rest(p, w, 0.8, { body: 'sit', eyes: 'wide', mouth: 'wow' }, still); // in there?
        p.size = 0.5; p.front = true;
        yield* ride(p, w, o, duo, { seat: 6, back: -4, pose: (t) => ({ body: 'stand', paw: wave(t, 0.7) ? 'up' : 'wave', eyes: 'happy', mouth: 'open', ears: o.lift > 6 * u ? 1 : 0 }) });
        p.size = 1;
        yield* down(p, w, { eyes: 'happy' });
        p.front = false;
        yield* answer(p, w, o);
        return;
      }
      yield* during(0.6, () => { p.pose = { body: 'stand', paw: 'wave2', eyes: 'happy', mouth: 'open' }; });
      for (let t = 0; !duo.on_ && t < 3;) { p.pose = { body: 'stand', eyes: 'happy', lookY: 1 }; t += yield; }
      p.dir = p.x > (w.left + w.right) / 2 ? -1 : 1;
      const most = Math.min(30, headroom(w));
      for (let i = 0; i < 7; i++) {
        if (p.dir > 0 ? p.x > w.right - 40 * u : p.x < w.left + 40 * u) p.dir *= -1;
        const from = p.x, to = clamp(from + p.dir * 38 * u, w.left, w.right);
        p.squash = 0.5;
        yield* during(0.12, () => { p.pose = { body: 'stand', bob: -1, eyes: 'happy' }; });
        yield* during(0.62, (t) => { const k = Math.min(1, t / 0.62); p.x = from + (to - from) * k; p.lift = Math.sin(k * Math.PI) * most * u; p.pose = { body: 'stand', run: k < 0.3 ? 1 : k < 0.6 ? 2 : 4, eyes: 'happy', mouth: 'open', ears: k > 0.6 ? 1 : 0 }; });
        p.lift = 0; w.puff(p.x, p.y, 3);
      }
      duo.off = true;
      p.feel('fun', 0.3); p.feel('company', 0.45);
      yield* rest(p, w, 1.8, { ...JOY, eyes: 'love' }, still);
    },
  },
  cling: {
    by: 'koala', doing: 'hugging, and not letting go', other: 'carrying a koala around', want: (p) => 0.5 + (1 - p.needs.company) * 0.4,
    * run(p, o, w, duo, first) {
      const u = w.scale;
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      if (first) {
        yield* during(0.8, () => { p.pose = { body: 'stand', paw: 'up', eyes: 'happy', mouth: 'open' }; }); // up?
        p.front = true;
        let asleep = 0;
        yield* ride(p, w, o, duo, { seat: 9, back: 6, pose: (t) => { asleep += 1 / 60; if (asleep > 3 && w.random() < 0.012) w.above(p, 'zzz', { vy: -9, wave: 5, life: 1.8 }); return { body: 'climb', eyes: asleep > 3 ? 'shut' : 'happy', mouth: 'smile', headY: asleep > 3 ? 2 : 0, bob: wave(t, 0.8) }; } });
        yield* down(p, w, { eyes: 'half' });
        p.front = false;
        p.feel('company', 0.5); p.feel('energy', 0.1);
        yield* rest(p, w, 2, { body: 'sit', eyes: 'love', mouth: 'smile' }, still);
        return;
      }
      for (let t = 0; !duo.on_ && t < 4;) { alive(p, w, { body: 'sit' }, still); t += yield; }
      yield* rest(p, w, 0.9, { body: 'stand', eyes: 'wide', mouth: 'wow', lookY: -1 }, still);
      yield* goTo(p, w, clamp(p.x + (p.x > (w.left + w.right) / 2 ? -1 : 1) * 60 * u, w.left, w.right), { patience: 4 });
      for (let i = 0; i < 3; i++) { p.dir *= -1; yield* rest(p, w, 0.55, { body: 'stand', eyes: 'half', headX: -2, lookX: -1 }, still); } // where did it go?
      yield* during(1.3, (t) => { p.angle = Math.sin(t * 18) * 0.09; p.pose = { body: 'stand', eyes: 'shut', mouth: 'flat', step: 1 + wave(t, 10, 4) }; }); // it will not come off
      p.angle = 0;
      w.above(p, 'huff');
      yield* rest(p, w, 2, { body: 'sit', eyes: 'half', mouth: 'smile' }, still); // oh well. It is quite nice
      hearts(w, p, 2);
      duo.off = true;
      yield* answer(p, w, o);
    },
  },
  swing: {
    by: 'spider', doing: 'pushing a swing', other: 'on a swing made of silk', want: (p, w) => (w.area.height > 105 * w.scale ? 0.48 + (1 - p.needs.fun) * 0.4 : 0),
    * run(p, o, w, duo, first) {
      const u = w.scale, half = 48 * u;
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      const mid = duo.mid ??= clamp((p.x + o.x) / 2, Math.min(w.left + half, (w.left + w.right) / 2), Math.max(w.right - half, (w.left + w.right) / 2)), long = Math.min(85, w.area.height / u - 12) * u, wide = Math.min(half, mid - w.left, w.right - mid);
      const most = Math.min(0.62, Math.asin(clamp(wide / long, 0, 1)));
      if (!first) {
        yield* goTo(p, w, mid, { gap: 1, patience: 4 });
        duo.seated = true;
        for (let t = 0; !duo.ready && t < 5;) { alive(p, w, { body: 'sit', lookY: -1, eyes: 'wide' }, still); t += yield; }
        const top = { x: mid, y: p.y - long }, seat = (s) => ({ x: p.x + s * 9 * u * Math.cos(p.angle), y: p.y - p.lift - 5 * u });
        for (const s of [-1, 1]) prop(w, duo, { name: 'silk', x: mid, y: p.y, dots: thread(w, () => ({ x: top.x + s * 5 * u, y: top.y }), () => seat(s)) });
        duo.on_ = true;
        const seconds = 8;
        yield* during(seconds, (t) => {
          const a = Math.sin(t * 2.7) * most * Math.min(ease(t / 3), ease((seconds - t) / 1.6));
          duo.swing = a;
          p.x = mid + Math.sin(a) * long; p.lift = long * (1 - Math.cos(a)) + 5 * u * Math.min(ease(t), ease(seconds - t)); p.angle = -a;
          p.pose = { body: 'sit', paw: 'up', eyes: Math.abs(a) > most * 0.75 ? 'wide' : 'happy', mouth: 'open', ears: Math.abs(a) > most * 0.5 ? 1 : 0, tail: wave(t, 5) };
        });
        Object.assign(p, { x: mid, lift: 0, angle: 0 });
        duo.done = true;
        yield* answer(p, w, o);
        return;
      }
      const side = p.x < mid ? -1 : 1, stand = clamp(mid + side * (wide * 0.55 + 12 * u), w.left, w.right);
      for (let t = 0; !duo.seated && t < 4;) { alive(p, w, { body: 'sit' }, still); t += yield; }
      yield* during(1, (t) => { p.pose = { body: 'stand', paw: wave(t, 7) ? 'up' : 'wave', eyes: 'half', step: 1 + wave(t, 9, 4) }; }); // spins it in no time
      duo.ready = true;
      yield* goTo(p, w, stand, { patience: 3 });
      face(p, mid);
      for (let t = 0; !duo.done && t < 11;) { const near = (duo.swing ?? 0) * side > most * 0.55; p.pose = { body: 'stand', paw: near ? 'wave2' : 'lick', headX: near ? 3 : 0, eyes: 'happy', mouth: near ? 'open' : 'smile' }; t += yield; }
      p.feel('fun', 0.35); p.feel('company', 0.35);
      yield* rest(p, w, 1.5, { ...JOY, paw: 'up' }, still);
    },
  },
  waltz: {
    by: 'book', doing: 'leading a waltz', other: 'dancing a waltz', want: (p) => 0.48 + (1 - p.needs.company) * 0.4,
    * run(p, o, w, duo, first) {
      const u = w.scale, seconds = 7.6;
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      const side = Math.sign(p.x - o.x) || (first ? 1 : -1), mid = duo.mid ??= clamp((p.x + o.x) / 2, w.left + 17 * u, w.right - 17 * u);
      if (first) {
        yield* during(1.3, (t) => { p.pose = greeting(t); });
        const rose = prop(w, duo, { name: 'rose', front: true, x: p.x, y: p.y, step(s) { s.x = p.x + (o.x - p.x) * (0.45 + 0.4 * ease(s.age - 0.5)); s.y = p.y - (22 + 5 * Math.sin(Math.min(1, s.age) * Math.PI)) * u; } });
        yield* during(1.5, () => { p.pose = { body: 'stand', paw: 'wave2', eyes: 'happy', headY: 2 }; }); // may I have this dance?
        rose.gone = true;
        duo.dance = true;
      } else {
        for (let t = 0; !duo.dance && t < 6;) { p.pose = t < 1.4 ? { body: 'sit', eyes: 'wide', mouth: 'wow' } : { body: 'stand', eyes: 'love', mouth: 'open', paw: 'lick', bob: wave(t, 4) }; t += yield; }
        if (!duo.dance) return;
        hearts(w, p, 2);
      }
      const from = p.x;
      yield* during(seconds, (t) => { // one two three, one two three, twice around each other
        const a = ease(t / seconds) * 4 * Math.PI, beat = (t * 2.4) % 3, near = Math.cos(a) * side;
        p.x = from + (mid + near * 15 * u - from) * ease(t * 1.5);
        if (Math.abs(near) > 0.15) p.dir = -Math.sign(near);
        p.front = Math.sin(a) * side > 0;
        p.lift = Math.sin((beat / 3) * Math.PI) * 3 * u; p.angle = Math.sin(t * 2.4 * Math.PI / 3) * 0.1 * side;
        p.pose = { body: 'stand', paw: 'wave2', walk: 1 + wave(t, 8, 8), eyes: beat < 1.5 ? 'happy' : first ? 'shut' : 'love', mouth: first ? 'smile' : 'open' };
        if (w.random() < 0.025) w.above(p, 'note');
      });
      Object.assign(p, { lift: 0, angle: 0, front: false });
      face(p, o.x);
      p.feel('fun', 0.3); p.feel('company', 0.45);
      if (!first) { yield* answer(p, w, o); return; }
      yield* during(1.4, (t) => { p.pose = greeting(t); }); // the pleasure was all his
      yield* rest(p, w, 1.2, JOY, still);
    },
  },
  cricket: {
    by: 'kangaroo', with: 'koala', doing: 'bowling', other: 'batting, eventually', want: () => 0.9,
    * run(p, o, w, duo, first) {
      const u = w.scale, half = Math.min(55 * u, (w.right - w.left) / 2 - 10 * u), side = first ? duo.side : -duo.side, mid = clamp(duo.x, w.left + half + 10 * u, w.right - half - 10 * u);
      yield* goTo(p, w, mid + side * half, { run: true, gap: 1.5, patience: 7 });
      p.dir = -side;
      duo.ready = (duo.ready ?? 0) + 1;
      for (let t = 0; duo.ready < 2 && t < 7;) { alive(p, w, { body: 'stand' }, still); t += yield; }
      if (duo.ready < 2) return;
      if (!first) { // the batter
        prop(w, duo, { name: 'wicket', rooted: true, x: p.x + side * 13 * u, y: w.floor });
        for (let ball = 0; ball < 3; ball++) {
          for (let t = 0; duo.ball !== ball && t < 6;) { p.holds = { name: 'bat', x: 11, y: -8, angle: 0.3 }; p.pose = { body: 'stand', eyes: ball === 1 ? 'shut' : 'half', bob: wave(t, 1) }; if (ball === 1 && w.random() < 0.02) w.above(p, 'zzz', { vy: -9, life: 1.4 }); t += yield; }
          yield* during(0.62, () => { p.holds = { name: 'bat', x: 9, y: -10, angle: 0.9 }; p.pose = { body: 'stand', eyes: ball === 1 ? 'shut' : 'wide', headX: -1 }; });
          duo.hit = ball;
          if (ball === 1) { p.squash = 0.8; w.above(p, 'star'); yield* rest(p, w, 1, { body: 'stand', eyes: 'dizzy', mouth: 'wow' }, still); continue; } // slept through it
          yield* during(0.3, (t) => { p.holds = { name: 'bat', x: 14, y: -14, angle: 0.9 - ease(t / 0.3) * 2.6 }; p.pose = { body: 'stand', paw: 'wave', eyes: 'shut', mouth: 'open' }; });
          for (let i = 0; i < 5; i++) w.bit('spark', p.x + p.dir * 14 * u, p.y - 12 * u, { vx: w.between(-40, 40), vy: w.between(-40, 10), life: 0.4 });
          yield* rest(p, w, 1.2, { body: 'stand', eyes: 'happy', mouth: 'open', lookY: -1 }, still);
        }
        p.holds = null;
        hearts(w, p, 2);
        yield* rest(p, w, 1.6, { body: 'back', eyes: 'happy', mouth: 'open' }, still); // exhausting
      } else {
        for (let ball = 0; ball < 3; ball++) {
          yield* during(0.9, (t) => { p.pose = { body: 'stand', paw: t < 0.45 ? 'lick' : 'up', eyes: 'half', bob: wave(t, 5) }; });
          yield* during(0.2, () => { p.pose = { body: 'stand', paw: 'wave2', eyes: 'open', mouth: 'open', headX: 2 }; });
          const from = { x: p.x + p.dir * 10 * u, y: p.y - 22 * u }, to = { x: o.x - p.dir * 13 * u, y: p.y - 12 * u }, dir = p.dir, roof = Math.min(75, headroom(w) + 20) * u;
          duo.ball = ball;
          prop(w, duo, { name: 'cricketball', front: true, ...from, step(s, dt) {
            const k = s.age / 0.62;
            s.angle += dt * 12;
            if (k < 1) { s.x = from.x + (to.x - from.x) * k; s.y = from.y + (to.y - from.y) * k + Math.sin(Math.min(1, k * 1.4) * Math.PI) * 6 * u; return; }
            const t = s.age - 0.62; // away it goes, or not
            if (ball === 1) { s.x = to.x - dir * t * 18 * u; s.y = Math.min(w.floor - 3 * u, to.y + t * t * 90 * u); s.gone = t > 1; return; }
            s.x = to.x - dir * t * 90 * u; s.y = Math.max(w.area.y + 4 * u, to.y - Math.sin(Math.min(1, t / 1.2) * Math.PI) * roof);
            s.gone = t > 1.2 || s.x < w.area.x || s.x > w.area.x + w.area.width;
          } });
          yield* during(0.65, () => { p.pose = { body: 'stand', eyes: 'wide', headX: 2 }; });
          if (ball === 1) yield* rest(p, w, 1.2, { body: 'stand', paw: 'wave2', eyes: 'half', mouth: 'flat' }, still); // hello?
          else yield* leap(p, w, { up: 150, pose: { eyes: 'wide', paw: 'up', lookY: -1 } });
        }
        yield* rest(p, w, 1.2, { ...JOY, paw: 'up' }, still);
      }
      p.feel('fun', 0.4); p.feel('company', 0.3);
    },
  },
};

/** What they do when they are poked. */
export const localPokes = {
  * kangaroo(p, w) { // up on her tail
    p.squash = 0.6;
    yield* during(0.9, (t) => { const k = Math.sin((t / 0.9) * Math.PI); p.lift = 6 * w.scale * k; p.angle = -0.35 * k * p.dir; p.pose = { body: 'stand', run: 4, paw: wave(t, 9) ? 'wave' : 'wave2', eyes: 'happy', mouth: 'open' }; });
    Object.assign(p, { lift: 0, angle: 0, squash: 0.5 });
    hearts(w, p, 1);
    yield* rest(p, w, 0.6, JOY, still);
  },
  * koala(p, w) { // … … oh, hello
    yield* during(0.9, () => { p.pose = { body: 'sit', eyes: 'shut', mouth: 'flat' }; });
    yield* during(0.6, () => { p.pose = { body: 'sit', eyes: 'half', mouth: 'flat' }; });
    hearts(w, p, 2);
    yield* during(1.3, (t) => { p.pose = { body: 'sit', paw: 'up', eyes: 'happy', mouth: 'open', headX: Math.round(Math.sin(t * 5) * 2) }; }); // a hug?
  },
  * spider(p, w) { // hides behind her own legs, then hands you a flower
    yield* during(0.8, (t) => { p.stretchTo = -0.15; p.pose = { body: 'lie', eyes: 'shut', bob: wave(t, 14) }; });
    p.stretchTo = 0;
    w.bit('wattle', p.x + p.dir * 14 * w.scale, p.y - 22 * w.scale, { vy: -5, wave: 3, life: 1.8 });
    yield* during(1.5, (t) => { p.pose = { body: 'sit', paw: 'wave', eyes: t < 0.5 ? 'open' : 'happy', mouth: 'open' }; });
    hearts(w, p, 1);
  },
  * book(p, w) { // I say! Oh, it is you. How do you do?
    p.squash = -0.4;
    yield* during(0.5, () => { p.pose = { body: 'stand', paw: 'up', eyes: 'wide', mouth: 'wow' }; });
    yield* during(1.3, (t) => { p.pose = greeting(t); });
    w.bit('rose', p.x + p.dir * 18 * w.scale, p.y - 26 * w.scale, { vy: -5, wave: 3, life: 1.8 });
    yield* during(1.2, () => { p.pose = { body: 'stand', paw: 'wave2', eyes: 'happy', mouth: 'open' }; });
    hearts(w, p, 1);
  },
};

/** How they take a surprise from a friend. */
export const localAnswers = {
  * kangaroo(p, w) { // shadow-boxes for joy
    yield* during(1.5, (t) => { p.lift = Math.abs(Math.sin(t * 8)) * 5 * w.scale; p.pose = { body: 'stand', paw: wave(t, 8) ? 'wave2' : 'lick', eyes: 'happy', mouth: 'open' }; });
    p.lift = 0;
    yield* leap(p, w, { up: 140, pose: { eyes: 'happy', paw: 'up' } });
  },
  * koala(p, w, o) { // it takes a while to arrive
    yield* during(1.6, () => { p.pose = { body: 'sit', eyes: 'half', mouth: 'flat' }; });
    w.above(p, 'alert', { wave: 0 });
    yield* leap(p, w, { up: 45, pose: { eyes: 'wide', mouth: 'wow' } });
    face(p, o.x);
    hearts(w, p, 2);
    yield* rest(p, w, 1, { ...JOY, paw: 'up' }, still);
  },
  * spider(p, w) { // applause, from all sides
    yield* during(1.8, (t) => { p.pose = { body: 'stand', paw: wave(t, 7) ? 'up' : 'lick', step: 1 + wave(t, 10, 4), eyes: 'happy', mouth: 'open' }; if (w.random() < 0.05) w.above(p, 'wattle', { vy: -14 }); });
  },
  * book(p, w, o) { // composes himself, and thanks them kindly
    yield* during(0.8, (t) => { p.pose = { body: 'stand', eyes: 'wide', mouth: 'wow', bob: wave(t, 10) }; });
    yield* during(1.3, (t) => { p.pose = { body: 'stand', paw: 'lick', eyes: 'half', tail: wave(t, 6) }; }); // straightens his moustache
    face(p, o.x);
    yield* during(1.3, (t) => { p.pose = greeting(t); });
    hearts(w, p, 1);
  },
};
