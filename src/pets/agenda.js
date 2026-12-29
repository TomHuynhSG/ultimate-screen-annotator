// What happens when nobody does anything: the sun comes out, a present falls from the sky, everybody
// plays a game together… So there is always something to see, also in a long lesson without a hand on
// the mouse. Every script is a generator that gets the seconds since the last picture, as in mind.js.
import { PARTY_LIST } from '../shared/pets.js';
import { during } from './moves.js';
import { BETWEEN } from './projects/site.js';

const QUIET_GAMES = new Set(['campfire', 'school', 'sleepover', 'hide', 'statues', 'ola', 'train', 'talent', 'domino', 'chairs']);
const SWEETS = ['gum', 'icecream', 'candy', 'chili', 'popcorn', 'lemon', 'fizz', 'bigcake', 'tinytea', 'jelly'];
const PAUSE = { calm: [120, 210], normal: [45, 95], lively: [20, 50] }; // seconds between two of them
const HANDS_OFF = 40; // this long after the user did something with them

const wait = (seconds) => during(seconds, () => {});
/** Until it is no longer true, but not for ever. */
function* whilst(test, most) { for (let t = 0; test() && t < most;) t += yield; }
const here = (w, item) => () => w.items.includes(item);
const someone = (w) => w.pick(w.pets);

/** calm: also for calm pets    more: how many times in a round    min: pets it takes */
export const HAPPENINGS = {
  sun: { calm: true, * run(w) { const sun = w.bring('sun'); yield* wait(w.between(18, 26)); yield* leave(w, sun); } },
  shower: {
    calm: true,
    * run(w) {
      const cloud = w.bring('raincloud');
      yield* wait(w.between(9, 13));
      if (w.mood !== 'calm' && w.random() < 0.5) w.use(cloud); // thunder
      yield* wait(5);
      const sun = w.bring('sun', w.left + w.right - cloud.x); // and there is a rainbow
      yield* wait(13);
      yield* leave(w, cloud);
      yield* wait(5);
      yield* leave(w, sun);
    },
  },
  night: {
    calm: true,
    * run(w) {
      const sky = w.bring('sun');
      yield* wait(8);
      w.use(sky);
      yield* wait(7);
      if (w.pets.length >= 3) yield* together(w, w.pick(['sleepover', 'campfire']));
      else yield* wait(10);
      if (sky.night) w.use(sky); // good morning
      yield* wait(6);
      yield* leave(w, sky);
    },
  },
  butterflies: { calm: true, * run(w) { const all = Array.from({ length: Math.min(3, 1 + Math.floor(w.pets.length / 2)) }, () => w.bring('butterfly')); yield* wait(w.between(22, 32)); for (const b of all) yield* leave(w, b); } },
  bubbles: { calm: true, * run(w) { yield* whilst(here(w, w.bring('wand')), 20); } },
  picnic: {
    calm: true,
    * run(w) {
      for (const p of [...w.pets]) { // something for everyone
        if (w.pets.includes(p)) Object.assign(w.bring(p.info.favourite, p.x), { for: p.id });
        yield* wait(0.5);
      }
      yield* wait(9);
    },
  },
  present: {
    * run(w) {
      const gift = w.bring('gift');
      yield* wait(w.between(8, 12)); // they guess what it is
      w.use(gift);
      yield* wait(12);
    },
  },
  trampoline: { * run(w) { const it = w.bring('trampoline'); yield* wait(Math.min(40, 16 + w.pets.length * 4)); yield* leave(w, it); } },
  radio: { * run(w) { yield* whilst(here(w, w.bring('radio')), 25); } },
  balloon: { * run(w) { const it = w.bring('balloon'); yield* wait(w.between(18, 28)); w.use(it); yield* wait(3); } },
  fireworks: { * run(w) { for (let i = 0; i < 3; i++) { w.bring('firework'); yield* wait(w.between(3, 5)); } yield* wait(3); } },
  ball: { * run(w) { const ball = w.bring('ball'); ball.vx = w.between(-60, 60) * w.scale; yield* wait(w.between(25, 35)); yield* leave(w, ball); } },
  sweets: {
    * run(w) {
      const sweet = w.pick(SWEETS), p = someone(w);
      Object.assign(w.bring(sweet, p.x), { for: p.id });
      yield* wait(14);
    },
  },
  saucer: { * run(w) { const it = w.bring('ufo'); yield* wait(Math.min(38, 18 + w.pets.length * 5)); yield* leave(w, it); } },
  holes: { * run(w) { const it = w.bring('portal'); yield* wait(14); w.use(it); yield* wait(13); w.use(it); yield* wait(6); yield* leave(w, it); } },
  cannon: { * run(w) { const it = w.bring('cannon'); yield* wait(Math.min(42, 14 + w.pets.length * 6)); yield* leave(w, it); } },
  pinata: { * run(w) { yield* whilst(here(w, w.bring('pinata')), 50); yield* wait(8); } },
  disco: { * run(w) { yield* whilst(here(w, w.bring('disco')), 32); } },
  snow: { calm: true, * run(w) { const it = w.bring('snowcloud'); yield* wait(24); if (w.mood !== 'calm') w.use(it); yield* wait(10); yield* leave(w, it); } },
  skateboard: { * run(w) { const it = w.bring('skateboard'); yield* wait(Math.min(42, 16 + w.pets.length * 6)); yield* leave(w, it); } },
  magic: { * run(w) { const it = w.bring('magichat'); yield* wait(w.between(26, 34)); yield* leave(w, it); } },
  duck: { calm: true, * run(w) { const it = w.bring('duck'); for (let i = 0; i < 4; i++) { yield* wait(8); if (w.items.includes(it)) w.use(it); } yield* wait(8); yield* leave(w, it); } },
  bigball: { * run(w) { const it = w.bring('bigball'); yield* wait(w.between(26, 34)); yield* leave(w, it); } },
  project: { calm: true, more: 3, min: 3, able: (w) => w.time - w.lastProject > BETWEEN, * run(w, agenda) { yield* together(w, agenda.project()); } },
  together: { calm: true, more: 7, min: 3, * run(w, agenda) { yield* together(w, agenda.game()); } },
};

/** Clear something away, unless the user has it now. */
function* leave(w, item) {
  if (w.carry?.item === item || !w.items.includes(item)) return;
  w.puff(item.x, item.y, 4);
  w.items = w.items.filter((i) => i !== item);
}

/** A game for all of them. They finish what they are doing first. */
function* together(w, id) {
  w.asked = { id, since: w.time, until: w.time + 40, patience: 15 };
  yield* whilst(() => w.asked?.id === id, 40);
  yield* whilst(() => w.pets.some((p) => p.task === id), 75);
  yield* whilst(() => w.project, 300);
}

export function createAgenda(w) {
  let script = null, next = null, bag = [], games = [], projects = [], last = '';
  const shuffled = (list) => list.map((x) => [w.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  const agenda = {
    /** For the tests: what there has been. */
    past: [],
    /** All games come round before one is played again. */
    game() {
      const can = PARTY_LIST.filter((g) => !g.long && g.min <= w.pets.length && (w.mood !== 'calm' || QUIET_GAMES.has(g.id))).map((g) => g.id);
      if (!games.some((id) => can.includes(id))) games = shuffled(PARTY_LIST.filter((g) => !g.long).map((g) => g.id));
      const id = games.find((g) => can.includes(g));
      games = games.filter((g) => g !== id);
      return id;
    },
    /** The same for the big ones. */
    project() {
      if (!projects.length) projects = shuffled(PARTY_LIST.filter((g) => g.long).map((g) => g.id));
      return projects.pop();
    },
    stop() { script?.return(); script = null; },
    step(dt) {
      if (!w.surprises || !w.pets.length) { agenda.stop(); return; }
      if (script) {
        if (script.next(dt).done) { script = null; const [from, to] = PAUSE[w.mood], few = w.pets.length < 3 ? 0.6 : 1; next = w.between(from, to) * few; }
        return;
      }
      // Not while the user plays with them, or is drawing.
      if (w.passive || w.laser || w.carry || w.care || w.asked || w.project || w.time - w.touched < HANDS_OFF || w.items.length || !w.pets.some((p) => p.met)) return;
      next ??= w.between(12, 25);
      next -= dt;
      if (next > 0) return;
      const can = (id) => (HAPPENINGS[id].min ?? 1) <= w.pets.length && (w.mood !== 'calm' || HAPPENINGS[id].calm) && (HAPPENINGS[id].able?.(w) ?? true) && id !== last;
      if (!bag.some(can)) bag = shuffled(Object.entries(HAPPENINGS).flatMap(([id, h]) => Array(h.more ?? 1).fill(id)));
      last = bag.find(can);
      if (!last) return;
      bag.splice(bag.indexOf(last), 1);
      agenda.past.push(last);
      if (agenda.past.length > 200) agenda.past.shift();
      script = HAPPENINGS[last].run(w, agenda);
      script.next();
    },
  };
  return agenda;
}
