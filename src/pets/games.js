// The wild games for everyone. See parties.js for how a game works: `g.since(…)` is a clock that all of
// them share, so that everybody is at the same point, also when someone has left.
import { alive, clamp, during, ease, face, goTo, headroom, hearts, leap, prop, rest, settle, toss, wave } from './moves.js';
import { cheer, confetti, gather, spot, together } from './group.js';

const still = { watch: false, tail: 4 };
const JOY = { body: 'sit', eyes: 'happy', mouth: 'open' };
const laugh = (p, seconds) => during(seconds, (t) => { p.pose = { body: 'back', eyes: 'happy', mouth: 'open', step: wave(t, 9), bob: wave(t, 9) }; });
const middle = (w) => (w.left + w.right) / 2;

export const MORE_GAMES = {
  /** Two teams and one rope, until it snaps. */
  bigtug: {
    doing: 'in a tug of war',
    * run(p, w, g) {
      const u = w.scale, n = g.order.length, half = Math.ceil(n / 2), i = g.order.indexOf(p), left = i < half, rank = left ? half - 1 - i : i - half;
      const gap = Math.min(19 * u, (w.right - w.left - 60 * u) / Math.max(1, n)), x0 = clamp(g.x, w.left + 26 * u + half * gap, w.right - 26 * u - (n - half) * gap);
      const place = () => x0 + (left ? -1 : 1) * (20 * u + rank * gap);
      yield* goTo(p, w, place, { run: true, gap: 1.5, patience: 7 });
      p.dir = left ? 1 : -1;
      yield* together(p, w, g, 'rope', { body: 'stand' });
      const pull = () => { const t = g.since('pull'); return (Math.sin(t * 1.9) * 7 + Math.sin(t * 0.83 + 1) * 9) * Math.min(1, t / 1.5); };
      if (!g.rope) {
        const side = (l) => g.members.filter((m) => (g.order.indexOf(m) < half) === l);
        g.rope = prop(w, g, { name: 'cord', x: x0, y: w.floor, dots: () => {
          const all = [...side(true), ...side(false)];
          if (g.snapped || all.length < 2) return [];
          const from = Math.min(...all.map((m) => m.x)) - 6 * u, to = Math.max(...all.map((m) => m.x)) + 6 * u;
          return Array.from({ length: Math.round((to - from) / (3 * u)) }, (_, k) => ({ x: from + k * 3 * u, y: w.floor - 9 * u + Math.sin(w.time * 40 + k) * 0.4 * u }));
        } });
        prop(w, g, { name: 'knot', front: true, x: x0, y: w.floor - 8 * u, step(s) { s.x = x0 + pull() * u; if (g.snapped) s.gone = true; } });
      }
      while (g.since('pull') < 8.5) {
        const t = g.since('pull'), force = pull(), winning = (force < 0) === left && Math.abs(force) > 3;
        p.x = clamp(place() + force * u + Math.sin(t * 21 + i) * 0.7 * u, w.left, w.right);
        p.dir = left ? 1 : -1;
        p.angle = -p.dir * (0.24 + Math.sin(t * 6 + i) * 0.07);
        p.pose = { body: 'stand', paw: 'wave2', walk: 1 + (Math.floor(t * 9 + i) % 8), eyes: winning ? 'happy' : 'shut', mouth: wave(t + i * 0.3, 2) ? 'open' : 'flat', headY: 1 };
        if (w.random() < 0.02) w.above(p, 'drop'); if (w.random() < 0.05) w.bit('dust', p.x, p.y, { vx: p.dir * 25, vy: -6, life: 0.4 });
        yield;
      }
      if (!g.snapped) { g.snapped = true; confetti(w, x0, w.floor - 10 * u, 14); }
      w.above(p, 'alert', { wave: 0 });
      const from = p.x, back = left ? -1 : 1; // and over they go
      yield* during(1.1, (t) => { const k = ease(t / 1.1); p.x = clamp(from + back * k * (26 + rank * 5) * u, w.left, w.right); p.lift = Math.abs(Math.sin(k * Math.PI * 2)) * 12 * u; p.angle = back * k * 4 * Math.PI; p.pose = { body: 'hang', eyes: 'wide', mouth: 'wow', paw: 'up' }; });
      settle(p);
      w.puff(p.x, p.y, 5);
      yield* rest(p, w, 0.9, { body: 'back', eyes: 'dizzy', mouth: 'tongue' }, still);
      yield* laugh(p, 1.8);
    },
  },

  /** Round and round while the music plays, and there is never a chair for everyone. */
  chairs: {
    doing: 'playing musical chairs',
    * run(p, w, g) {
      const u = w.scale, n = g.order.length, rounds = Math.min(4, n - 1), MUSIC = 3.4, SIT = 2.6;
      yield* gather(p, w, g, { gap: 22 });
      const gap = Math.min(25 * u, (w.right - w.left - 20 * u) / n);
      const mid = clamp(g.x, w.left + (n * gap) / 2, w.right - (n * gap) / 2), at = (k, many) => mid + (k - (many - 1) / 2) * gap;
      g.rounds ??= [];
      /** Who is still in, and who gets which chair. */
      const plan = (r) => g.rounds[r] ??= (() => {
        const inside = (r ? g.rounds[r - 1].safe : g.order).filter((m) => g.members.includes(m)), want = Math.max(1, Math.round(n - ((n - 1) * (r + 1)) / rounds)), count = Math.min(want, Math.max(1, inside.length - 1));
        const luck = inside.map((m) => [w.random(), m]).sort((a, b) => a[0] - b[0]).map(([, m]) => m), safe = luck.slice(0, count);
        for (const s of w.scenery) if (s.chair === g) { s.gone = true; w.puff(s.x, w.floor, 3); }
        for (let k = 0; k < count; k++) Object.assign(prop(w, g, { name: 'chair', rooted: true, x: at(k, count), y: w.floor }), { chair: g });
        return { inside, safe: safe.sort((a, b) => g.order.indexOf(a) - g.order.indexOf(b)), count };
      })();
      for (let r = 0; r < rounds; r++) {
        const start = r * (MUSIC + SIT), clock = () => g.since('music') - start;
        while (clock() < 0) { alive(p, w, { body: 'sit' }, still); yield; }
        const { inside, safe, count } = plan(r);
        if (!inside.includes(p)) { // out, so it is the band now
          const beat = () => Math.sin(w.time * 9);
          while (clock() < MUSIC + SIT) { const on = clock() < MUSIC; p.pose = on ? { body: 'sit', eyes: 'shut', mouth: wave(w.time, 3) ? 'open' : 'wow', headX: Math.round(beat() * 2), paw: wave(w.time, 3) ? 'up' : 'wave' } : { body: 'sit', eyes: 'wide', headX: 2 }; if (on && w.random() < 0.05) w.above(p, 'note', { vy: -18, wave: 9 }); yield; }
          continue;
        }
        const k = inside.indexOf(p), wide = Math.max(24 * u, ((count + 1) * gap) / 2 + 12 * u);
        while (clock() < MUSIC) { // round the chairs
          const a = clock() * 1.9 + (k / inside.length) * 2 * Math.PI, x = clamp(mid + Math.cos(a) * wide, w.left, w.right), d = x - p.x;
          p.dir = Math.sin(a) > 0 ? -1 : 1;
          p.x += clamp(d * 5, -90 * u, 90 * u) * (yield);
          p.lift = Math.abs(Math.sin(a * 5)) * 4 * u + Math.max(0, -Math.sin(a)) * 7 * u; // the far side is a little higher
          p.pose = { body: 'stand', walk: 1 + (Math.floor(clock() * 11 + k) % 8), paw: 'up', eyes: wave(clock(), 2) ? 'happy' : 'wide', mouth: 'open' };
          if (w.random() < 0.02) w.above(p, 'note');
        }
        p.lift = 0;
        const seat = safe.indexOf(p);
        w.above(p, 'alert', { wave: 0, life: 0.6 });
        if (seat >= 0) {
          yield* goTo(p, w, at(seat, count), { run: true, gap: 3, patience: 1 });
          const from = p.x;
          yield* during(0.25, (t) => { const q = ease(t / 0.25); p.x = from + (at(seat, count) - from) * q; p.lift = (12 * q + Math.sin(q * Math.PI) * 8) * u; p.pose = { body: 'hang', eyes: 'wide', mouth: 'open' }; });
          p.squash = 0.6;
          while (clock() < MUSIC + SIT - 0.15) { p.lift = 12 * u; p.pose = { body: 'sit', eyes: 'happy', mouth: 'open', paw: wave(clock(), 5) ? 'up' : '' }; yield; }
          p.lift = 0;
        } else { // sits down where a chair was a moment ago
          yield* goTo(p, w, at(Math.floor(w.random() * count), count) + 8 * u, { run: true, gap: 3, patience: 0.8 });
          yield* leap(p, w, { up: 50, now: true, pose: { eyes: 'wide', mouth: 'wow' } });
          p.squash = 1.3; w.puff(p.x, p.y, 6);
          for (let s = 0; s < 3; s++) w.above(p, 'star', { wave: 12 });
          yield* rest(p, w, 0.7, { body: 'back', eyes: 'dizzy', mouth: 'wow' }, still);
          const side = g.order.indexOf(p) < n / 2 ? -1 : 1;
          yield* goTo(p, w, () => clamp(mid + side * (wide + (18 + (g.order.indexOf(p) % 3) * 13) * u), w.left, w.right), { gap: 4, patience: 2, pose: { eyes: 'sad', headY: 2 } });
        }
      }
      p.lift = 0;
      if (g.rounds.at(-1)?.safe[0] === p) { p.wears = { name: 'crown', until: w.time + 50 }; yield* cheer(p, w, 3); } else { yield* during(1.8, (t) => { p.pose = { body: 'sit', paw: wave(t, 7) ? 'up' : 'wave2', eyes: 'happy', mouth: 'open' }; }); }
    },
  },

  /** A cardboard train, with a looping in the track. */
  train: {
    doing: 'riding the cardboard train',
    * run(p, w, g) {
      const u = w.scale, long = w.right - w.left;
      g.row ??= [g.lead, ...g.order.filter((m) => m !== g.lead)];
      const n = g.row.length, gap = Math.min(27 * u, (long * 0.55) / n), k = g.row.indexOf(p), R = Math.min(26, headroom(w) / 2 - 2) * u, loops = R > 12 * u && long > n * gap + 60 * u;
      const start = w.left + (n - 1) * gap + 6 * u, end = w.right - 8 * u, top = start + (end - start) * 0.5, round = loops ? 2 * Math.PI * R : 0, whole = end - start + round;
      /** Where something is that has come `s` along the track. */
      const track = (s) => {
        const x = start + s;
        if (!loops || x < top) return { x: Math.min(x, end), y: 0, angle: 0 };
        const a = (x - top) / R;
        if (a < 2 * Math.PI) return { x: top + Math.sin(a) * R, y: (1 - Math.cos(a)) * R, angle: -a };
        return { x: Math.min(x - round, end), y: 0, angle: 0 };
      };
      yield* goTo(p, w, start - k * gap, { run: true, gap: 1.5, patience: 7 });
      p.dir = 1;
      yield* together(p, w, g, 'aboard', { body: 'stand' });
      const speed = clamp(whole / 9, 40 * u, 95 * u), far = () => { const t = Math.max(0, g.since('ride') - 1.2); return Math.min(whole, speed * (t - Math.min(t, 1.5) + Math.min(t, 1.5) ** 2 / 3)); };
      const place = (m) => track(far() - m * gap);
      const lifted = 7;
      prop(w, g, { name: k ? 'wagon' : 'loco', front: true, x: p.x, y: w.floor - 10 * u, step(s) {
        if (!g.members.includes(p)) { s.angle += 0.1; s.y = Math.min(w.floor - 8 * u, s.y + u); return; }
        const at = place(k), high = k ? 9 : 12, crash = g.crashed ? Math.sin(s.age * 30 + k) * 0.1 : 0;
        s.x = at.x + Math.sin(at.angle) * high * u; s.y = w.floor - at.y - Math.cos(at.angle) * high * u; s.angle = at.angle + crash;
        if (!k && w.random() < 0.35 && far() < whole) w.bit('smoke', s.x + 8 * u * Math.cos(at.angle), s.y - 13 * u * Math.cos(at.angle), { vx: -14, vy: -22, wave: 6, life: 1 });
      } });
      w.puff(p.x, p.y, 4);
      if (!k) p.wears = { name: 'partyhat', until: w.time + 25 };
      for (let t = 0; far() < whole && t < 30;) {
        const at = place(k), up = 13 * u; // it turns about its middle
        p.dir = 1;
        p.angle = at.angle;
        p.x = clamp(at.x + Math.sin(at.angle) * (up + lifted * u), w.left, w.right);
        p.lift = Math.max(0, at.y + Math.cos(at.angle) * (up + lifted * u) - up) + (at.angle ? 0 : Math.abs(Math.sin(w.time * 12 + k)) * u);
        const wild = Math.abs(at.angle) > 0.5;
        p.pose = { body: 'sit', paw: wild || wave(w.time + k * 0.3, 1.5) ? 'up' : 'wave', eyes: wild ? 'wide' : 'happy', mouth: wild ? 'wow' : 'open', tail: wave(w.time, 6) * 2 };
        if (!k && w.random() < 0.02) w.above(p, 'note');
        t += yield;
      }
      if (!g.crashed) { g.crashed = true; confetti(w, end, w.floor - 14 * u, 24); }
      p.angle = 0; w.above(p, 'star');
      const from = p.x;
      yield* during(0.8, (t) => { const q = ease(t / 0.8); p.x = clamp(from + (k * gap * 0.35 + 6 * u) * q, w.left, w.right); p.lift = (lifted * (1 - q) + Math.sin(q * Math.PI) * 26) * u; p.angle = q * 2 * Math.PI; p.pose = { body: 'hang', eyes: 'wide', mouth: 'wow', paw: 'up' }; }); // the end of the line
      settle(p);
      p.squash = 1;
      yield* rest(p, w, 1, { body: 'back', eyes: 'dizzy' }, still);
      yield* cheer(p, w, 1); // again!
    },
  },

  /** One is suddenly very big, and there is a city in the way. Being tickled is its only weakness. */
  giant: {
    doing: 'playing giants',
    * run(p, w, g) {
      const u = w.scale, most = clamp((w.area.height / u - 6) / 36, 1.15, 3), big = p === g.lead;
      const others = g.order.filter((m) => m !== g.lead), i = others.indexOf(p), room = w.right - w.left, wide = Math.min(140 * u, room * 0.7);
      g.way ??= g.x > middle(w) ? -1 : 1;
      g.home ??= clamp(g.x - g.way * wide * 0.5, w.left + 4 * u, w.right - 4 * u);
      const city = (k) => clamp(g.home + g.way * (0.42 + k * 0.2) * wide, w.left, w.right);
      yield* goTo(p, w, big ? g.home : () => clamp(g.home + g.way * (wide * 0.35 + ((i + 0.5) / others.length) * wide * 0.65), w.left, w.right), { run: true, gap: 2, patience: 7 });
      p.dir = big ? g.way : -g.way;
      yield* together(p, w, g, 'city');
      if (big) {
        g.houses = [0, 1, 2, 3].map((k) => { w.puff(city(k), w.floor, 4); return prop(w, g, { name: ['house1', 'house2', 'house3', 'house2'][k], rooted: true, x: city(k), y: w.floor, step(s, dt) {
          if (s.hit === undefined) return;
          s.hit += dt; s.angle = g.way * ease(s.hit / 0.5) * 1.35; // cardboard falls over nicely
          if (s.hit > 0.45 && !s.down) { s.down = true; for (let q = 0; q < 6; q++) w.puff(s.x + g.way * q * 5 * u, w.floor, 2); }
        } }); });
        yield* rest(p, w, 0.8, { body: 'sit', eyes: 'half', mouth: 'smile' }, still);
        for (let k = 1; k <= 4; k++) { p.size = 1 + ((most - 1) * k) / 4; p.squash = 0.7; w.puff(p.x, p.y, 7); yield* rest(p, w, 0.5, { body: 'stand', eyes: k > 2 ? 'happy' : 'wide', mouth: 'wow', paw: 'up' }, still); }
        g.panic = true;
        for (const [k, house] of g.houses.entries()) {
          const from = p.x, to = city(k) - g.way * 8 * u;
          for (const step of [0.5, 1]) {
            const a = from + (to - from) * (step - 0.5), b = from + (to - from) * step;
            yield* during(0.6, (t) => { const q = ease(t / 0.6); p.x = clamp(a + (b - a) * q, w.left, w.right); p.lift = Math.sin(q * Math.PI) * 7 * u; p.angle = Math.sin(q * Math.PI) * 0.06; p.pose = { body: 'stand', walk: 1 + Math.floor(q * 7), paw: 'up', eyes: 'half', mouth: 'open' }; });
            p.lift = 0; p.squash = 0.4;
            for (const m of g.members) if (m !== p && !m.lift) m.squash = 0.9;
            for (const s of [-1, 1]) w.bit('dust', p.x + s * 14 * u, p.y, { vx: s * 45, vy: -10, life: 0.6 });
          }
          house.hit = 0;
          yield* during(0.7, (t) => { p.pose = { body: 'stand', paw: wave(t, 6) ? 'wave' : 'up', eyes: 'happy', mouth: 'wow', headY: -2 }; if (w.random() < 0.2) w.bit('note', p.x + p.dir * 14 * u, p.y - 20 * most * u, { vx: p.dir * 40, vy: -8, wave: 5 }); }); // rawr
        }
        g.tickle = true;
        for (let t = 0; (g.tickling ?? 0) < Math.max(1, g.members.length - 1) && t < 4;) { alive(p, w, { body: 'stand', eyes: 'wide', headY: 2, lookY: 1 }, still); t += yield; }
        yield* during(3, (t) => { p.pose = { body: 'back', eyes: 'happy', mouth: 'open', step: wave(t, 11), bob: wave(t, 11) }; p.angle = Math.sin(t * 13) * 0.05; if (w.random() < 0.1) w.above(p, 'heart', { vx: w.between(-30, 30) }); }); // no, not the feet!
        p.angle = 0;
        while (p.size > 1.02) { p.size = Math.max(1, p.size - most / 7); p.squash = 0.5; w.above(p, 'huff', { vx: w.between(-30, 30), vy: -25 }); yield* rest(p, w, 0.22, { body: 'back', eyes: 'happy', mouth: 'wow' }, still); }
        p.size = 1; g.over = true;
        hearts(w, p, 3);
        yield* rest(p, w, 1.5, JOY, still);
        return;
      }
      p.size = 0.7; // that makes the giant bigger still
      for (let t = 0; !g.panic && t < 6;) { face(p, g.lead.x); alive(p, w, g.lead.size > 1.5 ? { body: 'lie', eyes: 'wide', ears: 1, bob: wave(t, 13), lookY: -1 } : { body: 'sit', eyes: 'wide', mouth: 'open' }, still); t += yield; }
      const calm = w.between(0, 1);
      for (let t = 0; !g.tickle && !g.over && g.members.includes(g.lead) && t < 16;) { // run! no, the other way!
        const began = w.time;
        yield* goTo(p, w, clamp(g.lead.x + g.way * w.between(25, 130) * u, w.left, w.right), { run: true, gap: 4, patience: 1.1, pose: { eyes: 'wide', mouth: 'wow', paw: 'up' } });
        if (w.random() < 0.35 + calm * 0.2) { face(p, g.lead.x); toss(w, 'pillow', p, g.lead, (o) => { o.squash = 0.3; w.bit('feather', o.x, o.y - 20 * u, { wave: 14, vy: 8 }); }, { high: 40 }); yield* rest(p, w, 0.4, { body: 'stand', paw: 'up', eyes: 'half' }, still); } else yield* rest(p, w, 0.25, { body: 'lie', eyes: 'shut', ears: 1 }, still);
        t += w.time - began + 0.01;
      }
      if (g.members.includes(g.lead)) {
        yield* goTo(p, w, () => clamp(g.lead.x + (i % 2 ? -1 : 1) * (12 + Math.floor(i / 2) * 7) * u, w.left, w.right), { run: true, gap: 3, patience: 3 });
        face(p, g.lead.x);
        g.tickling = (g.tickling ?? 0) + 1;
        for (let t = 0; !g.over && g.members.includes(g.lead) && t < 9;) { p.pose = { body: 'stand', paw: ['wave', 'wave2', 'lick'][wave(t + i, 11, 3)], eyes: 'happy', mouth: 'open', bob: wave(t, 7) }; t += yield; }
      }
      p.size = 1;
      yield* cheer(p, w, 1);
    },
  },

  /** Everyone gets a moment in the light, and points from the jury. */
  talent: {
    doing: 'in a talent show',
    * run(p, w, g) {
      const u = w.scale, LONG = 6.4, n = g.order.length;
      g.acts ??= [g.lead, ...g.order.filter((m) => m !== g.lead).sort(() => w.random() - 0.5)].slice(0, 5);
      g.side ??= g.x > middle(w) ? 1 : -1;
      const wide = Math.min(20 * u, (w.right - w.left - 75 * u) / n), stage = clamp(g.x + g.side * ((n * wide) / 2 + 10 * u), w.left + 34 * u, w.right - 34 * u);
      const seat = () => clamp(stage - g.side * (38 * u + g.order.indexOf(p) * wide), w.left, w.right);
      yield* goTo(p, w, seat, { run: true, gap: 2, patience: 7 });
      p.dir = g.side;
      yield* together(p, w, g, 'seats');
      if (!g.light) {
        g.light = prop(w, g, { name: 'spot2', x: stage, y: w.floor - 2 * u });
        prop(w, g, { name: 'light0', back: true, x: stage, y: 0, dots: () => Array.from({ length: Math.min(6, Math.floor(headroom(w) / 12) + 2) }, (_, k, many = Math.min(6, Math.floor(headroom(w) / 12) + 2)) => ({ name: `light${k}`, x: stage, y: w.floor - (many - k) * 12 * u + 4 * u })) });
      }
      const high = headroom(w, 45);
      for (const [k, star] of g.acts.entries()) {
        const clock = () => g.since('show') - k * LONG;
        while (clock() < 0) { alive(p, w, { body: 'sit' }, still); yield; }
        if (star === p) {
          yield* goTo(p, w, stage, { run: true, gap: 1.5, patience: 2.2, pace: 1.3 });
          const began = clock();
          p.dir = -g.side;
          const what = k % 5;
          let juggled = null;
          if (what === 0) juggled = [0, 1, 2].map((b) => prop(w, g, { name: ['ball', 'cookie', 'gem'][b], front: true, x: p.x, y: p.y, step(s) { if (g.juggles !== p) { s.gone = true; return; } const a = w.time * 5.5 + (b * 2 * Math.PI) / 3; s.x = p.x + Math.cos(a) * 15 * u; s.y = p.y - p.lift - (32 + Math.sin(a) * 12) * u; s.angle = a; } }));
          if (juggled) g.juggles = p;
          while (clock() < 4.7) {
            const t = clock() - began;
            if (what === 0) { p.lift = Math.abs(Math.sin(t * 5)) * 3 * u; p.pose = { body: 'stand', paw: wave(t, 6) ? 'up' : 'wave', lookY: -1, eyes: 'wide', mouth: 'smile', step: 1 + wave(t, 6, 4) }; } // juggles
            if (what === 1) { p.holds = { name: 'mic', x: 13, y: -12 }; p.stretchTo = Math.sin(t * 3) * 0.12; p.pose = { body: 'stand', eyes: 'shut', mouth: wave(t, 4, 3) ? 'wow' : 'open', headY: -2, paw: 'up' }; if (w.random() < 0.12) w.above(p, 'note', { vx: w.between(-30, 30), vy: -24, wave: 12 }); } // sings from the heart
            if (what === 2) { const q = clamp((t - 0.2) / 2.2, 0, 1); p.lift = Math.sin(q * Math.PI) * high * u; p.angle = q * 8 * Math.PI; p.pose = { body: 'hang', paw: 'up', eyes: 'happy', mouth: 'open' }; if (w.random() < 0.3) w.bit('star', p.x, p.y - p.lift - 12 * u, { vx: w.between(-30, 30), life: 0.6 }); } // four somersaults
            if (what === 3) { const q = Math.floor(t * 1.3) % 3; p.size = [0.45, 1, 1.6][q] * (headroom(w) < 30 && q === 2 ? 0.7 : 1); p.pose = { body: 'stand', paw: 'up', eyes: 'half', mouth: 'smile' }; if (w.random() < 0.1) w.bit('star', p.x + w.between(-14, 14) * u, p.y - 16 * u, {}); } // small, medium, large
            if (what === 4) { p.angle = Math.PI; p.lift = 2 * u + Math.abs(Math.sin(t * 7)) * 4 * u; p.x = stage + Math.sin(t * 2.5) * 11 * u; p.pose = { body: 'hang', step: wave(t, 7), eyes: 'happy', mouth: 'tongue' }; } // walks on its hands
            yield;
          }
          Object.assign(p, { lift: 0, angle: 0, stretchTo: 0, size: 1, holds: null });
          g.juggles = null;
          yield* during(0.7, (t) => { p.pose = { body: 'stand', headY: Math.round(ease(t * 3) * 4), eyes: 'happy' }; }); // a bow
          while (clock() < LONG - 0.8) { p.pose = { ...JOY, paw: 'up' }; yield; }
          w.above(p, 'heart');
          yield* goTo(p, w, seat, { run: true, gap: 3, patience: 2 });
          p.dir = g.side;
          continue;
        }
        const points = w.pick(['card10', 'card10', 'card9', 'card9', 'card3']), i = g.order.indexOf(p), jury = i % Math.ceil(n / 4) === 0;
        while (clock() < LONG - 0.9) {
          const t = clock();
          face(p, stage);
          if (t < 4.7) alive(p, w, { body: 'sit', eyes: t > 2.4 ? 'wide' : 'happy', lookY: star.lift > 15 * u ? -1 : 0, mouth: 'open', headX: 1 }, still);
          else if (jury) { p.holds = { name: points, x: 11, y: -26 + Math.max(0, 5 - t) * 40 }; p.pose = { body: 'sit', paw: 'up', eyes: points === 'card3' ? 'half' : 'happy', mouth: points === 'card3' ? 'flat' : 'open' }; } else p.pose = { body: 'sit', paw: wave(t, 7) ? 'up' : 'wave2', eyes: 'happy', mouth: 'open' };
          yield;
        }
        p.holds = null;
      }
      yield* together(p, w, g, 'end', JOY, 3);
      yield* cheer(p, w); // they all win
    },
  },

  /** Feathers everywhere. */
  pillow: {
    doing: 'in a pillow fight',
    * run(p, w, g) {
      const u = w.scale;
      yield* gather(p, w, g, { gap: 34 });
      const burst = (o, n = 6) => { for (let k = 0; k < n; k++) w.bit('feather', o.x, o.y - o.lift - 16 * u, { vx: w.between(-40, 40), vy: -w.between(5, 45), gravity: 32, wave: 16, life: w.between(1.4, 2.6) }); };
      g.hit ??= {};
      let seen = 0;
      yield* during(0.7, () => { p.holds = { name: 'pillow', x: 6, y: -30 }; p.pose = { body: 'stand', paw: 'up', eyes: 'half', mouth: 'smile' }; }); // you wouldn't…
      while (g.since('fight') < 11) {
        const hit = g.hit[p.id] ?? 0;
        if (hit > seen) { // …you would
          seen = hit;
          p.holds = null; p.squash = 1;
          const from = p.x, way = g.from_?.[p.id] ?? 1;
          if (w.random() < 0.4) { yield* during(0.6, (t) => { const k = ease(t / 0.6); p.x = clamp(from + way * 20 * k * u, w.left, w.right); p.lift = Math.sin(k * Math.PI) * 14 * u; p.angle = way * k * 2 * Math.PI; p.pose = { body: 'hang', eyes: 'wide', mouth: 'wow' }; }); settle(p); }
          yield* rest(p, w, 0.4, { body: 'back', eyes: 'dizzy', mouth: 'tongue' }, still);
          continue;
        }
        const others = g.members.filter((m) => m !== p), o = w.pick(others);
        if (!o) return;
        face(p, o.x);
        p.holds = { name: 'pillow', x: -4, y: -24, angle: -0.5 };
        if (Math.abs(o.x - p.x) < 30 * u && w.random() < 0.6) { // whack
          yield* goTo(p, w, () => o.x - p.dir * 17 * u, { run: true, gap: 4, patience: 0.6, pose: { eyes: 'wide', mouth: 'open' } });
          face(p, o.x);
          yield* during(0.35, (t) => { const k = ease(t / 0.35); p.holds = { name: 'pillow', x: -4 + k * 20, y: -26 + k * 14, angle: -0.6 + k * 1.8 }; p.pose = { body: 'stand', paw: k < 0.5 ? 'up' : 'wave2', eyes: 'shut', mouth: 'open', headX: Math.round(k * 2) }; });
          if (Math.abs(o.x - p.x) < 26 * u && g.members.includes(o)) { g.hit[o.id] = w.time; (g.from_ ??= {})[o.id] = p.dir; burst(o); }
        } else {
          yield* during(0.3, () => { p.pose = { body: 'stand', paw: 'up', eyes: 'half', mouth: 'smile', headX: -1 }; });
          p.holds = null; p.squash = 0.4;
          toss(w, 'pillow', p, o, (q) => { burst(q); if (g.members.includes(q)) { g.hit[q.id] = w.time; (g.from_ ??= {})[q.id] = Math.sign(q.x - p.x) || 1; } });
          yield* rest(p, w, 0.4, { body: 'stand', paw: 'wave2', eyes: 'happy', mouth: 'open' }, still);
          if (w.random() < 0.4) yield* goTo(p, w, clamp(p.x + w.between(-40, 40) * u, w.left, w.right), { run: true, gap: 3, patience: 0.8 });
        }
        yield;
      }
      p.holds = null;
      burst(p, 9);
      yield* rest(p, w, 0.3 + w.random() * 0.5, { body: 'sit', eyes: 'half', mouth: 'tongue' }, still); // out of breath
      yield* laugh(p, 1.6);
      yield* during(1.6, (t) => { p.pose = { body: 'lie', eyes: t < 0.6 ? 'half' : 'shut', headY: 2 }; }); // on the feathers one sleeps well
    },
  },

  /** Three, two, one… and there is no gravity out there. */
  space: {
    doing: 'on a trip into space',
    * run(p, w, g) {
      const u = w.scale, i = g.order.indexOf(p), n = g.order.length, high = headroom(w, 110);
      g.pad ??= clamp(g.x, w.left + 24 * u, w.right - 24 * u);
      const side = p.x < g.pad ? -1 : 1;
      if (!g.rocket) {
        w.puff(g.pad, w.floor, 9);
        g.rocket = prop(w, g, { name: 'rocket', x: g.pad, y: w.floor - 29 * u, front: true, speed: 0, step(s, dt) {
          const wait = g.count === undefined ? 0 : w.time - g.count;
          if (g.count === undefined) return;
          if (wait < 2.2) { s.angle = Math.sin(w.time * 50) * 0.03 * (wait / 2.2) * 1.5; if (w.random() < 0.6) w.bit('smoke', s.x + w.between(-12, 12) * u, w.floor - 2 * u, { vx: w.between(-50, 50), vy: -w.between(2, 14), life: 0.9 }); return; }
          s.speed += 210 * u * dt; s.y -= s.speed * dt; s.angle = Math.sin(w.time * 20) * 0.03;
          g.flame ??= prop(w, g, { name: 'rocketfire1', front: true, x: s.x, y: s.y, step(f) { f.name = wave(w.time, 14) ? 'rocketfire1' : 'rocketfire2'; f.x = s.x; f.y = s.y + 38 * u; if (s.gone) f.gone = true; } });
          for (let k = 0; k < 2; k++) w.bit('smoke', s.x + w.between(-5, 5) * u, s.y + 44 * u, { vx: w.between(-18, 18), vy: 20, life: 0.8 });
          if (s.y < w.area.y - 40 * u) { s.gone = true; g.away = true; }
        } });
      }
      yield* goTo(p, w, () => g.pad + side * (24 + Math.floor(i / 2) * 7) * u, { run: true, gap: 3, patience: 7 });
      yield* rest(p, w, i * Math.min(0.35, 2.4 / n), { body: 'sit', lookY: -1, eyes: 'wide', mouth: 'open' }, still);
      const from = p.x; // all aboard
      yield* during(0.6, (t) => { const k = ease(t / 0.6); p.x = from + (g.pad - from) * k; p.lift = (Math.sin(k * Math.PI) * 16 + 24 * k) * u; p.size = 1 - 0.7 * k; p.pose = { body: 'hang', paw: 'up', eyes: 'happy', mouth: 'open' }; });
      p.fade = 0; p.lift = 0;
      (g.in ??= new Set()).add(p);
      for (let t = 0; !g.members.every((m) => g.in.has(m)) && t < 9;) t += yield;
      g.count ??= w.time;
      if (!g.counts) g.counts = [0, 1, 2].map((k) => { const at = g.count + k * 0.7; return prop(w, g, { name: ['puff1', 'puff2', 'puff4'][k], front: true, x: -999, y: 0, step(s) { const on = w.time > at && w.time < at + 0.6; s.x = on ? g.pad + 26 * u : -999; s.y = w.floor - 45 * u; } }); });
      for (let t = 0; !g.away && t < 6;) t += yield;
      if (!g.sky) { // up there
        g.sky = true;
        const some = (name, x, y, spin = 0) => prop(w, g, { name, x: w.left + x * (w.right - w.left), y: w.floor - y * high * u, step(s) { s.angle = Math.sin(w.time * 0.6 + x * 9) * spin; if (g.landing) s.gone = true; } });
        some('planet', 0.14, 0.9, 0.2); some('earth', 0.86, 0.75, 0.1); some('fullmoon', 0.5, 1.12);
        for (let k = 0; k < 16; k++) some(k % 3 ? 'spark' : 'star', w.random(), w.between(0.15, 1.25), 0.4);
      }
      const span = Math.min(w.right - w.left, Math.max(150 * u, n * 34 * u)), mid = clamp(g.pad, w.left + span / 2, w.right - span / 2), x0 = mid + ((i + 0.5) / n - 0.5) * span, turn = i * 1.7;
      Object.assign(p, { fade: 1, size: 1 });
      const drift = (t) => ({ x: clamp(x0 + Math.sin(t * 0.6 + turn) * 20 * u, w.left, w.right), y: Math.max(2, high * (0.5 + 0.4 * Math.sin(t * 0.75 + turn * 2))) });
      while (g.since('space') < 9) { // swimming, somersaults, chasing the stars
        const t = g.since('space'), at = drift(t);
        p.x = at.x; p.lift = at.y * u;
        p.angle = Math.sin(t * 0.5 + turn) * 2.4;
        p.dir = Math.cos(t * 0.6 + turn) > 0 ? 1 : -1;
        p.pose = { body: 'hang', step: wave(t + i, 2.4), paw: wave(t + i, 1.2) ? 'up' : 'wave', eyes: wave(t + i, 0.5) ? 'wide' : 'love', mouth: wave(t + i, 0.7) ? 'wow' : 'open', tail: Math.sin(t * 2 + i) * 2 };
        if (w.random() < 0.012) w.bit('soap2', p.x, p.y - p.lift - 12 * u, { vy: -6, wave: 5, life: 1.5 });
        yield;
      }
      g.landing = true;
      const top = p.lift, x = p.x, long = 3 + (i % 3) * 0.35; // home, by umbrella
      yield* during(long, (t) => { const k = t / long; p.lift = top * (1 - k); p.angle = Math.sin(t * 2.4 + turn) * 0.22 * (1 - k * 0.6); p.x = clamp(x + Math.sin(t * 1.8 + turn) * 9 * u, w.left, w.right); p.holds = { name: 'umbrella', x: 8, y: -34 }; p.pose = { body: 'hang', paw: 'up', eyes: 'happy', mouth: 'open' }; });
      Object.assign(p, { holds: null, lift: 0, angle: 0, squash: 0.7 });
      yield* cheer(p, w, 2);
    },
  },

  /** They are the dominoes. */
  domino: {
    doing: 'being dominoes',
    * run(p, w, g) {
      const u = w.scale, n = g.order.length, i = g.order.indexOf(p), gap = 19;
      yield* goTo(p, w, () => spot(p, w, g, gap), { run: true, gap: 1.5, patience: 7 });
      p.dir = 1;
      yield* together(p, w, g, 'row', { body: 'stand' });
      const pause = Math.min(0.2, 1.8 / n), sweep = pause * n + 0.6, last = i === n - 1;
      const stiff = (extra = {}) => { p.dir = 1; p.pose = { body: 'stand', eyes: 'wide', mouth: 'flat', tail: 0, ...extra }; };
      const fallen = (clock, order) => ease((clock - order * pause) / 0.35);
      while (g.since('stand') < 1.3) { stiff({ eyes: i ? 'wide' : 'half' }); yield; } // nobody moves…
      while (g.since('first') < sweep + 1.6) { // …and one little push
        const t = g.since('first'), k = last ? 0 : fallen(t, i);
        p.angle = k * 1.12; p.lift = k * 1.5 * u;
        if (last && t > sweep - 0.7) p.angle = Math.sin((t - sweep + 0.7) * 11) * 0.22 * Math.exp(-(t - sweep + 0.7) * 0.8); // it wobbles, and stays
        stiff(k > 0.9 ? { eyes: 'shut' } : i ? {} : { paw: 'wave2', eyes: 'happy' });
        if (k > 0.98 && !p.recent.fell) { p.recent.fell = 1; w.bit('dust', p.x + 14 * u, p.y, { vx: 20 }); }
        yield;
      }
      delete p.recent.fell;
      while (g.since('look') < 1.4) { // all eyes on the last one
        const t = g.since('look');
        if (last) stiff({ eyes: t < 0.7 ? 'happy' : 'shut', mouth: t < 0.7 ? 'open' : 'wow', headY: t < 0.7 ? 0 : -2 }); else stiff({ eyes: 'open', lookX: 1 });
        yield;
      }
      if (last) { w.above(p, 'huff', { vx: -40 }); for (let k = 0; k < 5; k++) w.bit('puff3', p.x - 12 * u, p.y - 16 * u, { vx: -w.between(20, 70), vy: w.between(-20, 10), life: 0.5 }); } // achoo!
      const was = last ? 0 : 1.12;
      while (g.since('back') < sweep + 0.9) { // so they all go the other way
        const k = fallen(g.since('back'), n - 1 - i);
        p.angle = was + (-1.12 - was) * k; p.lift = (last ? k : 1 - Math.sin(k * Math.PI) * 0.6) * 1.5 * u;
        stiff({ eyes: k > 0.9 ? 'dizzy' : 'wide', mouth: k > 0.1 ? 'wow' : 'flat' });
        yield;
      }
      const from = p.angle;
      yield* during(0.4, (t) => { p.angle = from * (1 - ease(t / 0.4)); p.pose = { body: 'stand', eyes: 'happy', mouth: 'open' }; });
      settle(p);
      confetti(w, p.x, p.y - 20 * u, 4);
      yield* laugh(p, 1.8);
      yield* cheer(p, w, 1);
    },
  },
};
