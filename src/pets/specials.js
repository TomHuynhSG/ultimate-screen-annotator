// What only the slime, the spirit, the robot and the ninja can do: pastimes, tricks on a friend, and
// what happens when they are poked. The same kinds of scripts as in mind.js and friends.js.
import { PETS } from '../shared/pets.js';
import { answer, ride } from './friends.js';
import { alive, clamp, down, during, ease, face, goTo, hearts, leap, meet, prop, rest, wave } from './moves.js';

const still = { watch: false, tail: 4 };
const JOY = { body: 'sit', eyes: 'happy', mouth: 'open' };

const cloudOf = (w, x, y, n = 7) => { for (let i = 0; i < n; i++) w.bit('smoke', x + w.between(-9, 9) * w.scale, y - w.between(2, 24) * w.scale, { vx: w.between(-14, 14), vy: -w.between(4, 18), life: w.between(0.4, 0.8) }); };
const wisps = (w, x, y, chance = 0.2) => { if (w.random() < chance) w.bit(w.pick(['wisp1', 'wisp2']), x + w.between(-10, 10) * w.scale, y - w.between(4, 24) * w.scale, { vy: -14, wave: 9, life: 0.9 }); };
const flames = (w, p) => { const u = w.scale; if (w.random() < 0.6) w.bit('flame', p.x + w.between(-4, 4) * u, p.y - p.lift + 2 * u, { vx: w.between(-8, 8), vy: 40, life: 0.35 }); };

/** Small ones that hop about on their own, until they are called home. */
function mini(w, p, far) {
  const u = w.scale, m = {
    name: 'mini1', rooted: true, x: p.x, y: w.floor, age: w.random(), gone: false, home: false, goal: clamp(p.x + far * u, w.left, w.right),
    step(dt) {
      m.age += dt;
      const up = Math.abs(Math.sin(m.age * 7));
      if (m.home) m.goal = p.x; else if (Math.abs(m.goal - m.x) < 2 * u && w.random() < dt) m.goal = clamp(p.x + w.between(-60, 60) * u, w.left, w.right);
      m.name = up > 0.35 ? 'mini1' : 'mini2';
      m.y = w.floor - up * 7 * u;
      m.x += clamp(m.goal - m.x, -(m.home ? 75 : 30) * u * dt, (m.home ? 75 : 30) * u * dt);
      if (m.home && Math.abs(m.x - p.x) < 5 * u) { m.gone = true; p.squash = 0.6; w.bit('puff4', m.x, m.y - 6 * u, { vy: -25, gravity: 80, life: 0.5 }); }
      if (m.age > 25 || !w.pets.includes(p)) m.gone = true;
    },
  };
  w.scenery.push(m);
  return m;
}

export const SPECIALS = {
  split: {
    doing: 'being more than one', want: (p) => (p.id === 'slime' ? 0.34 : 0),
    * run(p, w) {
      yield* during(0.9, (t) => { p.stretchTo = Math.sin(t * 22) * 0.12; p.pose = { body: 'sit', eyes: 'shut', mouth: 'flat' }; });
      p.stretchTo = -0.14; p.squash = 1;
      const all = [-38, -20, 20, 38].map((far) => mini(w, p, far));
      try {
        yield* during(5, (t) => { p.pose = { body: 'lie', eyes: 'happy', mouth: 'open', lookX: wave(t, 1) ? 1 : -1, tail: wave(t, 3) }; if (w.random() < 0.02) w.above(p, 'heart'); });
      } finally { for (const m of all) m.home = true; }
      for (let t = 0; all.some((m) => !m.gone) && t < 3;) { p.pose = { body: 'sit', paw: 'up', eyes: 'happy', mouth: 'open' }; t += yield; }
      p.stretchTo = 0;
      yield* leap(p, w, { up: 95, pose: { eyes: 'happy' } });
      p.feel('fun', 0.3);
    },
  },
  disguise: {
    doing: 'pretending to be somebody else', want: (p) => (p.id === 'slime' ? 0.34 : 0),
    * run(p, w) {
      const others = PETS.map((o) => o.id).filter((id) => id !== p.id);
      for (let i = 0; i < 3; i++) {
        yield* during(0.5, (t) => { p.stretchTo = Math.sin(t * 25) * 0.16; p.pose = { body: 'stand', eyes: 'shut', mouth: 'flat' }; });
        p.stretchTo = 0; p.squash = 1;
        p.guise = w.pick(others.filter((id) => id !== p.guise));
        w.puff(p.x, p.y - 8 * w.scale, 5);
        yield* rest(p, w, 0.7, { body: 'stand', eyes: 'half', mouth: 'smile' }, still); // see? A real one.
        if (w.random() < 0.6) yield* goTo(p, w, p.x + w.pick([-1, 1]) * 35 * w.scale, { patience: 2.5 }); else yield* during(1.2, (t) => { p.pose = { body: 'sit', paw: wave(t, 5) ? 'wave' : 'wave2', eyes: 'happy', mouth: 'open' }; });
      }
      p.guise = ''; p.squash = 1;
      hearts(w, p, 1);
      yield* rest(p, w, 1.2, { ...JOY, mouth: 'tongue' }, still);
      p.feel('fun', 0.3);
    },
  },
  haunt: {
    doing: 'haunting a little', want: (p) => (p.id === 'ghost' ? 0.38 : 0),
    * run(p, w) {
      const u = w.scale;
      for (let i = 0; i < 2; i++) {
        yield* during(0.6, () => { p.pose = { body: 'sit', eyes: 'half', paw: 'lick' }; });
        p.fade = 0;
        const from = p.x, to = w.someX(), seconds = clamp(Math.abs(to - from) / u / 90, 0.8, 3);
        yield* during(seconds, (t) => { p.x = from + (to - from) * ease(t / seconds); p.pose = { body: 'stand' }; wisps(w, p.x, p.y, 0.25); }); // only its lights are seen
        const high = Math.min(34 * u, w.area.height - 60 * u);
        p.angle = Math.PI; p.lift = high; p.fade = 1; // upside down, from nowhere
        yield* during(1.7, (t) => { p.lift = high + Math.sin(t * 3) * 2 * u; p.pose = { body: 'hang', paw: 'up', eyes: t < 0.8 ? 'wide' : 'happy', mouth: 'tongue', step: wave(t, 5) }; });
        yield* during(0.7, (t) => { const k = ease(t / 0.7); p.angle = Math.PI * (1 - k); p.lift = high * (1 - k); p.pose = { body: 'hang', eyes: 'happy', mouth: 'open' }; });
        p.angle = 0; p.lift = 0;
        yield* rest(p, w, 1, JOY, still);
      }
      p.feel('fun', 0.3);
    },
  },
  rocket: {
    doing: 'testing its rocket boots', want: (p, w) => (p.id === 'robot' && w.area.height > 110 * w.scale ? 0.36 : 0),
    * run(p, w) {
      const u = w.scale, high = Math.min(w.area.height - 45 * u, w.between(60, 110) * u);
      for (const color of ['puff1', 'puff2', 'puff4']) { w.above(p, color, { vx: 0, vy: -7, wave: 0, life: 0.6 }); yield* rest(p, w, 0.45, { body: 'sit', eyes: 'wide', mouth: 'flat', bob: -1 }, still); }
      w.puff(p.x, p.y, 9);
      const seconds = 5.5;
      let speed = 0;
      yield* during(seconds, (t) => {
        const rise = Math.min(ease(t / 1.1), ease((seconds - t) / 1.4)), loop = clamp((t - 2) / 1.3, 0, 1);
        if (p.x > w.right - 20 * u) p.dir = -1; if (p.x < w.left + 20 * u) p.dir = 1;
        speed += (p.dir * 60 * rise - speed) * 0.06;
        p.x = clamp(p.x + (speed * u) / 60, w.left, w.right);
        p.lift = rise * high + (loop > 0 && loop < 1 ? Math.sin(loop * Math.PI) * -14 * u : 0);
        p.angle = (speed / 60) * 0.35 + (loop < 1 ? ease(loop) * 2 * Math.PI * p.dir : 0);
        p.pose = { body: 'stand', run: 1 + wave(t, 12, 6), eyes: loop > 0 && loop < 1 ? 'wide' : 'happy', mouth: 'open', paw: 'up' };
        flames(w, p);
      });
      Object.assign(p, { lift: 0, angle: 0, squash: 1 });
      w.puff(p.x, p.y, 8);
      if (w.random() < 0.4) yield* rest(p, w, 1.2, { body: 'back', eyes: 'dizzy', mouth: 'wow' }, still);
      yield* rest(p, w, 1.2, { ...JOY, paw: 'up' }, still);
      p.feel('fun', 0.35);
    },
  },
  clones: {
    doing: 'training with its shadow clones', want: (p) => (p.id === 'ninja' ? 0.38 : 0),
    * run(p, w) {
      const u = w.scale;
      yield* goTo(p, w, clamp(p.x, w.left + 50 * u, w.right - 50 * u), { run: true });
      yield* during(0.8, (t) => { p.pose = { body: 'stand', paw: 'lick', eyes: 'shut', bob: wave(t, 12) }; }); // a secret sign
      const places = [-48, -24, 24, 48].map((x) => x * u).filter((x) => p.x + x >= w.left - 2 && p.x + x <= w.right + 2);
      for (const x of [0, ...places]) cloudOf(w, p.x + x, p.y, 4);
      p.clones = places.map((x) => ({ x, lift: 0, dir: 1 }));
      const move = (seconds, each) => during(seconds, (t) => { each(t); p.clones?.forEach((c) => { c.dir = p.dir; }); });
      for (const kata of ['punch', 'jump', 'spin', 'bow']) {
        if (kata === 'punch') yield* move(1.6, (t) => { p.dir = 1; p.pose = { body: 'stand', paw: wave(t, 5) ? 'wave2' : 'lick', headX: wave(t, 5) ? 1 : -1, eyes: 'open', mouth: wave(t, 5) ? 'open' : 'flat' }; p.x += (wave(t, 2.5) ? 1 : -1) * 0.15 * u; });
        if (kata === 'jump') yield* move(1.5, (t) => { const k = (t % 0.75) / 0.75, wait = (i) => clamp(((t - i * 0.07) % 0.75) / 0.75, 0, 1); p.lift = Math.sin(k * Math.PI) * 22 * u; p.clones?.forEach((c, i) => { c.lift = Math.sin(wait(i + 1) * Math.PI) * 22 * u - p.lift; }); p.pose = { body: 'stand', run: 5, paw: 'wave2', eyes: 'happy', mouth: 'open' }; });
        if (kata === 'spin') { p.lift = 0; p.clones?.forEach((c) => { c.lift = 0; }); yield* move(1, (t) => { p.dir = wave(t, 9) ? 1 : -1; p.pose = { body: 'stand', paw: 'up', eyes: 'shut', walk: 1 + wave(t, 12, 8) }; }); }
        if (kata === 'bow') yield* move(1, (t) => { p.dir = 1; p.pose = { body: 'stand', headY: Math.round(ease(t * 3) * 4), headX: 1, eyes: 'shut' }; });
      }
      for (const x of places) cloudOf(w, p.x + x, p.y, 4);
      p.clones = null;
      yield* rest(p, w, 1, { body: 'sit', eyes: 'half', mouth: 'smile' }, still); // all in a day's work
      p.feel('fun', 0.3);
    },
  },
};

export const SPECIAL_ACTS = {
  copy: {
    by: 'slime', doing: 'copying a friend', other: 'looking in a strange mirror', want: (p) => 0.45 + (1 - p.needs.fun) * 0.4,
    * run(p, o, w, duo, first) {
      const u = w.scale;
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      if (first) {
        yield* during(0.8, (t) => { p.stretchTo = Math.sin(t * 24) * 0.15; p.pose = { body: 'stand', eyes: 'shut', mouth: 'flat' }; });
        p.stretchTo = 0; p.squash = 1; p.guise = o.id;
        w.puff(p.x, p.y - 8 * u, 6);
        duo.copying = true;
        for (let t = 0; !duo.done && t < 12;) { p.dir = -o.dir; p.pose = { ...o.pose }; p.lift = o.mode === 'ground' ? Math.min(o.lift, 20 * u) : 0; p.angle = -o.angle; t += yield; }
        Object.assign(p, { lift: 0, angle: 0, guise: '', squash: 1 });
        yield* rest(p, w, 1.8, { body: 'back', eyes: 'happy', mouth: 'open' }, still);
        p.feel('fun', 0.4);
        return;
      }
      for (let t = 0; !duo.copying && t < 3;) { alive(p, w, { body: 'sit' }, still); t += yield; }
      const home = p.dir;
      w.above(p, 'alert', { wave: 0 });
      yield* rest(p, w, 1, { body: 'stand', eyes: 'wide', mouth: 'wow' }, still); // is that… me?
      yield* during(1.3, (t) => { p.pose = { body: 'stand', paw: wave(t, 3) ? 'wave' : 'wave2', eyes: 'half', mouth: 'flat' }; });
      yield* during(1.2, (t) => { p.lift = Math.abs(Math.sin(t * 5.2)) * 14 * u; p.pose = { body: 'stand', eyes: 'wide', run: 2, bob: 1 }; });
      p.lift = 0;
      yield* during(1, (t) => { p.dir = wave(t, 4) ? -home : home; p.pose = { body: 'stand', paw: 'up', eyes: 'open' }; });
      p.dir = home;
      yield* during(1.1, (t) => { p.angle = Math.sin(t * 6) * 0.25; p.pose = { body: 'sit', eyes: 'happy', mouth: 'tongue' }; });
      p.angle = 0;
      duo.done = true;
      yield* answer(p, w, o);
    },
  },
  possess: {
    by: 'ghost', doing: 'borrowing a friend', other: 'moving all by itself', want: (p, w) => (w.area.height > 100 * w.scale ? 0.45 + (1 - p.needs.fun) * 0.4 : 0),
    * run(p, o, w, duo, first) {
      const u = w.scale;
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      if (first) {
        yield* during(0.8, (t) => { p.pose = { body: 'sit', paw: 'lick', eyes: 'happy', mouth: 'open', bob: wave(t, 8) }; }); // heh heh
        const from = p.x;
        p.fade = 0;
        yield* during(0.5, (t) => { p.x = from + (o.x - from) * ease(t / 0.5); p.pose = { body: 'stand', run: 2, eyes: 'happy' }; wisps(w, p.x, p.y, 0.4); });
        duo.in_ = true;
        for (let t = 0; !duo.out && t < 9;) { p.x = o.x; p.pose = { body: 'stand' }; t += yield; }
        p.fade = 1; p.lift = 24 * u;
        for (let i = 0; i < 6; i++) wisps(w, p.x, p.y - p.lift, 1);
        const at = p.x, to = clamp(at + duo.side * 26 * u, w.left, w.right);
        yield* during(0.9, (t) => { const k = ease(t / 0.9); p.lift = 24 * u * (1 - k); p.x = at + (to - at) * k; p.pose = { body: 'hang', paw: 'up', eyes: 'happy', mouth: 'tongue' }; });
        p.lift = 0;
        face(p, o.x);
        yield* rest(p, w, 1.8, { body: 'back', eyes: 'happy', mouth: 'open' }, still);
        p.feel('fun', 0.4); p.feel('company', 0.3);
        return;
      }
      for (let t = 0; !duo.in_ && t < 4;) { alive(p, w, { body: 'sit' }, still); t += yield; }
      p.squash = 1;
      const high = Math.min(34 * u, w.area.height - 60 * u);
      yield* during(4.8, (t) => { // like a puppet on strings
        p.lift = high * ease(t / 1.5) + Math.sin(t * 4) * 3 * u * ease(t);
        p.angle = Math.sin(t * 3.1) * 0.35 * ease(t);
        p.dir = wave(t, 0.8) ? 1 : -1;
        p.pose = { body: wave(t, 1) ? 'hang' : 'stand', paw: ['up', 'wave', 'wave2'][wave(t, 3, 3)], eyes: t < 1 ? 'wide' : 'dizzy', mouth: wave(t, 2) ? 'wow' : 'open', step: 1 + wave(t, 5, 4) };
        wisps(w, p.x, p.y - p.lift, 0.14);
      });
      p.angle = 0;
      duo.out = true;
      yield* down(p, w);
      yield* answer(p, w, o);
    },
  },
  mecha: {
    by: 'robot', doing: 'being a giant robot', other: 'piloting a giant robot', want: (p, w) => (w.area.height > 95 * w.scale ? 0.45 + (1 - p.needs.fun) * 0.4 : 0),
    * run(p, o, w, duo, first) {
      const u = w.scale;
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      if (!first) {
        yield* rest(p, w, 1, { body: 'sit', eyes: 'wide', mouth: 'wow' }, still);
        yield* ride(p, w, o, duo, { seat: 30, back: 0, pose: (t) => ({ body: 'sit', paw: t % 1.6 < 0.8 ? 'wave2' : 'up', eyes: 'happy', mouth: 'open', ears: 1, tail: wave(t, 5) }) });
        yield* down(p, w, { eyes: 'happy' });
        yield* answer(p, w, o);
        return;
      }
      yield* during(1.1, (t) => { p.stretchTo = 0.12 * ease(t); p.dir = wave(t, 10) ? 1 : -1; p.pose = { body: 'stand', paw: 'up', eyes: 'shut' }; if (w.random() < 0.4) w.above(p, 'spark', { vx: w.between(-30, 30) }); }); // combine!
      p.stretchTo = 0.06;
      for (let t = 0; !duo.on_ && t < 3;) { p.pose = { body: 'stand', eyes: 'happy' }; t += yield; }
      p.dir = p.x > (w.left + w.right) / 2 ? -1 : 1;
      let foot = 0, shots = 0;
      yield* during(6, (t) => {
        const phase = t * 1.5, step = Math.floor(phase * 2);
        if (step !== foot) { foot = step; p.squash = 0.3; o.squash = 0.2; w.puff(p.x + p.dir * 4 * u, p.y, 3); }
        if ((p.x >= w.right && p.dir > 0) || (p.x <= w.left && p.dir < 0)) p.dir *= -1;
        p.x = clamp(p.x + (p.dir * 13 * u) / 60, w.left, w.right);
        const fires = t % 2 > 1.3;
        p.pose = { body: 'stand', walk: 1 + (Math.floor(phase * 8) % 8), eyes: fires ? 'half' : 'open', mouth: fires ? 'open' : 'flat', paw: fires ? 'wave2' : '', tail: 1 };
        if (fires && shots < Math.ceil(t / 2)) { // rocket punch!
          shots++;
          const dir = p.dir, fist = prop(w, duo, { name: 'fist', x: p.x + dir * 16 * u, y: p.y - 20 * u, front: true, step(s, dt) {
            s.x += dir * 130 * u * dt;
            w.bit('spark', s.x - dir * 5 * u, s.y, { vx: -dir * 20, vy: 0, life: 0.25 });
            if (s.age < 0.7 && s.x > w.area.x + 5 * u && s.x < w.area.x + w.area.width - 5 * u) return;
            s.gone = true;
            for (let i = 0; i < 12; i++) w.bit(`puff${1 + (i % 6)}`, s.x, s.y, { vx: w.between(-55, 55), vy: w.between(-70, 20), gravity: 90, life: 1 });
          } });
          w.puff(fist.x, fist.y, 2);
        }
      });
      p.stretchTo = 0;
      duo.off = true;
      p.feel('fun', 0.4); p.feel('company', 0.3);
      yield* rest(p, w, 1.6, { ...JOY, paw: 'up' }, still);
    },
  },
  guess: {
    by: 'ninja', doing: 'playing which one is me', other: 'looking for the real one', want: (p) => 0.45 + (1 - p.needs.fun) * 0.4,
    * run(p, o, w, duo, first) {
      const u = w.scale, gap = 25 * u;
      duo.mid ??= clamp(p.x, w.left + gap + 4 * u, Math.max(w.left + gap + 4 * u, w.right - gap - 4 * u));
      duo.away ??= o.x > p.x === first ? 1 : -1;
      if (duo.mid + duo.away * 58 * u > w.right || duo.mid + duo.away * 58 * u < w.left) duo.away *= -1;
      const seat = clamp(duo.mid + duo.away * 52 * u, w.left, w.right);
      if (!first) {
        yield* goTo(p, w, seat, { run: true, gap: 2, patience: 6 });
        p.dir = -duo.away;
        duo.ready = true;
        for (let t = 0; !duo.pick && t < 14;) { alive(p, w, { body: 'sit', eyes: 'wide', headX: Math.round(Math.sin(t * 5) * 2), lookX: wave(t, 2) ? 1 : -1 }, still); t += yield; }
        p.think('ask', 1.2);
        yield* rest(p, w, 1, { body: 'sit', eyes: 'half', paw: 'lick' }, still);
        const guess = duo.mid + (duo.lucky ? duo.real : duo.wrong) * gap;
        yield* goTo(p, w, guess + duo.away * 16 * u, { gap: 2, patience: 4, pose: { eyes: 'half' } });
        face(p, guess);
        yield* during(0.5, () => { p.pose = { body: 'stand', paw: 'wave2', headX: 2 }; });
        duo.told = true;
        yield* rest(p, w, 0.8, { body: 'stand', eyes: 'wide', mouth: 'wow' }, still);
        yield* answer(p, w, o);
        return;
      }
      yield* goTo(p, w, duo.mid, { run: true, gap: 1 });
      for (let t = 0; !duo.ready && t < 7;) { alive(p, w, { body: 'sit' }, still); t += yield; }
      p.dir = duo.away;
      yield* during(0.7, (t) => { p.pose = { body: 'stand', paw: 'lick', eyes: 'shut', bob: wave(t, 12) }; });
      for (const s of [-1, 0, 1]) cloudOf(w, duo.mid + s * gap, p.y, 5);
      let slots = [0, -1, 1]; // where the real one and the two others are
      const show = (at) => { p.x = duo.mid + at[0] * gap; p.clones = [1, 2].map((i) => ({ x: (at[i] - at[0]) * gap, lift: 0, dir: p.dir })); };
      show(slots);
      yield* during(0.8, () => { p.pose = { body: 'stand', eyes: 'half', paw: 'wave2' }; });
      for (let i = 0; i < 6; i++) { // faster and faster
        const a = Math.floor(w.random() * 3), b = (a + 1 + Math.floor(w.random() * 2)) % 3, next = [...slots], seconds = 0.55 - i * 0.06;
        [next[a], next[b]] = [slots[b], slots[a]];
        yield* during(seconds, (t) => { const k = ease(t / seconds); show(slots.map((s, j) => s + (next[j] - s) * k)); p.pose = { body: 'stand', run: 1 + wave(t, 14, 6), eyes: 'open' }; });
        slots = next;
      }
      show(slots);
      duo.real = slots[0]; duo.wrong = w.pick(slots.slice(1)); duo.lucky = w.random() < 0.55; duo.pick = true;
      for (let t = 0; !duo.told && t < 9;) { p.pose = { body: 'sit', eyes: t % 2 < 1 ? 'happy' : 'open', mouth: 'smile' }; t += yield; }
      for (const s of slots.slice(1)) cloudOf(w, duo.mid + s * gap, p.y, 5);
      p.clones = null;
      if (duo.lucky) { w.above(p, 'star'); yield* leap(p, w, { up: 95, pose: { eyes: 'happy', paw: 'up' } }); } else { w.above(p, 'note'); yield* rest(p, w, 1.4, { body: 'sit', eyes: 'happy', mouth: 'tongue', paw: 'wave' }, still); }
      yield* rest(p, w, 1, JOY, still);
      p.feel('fun', 0.4); p.feel('company', 0.3);
    },
  },
  duel: {
    by: 'ninja', with: 'robot', doing: 'in a very serious duel', other: 'in a very serious duel', want: () => 0.9,
    * run(p, o, w, duo, first) {
      const u = w.scale, half = Math.min(42 * u, (w.right - w.left) / 2), side = first ? duo.side : -duo.side;
      const mid = clamp(duo.x, w.left + half, w.right - half);
      yield* goTo(p, w, mid + side * half, { run: true, gap: 1.5, patience: 7 });
      p.dir = -side;
      duo.ready = (duo.ready ?? 0) + 1;
      for (let t = 0; duo.ready < 2 && t < 7;) { alive(p, w, { body: 'stand' }, still); t += yield; }
      duo.from ??= w.time;
      while (w.time < duo.from + 3.2) { // the wind blows. Nobody moves.
        const t = w.time - duo.from;
        p.pose = { body: 'stand', eyes: t > 2.4 ? 'half' : 'open', mouth: 'flat', tail: Math.sin(t * 5) * 1.5, paw: t > 2.4 ? 'lick' : '', bob: t > 2.8 ? -1 : 0 };
        if (first && w.random() < 0.12) w.bit('puff6', mid - side * (half + 20 * u), p.y - w.between(8, 50) * u, { vx: side * w.between(40, 75), vy: w.between(-4, 9), wave: 16, life: 2 });
        yield;
      }
      w.puff(p.x, p.y, 4);
      yield* during(0.24, (t) => { p.x = mid + side * half * (1 - 2 * ease(t / 0.24)); p.pose = { body: 'stand', run: 5, eyes: 'half', mouth: 'open', paw: 'wave2' }; });
      p.x = mid - side * half;
      if (first) for (let i = 0; i < 9; i++) w.bit(i % 2 ? 'star' : 'spark', mid, p.y - 14 * u, { vx: w.between(-60, 60), vy: w.between(-50, 20), life: 0.5 });
      duo.loser ??= w.random() < 0.5 ? p : o;
      yield* during(1.5, () => { p.pose = { body: 'stand', eyes: 'shut', mouth: 'flat', paw: 'wave2', bob: -1 }; }); // back to back…
      if (duo.loser === p) {
        yield* during(0.7, (t) => { p.angle = Math.sin(t * 9) * 0.2 * t; p.pose = { body: 'stand', eyes: 'wide', mouth: 'wow' }; });
        p.angle = 0; p.squash = 1;
        w.puff(p.x, p.y, 5); w.above(p, 'star');
        yield* rest(p, w, 1.8, { body: 'back', eyes: 'dizzy', mouth: 'open' }, still);
        yield* rest(p, w, 1.2, JOY, still);
      } else {
        yield* rest(p, w, 1.2, { body: 'stand', eyes: 'half', mouth: 'smile' }, still);
        w.above(p, 'alert');
        face(p, mid);
        yield* goTo(p, w, () => (o.duo === duo ? o.x + side * -17 * u * (o.x > p.x ? -1 : 1) * -side : null), { run: true, gap: 4, patience: 3 });
        face(p, o.x);
        yield* rest(p, w, 1, { ...JOY, paw: 'wave2' }, still); // well fought!
      }
      hearts(w, p, 2);
      p.feel('fun', 0.4); p.feel('company', 0.25);
    },
  },
};

/** What they do when they are poked. */
export const pokes = {
  * slime(p, w) { // boing… and a drop comes off
    if (w.random() < 0.5) { const m = mini(w, p, w.pick([-26, 26])); setHome(m); }
    yield* during(1.3, (t) => { p.stretchTo = Math.sin(t * 19) * 0.3 * Math.exp(-t * 2.4); p.angle = Math.sin(t * 13) * 0.12 * Math.exp(-t * 2); p.pose = { body: 'stand', eyes: t < 0.3 ? 'wide' : 'happy', mouth: 'open', tail: Math.sin(t * 19) * 2 }; });
    Object.assign(p, { stretchTo: 0, angle: 0 });
    hearts(w, p, 1);
    yield* rest(p, w, 0.5, JOY, still);
  },
  * ghost(p, w) { // your finger goes right through
    p.fade = 0.18;
    yield* during(0.8, (t) => { p.pose = { body: 'stand', eyes: 'wide', mouth: 'wow', tail: Math.sin(t * 9) * 2 }; wisps(w, p.x, p.y, 0.2); });
    p.fade = 1;
    p.squash = -0.5;
    yield* during(1.1, (t) => { p.pose = { body: 'stand', paw: 'up', eyes: wave(t, 3) ? 'happy' : 'wide', mouth: 'tongue', bob: 2 }; }); // boo!
    hearts(w, p, 1);
  },
  * robot(p, w) { // error… restarting
    p.squash = 1;
    for (let i = 0; i < 4; i++) w.above(p, 'spark', { vx: w.between(-30, 30), vy: -w.between(5, 25) });
    yield* during(0.8, (t) => { p.angle = Math.sin(t * 40) * 0.05; p.pose = { body: 'stand', eyes: 'dizzy', mouth: 'flat', headX: wave(t, 16) }; });
    p.angle = 0;
    yield* during(0.6, () => { p.pose = { body: 'stand', eyes: 'shut', mouth: 'flat', headY: 3 }; });
    w.above(p, 'bulb', { vy: -6 });
    yield* leap(p, w, { up: 75, pose: { eyes: 'love', paw: 'up' } });
  },
  * ninja(p, w) { // that was only a log
    const u = w.scale, x = p.x;
    cloudOf(w, x, p.y, 9);
    let vy = -70 * u, y = p.y - 14 * u;
    const log = { name: 'log', x, y, angle: 0.3, age: 0, gone: false, step(dt) { log.age += dt; vy += 430 * u * dt; y += vy * dt; if (y > w.floor - 4 * u) { y = w.floor - 4 * u; vy *= -0.35; log.angle *= 0.5; } log.y = y; if (log.age > 2.6) { log.gone = true; cloudOf(w, x, w.floor, 3); } } };
    w.scenery.push(log);
    p.fade = 0;
    yield* during(0.6, () => { p.pose = { body: 'stand' }; });
    const to = clamp(x + w.pick([-1, 1]) * 34 * u, w.left, w.right);
    p.x = to === x ? clamp(x + (x > w.left + 40 * u ? -34 : 34) * u, w.left, w.right) : to;
    p.fade = 1;
    cloudOf(w, p.x, p.y, 6);
    face(p, x);
    yield* during(1.4, (t) => { p.pose = { body: 'sit', paw: wave(t, 4) ? 'wave' : 'wave2', eyes: 'happy', mouth: 'tongue' }; }); // missed me!
  },
};
const setHome = (m) => { const step = m.step; m.step = (dt) => { if (m.age > 3) m.home = true; step(dt); }; };
