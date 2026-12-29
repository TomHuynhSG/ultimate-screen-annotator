// What a pet wants and does. Everything it does is a generator: each `yield` waits for the next
// moment and gives the seconds that passed, so a script reads from top to bottom like a story.
//
// Left alone, a pet weighs its needs, its character and what is around (choose), and picks from
// PASTIMES. What the user does comes first (reactions). Whatever interrupts a script simply replaces it.
import { TREATS, isTreat } from '../shared/pets.js';
import { alive, clamp, dancing, during, face, goTo, hearts, kick, leap, meet, rest, sleep, stretch, wave } from './moves.js';
import { ACTS, greeting, kindness } from './friends.js';
import { PARTIES, createParty } from './parties.js';
import { PROJECTS } from './projects/index.js';
import { BETWEEN, createProject } from './projects/site.js';
import { SPECIALS, SPECIAL_ACTS, pokes } from './specials.js';
import { LOCALS, LOCAL_ACTS, localPokes } from './locals.js';
import { effects, playing } from './toys.js';

const HUNGRY = 0.12;
const BORED = 110; // seconds until something is as attractive as before

// What a calm pet does less, and a lively one more; and the other way round.
const WILD = new Set(['zoomies', 'chaseTail', 'dance', 'butterfly', 'climb', 'slide', 'handstand', 'ball', 'tag', 'race', 'leapfrog', 'duet', 'pass', 'dig', 'fly', 'fire', 'rocket', 'clones', 'split', 'bound']);
const QUIET = new Set(['look', 'loaf', 'groom', 'nap', 'snuggle', 'study', 'stargaze', 'wash', 'gumtree', 'tea', 'web']);
/** One starts, and those nearby cannot help joining in. */
const CATCHING = new Set(['dance', 'sing', 'stretch', 'stargaze', 'bubbles', 'zoomies']);
/** Everything one pet can do to another in its own way. */
export const ALL_ACTS = { ...ACTS, ...SPECIAL_ACTS, ...LOCAL_ACTS };
const MOODS = { calm: [0.15, 2.5], normal: [1, 1], lively: [2.5, 0.35] };

// ------------------------------------------------- answering the user

export const scripts = {
  *boop(p, w) {
    if (w.cursor) face(p, w.cursor.x);
    const own = pokes[p.id] ?? localPokes[p.id];
    if (own) { yield* own(p, w); return; }
    p.squash = 1;
    hearts(w, p, w.random() < 0.6 ? 1 : 0);
    yield* leap(p, w, { up: 85, pose: { eyes: 'happy' } });
    yield* rest(p, w, 0.6, { body: 'sit', eyes: 'happy', mouth: 'open' }, { tail: 5 });
  },
  *tickled(p, w) {
    p.feel('fun', 0.2);
    yield* during(1.8, (t) => {
      p.pose = { body: 'back', eyes: 'happy', mouth: 'open', step: wave(t, 9), bob: wave(t, 7) };
      p.x += Math.sin(t * 40) * 0.4 * w.scale;
      if (w.random() < 0.05) w.above(p, 'note');
    });
    yield* rest(p, w, 0.6, { body: 'sit', eyes: 'happy' }, { tail: 5 });
  },
  *startled(p, w) {
    w.above(p, 'alert', { vy: -6, wave: 0 });
    yield* leap(p, w, { up: 70, pose: { eyes: 'wide', mouth: 'wow', ears: 1 } });
    yield* rest(p, w, 0.8, { body: 'sit', eyes: 'half', mouth: 'flat' });
    yield* stretch(p, w);
  },
  *goodbye(p, w) {
    yield* during(0.9, (t) => { p.pose = { body: 'sit', paw: wave(t, 6) ? 'wave' : 'wave2', eyes: 'happy', mouth: 'open' }; });
    w.remove(p);
  },
  *trick(p, w) {
    p.feel('fun', 0.15);
    const tricks = {
      *flip() { yield* rest(p, w, 0.25, { body: 'stand', bob: -1, eyes: 'shut' }); yield* leap(p, w, { up: 185, turn: -1, pose: { body: 'hang', eyes: 'happy' } }); },
      *spin() { yield* during(1, (t) => { p.dir = wave(t, 12) ? 1 : -1; p.pose = { body: 'stand', bob: 2, eyes: 'happy', mouth: 'open', paw: 'up' }; }); },
      *roll() {
        const way = p.x > (w.left + w.right) / 2 ? -1 : 1;
        p.dir = way;
        yield* during(1, (t) => { p.pose = { body: wave(t, 4) ? 'back' : 'lie', eyes: 'happy', mouth: 'open' }; p.x += way * 0.5 * w.scale; });
      },
      *shake() { yield* rest(p, w, 0.4, { body: 'sit' }); yield* during(1.2, (t) => { p.pose = { body: 'sit', paw: wave(t, 5) ? 'wave' : 'wave2', eyes: 'happy' }; }); },
    };
    yield* tricks[w.pick(Object.keys(tricks))]();
    for (let i = 0; i < 5; i++) w.above(p, 'star', { vx: w.between(-22, 22), vy: -34, gravity: 80 });
    yield* rest(p, w, 1, { body: 'sit', eyes: 'happy', mouth: 'open', paw: 'up' }, { tail: 5 });
  },
  /** The user is close, with its toolbar open: sit still and pay attention. */
  *attend(p, w) {
    for (;;) {
      if (w.cursor && !w.overBar && Math.abs(w.cursor.x - p.x) > 8 * w.scale) face(p, w.cursor.x);
      alive(p, w, { body: 'sit' }, { tail: 3 });
      yield;
    }
  },
  *cuddle(p, w) {
    for (let next = 0; p.stroked > 0;) {
      const dt = yield;
      p.feel('company', dt * 0.12); p.feel('fun', dt * 0.03);
      next -= dt;
      if (next < 0) { w.above(p, 'heart'); next = 0.45; }
      const deep = p.stroked > 100;
      p.pose = { body: deep ? 'lie' : 'sit', eyes: 'happy', mouth: deep ? 'smile' : 'open', tail: wave(w.time, 3), headX: wave(w.time, 3), ears: p.id === 'cat' ? 0 : 1 };
    }
  },
  /** Something nice is being held up. Keep it out of reach for too long, and the pet has had enough. */
  *tempted(p, w, item) {
    for (;;) {
      if (p.teased > 7) {
        p.teased = 0;
        w.above(p, 'huff', { vy: -8 });
        p.dir = item.x > p.x ? -1 : 1;
        yield* rest(p, w, 2.4, { body: 'sit', eyes: 'half', mouth: 'flat', ears: 1 }, { watch: false, tail: 5 });
        w.above(p, 'ask', { vy: -8 });
      }
      const under = item.x + (w.pets.indexOf(p) - (w.pets.length - 1) / 2) * 16 * w.scale;
      yield* goTo(p, w, () => (w.carry?.item === item ? under : null), { run: true, gap: 5, patience: 1, pose: { lookY: -1 } });
      p.teased += 1.1;
      face(p, item.x);
      if (w.random() < 0.35 && item.y < p.y - 30 * w.scale) yield* leap(p, w, { up: 95, pose: { paw: 'up', eyes: 'wide' } });
      else yield* rest(p, w, 0.6, { body: 'sit', paw: 'up', lookY: -1, mouth: 'tongue', eyes: 'open' }, { tail: 5, watch: false });
    }
  },
  *fetch(p, w, item) {
    const there = () => w.items.includes(item) && !item.eater && w.carry?.item !== item;
    if (w.random() < 0.7) w.above(p, 'alert', { vy: -5, wave: 0, life: 0.7 });
    yield* goTo(p, w, () => (there() ? item.x : null), { run: true, gap: 8 });
    for (let t = 0; there() && item.y < p.y - 14 * w.scale && t < 3;) { alive(p, w, { body: 'sit', lookY: -1, mouth: 'open' }, { watch: false }); t += yield; }
    if (there()) { p.start('eat', eat(p, w, item), { firm: true, doing: `eating: ${TREATS.find((t) => t.id === item.type).label.toLowerCase()}` }); return; }
    if (!item.eater || item.eater === p.id) return;
    // Someone else was faster.
    face(p, item.x);
    yield* rest(p, w, 1.4, { body: 'sit', eyes: 'sad', mouth: 'flat', ears: 1 }, { watch: false, tail: 0 });
  },
  /** Its friend is up in the air! */
  *worried(p, w, friend) {
    for (;;) {
      yield* goTo(p, w, () => (friend.mode === 'held' ? friend.x : null), { run: true, gap: 16, pose: { lookY: -1 } });
      face(p, friend.x);
      if (w.random() < 0.3) w.above(p, w.pick(['alert', 'ask', 'heart']), { vy: -8 });
      if (w.random() < 0.5) yield* leap(p, w, { up: 90, pose: { paw: 'up', eyes: 'wide', lookY: -1 } });
      else yield* rest(p, w, 0.8, { body: 'sit', lookY: -1, eyes: 'wide', mouth: 'wow' }, { watch: false, tail: 4 });
    }
  },
  /** Someone else gets all the attention. */
  *jealous(p, w, friend) {
    yield* rest(p, w, 0.9, { body: 'sit', eyes: 'half', mouth: 'flat' }, { watch: false });
    const side = Math.sign(p.x - friend.x) || 1;
    yield* goTo(p, w, () => friend.x + side * 20 * w.scale, { run: true, gap: 3 });
    face(p, friend.x);
    for (;;) {
      if (w.random() < 0.3) p.think('hand', 1.6);
      yield* rest(p, w, 1.6, { body: 'sit', paw: w.random() < 0.5 ? 'wave2' : 'up', eyes: 'sad', mouth: 'smile' }, { watch: false, tail: 4 });
      if (w.random() < 0.4) yield* leap(p, w, { up: 60, pose: { eyes: 'happy' } });
    }
  },
  /** The mouse is wiggling like a toy on a string: crouch, wait… and pounce. */
  *hunt(p, w) {
    p.feel('fun', 0.15);
    for (let i = 0; i < 3 && w.cursor; i++) {
      face(p, w.cursor.x);
      yield* during(0.7, (t) => { p.pose = { body: 'lie', eyes: 'wide', lookX: 1, bob: wave(t, 10), tail: wave(t, 10) }; });
      yield* goTo(p, w, () => w.cursor?.x ?? null, { run: true, gap: 14, patience: 2, pose: { eyes: 'wide' } });
      if (w.cursor) face(p, w.cursor.x);
      yield* leap(p, w, { up: w.cursor?.y < p.y - 34 * w.scale ? 150 : 80, along: 28, pose: { paw: 'up', eyes: 'wide' } });
    }
    yield* rest(p, w, 1, { body: 'sit', eyes: 'happy', mouth: 'open' }, { tail: 5 });
  },
  *laser(p, w) {
    p.feel('fun', 0.1);
    for (;;) {
      const caught = yield* goTo(p, w, () => (w.laser && w.cursor ? w.cursor.x : null), { run: true, gap: 6, pose: { eyes: 'wide' } });
      if (!caught) { yield; continue; }
      if (w.cursor && w.cursor.y < p.y - 26 * w.scale) yield* leap(p, w, { up: 145, pose: { paw: 'up', eyes: 'wide' } });
      else yield* during(0.4, (t) => { p.pose = { body: 'lie', eyes: 'wide', bob: wave(t, 10), tail: wave(t, 10) }; });
    }
  },
};

function* eat(p, w, item) {
  const u = w.scale, isBest = item.type === p.info.favourite;
  Object.assign(item, { eater: p.id, resting: true });
  face(p, item.x);
  p.dir ||= 1;
  let crumbs = 0;
  try {
    yield* during(2.4, (t) => {
      item.x = p.x + p.dir * 11 * u;
      item.y = p.y - 6 * u;
      p.pose = { body: 'sit', headY: 2 + wave(t, 5), headX: 1, eyes: isBest ? 'happy' : 'shut', mouth: wave(t, 5) ? 'chew' : 'open', tail: wave(t, 4) };
      if (t > crumbs) { crumbs += 0.3; w.bit(item.type === 'cookie' ? 'crumb' : 'spark', item.x, item.y, { vx: w.between(-20, 20), vy: -22, gravity: 120, life: 0.5 }); }
    });
  } finally { w.items = w.items.filter((i) => i !== item); } // also if it is picked up halfway
  p.feel('food', 0.35); p.feel('company', 0.05);
  if (effects[item.type]) { yield* effects[item.type](p, w); return; }
  if (!isBest) { hearts(w, p, 1); yield* rest(p, w, 0.9, { body: 'sit', paw: 'lick', eyes: 'happy', mouth: 'tongue' }); return; }
  hearts(w, p, 4);
  for (let i = 0; i < 2; i++) yield* leap(p, w, { up: 75, pose: { eyes: 'love', paw: 'up' } });
  yield* rest(p, w, 0.8, { body: 'sit', eyes: 'love', mouth: 'open' }, { tail: 6 });
}

/** After a fall; `impact` tells how bad it was. */
export function* landed(p, w, impact) {
  if (impact > 330) {
    const helper = p.met && w.others(p).filter((o) => o.idle && o.met).sort((a, b) => w.bond(p, b) - w.bond(p, a))[0];
    if (helper) helper.start('comfort', kindness.comfort(helper, w, p), { doing: `looking after ${w.nameOf(p)}` });
    for (let i = 0; i < 4; i++) w.above(p, 'star', { vx: w.between(-14, 14), vy: -16, wave: 14, life: 1.6 });
    yield* during(1.6, (t) => { p.pose = { body: 'sit', eyes: 'dizzy', mouth: 'wow', headX: [-1, 0, 1, 0][wave(t, 6, 4)] }; });
    yield* during(0.5, (t) => { p.dir = wave(t, 14) ? 1 : -1; p.pose = { body: 'stand', eyes: 'shut' }; });
  } else yield* rest(p, w, 0.5, { body: 'lie', eyes: 'open' });
  if (p.met) return;
  p.met = true; // first time here
  for (const o of w.others(p)) if (o.idle && o.met) o.start('welcome', kindness.welcome(o, w, p), { doing: `welcoming ${w.nameOf(p)}` });
  yield* rest(p, w, 0.7, { body: 'stand', lookX: -1 }, { watch: false });
  yield* rest(p, w, 0.6, { body: 'stand', lookX: 1 }, { watch: false });
  yield* hello(p, w);
}

function* hello(p, w) {
  yield* during(1.6, (t) => { p.pose = { body: 'sit', paw: wave(t, 5) ? 'wave' : 'wave2', eyes: 'happy', mouth: 'open', tail: wave(t, 5) }; });
  if (w.random() < 0.5) w.above(p, 'heart');
}

/** What the user is doing that matters to this pet right now, most important first. */
export function reactions(p, w) {
  const carried = w.carry?.item;
  if (p.stroked > 45 || (p.task === 'cuddle' && p.stroked > 0)) return { task: 'cuddle', script: () => scripts.cuddle(p, w), doing: 'being stroked' };
  if (carried) return { task: 'tempted', script: () => scripts.tempted(p, w, carried), doing: isTreat(carried.type) ? 'waiting for a treat' : carried.type === 'ball' ? 'waiting for the ball' : 'curious about your toy' };
  const treat = w.treatFor(p);
  if (treat) return { task: 'fetch', script: () => scripts.fetch(p, w, treat), doing: 'running for a treat' };
  if (w.laser && w.has(w.cursor)) return { task: 'laser', script: () => scripts.laser(p, w), doing: 'chasing the red dot' };
  const toy = w.toyFor(p);
  if (toy) return { task: `toy-${toy.type}`, script: () => playing[toy.type].run(p, w, toy), doing: playing[toy.type].doing };
  if (p.task === 'hunt' || p.task.startsWith('toy-')) return null;
  if (w.wiggle >= 4 && w.cursor && Math.abs(w.cursor.x - p.x) < 170 * w.scale && w.cursor.y > w.floor - 90 * w.scale) return { task: 'hunt', script: () => scripts.hunt(p, w), doing: 'hunting your mouse' };
  const lifted = w.carry?.pet;
  if (lifted && p.met) return { task: 'worried', script: () => scripts.worried(p, w, lifted), doing: `worried about ${w.nameOf(lifted)}` };
  if (w.care?.pet === p && !p.duo?.members) return { task: 'attend', script: () => scripts.attend(p, w), doing: mood(p) };
  const favoured = w.care?.pet;
  if (favoured && p.met && !p.duo && w.care.for > 2.5) return { task: 'jealous', script: () => scripts.jealous(p, w, favoured), doing: 'a little jealous' };
  if (['tempted', 'laser', 'attend', 'worried', 'jealous'].includes(p.task)) p.stop(); // it is over
  return null;
}

/** In a word or two. */
export function mood({ needs, info }) {
  const [need, level] = Object.entries(needs).sort((a, b) => a[1] - b[1])[0];
  if (level > 0.45) return 'happy to see you';
  return { food: `hungry, loves ${{ fish: 'fish', cookie: 'cookies', carrot: 'carrots', berry: 'strawberries', chili: 'hot chili' }[info.favourite]}`, energy: 'a bit sleepy', fun: 'wants to play', company: 'wants a cuddle' }[need];
}

// ------------------------------------------------------------- pastimes

/** Something that flies about until it has had enough; pets jump after it. */
function butterfly(w) {
  const u = w.scale, fromLeft = w.random() < 0.5;
  const b = {
    name: 'butterfly1', x: fromLeft ? w.area.x : w.area.x + w.area.width, y: w.floor - 45 * u, age: 0, goal: w.someX(), leaving: false, gone: false,
    step(dt) {
      b.age += dt;
      b.name = wave(b.age, 9) ? 'butterfly1' : 'butterfly2';
      if (Math.abs(b.goal - b.x) < 6 * u) b.goal = w.someX();
      b.x += Math.sign(b.goal - b.x) * 20 * u * dt;
      const height = b.leaving ? -30 * u : w.floor - (32 + Math.sin(b.age * 2.2) * 9) * u;
      b.y += Math.max(-40 * u * dt, Math.min(height - b.y, 30 * u * dt));
      b.gone = b.y < w.area.y - 10 * u || b.age > 45;
      if (b.age > 30) b.leaving = true;
    },
  };
  w.scenery.push(b);
  return b;
}

/**
 * Everything a pet can come up with by itself.
 *   doing: said in its toolbar    want: how much it feels like it, or 0    icon: shown in a thought first
 */
export const PASTIMES = {
  ...SPECIALS,
  ...LOCALS,
  /** Nobody has to starve because the user is away: it has brought something. */
  lunch: {
    doing: 'having a packed lunch', icon: 'ask', want: (p) => (p.needs.food < 0.3 ? 1.5 + (0.3 - p.needs.food) * 12 : 0),
    * run(p, w) {
      yield* during(1, (t) => { p.pose = { body: 'sit', headY: 3, eyes: 'half', paw: 'lick', bob: wave(t, 5) }; }); // where was it…
      w.puff(p.x + p.dir * 11 * w.scale, p.y - 4 * w.scale, 3);
      const mine = w.item(p.info.favourite, p.x + p.dir * 11 * w.scale, p.y - 6 * w.scale);
      const { food } = p.needs;
      yield* eat(p, w, mine);
      p.needs.food = Math.max(p.needs.food, Math.min(1, food + 0.6));
    },
  },
  wander: {
    doing: 'going for a walk', want: () => 0.5,
    * run(p, w) {
      for (let i = 0; i < 1 + Math.floor(w.random() * 2); i++) {
        yield* goTo(p, w, w.someX());
        yield* rest(p, w, w.between(0.8, 2), { body: 'stand' });
      }
    },
  },
  look: {
    doing: 'looking around', want: () => 0.45,
    * run(p, w) {
      for (let i = 0; i < 3; i++) {
        yield* rest(p, w, w.between(0.7, 1.6), { body: 'sit', lookX: i % 2 ? 1 : -1 }, { watch: false });
        if (w.random() < 0.4) p.dir *= -1;
      }
      yield* rest(p, w, 1.5);
    },
  },
  loaf: {
    doing: 'relaxing', want: () => 0.3,
    * run(p, w) { p.feel('energy', 0.05); yield* rest(p, w, w.between(4, 8), { body: 'lie' }); },
  },
  groom: {
    doing: 'washing', want: () => 0.35,
    * run(p, w) {
      for (let i = 0; i < 3; i++) {
        yield* during(1.3, (t) => { p.pose = { body: 'sit', paw: 'lick', eyes: 'shut', mouth: 'tongue', headY: wave(t, 4), tail: wave(t, 1) }; });
        yield* rest(p, w, 0.5);
      }
      if (w.random() < 0.5) w.above(p, 'spark');
    },
  },
  pen: {
    doing: 'watching you draw', want: (p, w) => (w.passive && w.cursor ? 1.2 : 0),
    * run(p, w) {
      yield* goTo(p, w, () => (w.cursor ? clamp(w.cursor.x + (p.x < w.cursor.x ? -25 : 25) * w.scale, w.left, w.right) : null), { gap: 12, patience: 6 });
      for (let t = 0; w.passive && w.cursor && t < 9;) {
        face(p, w.cursor.x);
        alive(p, w, { body: 'sit', lookX: 1, lookY: w.cursor.y < p.y - 40 * w.scale ? -1 : 0, headY: w.cursor.y < p.y - 90 * w.scale ? -1 : 0, eyes: t % 4 < 2 ? 'wide' : 'open' }, { watch: false });
        t += yield;
      }
      yield* rest(p, w, 1, { body: 'sit', eyes: 'happy', mouth: 'open', paw: 'up' });
    },
  },
  stretch: { doing: 'stretching', want: () => 0.18, run: stretch },
  sneeze: {
    doing: 'sneezing', want: () => 0.14,
    * run(p, w) {
      yield* during(0.8, (t) => { p.pose = { body: 'sit', eyes: 'half', mouth: 'wow', headY: -Math.floor(t * 3) }; });
      p.squash = 1;
      w.puff(p.x + p.dir * 13 * w.scale, p.y - 15 * w.scale, 4);
      yield* during(0.4, () => { p.pose = { body: 'sit', eyes: 'shut', headY: 3, headX: 2, mouth: 'open' }; });
      yield* rest(p, w, 1, { body: 'sit', eyes: 'wide', mouth: 'flat' });
    },
  },
  wave: {
    doing: 'waving to everyone', want: (p) => 0.25 + (1 - p.needs.company) * 0.2,
    * run(p, w) { yield* goTo(p, w, (w.left + w.right) / 2 + w.between(-80, 80) * w.scale); yield* hello(p, w); yield* rest(p, w, 1.5); },
  },
  visit: {
    doing: 'coming to see you', icon: 'hand',
    want: (p, w) => (w.has(w.cursor) && Math.abs(w.cursor.x - p.x) > 30 * w.scale ? 0.15 + (1 - p.needs.company) * 0.9 : 0),
    * run(p, w) {
      yield* goTo(p, w, () => w.cursor?.x ?? null, { run: true, gap: 14, patience: 6 });
      p.feel('company', 0.12);
      if (w.cursor) face(p, w.cursor.x);
      yield* rest(p, w, 0.6, { body: 'sit', eyes: 'happy' }, { tail: 5 });
      if (w.cursor && w.cursor.y < p.y - 40 * w.scale) for (let i = 0; i < 2; i++) yield* leap(p, w, { up: 110, pose: { paw: 'up', eyes: 'happy' } });
      yield* rest(p, w, 2, { body: 'sit' }, { tail: 5 });
    },
  },
  beg: {
    doing: 'hoping for a snack', want: (p, w) => (p.needs.food < 0.4 && !w.mouseLeft ? 1 + (0.4 - p.needs.food) * 5 : 0),
    * run(p, w) {
      p.think(p.info.favourite, 6);
      if (w.has(w.cursor)) yield* goTo(p, w, () => w.cursor?.x ?? null, { gap: 14, patience: 5 });
      yield* rest(p, w, 3.5, { body: 'sit', eyes: 'sad', paw: 'up', mouth: 'flat' }, { tail: 3 });
      p.feel('food', 0.06); // so that it does something else as well
    },
  },
  nap: {
    doing: 'taking a nap', icon: 'moon', want: (p) => (1 - p.needs.energy) ** 2 * 3.5,
    * run(p, w) {
      if (w.random() < 0.5) yield* goTo(p, w, w.random() < 0.5 ? w.left + 6 * w.scale : w.right - 6 * w.scale);
      yield* during(1.2, () => { p.pose = { body: 'sit', eyes: 'shut', mouth: 'open', headY: -1 }; });
      yield* sleep(p, w, w.between(12, 22));
      yield* stretch(p, w);
    },
  },
  chaseTail: {
    doing: 'chasing its tail', want: (p) => (['bunny', 'axolotl', 'lamb'].includes(p.id) ? 0 : 0.12 + (1 - p.needs.fun) * 0.4),
    * run(p, w) {
      yield* rest(p, w, 0.8, { body: 'stand', lookX: -1, eyes: 'wide' }, { watch: false, tail: 4 });
      yield* during(2.2, (t) => { p.dir = wave(t, 7) ? 1 : -1; p.pose = { body: 'stand', step: 1 + wave(t, 12, 4), eyes: 'wide', mouth: 'open', tail: wave(t, 12) }; });
      p.feel('fun', 0.2);
      yield* during(1.2, (t) => { p.pose = { body: 'sit', eyes: 'dizzy', headX: wave(t, 5) ? 1 : -1, mouth: 'wow' }; });
    },
  },
  zoomies: {
    doing: 'running wild', want: (p) => (p.needs.energy > 0.4 ? 0.12 + (1 - p.needs.fun) * 0.5 : 0),
    * run(p, w) {
      const far = Math.min((w.right - w.left) / 2, 150 * w.scale), home = p.x;
      for (let i = 0; i < 4; i++) yield* goTo(p, w, home + (i % 2 ? -1 : 1) * far * w.between(0.5, 1), { run: true, patience: 4 });
      p.feel('fun', 0.3);
      yield* rest(p, w, 2, { body: 'lie', mouth: 'tongue', eyes: 'happy' }, { tail: 4 });
    },
  },
  dance: {
    doing: 'dancing', want: (p) => 0.22 + (1 - p.needs.fun) * 0.35,
    * run(p, w) { yield* during(w.between(4, 6), (t) => dancing(p, w, t)); Object.assign(p, { lift: 0, angle: 0, stretchTo: 0 }); p.feel('fun', 0.2); yield* rest(p, w, 1, { body: 'sit', eyes: 'happy' }); },
  },
  study: {
    doing: 'reading a book', icon: 'book', want: () => 0.38,
    * run(p, w) {
      const reading = (t) => { alive(p, w, { body: 'sit', prop: 'book', lookY: 1, lookX: wave(t, 1), headY: 1, step: t % 2.6 < 0.2 ? 1 : 0, mouth: 'flat' }, { watch: false }); };
      yield* during(w.between(3, 5), reading);
      p.think('ask', 2);
      yield* during(2.6, (t) => { reading(t); if (t < 2) p.pose.eyes = 'half'; });
      p.think('bulb', 1.8);
      yield* during(1.6, (t) => { reading(t); Object.assign(p.pose, { eyes: 'happy', mouth: 'open', headY: -1 }); });
      yield* during(w.between(2, 4), reading);
      p.feel('fun', 0.12);
    },
  },
  butterfly: {
    doing: 'chasing a butterfly', want: (p, w) => (w.area.height > 90 * w.scale ? 0.2 + (1 - p.needs.fun) * 0.45 : 0),
    * run(p, w) {
      const b = w.scenery.find((s) => s.name.startsWith('butterfly') && !s.leaving) ?? butterfly(w);
      try {
        yield* rest(p, w, 1, { body: 'sit', eyes: 'wide', lookY: -1 }, { watch: false });
        for (let i = 0; i < 4 && !b.gone; i++) {
          yield* goTo(p, w, () => (b.gone ? null : b.x), { run: true, gap: 9, patience: 5, pose: { lookY: -1, eyes: 'wide' } });
          yield* during(0.5, (t) => { p.pose = { body: 'lie', eyes: 'wide', lookY: -1, tail: wave(t, 9), bob: wave(t, 9) }; });
          yield* leap(p, w, { up: 125, along: 12, pose: { paw: 'up', eyes: 'wide' } });
          b.goal = w.someX(); // missed
        }
      } finally { b.leaving = true; }
      p.feel('fun', 0.35);
      yield* rest(p, w, 1.8, { body: 'sit', lookY: -1 }, { watch: false });
    },
  },
  dig: {
    doing: 'digging for treasure', icon: 'shovel', want: (p) => 0.2 + (1 - p.needs.fun) * 0.3 + (p.needs.food < 0.5 ? 0.15 : 0),
    * run(p, w) {
      yield* goTo(p, w, p.x + w.between(-60, 60) * w.scale);
      let next = 0;
      yield* during(2.6, (t) => {
        p.pose = { body: 'stand', step: 1 + wave(t, 12, 4), headY: 4, headX: 1, eyes: 'open', lookY: 1, tail: wave(t, 8) };
        if (t > next) { next += 0.09; w.bit('dirt', p.x + p.dir * 9 * w.scale, p.y - w.scale, { vx: -p.dir * w.between(10, 50), vy: w.between(-70, -30), gravity: 230, life: 0.8 }); }
      });
      const found = w.pick(['bone', 'gem', p.info.favourite === 'carrot' ? 'carrot' : 'bone', null]);
      if (!found) { yield* rest(p, w, 1.6, { body: 'sit', eyes: 'half', mouth: 'flat' }); return; }
      p.holds = found;
      w.above(p, 'spark');
      p.feel('fun', 0.25);
      yield* leap(p, w, { up: 70, pose: { paw: 'up', eyes: 'happy' } });
      yield* rest(p, w, 2.6, { body: 'sit', paw: 'up', eyes: 'happy', mouth: 'open' }, { tail: 5 });
      p.holds = null;
    },
  },
  garden: {
    doing: 'growing a flower', want: (p, w) => (w.scenery.some((s) => s.rooted) ? 0 : 0.22),
    * run(p, w) {
      yield* goTo(p, w, w.someX());
      const f = { name: 'flower1', rooted: true, x: Math.min(p.x + p.dir * 15 * w.scale, w.right), y: w.floor, age: 0, gone: false, step(dt) { f.age += dt; f.gone = f.age > 55; } };
      if (f.x < w.left) f.x = w.left;
      yield* during(0.7, (t) => { p.pose = { body: 'stand', headY: 4, headX: 1, step: 1 + wave(t, 8, 4), lookY: 1 }; });
      w.scenery.push(f);
      for (const stage of [2, 3, 4]) {
        yield* during(1.3, () => {
          p.pose = { body: 'sit', paw: 'wave2', eyes: 'happy', headX: 1 };
          if (w.random() < 0.12) w.bit('drop', f.x + w.between(-4, 4) * w.scale, f.y - 22 * w.scale, { vx: 0, vy: 10, gravity: 120, life: 0.5 });
        });
        f.name = `flower${stage}`;
        w.bit('spark', f.x, f.y - stage * 4 * w.scale, { vy: -8, life: 0.6 });
      }
      p.feel('fun', 0.2);
      face(p, f.x);
      yield* rest(p, w, 2.5, { body: 'sit', eyes: 'love', mouth: 'smile' });
    },
  },
  climb: {
    doing: 'climbing the wall', want: (p, w) => (p.info.climbs && w.area.height > 120 * w.scale ? 0.22 : 0),
    * run(p, w) {
      const right = w.random() < 0.5, u = w.scale;
      yield* goTo(p, w, right ? w.right : w.left, { run: true, gap: 0.5 });
      p.dir = right ? 1 : -1;
      const top = Math.max(w.area.y + 34 * u, w.floor - w.between(60, 150) * u);
      p.mode = 'wall';
      for (let t = 0; p.y > top;) { const dt = yield; t += dt; p.y -= 20 * u * dt; p.pose = { body: 'climb', step: wave(t, 6), eyes: 'open', lookY: -1, tail: wave(t, 3) }; }
      yield* during(1.4, () => { p.pose = { body: 'climb', eyes: 'happy', tail: wave(w.time, 2) }; });
      p.dir *= -1;
      p.feel('fun', 0.25);
      yield* leap(p, w, { up: 40, along: 70, pose: { paw: 'up', eyes: 'happy' } });
      yield* rest(p, w, 1, { body: 'sit' });
    },
  },
  bubbles: {
    doing: 'blowing bubbles', want: (p) => 0.2 + (1 - p.needs.fun) * 0.25,
    * run(p, w) {
      const u = w.scale;
      for (let i = 0; i < 7; i++) {
        yield* during(0.5, () => { p.pose = { body: 'sit', eyes: 'shut', mouth: 'wow', headX: 1 }; });
        w.bit(w.random() < 0.5 ? 'soap1' : 'soap2', p.x + p.dir * 13 * u, p.y - 15 * u, { vx: p.dir * w.between(5, 16), vy: -w.between(7, 14), wave: 6, life: w.between(2.5, 4) });
      }
      yield* leap(p, w, { up: 120, along: 25, pose: { paw: 'up', eyes: 'happy' } });
      w.bit('spark', p.x + p.dir * 8 * u, p.y - 38 * u, { life: 0.4 });
      p.feel('fun', 0.2);
      yield* rest(p, w, 1.5, { body: 'sit', lookY: -1, eyes: 'happy' });
    },
  },
  sing: {
    doing: 'singing a song', want: () => 0.24,
    * run(p, w) {
      let next = 0;
      yield* during(w.between(3.5, 5), (t) => {
        p.pose = { body: 'sit', eyes: 'shut', mouth: wave(t, 3) ? 'wow' : 'open', headY: -wave(t, 1.5), headX: [-1, 0, 1, 0][wave(t, 2, 4)], tail: wave(t, 3) };
        if (t > next) { next += 0.6; w.above(p, 'note', { vy: -15, wave: 10, life: 1.7 }); }
      });
      p.feel('fun', 0.12);
      yield* during(1, () => { p.pose = { body: 'stand', headY: 3, headX: 1, eyes: 'happy' }; }); // takes a bow
    },
  },
  stargaze: {
    doing: 'looking at the sky', want: () => 0.2,
    * run(p, w) {
      const u = w.scale;
      yield* rest(p, w, 1.5, { body: 'sit', lookY: -1 }, { watch: false });
      w.bit('star', p.x + p.dir * 60 * u, p.y - 80 * u, { vx: -p.dir * 60, vy: 14, life: 1.4 });
      yield* rest(p, w, 1.4, { body: 'sit', lookY: -1, eyes: 'wide', mouth: 'open' }, { watch: false });
      p.think(w.pick([p.info.favourite, 'heart', 'ball', 'friend']), 2.4); // makes a wish
      yield* rest(p, w, 2.6, { body: 'sit', eyes: 'shut', paw: 'lick' }, { watch: false });
    },
  },
  handstand: {
    doing: 'doing a handstand', want: (p) => (p.needs.energy > 0.4 ? 0.1 + (1 - p.needs.fun) * 0.3 : 0),
    * run(p, w) {
      yield* during(0.4, (t) => { p.angle = (t / 0.4) * Math.PI; p.pose = { body: 'hang', eyes: 'wide' }; });
      yield* during(2.6, (t) => { p.angle = Math.PI + Math.sin(t * 7) * 0.14; p.pose = { body: 'hang', step: wave(t, 6), eyes: t < 1.8 ? 'happy' : 'wide', mouth: 'open' }; p.x += p.dir * Math.sin(t * 5) * 0.4 * w.scale; });
      p.angle = 0; p.squash = 1; p.feel('fun', 0.2);
      w.puff(p.x, p.y, 5);
      yield* rest(p, w, 1.4, { body: 'back', eyes: 'dizzy', mouth: 'open' }); // and falls over
      yield* rest(p, w, 0.8, { body: 'sit', eyes: 'happy' });
    },
  },
  fly: {
    doing: 'flying a round', want: (p, w) => (p.id === 'dragon' && w.area.height > 110 * w.scale ? 0.25 + (1 - p.needs.fun) * 0.4 : 0),
    * run(p, w) {
      const u = w.scale, high = Math.min(w.area.height - 40 * u, w.between(45, 100) * u);
      yield* during(0.7, (t) => { p.pose = { body: 'stand', wings: 1 + wave(t, 10), eyes: 'wide', bob: wave(t, 10) }; });
      w.puff(p.x, p.y, 6);
      p.firm = true; // no landing in mid-air for a treat
      let speed = 0;
      const seconds = w.between(5, 8);
      yield* during(seconds, (t) => {
        const rise = Math.min(1, t / 1.2, (seconds - t) / 1.2);
        p.lift = Math.max(0, rise * high + Math.sin(t * 3) * 4 * u * rise);
        speed = Math.min(1, speed + 0.03) * rise ** 0.5;
        p.x += p.dir * speed * 0.55 * u;
        if (p.x < w.left || p.x > w.right) p.dir *= -1;
        p.angle = -p.dir * 0.12 * speed;
        p.pose = { body: 'stand', step: 2, wings: 1 + wave(t, 7), eyes: 'happy', mouth: 'open', tail: wave(t, 3) };
        if (w.random() < 0.04) w.bit('spark', p.x - p.dir * 14 * u, p.y - p.lift - 8 * u, { vy: 8 });
      });
      p.lift = 0; p.angle = 0; p.firm = false; p.squash = 0.6;
      w.puff(p.x, p.y, 4);
      p.feel('fun', 0.35);
      yield* rest(p, w, 1.2, { body: 'sit', eyes: 'happy', mouth: 'open' });
    },
  },
  fire: {
    doing: 'practising its fire breath', want: (p) => (p.id === 'dragon' ? 0.3 : 0),
    * run(p, w) {
      const u = w.scale;
      yield* during(0.9, (t) => { p.pose = { body: 'stand', eyes: 'shut', mouth: 'flat', headY: -1, headX: -1, wings: t > 0.4 ? 1 : 0 }; });
      if (w.random() < 0.3) { // only smoke
        w.puff(p.x + p.dir * 16 * u, p.y - 12 * u, 3);
        yield* rest(p, w, 1.5, { body: 'sit', eyes: 'wide', mouth: 'wow' }, { watch: false });
      }
      yield* during(1.4, (t) => {
        p.pose = { body: 'stand', eyes: 'shut', mouth: 'open', headX: 2, headY: 1, wings: 1 + wave(t, 9) };
        if (w.random() < 0.4) w.bit('flame', p.x + p.dir * 17 * u, p.y - 12 * u, { vx: p.dir * w.between(30, 65), vy: w.between(-14, 6), gravity: -40, life: w.between(0.3, 0.7) });
      });
      p.feel('fun', 0.2);
      yield* leap(p, w, { up: 75, pose: { eyes: 'happy', wings: 1 } });
      yield* rest(p, w, 1, { body: 'sit', eyes: 'happy' }, { tail: 5 });
    },
  },
  teleport: {
    doing: 'doing magic', want: (p) => (p.id === 'fox' ? 0.35 : 0),
    * run(p, w) {
      const u = w.scale;
      for (let i = 0; i < 2 + Math.floor(w.random() * 2); i++) {
        let next = 0;
        yield* during(1.1, (t) => {
          p.pose = { body: 'sit', eyes: 'shut', bob: wave(t, 6), tail: wave(t, 6) };
          if (t < next) return;
          next += 0.1;
          w.bit('spark', p.x + Math.cos(t * 9) * 17 * u, p.y - (13 + Math.sin(t * 9) * 12) * u, { vy: -3, life: 0.45 });
        });
        for (let k = 0; k < 6; k++) w.above(p, 'star', { vx: w.between(-28, 28), vy: w.between(-30, 0), gravity: 60, life: 0.7 });
        p.x = w.someX();
        p.dir = w.random() < 0.5 ? -1 : 1;
        p.squash = 1;
        for (let k = 0; k < 6; k++) w.above(p, 'star', { vx: w.between(-28, 28), vy: w.between(-30, 0), gravity: 60, life: 0.7 });
        yield* rest(p, w, 0.9, { body: 'sit', eyes: 'happy', mouth: 'open', paw: 'up' }, { watch: false, tail: 5 });
      }
      p.feel('fun', 0.3);
    },
  },
  rain: {
    doing: 'making its own weather', want: (p) => (p.id === 'lamb' ? 0.32 : 0),
    * run(p, w) {
      const u = w.scale, cloud = { name: 'cloud', x: p.x, y: p.y - 48 * u, age: 0, gone: false, step(dt) { cloud.age += dt; if (cloud.age > 12) cloud.gone = true; } };
      yield* during(0.8, (t) => { p.pose = { body: 'sit', eyes: 'shut', bob: wave(t, 8), paw: 'up' }; });
      w.scenery.push(cloud);
      try {
        yield* during(3.4, (t) => {
          p.pose = { body: 'stand', step: 1 + wave(t, 6, 4), bob: wave(t, 5) * 2, eyes: 'happy', mouth: 'open' };
          p.dir = wave(t, 1) ? 1 : -1;
          if (w.random() < 0.3) w.bit('drop', cloud.x + w.between(-7, 7) * u, cloud.y + 6 * u, { vx: 0, vy: 30, gravity: 160, life: 0.62 });
        });
      } finally { cloud.gone = true; }
      const bow = { name: 'rainbow', x: p.x, y: p.y - 46 * u, age: 0, gone: false, step(dt) { bow.age += dt; bow.gone = bow.age > 4; } };
      w.scenery.push(bow);
      p.feel('fun', 0.3);
      yield* rest(p, w, 3, { body: 'sit', lookY: -1, eyes: 'love', mouth: 'open' }, { watch: false });
    },
  },
  slide: {
    doing: 'sliding on its belly', want: (p) => (p.id === 'penguin' ? 0.2 + (1 - p.needs.fun) * 0.3 : 0),
    * run(p, w) {
      p.dir = p.x > (w.left + w.right) / 2 ? -1 : 1;
      yield* goTo(p, w, p.x + p.dir * 25 * w.scale, { run: true });
      yield* leap(p, w, { up: 45, along: 60, pose: { paw: 'up', eyes: 'happy' } });
      let speed = 95;
      for (let t = 0; speed > 8;) {
        const dt = yield;
        t += dt; speed *= Math.exp(-dt * 0.9);
        p.x += p.dir * speed * w.scale * dt;
        if (p.x <= w.left || p.x >= w.right) { p.x = Math.max(w.left, Math.min(p.x, w.right)); p.dir *= -1; p.squash = 1; }
        p.pose = { body: 'lie', eyes: 'happy', mouth: 'open', step: wave(t, 8) };
        if (w.random() < 0.2) w.puff(p.x - p.dir * 10 * w.scale, p.y, 1);
      }
      p.feel('fun', 0.3);
      yield* rest(p, w, 1.2, { body: 'lie', eyes: 'happy' });
    },
  },
  ball: {
    doing: 'playing with the ball', icon: 'ball', want: (p, w) => (w.ball ? 0.55 + (1 - p.needs.fun) * 0.8 : 0),
    * run(p, w) {
      const { ball } = w, u = w.scale;
      const there = () => (ball && w.ball === ball ? ball.x : null);
      for (let i = 0; i < 3 && there() !== null; i++) {
        if (!(yield* goTo(p, w, there, { run: true, gap: 10, patience: 6 }))) return;
        face(p, ball.x);
        yield* during(0.15, () => { p.pose = { body: 'stand', step: 1, bob: 1, eyes: 'happy', mouth: 'open' }; });
        if (there() === null) return;
        kick(w, ball, p.dir);
        // Away from a wall, or it would be stuck there.
        if (ball.x > w.right - 14 * u) ball.vx = -Math.abs(ball.vx); else if (ball.x < w.left + 14 * u) ball.vx = Math.abs(ball.vx);
        p.feel('fun', 0.12);
        yield* rest(p, w, 0.8, { body: 'stand', eyes: 'happy' }, { watch: false, tail: 5 });
      }
    },
  },
};

// ------------------------------------------------------------ together

/** For two pets. `run` is played by each: the one who had the idea first, then the other. */
export const GAMES = {
  greet: {
    doing: 'chatting with a friend', want: (p) => 0.35 + (1 - p.needs.company) * 0.9, icon: 'friend',
    * run(p, o, w, duo, first) {
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      yield* greeting(p, w, o, w.bond(p, o));
      face(p, o.x);
      for (let i = 0; i < 4; i++) {
        const talks = (i % 2 === 0) === first;
        if (talks) p.think(w.pick(['heart', 'note', 'fish', 'ball', 'cookie', 'book', 'star', 'butterfly1', 'ask']), 1.3);
        yield* during(1.5, (t) => alive(p, w, talks ? { body: 'sit', mouth: wave(t, 7) ? 'open' : 'smile', paw: wave(t, 3) ? 'wave2' : '' } : { body: 'sit', headY: wave(t, 2) }, { watch: false }));
      }
      p.feel('company', 0.5);
      yield* rest(p, w, 0.8, { body: 'sit', eyes: 'happy', mouth: 'open' }, { tail: 5 });
    },
  },
  tag: {
    doing: 'playing tag', want: (p) => (p.needs.energy > 0.35 ? 0.2 + (1 - p.needs.fun) * 0.8 : 0),
    * run(p, o, w, duo, first) {
      const u = w.scale;
      duo.it ??= p.id;
      if (first) w.above(p, 'alert', { vy: -6 });
      duo.until ??= w.time + 12;
      while (w.time < duo.until) {
        if (duo.it === p.id) {
          const caught = yield* goTo(p, w, () => (duo.it === p.id && w.time < duo.until ? o.x : null), { run: true, gap: 13, patience: 5 });
          if (caught && duo.it === p.id) {
            duo.it = o.id;
            w.bit('spark', (p.x + o.x) / 2, p.y - 14 * u, { vy: -5, life: 0.4 });
            yield* leap(p, w, { up: 60, pose: { eyes: 'happy' } });
          } else yield* rest(p, w, 0.5, { body: 'sit', mouth: 'tongue' }, { watch: false });
        } else {
          // Run away, and turn round when cornered.
          let away = Math.sign(p.x - o.x) || 1;
          if ((away > 0 ? w.right - p.x : p.x - w.left) < 30 * u) away *= -1;
          if (away !== (Math.sign(p.x - o.x) || 1) && Math.abs(p.x - o.x) < 45 * u) { p.dir = away; yield* leap(p, w, { up: 135, along: 75, pose: { eyes: 'happy', paw: 'up' } }); }
          yield* goTo(p, w, p.x + away * w.between(40, 90) * u, { run: true, patience: 1.6, pose: { eyes: 'happy' } });
        }
        yield;
      }
      p.feel('fun', 0.45); p.feel('company', 0.3);
      yield* rest(p, w, 2, { body: 'lie', mouth: 'tongue', eyes: 'happy' }, { tail: 4 });
    },
  },
  duet: {
    doing: 'dancing together', want: (p) => 0.2 + (1 - p.needs.fun) * 0.4,
    * run(p, o, w, duo, first) {
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      duo.from ??= w.time;
      while (w.time < duo.from + 6) { // in step with each other
        dancing(p, w, w.time - duo.from);
        if (!first) p.dir *= -1;
        yield;
      }
      Object.assign(p, { lift: 0, angle: 0, stretchTo: 0 });
      yield* leap(p, w, { up: 110, turn: first ? -1 : 1, pose: { body: 'hang', eyes: 'happy' } });
      hearts(w, p, 2);
      p.feel('fun', 0.35); p.feel('company', 0.3);
      yield* rest(p, w, 1, { body: 'sit', eyes: 'happy', paw: 'up', mouth: 'open' });
    },
  },
  snuggle: {
    doing: 'napping with a friend', icon: 'moon', want: (p, w, o) => (p.needs.energy < 0.55 && o.needs.energy < 0.65 ? 0.8 : 0),
    * run(p, o, w, duo, first) {
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      yield* during(1, () => { p.pose = { body: 'sit', eyes: 'half', mouth: 'open' }; });
      w.above(p, 'heart');
      yield* sleep(p, w, 16);
      p.feel('company', 0.4);
      yield* stretch(p, w);
    },
  },
  gift: {
    doing: 'giving a present', want: () => 0.25,
    * run(p, o, w, duo, first) {
      if (first) {
        p.holds = duo.gift = w.pick(['flower2', o.info.favourite, 'bone', 'gem']);
        yield* rest(p, w, 0.8, { body: 'sit', eyes: 'happy' });
      } else yield* rest(p, w, 1.2, { body: 'sit' }, { watch: false });
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      yield* rest(p, w, 0.7, { body: 'sit', eyes: first ? 'happy' : 'wide' }, { watch: false });
      if (first) p.holds = null; else { p.holds = duo.gift; hearts(w, p, 3); }
      yield* rest(p, w, 2.4, first ? { body: 'sit', eyes: 'happy', mouth: 'open' } : { body: 'sit', eyes: 'love', paw: 'up' }, { watch: false, tail: 5 });
      p.holds = null;
      p.feel('company', 0.45); p.feel('fun', 0.1);
    },
  },
  race: {
    doing: 'having a race', want: (p, w) => (p.needs.energy > 0.45 && w.right - w.left > 150 * w.scale ? 0.18 + (1 - p.needs.fun) * 0.5 : 0),
    * run(p, o, w, duo, first) {
      const u = w.scale;
      duo.goal ??= duo.x > (w.left + w.right) / 2 ? w.left + 14 * u : w.right - 14 * u;
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      face(p, duo.goal);
      yield* during(1.2, (t) => { p.pose = { body: 'lie', eyes: 'wide', bob: wave(t, 8), tail: wave(t, 8) }; });
      if (first) w.above(p, 'alert', { vy: -6 });
      p.dash = w.between(0.85, 1.2);
      for (let t = 0; Math.abs(duo.goal - p.x) > 6 * u && t < 15 && !duo.winner;) {
        const from = p.x;
        yield* goTo(p, w, duo.goal, { run: true, gap: 5, patience: 0.35 });
        p.x = from + (p.x - from) * p.dash;
        t += 0.35;
      }
      duo.winner ??= p.id;
      p.feel('fun', 0.4); p.feel('company', 0.25);
      if (duo.winner === p.id) {
        hearts(w, p, 1);
        for (let i = 0; i < 3; i++) { w.above(p, 'star', { vx: w.between(-20, 20), vy: -34, gravity: 80 }); yield* leap(p, w, { up: 90, pose: { paw: 'up', eyes: 'happy' } }); }
      } else {
        yield* rest(p, w, 1.6, { body: 'lie', mouth: 'tongue', eyes: 'half' });
        face(p, o.x);
        yield* during(1.2, (t) => { p.pose = { body: 'sit', paw: wave(t, 7) ? 'up' : '', eyes: 'happy' }; }); // claps
      }
    },
  },
  leapfrog: {
    doing: 'playing leapfrog', want: (p) => (p.needs.energy > 0.35 ? 0.18 + (1 - p.needs.fun) * 0.5 : 0),
    * run(p, o, w, duo, first) {
      const u = w.scale;
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      duo.turn ??= p.id; duo.jumps ??= 0;
      duo.way ??= duo.x > (w.left + w.right) / 2 ? -1 : 1;
      for (let t = 0; duo.jumps < 5 && t < 20;) {
        if (duo.turn === p.id) {
          yield* goTo(p, w, () => o.x - duo.way * 20 * u, { gap: 3, run: true, patience: 3 });
          p.dir = duo.way;
          if ((duo.way > 0 ? w.right - o.x : o.x - w.left) < 24 * u) { duo.way *= -1; yield* goTo(p, w, () => o.x - duo.way * 20 * u, { gap: 3, run: true, patience: 3 }); p.dir = duo.way; }
          yield* leap(p, w, { up: 175, along: 50, pose: { eyes: 'happy', paw: 'up' } });
          duo.jumps++;
          p.feel('fun', 0.08);
          duo.turn = o.id;
        } else { p.dir = duo.way; p.pose = { body: 'lie', eyes: 'shut', ears: 1 }; }
        t += yield;
      }
      p.feel('company', 0.3);
      yield* rest(p, w, 1.2, { body: 'sit', eyes: 'happy', mouth: 'open' }, { tail: 5 });
    },
  },
  wash: {
    doing: 'washing a friend', want: (p) => 0.18 + (1 - p.needs.company) * 0.35,
    * run(p, o, w, duo, first) {
      if (!(yield* meet(p, o, w, duo, first ? duo.side : -duo.side))) return;
      yield* during(4, (t) => {
        p.pose = first ? { body: 'sit', headX: 3 + wave(t, 4), eyes: 'shut', mouth: 'tongue', tail: wave(t, 2) } : { body: 'lie', eyes: 'happy', tail: wave(t, 2) };
        if (!first && w.random() < 0.02) w.above(p, 'heart');
      });
      p.feel('company', 0.4);
      yield* rest(p, w, 1, { body: 'sit', eyes: 'happy' });
    },
  },
  pass: {
    doing: 'playing ball with a friend', icon: 'ball', want: (p, w) => (w.ball ? 0.8 + (1 - p.needs.fun) * 0.6 : 0),
    * run(p, o, w, duo, first) {
      const { ball } = w, u = w.scale;
      duo.turn ??= p.id;
      duo.kicks ??= 0;
      const there = () => (ball && w.ball === ball ? ball.x : null);
      for (let t = 0; duo.kicks < 6 && there() !== null && t < 30;) {
        if (duo.turn === p.id) {
          if (yield* goTo(p, w, () => (duo.turn === p.id ? there() : null), { run: true, gap: 11, patience: 5 })) {
            face(p, o.x);
            kick(w, ball, p.dir, Math.min(110, Math.max(30, Math.abs(o.x - p.x) / u * 0.9)));
            duo.kicks++;
            p.feel('fun', 0.1);
          }
          duo.turn = o.id;
        }
        face(p, there() ?? p.x);
        alive(p, w, { body: 'stand', eyes: 'happy', bob: wave(w.time, 5) }, { watch: false, tail: 5 });
        t += yield;
      }
      p.feel('company', 0.3);
      yield* rest(p, w, 1, { body: 'sit', eyes: 'happy', mouth: 'open' }, { tail: 5 });
    },
  },
};

/** More fun the longer ago the last one was. */
const partyMood = (w) => Math.min(6, (w.time - w.lastParty) / 11);

/** Pick what to do next by chance: the more it needs and likes something, the more likely, unless it just did that. */
export function choose(p, w) {
  if (w.asked && p.met) { p.start('ready', rest(p, w, 1, { body: 'sit', eyes: 'happy', headY: -1 }, { watch: false, tail: 5 }), { doing: 'ready to play' }); return; } // any moment now
  if (w.project && p.met) { enlist(p, w); return; } // back to work, or a new pair of hands
  if (p.met && p.needs.food < HUNGRY) { begin(p, w, 'lunch', PASTIMES.lunch); return; } // nothing is fun on an empty stomach
  const options = [];
  const [wild, quiet] = MOODS[w.mood];
  const consider = (id, want, extra) => {
    const ago = w.time - (p.recent[id] ?? -Infinity), fresh = Math.min(1, ago / BORED); // no fun again so soon
    const score = want * (p.info.likes[id] ?? 1) * fresh * fresh * (WILD.has(id) ? wild : QUIET.has(id) ? quiet : 1);
    if (score > 0) options.push({ id, score, ...extra });
  };
  const near = (o) => Math.abs(o.x - p.x) < 75 * w.scale;
  for (const [id, a] of Object.entries(PASTIMES)) {
    const catching = CATCHING.has(id) && w.others(p).some((o) => o.task === id && near(o)); // like yawning
    consider(id, a.want(p, w) * (catching ? 9 : 1), { alone: a });
  }
  const friends = w.others(p).filter((o) => o.idle && o.met && o.needs.food >= HUNGRY); // let them eat first
  for (const friend of friends) {
    const fond = (0.55 + w.bond(p, friend) * 0.9) / Math.max(1, friends.length * 0.6);
    for (const [id, g] of Object.entries(GAMES)) consider(id, g.want(p, w, friend) * fond, { game: g, friend });
    for (const [id, g] of Object.entries(ALL_ACTS)) if (g.by === p.id && (!g.with || g.with === friend.id)) consider(id, g.want(p, w, friend) * fond * 1.7, { game: g, friend });
  }
  if (friends.length) {
    const mood = p.met ? partyMood(w) : 0, possible = Object.entries(PARTIES).filter(([, g]) => friends.length + 1 >= Math.max(3, g.min) && (!g.long || w.time - w.lastProject > BETWEEN));
    for (const [id, g] of possible) consider(id, mood / possible.length, { group: g });
  }
  let luck = w.random() * options.reduce((sum, o) => sum + o.score, 0);
  const { id, alone, game, friend, group } = options.find((o) => (luck -= o.score) <= 0) ?? options.at(-1);
  if (group) gather(p, w, id, [p, ...friends]); else begin(p, w, id, alone ?? game, friend);
}

/** Everybody together. */
function gather(lead, w, id, pets) {
  const what = PARTIES[id];
  w.site?.clear();
  const game = what.long ? w.project = w.site = createProject(w, PROJECTS[id], pets, lead) : createParty(w, pets, lead, what.min);
  w.lastParty = w.time;
  lead.think('friend', 1.4);
  for (const p of pets) {
    p.recent[id] = w.time;
    if (p !== lead) w.above(p, 'alert', { vy: -6, wave: 0, life: 0.8 });
    // One after the other they notice.
    p.start(id, (function* () { yield* rest(p, w, p === lead ? 0.9 : 0.3 + w.random() * 0.5, { body: 'sit', eyes: 'happy', headY: -1 }, { watch: false, tail: 5 }); yield* what.run(p, w, game); }()), { doing: what.doing, duo: game });
  }
}

/** Join in with the big project that is going on. */
function enlist(p, w) {
  const g = w.project, id = Object.keys(PROJECTS).find((k) => PROJECTS[k] === g.what);
  g.join(p);
  p.start(id, PARTIES[id].run(p, w, g), { doing: g.what.doing, duo: g });
}

/** A party because the user wants one: whatever they were doing can wait. False if it cannot start yet: it
 * waits a moment for everyone, or with `now` begins with whoever is there. */
export function party(w, id, now = false) {
  const what = PARTIES[id];
  if (!what) return true;
  const pets = w.pets.filter((p) => p.mode === 'ground' && !p.lift && p.met && !['goodbye', 'eat'].includes(p.task));
  if (pets.length < what.min || (!now && pets.length < w.pets.length)) return false;
  gather(w.pick(pets), w, id, pets);
  return true;
}

/** Start a pastime, or a game with a friend. */
export function begin(p, w, id, what, friend = null) {
  p.recent[id] = w.time;
  const icon = what.icon && (friend || w.random() < 0.7) ? what.icon : null;
  if (!friend) { p.start(id, idea(p, w, icon, what.run(p, w), true), { doing: what.doing, pastime: true }); return; }
  friend.recent[id] = w.time;
  w.closer(p, friend);
  const duo = { on: true, side: p.x < friend.x ? -1 : 1, x: (p.x + friend.x) / 2, run: Math.abs(p.x - friend.x) > 60 * w.scale };
  p.start(id, idea(p, w, icon, what.run(p, friend, w, duo, true)), { doing: what.doing, duo });
  friend.start(id, idea(friend, w, null, what.run(friend, p, w, duo, false)), { doing: what.other ?? what.doing, duo });
}

/** First think of it, for everyone to see. By itself, it looks for a free spot as well. */
function* idea(p, w, icon, script, alone = false) {
  if (icon) { p.think(icon, 1.8); yield* rest(p, w, 1.3, { body: 'sit' }, { watch: false }); }
  if (alone) yield* kindness.makeRoom(p, w);
  yield* script;
}
