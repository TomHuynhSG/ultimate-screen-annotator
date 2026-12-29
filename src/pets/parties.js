// What pets do with everyone together. Each pet plays its own part of the same script. A party has
//   members: who is still in it    order: from left to right    lead: the one with the idea
// Whoever is called away just leaves; the others go on while there are enough of them.
import { PARTY_LIST } from '../shared/pets.js';
import { answer, firework } from './friends.js';
import { alive, clamp, down, during, ease, face, goTo, hearts, leap, prop, rest, sleep, stretch, wave } from './moves.js';

const still = { watch: false, tail: 4 };
const JOY = { body: 'sit', eyes: 'happy', mouth: 'open' };

export function createParty(w, pets, lead, min) {
  const game = {
    on: true, began: w.time, lead, order: [...pets].sort((a, b) => a.x - b.x), members: [...pets], from: {}, here: {},
    x: clamp(pets.reduce((sum, p) => sum + p.x, 0) / pets.length, w.left + 30 * w.scale, w.right - 30 * w.scale),
    leave(p) {
      game.members = game.members.filter((m) => m !== p);
      if (game.members.length < min) game.on = false;
    },
    /** Seconds since someone first asked for this moment. */
    since(what) { game.from[what] ??= w.time; return w.time - game.from[what]; },
  };
  return game;
}

/** A place in a row that fits the room there is. */
function spot(p, w, g, gap = 24, list = g.order) {
  const u = w.scale, n = list.length, wide = Math.min(gap * u, (w.right - w.left) / Math.max(1, n - 1));
  const start = clamp(g.x - (wide * (n - 1)) / 2, w.left, w.right - wide * (n - 1));
  return start + wide * list.indexOf(p);
}

/** Until everybody has come this far. */
function* together(p, w, g, what, pose = { body: 'sit' }, patience = 7) {
  (g.here[what] ??= new Set()).add(p);
  for (let t = 0; t < patience && !g.members.every((m) => g.here[what].has(m));) { alive(p, w, pose, still); t += yield; }
}

function* gather(p, w, g, { gap = 24, looking = null, list = g.order } = {}) {
  yield* goTo(p, w, () => spot(p, w, g, gap, list), { run: true, gap: 1.5, patience: 7 });
  p.dir = looking ?? (p.x < g.x ? 1 : -1);
  yield* together(p, w, g, 'row');
}

function confetti(w, x, y, n = 8) {
  for (let i = 0; i < n; i++) w.bit(`puff${1 + (i % 6)}`, x, y, { vx: w.between(-45, 45), vy: -w.between(40, 95), gravity: 110, wave: 8, life: w.between(1, 1.8) });
}

/** Everyone up at once, more than once. */
function* cheer(p, w, times = 2) {
  confetti(w, p.x, p.y - 26 * w.scale, 7);
  for (let i = 0; i < times; i++) yield* leap(p, w, { up: w.between(80, 120), pose: { eyes: 'happy', paw: 'up' } });
  yield* rest(p, w, 0.8, { ...JOY, paw: 'up' }, still);
}

function enjoyed(p, w, g) {
  p.feel('fun', 0.4); p.feel('company', 0.45);
  for (const m of g.members) if (m !== p) w.closer(p, m, 0.02);
}

const GAMES = {
  /** One behind the other, all along the ground, with a hop in every step. */
  conga: {
    doing: 'in a conga line',
    * run(p, w, g) {
      const u = w.scale, gap = 23, speed = 21, long = Math.max(1, w.right - w.left);
      g.head ??= clamp(g.x + (g.order.length * gap * u) / 2, w.left, w.right) - w.left;
      const place = () => g.members.sort((a, b) => g.order.indexOf(b) - g.order.indexOf(a)).indexOf(p); // the one in front first
      const at = (far) => { const k = (((g.head + far) % (2 * long)) + 2 * long) % (2 * long); return k < long ? [w.left + k, 1] : [w.right - (k - long), -1]; };
      yield* goTo(p, w, () => at(-place() * gap * u)[0], { run: true, gap: 1.5, patience: 7 });
      p.dir = 1;
      yield* together(p, w, g, 'row');
      let mine = place();
      while (g.since('dance') < 13) {
        const t = g.since('dance');
        mine += (place() - mine) * 0.06; // closes the gap when someone leaves
        const [x, dir] = at((t * speed - mine * gap) * u), beat = t * 1.6 - mine * 0.12;
        p.x = x; p.dir = dir;
        const kick = Math.floor(beat) % 4 === 3, up = Math.abs(Math.sin(beat * Math.PI));
        p.lift = up * (kick ? 8 : 3) * u;
        p.angle = kick ? -dir * 0.22 * up : Math.sin(beat * Math.PI) * 0.09;
        p.stretchTo = up * 0.07;
        p.pose = { body: 'stand', walk: 1 + (Math.floor(beat * 8) % 8), paw: 'up', eyes: 'happy', mouth: kick ? 'open' : 'smile', tail: Math.sin(beat * 6) };
        if (kick && w.random() < 0.05) w.above(p, 'note');
        yield;
      }
      Object.assign(p, { lift: 0, angle: 0, stretchTo: 0 });
      yield* cheer(p, w, 1);
    },
  },

  /** As high as they can stand on each other's heads. It never ends well. */
  tower: {
    doing: 'building a pet tower',
    * run(p, w, g) {
      const u = w.scale, step = 21, most = Math.max(2, Math.floor((w.area.height / u - 34) / step) + 1);
      g.stack ??= [...g.order].sort((a, b) => Math.abs(a.x - g.x) - Math.abs(b.x - g.x)).slice(0, most);
      g.top ??= 0;
      const mine = g.stack.indexOf(p);
      const level = () => g.stack.filter((m) => g.members.includes(m)).indexOf(p);
      if (mine === 0) yield* goTo(p, w, g.x, { run: true, gap: 1 });
      else yield* goTo(p, w, () => g.x + (g.order.indexOf(p) < g.order.indexOf(g.stack[0]) ? -1 : 1) * (18 + mine * 9) * u, { run: true, gap: 3 });
      face(p, g.x);
      yield* together(p, w, g, 'round');
      const base = g.stack[0], sway = () => { const t = g.since('sway'); return Math.sin(t * 2.4) * (0.5 + Math.min(1, g.top / g.stack.length)) * (g.wild ?? 1); };
      if (mine < 0) { // no room for this one: it cheers
        for (let t = 0; !g.fell && t < 20;) { alive(p, w, { body: 'sit', lookY: -1, eyes: 'wide', paw: wave(t, 2) ? 'up' : '', mouth: 'open' }, still); t += yield; }
        yield* leap(p, w, { up: 80, pose: { eyes: 'wide', mouth: 'wow' } });
        yield* rest(p, w, 1.5, JOY, still);
        return;
      }
      for (let t = 0; g.top < mine && t < 12;) { alive(p, w, { body: 'stand', lookY: -1, eyes: 'wide' }, still); t += yield; }
      const from = p.x;
      if (mine > 0) {
        yield* during(0.25, () => { p.pose = { body: 'stand', bob: -1, headY: 1 }; });
        yield* during(0.6, (t) => {
          const k = ease(t / 0.6), h = level() * step;
          p.x = from + (base.x + sway() * h * 0.05 * u - from) * k;
          p.lift = (h * k + Math.sin(k * Math.PI) * 16) * u;
          p.pose = { body: 'stand', run: k < 0.5 ? 1 : 4, bob: 1, eyes: 'wide', paw: 'up', mouth: 'open' };
        });
        p.squash = 0.7;
        for (const m of g.stack.slice(0, mine)) m.squash = 0.35;
      }
      g.top = Math.max(g.top, mine + 1);
      let high = level() * step;
      for (let t = 0; t < 22 && !g.fell;) {
        if (g.top >= g.stack.length) { g.done ??= w.time; g.wild = 1 + Math.max(0, w.time - g.done - 2) * 1.1; if (w.time > g.done + 4.2) g.fell = true; }
        if (!g.members.includes(base)) g.fell = true;
        high += (level() * step - high) * 0.15;
        const top = level() === g.stack.filter((m) => g.members.includes(m)).length - 1, s = sway();
        if (mine) { p.x = clamp(base.x + s * high * high * 0.0016 * u, w.left, w.right); p.lift = high * u; p.angle = s * high * 0.0032; }
        p.pose = { body: mine && !top ? 'sit' : top && mine ? 'sit' : 'stand', paw: top && g.done ? (wave(t, 4) ? 'up' : 'wave') : '', eyes: g.wild > 1.8 ? 'wide' : mine === 0 && g.top > 2 ? 'shut' : 'happy', mouth: g.wild > 1.8 ? 'wow' : top ? 'open' : 'flat', step: mine === 0 && g.wild > 1.3 ? 1 + wave(t, 10, 4) : 0 };
        if (g.done && top && w.random() < 0.05) w.above(p, 'star');
        t += yield;
      }
      enjoyed(p, w, g);
      if (mine === 0) {
        w.above(p, 'alert');
        yield* rest(p, w, 1, { body: 'lie', eyes: 'shut', ears: 1 }, still);
        yield* rest(p, w, 1.6, { ...JOY, lookX: 1 }, still);
        return;
      }
      const way = Math.sign(sway()) || 1;
      if (p.lift <= 12 * u) { yield* down(p, w); return; }
      w.dropPet(p); // timber!
      Object.assign(p, { vx: way * (20 + mine * 26) * u + w.between(-15, 15) * u, vy: -w.between(10, 60) * u });
    },
  },

  /** A wave that runs through the row, for whoever is watching. */
  ola: {
    doing: 'doing the wave',
    * run(p, w, g) {
      yield* gather(p, w, g, { gap: 25, looking: 1 });
      const n = g.order.length, i = g.order.indexOf(p), u = w.scale;
      while (g.since('wave') < 9) {
        const t = g.since('wave'), round = Math.floor(t / 1.8), k = (t % 1.8) / 1.8 * (n + 3), turn = round % 2 ? n - 1 - i : i;
        const up = Math.max(0, 1 - Math.abs(k - turn - 1) / 1.3), high = ease(up);
        p.dir = i < n / 2 ? 1 : -1;
        p.lift = high * 12 * u; p.stretchTo = high * 0.16;
        p.pose = { body: high > 0.15 ? 'stand' : 'sit', paw: high > 0.15 ? 'up' : '', eyes: 'happy', mouth: high > 0.4 ? 'open' : 'smile', tail: high * 2 };
        yield;
      }
      Object.assign(p, { lift: 0, stretchTo: 0 });
      yield* together(p, w, g, 'end');
      yield* cheer(p, w);
    },
  },

  /** A concert. Everyone has an instrument, and the one with the idea sings. */
  band: {
    doing: 'playing in a band',
    * run(p, w, g) {
      const u = w.scale;
      g.row ??= (() => { const rest_ = g.order.filter((m) => m !== g.lead); rest_.splice(Math.floor(rest_.length / 2), 0, g.lead); return rest_; })();
      yield* gather(p, w, g, { gap: 29, list: g.row });
      const others = g.row.filter((m) => m !== g.lead), part = p === g.lead ? 'mic' : ['drum', 'guitar', 'maraca', 'horn', 'bells'][others.indexOf(p) % 5];
      yield* rest(p, w, 0.4 + g.row.indexOf(p) * 0.15, { body: 'sit' }, still);
      w.bit('spark', p.x, p.y - 12 * u, { vy: -6 });
      p.squash = 0.6;
      if (part === 'drum') { // one, two, three, four!
        yield* during(1.2, () => { p.holds = { name: 'drum', x: 11, y: -4.5 }; p.pose = { body: 'sit', paw: 'up', eyes: 'happy', mouth: 'open' }; });
      }
      let next = 0;
      while (g.since('song') < 12) {
        const t = g.since('song'), beat = t * 2.4, hit = beat % 1;
        const sway = Math.sin(beat * Math.PI);
        p.stretchTo = -Math.cos(beat * 2 * Math.PI) * 0.045;
        p.angle = part === 'drum' ? 0 : sway * 0.09;
        p.dir = part === 'mic' ? (Math.floor(beat / 8) % 2 ? -1 : 1) : p.x < g.x ? 1 : -1;
        const pose = { body: part === 'drum' || part === 'bells' ? 'sit' : 'stand', eyes: 'happy', mouth: 'smile', headY: hit < 0.3 ? 1 : 0, tail: sway * 1.5 };
        if (part === 'mic') { p.holds = { name: 'mic', x: 13 + sway, y: -12 }; Object.assign(pose, { mouth: wave(beat, 1, 3) ? 'open' : 'wow', eyes: beat % 8 < 4 ? 'shut' : 'happy', paw: beat % 8 > 6 ? 'up' : 'wave2', headY: -1 }); }
        if (part === 'drum') { p.holds = { name: 'drum', x: 11, y: -4.5 + (hit < 0.2 ? 0.5 : 0) }; pose.paw = wave(beat, 2) ? 'wave' : 'wave2'; pose.headX = hit < 0.3 ? 1 : 0; }
        if (part === 'guitar') { p.holds = { name: 'guitar', x: 4, y: -7, angle: sway * 0.12 }; pose.paw = 'lick'; pose.headY = hit < 0.3 ? 2 : -1; }
        if (part === 'maraca') { p.holds = { name: 'maraca', x: 13, y: -14 - Math.abs(Math.sin(beat * 2 * Math.PI)) * 5, angle: Math.sin(beat * 4 * Math.PI) * 0.5 }; pose.paw = wave(beat, 2) ? 'wave' : 'wave2'; p.lift = Math.abs(sway) * 4 * u; }
        if (part === 'horn') { p.holds = { name: 'horn', x: 16, y: -13 - (beat % 8 > 4 ? 3 : 0), angle: beat % 8 > 4 ? -0.35 : 0 }; pose.eyes = 'shut'; pose.headY = beat % 8 > 4 ? -2 : 0; }
        if (part === 'bells') { p.holds = { name: 'bells', x: 12, y: -10 + (hit < 0.3 ? 2 : 0), angle: Math.sin(beat * 4 * Math.PI) * 0.3 }; pose.paw = hit < 0.4 ? 'wave2' : 'wave'; }
        p.pose = pose;
        if (t > next) { next = t + w.between(0.5, 1.1); w.above(p, 'note', { vy: -w.between(12, 20), vx: w.between(-9, 9), wave: 9, life: 1.8 }); }
        yield;
      }
      Object.assign(p, { holds: null, stretchTo: 0, angle: 0, lift: 0 });
      yield* together(p, w, g, 'end', { body: 'stand' }, 2);
      yield* during(1, (t) => { p.pose = { body: 'stand', headY: Math.round(ease(t * 3) * 4), headX: 1, eyes: 'happy' }; }); // they bow
      yield* cheer(p, w, 1);
    },
  },

  /** Playing school, while the real one is thinking. */
  school: {
    doing: 'playing school',
    * run(p, w, g) {
      const u = w.scale, topics = ['fish', 'gem', 'butterfly1', 'carrot', 'ball', 'flower4', 'moon', 'book'];
      g.teacher ??= [...g.members].sort((a, b) => (b.info.likes.study ?? 1) - (a.info.likes.study ?? 1))[0];
      g.pupils ??= g.order.filter((m) => m !== g.teacher);
      g.side ??= g.teacher.x > g.x ? 1 : -1;
      const isTeacher = p === g.teacher, n = g.pupils.length;
      const wide = clamp(24 * u, 12 * u, (w.right - w.left - 60 * u) / Math.max(1, n));
      const desk = clamp(g.x + g.side * ((n * wide) / 2 + 12 * u), w.left + 34 * u, w.right - 34 * u);
      const seat = () => desk - g.side * (30 * u + (g.side > 0 ? n - 1 - g.pupils.indexOf(p) : g.pupils.indexOf(p)) * wide);
      yield* goTo(p, w, isTeacher ? desk : seat, { run: true, gap: 1.5, patience: 7 });
      p.dir = isTeacher ? -g.side : g.side;
      if (isTeacher) {
        w.puff(desk + g.side * 24 * u, w.floor, 4);
        prop(w, g, { name: 'board', rooted: true, x: desk + g.side * 24 * u, y: w.floor });
        prop(w, g, { name: 'book', x: desk + g.side * 24 * u, y: w.floor - 14 * u, front: true, step(s) { if (g.topic) s.name = g.topic; } });
        p.wears ??= { name: 'crown', until: w.time + 24 };
      }
      yield* together(p, w, g, 'class');
      for (let round = 0; round < 3; round++) {
        if (isTeacher) {
          g.topic = w.pick(topics.filter((x) => x !== g.topic));
          g.chosen = w.pick(g.pupils.filter((m) => g.members.includes(m))) ?? null;
          g.right = w.random() < 0.6;
          g.round = round;
          p.dir = g.side; p.squash = 0.5;
          yield* during(0.8, () => { p.pose = { body: 'stand', paw: 'wave', eyes: 'open', headY: -1, mouth: 'open' }; });
          p.dir = -g.side;
          p.think('ask', 2);
          yield* rest(p, w, 2.6, { body: 'stand', paw: wave(w.time, 1) ? 'wave2' : '' }, still);
          g.answer = round;
          yield* rest(p, w, 1.5, { body: 'stand', headX: 2, eyes: 'wide' }, still);
          if (g.right) { hearts(w, p, 2); yield* leap(p, w, { up: 70, pose: { eyes: 'happy', paw: 'up' } }); } else yield* during(1.3, (t) => { p.pose = { body: 'stand', eyes: 'shut', mouth: 'flat', paw: 'lick', headX: Math.round(Math.sin(t * 9) * 2) }; }); // oh dear
          yield* rest(p, w, 0.8, { body: 'stand', eyes: 'happy' }, still);
          continue;
        }
        const i = g.pupils.indexOf(p), dozes = i === round % n && n > 2;
        for (let t = 0; (g.round ?? -1) < round && t < 5;) { alive(p, w, { body: 'sit', lookY: -1 }, still); t += yield; }
        for (let t = 0; (g.answer ?? -1) < round && t < 6;) { // thinking… oh, oh, me!
          const knows = p === g.chosen || (!dozes && t > 1 + i * 0.35);
          if (knows && t > 1) { p.stretchTo = 0.08 + Math.sin(t * 9) * 0.05; p.pose = { body: 'sit', paw: wave(t, 5) ? 'wave' : 'up', eyes: 'happy', mouth: 'open', headY: -1, tail: Math.sin(t * 12) }; } else if (dozes) p.pose = { body: 'sit', eyes: 'shut', headY: 2 + wave(t, 0.8), headX: 1 };
          else p.pose = { body: 'sit', eyes: 'half', lookY: -1, paw: 'lick', headX: wave(t, 1) };
          if (dozes && w.random() < 0.015) w.above(p, 'zzz', { vy: -9 });
          t += yield;
        }
        p.stretchTo = 0;
        if (p === g.chosen) {
          p.think(g.right ? g.topic : w.pick(['cookie', 'bone', 'zzz', 'heart']), 2);
          yield* rest(p, w, 1.3, { body: 'stand', mouth: wave(w.time, 6) ? 'open' : 'smile', eyes: 'happy', headY: -1 }, still);
          if (g.right) { confetti(w, p.x, p.y - 26 * u, 8); yield* leap(p, w, { up: 100, pose: { paw: 'up', eyes: 'happy' } }); } else yield* rest(p, w, 1.3, { body: 'sit', eyes: 'happy', mouth: 'tongue', headY: 1 }, still);
        } else {
          yield* rest(p, w, 1.4, { body: 'sit', eyes: dozes ? 'shut' : 'open', headX: 1 }, still);
          if (dozes) { w.above(p, 'alert'); yield* leap(p, w, { up: 60, pose: { eyes: 'wide', mouth: 'wow' } }); } else yield* during(1.3, (t) => { p.pose = g.right ? { body: 'sit', paw: wave(t, 7) ? 'up' : 'wave2', eyes: 'happy' } : { body: 'back', eyes: 'happy', mouth: 'open', step: wave(t, 9), bob: wave(t, 9) }; }); // claps, or laughs
        }
      }
      yield* together(p, w, g, 'end');
      yield* cheer(p, w); // school's out
    },
  },

  /** Boxes to hide in, and one who has to look away first. */
  hide: {
    doing: 'playing hide and seek',
    * run(p, w, g) {
      const u = w.scale;
      g.seeker ??= g.lead;
      g.hiders ??= g.order.filter((m) => m !== g.seeker);
      const n = g.hiders.length, wide = Math.min(40 * u, (w.right - w.left - 40 * u) / n), start = clamp(g.x - (wide * (n - 1)) / 2, w.left + 32 * u, w.right - wide * (n - 1));
      const isSeeker = p === g.seeker;
      const boxAt = (i) => start + i * wide;
      if (isSeeker) {
        g.boxes = g.hiders.map((_, i) => { w.puff(boxAt(i), w.floor, 3); return prop(w, g, { name: 'box', x: boxAt(i), y: w.floor - 7.5 * u, front: true, step(s) { s.angle *= 0.9; } }); });
        yield* goTo(p, w, start - 34 * u, { run: true, gap: 2 });
        p.dir = -1;
        yield* during(3.6, (t) => { p.pose = { body: 'sit', eyes: 'shut', paw: 'lick', headY: 1, bob: wave(t, 2), tail: wave(t, 2) * 2 }; if (wave(t, 1) !== wave(t - 0.017, 1)) w.above(p, 'puff2', { vy: -12, wave: 0 }); }); // counts
        g.seeking = true;
        p.dir = 1;
        w.above(p, 'alert', { wave: 0 });
        yield* leap(p, w, { up: 60, pose: { eyes: 'wide' } });
        const look = Math.min(0.9, 5 / n); // with many of them it has to be quick
        for (const [i, box] of [...g.boxes.entries()].sort(() => w.random() - 0.5)) {
          const who = g.hiders[i];
          yield* goTo(p, w, box.x - 20 * u, { run: n > 5, gap: 3, pose: { eyes: 'wide', headY: 1 } });
          face(p, box.x);
          p.think('ask', look);
          yield* during(look, (t) => { p.pose = { body: 'stand', headX: 1 + Math.round(ease(t) * 3), headY: -2, eyes: wave(t, 3) ? 'half' : 'wide', lookX: 1 }; box.angle = Math.sin(t * 34) * 0.05; });
          if (who.duo !== g) continue;
          who.found = g;
          g.last = who;
          p.squash = 0.8;
          yield* rest(p, w, look, { body: 'sit', eyes: 'happy', mouth: 'open', paw: 'wave' }, still);
        }
        g.over = true;
        yield* rest(p, w, 1, JOY, still);
      } else {
        const i = g.hiders.indexOf(p), x = boxAt(i);
        p.found = null;
        yield* goTo(p, w, x, { run: true, gap: 1.5, patience: 5, pose: { eyes: 'wide' } });
        yield* leap(p, w, { up: 70, pose: { eyes: 'happy', paw: 'up' } });
        const giggle = w.between(0, 5);
        const sought = () => g.seeker.duo === g; // nobody looks for them if the seeker has left
        for (let t = 0; p.found !== g && sought() && t < 50;) { // keeps low, and cannot resist a look
          const peek = Math.sin(t * 1.1 + giggle) > 0.75;
          p.stretchTo = peek ? 0 : -0.12;
          p.lift = 2 * u; // on the bottom of the box
          p.pose = { body: 'lie', headX: -6, headY: peek ? -6 : 3, eyes: peek ? 'wide' : 'happy', lookX: Math.sign(g.seeker.x - p.x) * p.dir, ears: peek ? 0 : 1 };
          if (peek && g.boxes?.[i] && w.random() < 0.04) g.boxes[i].angle = 0.05;
          t += yield;
        }
        p.stretchTo = p.lift = 0;
        confetti(w, p.x, p.y - 16 * u, 6);
        yield* leap(p, w, { up: 135, now: true, pose: { eyes: 'happy', paw: 'up' } });
        for (let t = 0; !g.over && sought() && t < 45;) { face(p, g.seeker.x); alive(p, w, { body: 'sit', eyes: 'happy', headY: -4 }, still); t += yield; }
        if (g.last === p) { p.wears = { name: 'crown', until: w.time + 45 }; hearts(w, p, 2); }
      }
      yield* cheer(p, w, 1);
    },
  },

  /** Round the fire, with a story: exciting, scary, funny, and off to sleep. */
  campfire: {
    doing: 'telling stories by the fire',
    * run(p, w, g) {
      const u = w.scale, n = g.order.length, i = g.order.indexOf(p), half = Math.ceil(n / 2), left = i < half;
      const far = left ? half - 1 - i : i - half, gap = Math.min(23 * u, (w.right - w.left - 44 * u) / Math.max(1, n));
      g.fire ??= clamp(g.x, w.left + 22 * u + (half - 1) * gap, w.right - 22 * u - (n - half - 1) * gap);
      yield* goTo(p, w, g.fire + (left ? -1 : 1) * (22 * u + far * gap), { run: true, gap: 1.5, patience: 7 });
      p.dir = left ? 1 : -1;
      yield* together(p, w, g, 'round');
      const lights = g.members.find((m) => m.id === 'dragon') ?? g.lead;
      if (p === lights) {
        yield* during(0.9, () => {
          p.pose = { body: 'stand', headX: 2, headY: 1, eyes: 'shut', mouth: 'open', wings: 1 };
          if (w.random() < 0.3) w.bit(p.id === 'dragon' ? 'flame' : 'spark', p.x + p.dir * 15 * u, p.y - 12 * u, { vx: p.dir * w.between(15, 40), vy: w.between(-5, 12), life: 0.6 });
        });
        prop(w, g, { name: 'fire1', rooted: true, x: g.fire, y: w.floor, step(s) {
          s.name = `fire${1 + (Math.floor(s.age * 8) % 3)}`;
          if (w.random() < 0.04) w.bit('puff2', s.x + w.between(-3, 3) * u, s.y - 10 * u, { vy: -26, wave: 9, life: 1.1 });
        } });
        g.lit = true;
      } else for (let t = 0; !g.lit && t < 3;) { alive(p, w, { body: 'sit' }, still); t += yield; }
      // [what the story is about, how the others take it]
      const story = g.story ??= [['ask', 'curious'], [w.pick(['gem', 'fish', 'rainbow', 'crown']), 'glad'], ['moon', 'curious'], [w.pick(['alert', 'fire1', 'zzz']), 'scared'], ['cookie', 'laugh'], ['heart', 'glad']];
      for (const [k, [topic, mood]] of story.entries()) {
        const teller = g.members[Math.floor(k / 2) % g.members.length] === p;
        yield* together(p, w, g, `part${k}`, { body: 'sit' }, 2);
        if (teller) {
          p.think(topic, 2.1);
          yield* during(2.4, (t) => alive(p, w, { body: 'sit', mouth: wave(t, 6) ? 'open' : 'smile', paw: wave(t, 1.2) ? 'up' : 'wave2', headY: mood === 'scared' ? -Math.round(t) : wave(t, 3), eyes: mood === 'scared' ? 'wide' : 'open' }, still));
        } else {
          yield* rest(p, w, 1.1 + w.random() * 0.25, { body: 'sit', eyes: 'wide', headX: 1 }, still);
          if (mood === 'scared') { w.above(p, 'alert', { wave: 0 }); yield* leap(p, w, { up: 75, now: true, pose: { eyes: 'wide', mouth: 'wow' } }); yield* during(0.7, (t) => { p.pose = { body: 'lie', eyes: 'wide', bob: wave(t, 14), ears: 1 }; }); } else if (mood === 'laugh') yield* during(1.3, (t) => { p.pose = { body: 'back', eyes: 'happy', mouth: 'open', step: wave(t, 9), bob: wave(t, 9) }; });
          else yield* rest(p, w, 1.2, mood === 'glad' ? { ...JOY, paw: w.random() < 0.4 ? 'up' : '' } : { body: 'sit', eyes: 'open', headY: -1 }, still);
        }
      }
      yield* rest(p, w, 0.4 + i * 0.35, { body: 'sit', eyes: 'half' }, still);
      yield* during(1.1, () => { p.pose = { body: 'sit', eyes: 'shut', mouth: 'open', headY: -1 }; }); // a yawn goes round
      yield* sleep(p, w, 7);
      yield* stretch(p, w);
    },
  },

  /** Two turn the rope, the others jump. */
  rope: {
    doing: 'jumping rope',
    * run(p, w, g) {
      const u = w.scale;
      yield* gather(p, w, g, { gap: 27 });
      const first = g.order[0], last = g.order.at(-1), turns = p === first || p === last, i = g.order.indexOf(p);
      const hand = (m) => ({ x: m.x + m.dir * 11 * u, y: m.y - 15 * u });
      const angle = () => { const t = g.since('rope'); return Math.PI + ease(t / 2) * t * 5.6; }; // starts up, gathers speed
      if (p === first) {
        prop(w, g, { name: 'cord', x: p.x, y: p.y, dots: () => {
          if (!g.members.includes(last) || g.since('rope') < 0.05) return [];
          const a = hand(first), b = hand(last), n = Math.round(Math.abs(b.x - a.x) / (3 * u)), c = g.tangled ? 0.96 : Math.cos(angle());
          return Array.from({ length: n + 1 }, (_, k) => { const s = k / n, bow = 1 - (2 * s - 1) ** 2; return { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s + bow * (c > 0 ? 14 : 31) * c * u }; });
        } });
      }
      g.clumsy ??= w.pick(g.order.slice(1, -1));
      while (g.since('rope') < 11) {
        const a = angle(), low = Math.cos(a);
        if (!g.members.includes(first) || !g.members.includes(last)) break;
        if (turns) {
          p.dir = p === first ? 1 : -1;
          p.stretchTo = low * -0.05; p.angle = Math.sin(a) * 0.05;
          p.pose = { body: 'stand', paw: low > 0 ? 'wave2' : 'wave', headY: low > 0 ? 1 : -1, eyes: 'happy', mouth: 'open' };
        } else { // up as the rope comes by
          const high = Math.max(0, low + 0.25) / 1.25;
          p.lift = ease(high) * 15 * u; p.stretchTo = high > 0 ? 0.08 : -0.08;
          p.dir = i % 2 ? 1 : -1;
          p.pose = { body: 'stand', run: high > 0.1 ? 2 : 0, bob: high > 0.1 ? 1 : -1, paw: 'up', eyes: 'happy', mouth: high > 0.1 ? 'open' : 'smile', tail: high > 0.1 ? 2 : 0 };
        }
        yield;
      }
      g.tangled = true; // it always ends like this
      Object.assign(p, { lift: 0, stretchTo: 0, angle: 0 });
      if (p === g.clumsy) {
        w.puff(p.x, p.y, 6); w.above(p, 'star'); w.above(p, 'star');
        p.squash = 1;
        yield* rest(p, w, 1.5, { body: 'back', eyes: 'dizzy', mouth: 'wow' }, still);
        yield* rest(p, w, 1, JOY, still);
      } else {
        face(p, g.clumsy.x);
        yield* rest(p, w, 0.6, { body: 'stand', eyes: 'wide', mouth: 'wow' }, still);
        yield* during(1.6, (t) => { p.pose = { body: 'sit', eyes: 'happy', mouth: 'open', paw: 'lick', bob: wave(t, 9) }; });
      }
    },
  },

  /** Keep the ball in the air, whatever it takes. */
  volley: {
    doing: 'keeping the ball up',
    * run(p, w, g) {
      const u = w.scale;
      yield* gather(p, w, g, { gap: 36 });
      const high = (m) => m.y - 33 * u;
      if (p === g.order[0]) {
        const ball = g.ball = prop(w, g, { name: 'ball', x: p.x, y: high(p), front: true, step(s) {
          const b = g.fly;
          if (!b || g.dropped) return;
          const k = Math.min(1, (w.time - b.at) / b.time);
          s.x = b.x + (b.to.x - b.x) * k; s.y = b.y + (high(b.to) - b.y) * k - 4 * b.high * u * k * (1 - k);
          s.angle += (b.to.x > b.x ? 1 : -1) * 0.09;
          if (k < 1) return;
          g.hits = (g.hits ?? 0) + 1;
          b.to.squash = 0.6;
          if (g.hits > 11) { g.dropped = b.to; w.above(b.to, 'star'); s.gone = true; w.item('ball', s.x, s.y); return; }
          g.pass(b.to);
        } });
        g.pass = (from) => {
          const to = w.pick(g.members.filter((m) => m !== from)), time = Math.max(0.62, 1.25 - (g.hits ?? 0) * 0.055);
          w.bit('spark', ball.x, ball.y + 4 * u, { life: 0.3 });
          g.fly = { x: ball.x, y: ball.y, to, at: w.time, time, high: 26 + time * 24 };
        };
        yield* during(0.7, () => { p.pose = { body: 'stand', paw: 'up', eyes: 'happy', lookY: -1 }; ball.x = p.x; });
        g.pass(p);
      }
      for (let t = 0; !g.dropped && t < 22;) {
        const b = g.fly, mine = b?.to === p, left = b ? b.time - (w.time - b.at) : 1;
        if (g.ball) face(p, g.ball.x);
        if (mine && left < 0.22) { p.lift = ease((0.22 - left) / 0.22) * 6 * u; p.pose = { body: 'stand', paw: 'up', headY: -2, eyes: 'wide', bob: 1, mouth: 'open' }; } else { p.lift *= 0.8; alive(p, w, { body: 'stand', lookY: -1, eyes: mine ? 'wide' : 'happy', headY: -1, step: mine ? 1 + wave(t, 11, 4) : 0 }, still); }
        t += yield;
      }
      p.lift = 0;
      if (g.dropped === p) { // on the head
        yield* during(1.4, (t) => { p.pose = { body: 'sit', eyes: 'dizzy', mouth: 'wow', headX: Math.round(Math.sin(t * 8) * 2) }; });
        yield* answer(p, w, g.lead === p ? g.members.find((m) => m !== p) ?? p : g.lead);
      } else { yield* rest(p, w, 0.5, { body: 'stand', eyes: 'wide', mouth: 'wow' }, still); yield* rest(p, w, 1.8, { ...JOY, paw: 'lick' }, still); }
    },
  },

  /** Creep up while its back is turned, and do not move when it looks. */
  statues: {
    doing: 'playing statues',
    * run(p, w, g) {
      const u = w.scale;
      g.watcher ??= g.lead;
      g.side ??= g.x > (w.left + w.right) / 2 ? -1 : 1; // they start from this side
      const others = g.order.filter((m) => m !== g.watcher), far = Math.min(150 * u, (w.right - w.left) * 0.75);
      g.goal ??= clamp(g.x + g.side * far * 0.5, w.left + 5 * u, w.right - 5 * u);
      const i = others.indexOf(p), start = () => clamp(g.goal - g.side * (far + i * 6 * u), w.left, w.right);
      if (p === g.watcher) {
        yield* goTo(p, w, g.goal, { run: true, gap: 1.5 });
        p.dir = g.side;
        yield* together(p, w, g, 'start');
        for (let round = 0; round < 7 && !g.won; round++) {
          g.looking = false;
          yield* during(w.between(1.1, 2.2), (t) => { if (g.won) return; p.dir = g.side; p.pose = { body: 'sit', eyes: 'shut', paw: 'lick', bob: wave(t, 3), tail: wave(t, 3) * 2 }; });
          if (g.won) break;
          p.dir = -g.side; g.looking = true; p.squash = 0.6;
          w.above(p, 'alert', { wave: 0, vy: -5, life: 0.7 });
          g.caught = w.random() < 0.55 ? w.pick(others.filter((m) => m.duo === g && Math.abs(m.x - p.x) > 45 * u)) ?? null : null;
          yield* rest(p, w, 1.5, { body: 'stand', eyes: wave(w.time, 1) ? 'half' : 'wide', headX: 2 }, still);
          g.caught = null;
        }
        w.above(p, 'star');
        yield* leap(p, w, { up: 110, pose: { eyes: 'wide', mouth: 'wow' } });
        yield* rest(p, w, 1.6, JOY, still);
        return;
      }
      yield* goTo(p, w, start, { run: true, gap: 2, patience: 6 });
      p.dir = g.side;
      yield* together(p, w, g, 'start');
      const silly = [{ body: 'stand', paw: 'up', eyes: 'wide', mouth: 'open' }, { body: 'stand', paw: 'wave', run: 2, eyes: 'wide' }, { body: 'sit', paw: 'lick', eyes: 'half', mouth: 'tongue' }, { body: 'stand', run: 5, eyes: 'happy', headY: -3 }];
      let frozen = null;
      for (let t = 0; !g.won && t < 26;) {
        if (g.looking) {
          frozen ??= { ...w.pick(silly), tail: 1, bob: 0 };
          p.speed = 0;
          p.pose = { ...frozen };
          if (g.caught === p) { // wobble… wobble…
            yield* during(0.8, (s) => { p.angle = Math.sin(s * 22) * 0.12; p.pose = { ...frozen, eyes: 'wide' }; });
            p.angle = 0;
            w.above(p, 'drop');
            yield* rest(p, w, 0.5, { body: 'sit', eyes: 'sad', mouth: 'flat' }, still);
            yield* goTo(p, w, start, { run: true, gap: 3, patience: 4 }); // back to the start
            p.dir = g.side;
          }
          t += yield;
          continue;
        }
        frozen = null;
        const reached = yield* goTo(p, w, () => (g.looking || g.won ? null : g.watcher.x - g.side * 17 * u), { gap: 3, patience: 3, run: Math.abs(g.watcher.x - p.x) > 90 * u, pose: { eyes: 'wide', mouth: 'flat', headY: 1 } });
        if (reached && !g.looking && !g.won) { g.won = p; p.wears = { name: 'crown', until: w.time + 45 }; }
        t += yield;
      }
      yield* cheer(p, w, g.won === p ? 3 : 1);
    },
  },

  /** On your marks… */
  race: {
    doing: 'running a race',
    * run(p, w, g) {
      const u = w.scale, i = g.order.indexOf(p);
      g.way ??= g.x > (w.left + w.right) / 2 ? -1 : 1;
      g.goal ??= g.way > 0 ? w.right - 12 * u : w.left + 12 * u;
      const start = clamp(g.goal - g.way * 320 * u, w.left, w.right);
      yield* goTo(p, w, start + g.way * i * 7 * u, { run: true, gap: 1.5, patience: 9 });
      p.dir = g.way;
      yield* together(p, w, g, 'line', { body: 'stand' });
      if (p === g.lead) for (const [k, color] of ['puff1', 'puff2', 'puff4'].entries()) setBit(w, color, start + g.way * 40 * u, w.floor - 40 * u, 0.6, k * 0.7);
      yield* during(2.1, (t) => { p.pose = { body: t % 0.7 < 0.35 ? 'lie' : 'stand', bob: t % 0.7 < 0.35 ? wave(t, 9) : -1, eyes: 'wide', headY: 1, tail: wave(t, 9) }; });
      w.puff(p.x - g.way * 8 * u, p.y, 4);
      const trips = g.trips ??= w.pick(g.order), when = w.between(0.3, 0.6), length = Math.abs(g.goal - start), pace = w.between(0.93, 1.1);
      let fell = false;
      const done = () => 1 - Math.abs(g.goal - p.x) / length, runs = (until) => goTo(p, w, () => (done() > until ? null : g.goal), { run: true, gap: 8, patience: 25, pace: fell ? pace * 1.12 : pace, pose: { mouth: 'open' } });
      if (trips === p) { // whoops
        yield* runs(when);
        fell = true;
        p.dir = g.way;
        yield* leap(p, w, { up: 55, along: 45, now: true, turn: g.way, pose: { body: 'hang', eyes: 'wide', mouth: 'wow' } });
        yield* rest(p, w, 0.7, { body: 'back', eyes: 'dizzy' }, still);
      }
      yield* runs(2);
      g.finished = (g.finished ?? 0) + 1;
      const rank = g.finished;
      yield* goTo(p, w, g.goal - g.way * (rank - 1) * 21 * u, { gap: 2, patience: 3 });
      p.dir = -g.way;
      if (rank === 1) {
        g.winner = p;
        p.wears = { name: 'crown', until: w.time + 60 };
        yield* cheer(p, w, 3);
        yield* rest(p, w, 1.5, { body: 'stand', paw: 'up', eyes: 'happy', mouth: 'open', headY: -2 }, still);
      } else {
        yield* rest(p, w, 1.4, { body: 'lie', mouth: 'tongue', eyes: 'half' }, still); // out of breath
        if (g.winner) face(p, g.winner.x);
        yield* during(1.6, (t) => { p.pose = { body: 'sit', paw: wave(t, 7) ? 'up' : 'wave2', eyes: 'happy' }; });
      }
    },
  },

  /** Everyone in one heap. */
  sleepover: {
    doing: 'having a sleepover',
    * run(p, w, g) {
      const u = w.scale, i = g.order.indexOf(p);
      yield* gather(p, w, g, { gap: 17, looking: i % 2 ? -1 : 1 });
      yield* rest(p, w, 0.3 + i * 0.4, { body: 'sit', eyes: 'half' }, still);
      yield* during(1.1, () => { p.pose = { body: 'sit', eyes: 'shut', mouth: 'open', headY: -1 }; });
      const snores = g.lead === p;
      for (let t = 0; !g.up && t < 13;) {
        const breath = Math.sin(w.time * 1.9 - i * 0.7); // runs through the heap
        p.stretchTo = breath * 0.05;
        p.pose = { body: 'lie', headY: 2, eyes: 'shut', mouth: snores && breath > 0 ? 'open' : 'flat', ears: 1 };
        p.feel('energy', 0.0009);
        if (w.random() < 0.006) w.above(p, 'zzz', { vy: -9, wave: 5, life: 2.2 });
        if (snores && t > 11) { // that woke everybody, itself included
          g.up = true;
          for (let k = 0; k < 3; k++) w.above(p, 'zzz', { vy: -20, vx: w.between(-20, 20) });
        }
        t += yield;
      }
      p.stretchTo = 0;
      w.above(p, 'alert', { wave: 0 });
      yield* leap(p, w, { up: 90, now: true, pose: { eyes: 'wide', mouth: 'wow' } });
      yield* rest(p, w, 0.9, { body: 'sit', eyes: snores ? 'happy' : 'half', lookX: 1 }, still);
      if (!snores) face(p, g.lead.x);
      yield* during(1.4, (t) => { p.pose = { body: snores ? 'sit' : 'back', eyes: 'happy', mouth: 'open', step: wave(t, 9), bob: wave(t, 9), paw: snores ? 'lick' : '' }; });
    },
  },

  /** The big finish: everybody sends something up. */
  gala: {
    doing: 'watching fireworks',
    * run(p, w, g) {
      const u = w.scale, i = g.order.indexOf(p);
      yield* gather(p, w, g, { gap: 28 });
      const high = Math.min(w.area.height - 25 * u, 120 * u);
      let next = i * 0.5;
      while (g.since('show') < 9) {
        const t = g.since('show');
        if (t > next) {
          next = t + w.between(1.2, 2.2);
          p.squash = 0.8;
          firework(w, clamp(p.x + w.between(-40, 40) * u, w.left, w.right), w.floor - high * w.between(0.55, 1));
        }
        alive(p, w, { body: 'sit', lookY: -1, headY: -1, eyes: (t + i) % 2.4 < 1.4 ? 'love' : 'wide', mouth: 'open', paw: (t + i) % 3 < 1 ? 'up' : '' }, still);
        yield;
      }
      yield* cheer(p, w);
    },
  },
};

/** A light that comes on later. */
function setBit(w, name, x, y, life, wait) {
  const s = { name, x, y, front: true, age: 0, gone: false, step(dt) { s.age += dt; s.x = s.age < wait ? -999 : x; s.gone = s.age > wait + life; } };
  w.scenery.push(s);
}

export const PARTIES = Object.fromEntries(PARTY_LIST.map(({ id, min }) => {
  const { doing, run } = GAMES[id];
  return [id, { doing, min, * run(p, w, g) { yield* run(p, w, g); enjoyed(p, w, g); } }];
}));
