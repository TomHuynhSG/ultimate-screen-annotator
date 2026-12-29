// The place the pets live in: gravity, walls, things lying about, and the user's hand.
// What the pets want and do is in mind.js. No DOM in here, so it can be unit-tested.
import { TOY_LIST, isToy, isTreat, petById } from '../shared/pets.js';
import { animate, newBody } from './body.js';
import { createAgenda } from './agenda.js';
import { HEADS, anatomy, hatOf } from './sprite.js';
import { choose, landed, party, reactions, scripts } from './mind.js';
import { TOYS } from './toys.js';

// Distances are in art pixels, so that everything keeps its proportions at any size.
const GRAVITY = 430;
const FASTEST = 420;
const HALF = 15;           // half the width of a pet
const CARE_AFTER = 0.35;   // seconds near a pet before its little toolbar appears
const CARE_LINGERS = 0.45; // and how long it stays when the mouse leaves
const DRAIN = 1 / 260;     // a need runs from full to empty in a bit over four minutes
const RADIUS = { ball: 5.5, cookie: 4.5, fish: 4, carrot: 5, berry: 5, chili: 5, gum: 4.5, firework: 10, balloon: 11, wand: 7, radio: 7, gift: 8, icecream: 7, candy: 5, sun: 12, raincloud: 9, butterfly: 5, trampoline: 4.5, ufo: 11, portal: 4, cannon: 13, pinata: 14, disco: 12, snowcloud: 9, skateboard: 4.5, magichat: 10, duck: 15, bigball: 18, popcorn: 8, lemon: 5, fizz: 9, bigcake: 7.5, tinytea: 5.5, jelly: 5.5 };
const REACH = { trampoline: 15, raincloud: 14, ufo: 17, portal: 16, snowcloud: 16, skateboard: 15 }; // where the shape is wider than high
const FLYING = new Set(['sun', 'raincloud', 'butterfly', 'ufo', 'pinata', 'disco', 'snowcloud']); // comes to where it belongs, up in the air
const SEVERAL = new Set(['firework', 'balloon', 'wand', 'gift', 'butterfly']); // of other toys there is one
const BEHIND = new Set(['radio', 'trampoline', 'sun', 'portal', 'disco', 'snowcloud', 'magichat', 'duck']); // the pets
const TREAT_LASTS = 60, BALL_LASTS = 150;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, Math.max(lo, hi)));

/** The same two always start out the same: some click at once, cat and dog have to get used to each other. */
function firstImpression(a, b) {
  const pair = [a, b].sort().join();
  if (pair === 'cat,dog') return 0.15;
  return 0.25 + ([...pair].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 7) * 0.05;
}

export class Pet {
  constructor(world, id, x, y) {
    const info = petById(id);
    const some = () => 0.5 + world.random() * 0.4;
    Object.assign(this, {
      world, id, info, x, y, vx: 0, vy: 0,
      dir: world.random() < 0.5 ? -1 : 1,
      mode: 'air',   // ground, air, held, wall
      leaping: false, // in the air on purpose
      pose: {}, lift: 0, angle: 0, squash: 0, phase: 0,
      stretchTo: 0,  // taller or flatter for as long as a script says so
      speed: 0, moved: 0, // along the ground, and when it last went by itself
      wears: null,   // { name, until }
      fade: 1,       // 0: cannot be seen
      guise: '',     // the pet it is disguised as
      size: 1,       // for as long as a script says so
      spell: null,   // { as, size, until }: the same, but it stays while it does other things
      clones: null,  // [{ x, lift, dir }] beside it, from its own place
      gear: null,    // [{ name, x, y }] tools and loads, in art pixels from its feet
      turning: 0,
      needs: { food: some(), energy: some(), fun: some(), company: some() },
      script: null, task: '', doing: '', firm: false, pastime: false, duo: null,
      asleep: false, holds: null, thought: null, recent: {}, running: null,
      body: newBody(1), shown: { pose: {}, face: 1, stretch: 0, lean: 0, hover: 0, fade: 1, size: 1 },
      blink: 1 + world.random() * 3, stroked: 0, pokes: [], hardest: 0, met: false, swing: 0, shaken: 0, teased: 0,
    });
  }

  /** Can be asked to do something else. */
  get free() { return this.mode === 'ground' && !this.firm; }

  /** Only passing the time, so another pet may ask it to play. */
  get idle() { return this.free && !this.duo && (!this.script || this.pastime); }

  /** Do something, giving up what it was doing. */
  start(task, script, { doing = '', firm = false, pastime = false, duo = null } = {}) {
    this.stop();
    Object.assign(this, { task, script, doing, firm, pastime, duo });
  }

  stop() {
    if (this.duo?.members) this.duo.leave(this); // a party goes on without it
    else if (this.duo) this.duo.on = false; // the other one notices
    if (this.script && this.script !== this.running) this.script.return(); // lets it tidy up
    if (this.lift > 12 * this.world.scale && this.mode === 'ground') Object.assign(this, { y: this.y - this.lift, mode: 'air', vx: 0, vy: 0, hardest: 0 }); // was flying
    Object.assign(this, {
      script: null, task: '', doing: '', firm: false, pastime: false, duo: null, asleep: false, holds: null, lift: 0, angle: 0, stretchTo: 0, leaping: false, fade: 1, guise: '', size: 1, front: false, clones: null, gear: null, busy: false,
    });
  }

  think(what, seconds = 2.2) { this.thought = { what, until: this.world.time + seconds }; }

  feel(need, amount) { this.needs[need] = clamp(this.needs[need] + amount, 0, 1); }

  /** Where it can be touched. */
  get box() {
    const u = this.world.scale * (this.shown.size ?? 1), half = 12 * u, low = ['lie', 'back'].includes(this.pose.body);
    const height = (low ? 17 : TALL.has(this.id) ? 34 : 28) * u;
    return { x: this.x - half, y: this.y - this.lift - height, width: 2 * half, height };
  }
}

/** With ears that stick out far above. */
const TALL = new Set(['bunny', 'kangaroo', 'spider']);

export class World {
  constructor({ random = Math.random } = {}) {
    this.random = random;
    this.scale = 3;
    this.area = { x: 0, y: 0, width: 800, height: 600 };
    this.time = 0;
    this.pets = [];
    this.items = [];   // treats and toys
    this.bits = [];    // hearts, dust, notes…
    this.scenery = []; // butterflies and flowers
    this.cursor = null;
    this.overBar = false;
    this.laser = false;
    this.passive = false; // drawing: the mouse is not for the pets
    this.thoughts = true;
    this.careBar = true;
    this.mood = 'normal'; // or calm, or lively
    this.names = {};
    this.bonds = new Map(); // how close two pets are, from 0 to 1
    this.lastParty = 0;
    this.project = null; // something big that everyone works on, see projects/site.js
    this.site = null;    // where that is; also for a while after it is finished
    this.lastProject = 0;
    this.asked = null; // { id, since, until, patience }: a party for everyone
    this.surprises = false; // things happen by themselves, see agenda.js
    this.touched = -Infinity; // when the user last did something with them
    this.mouseMoved = 0;  // and last moved the mouse
    this.press = null;    // { pet or item, x, y } from mouse down until it moves or comes up
    this.carry = null;    // { pet } or { item } in the user's hand
    this.care = null;     // { pet, left } while its little toolbar shows
    this.near = null;     // { pet, for } before that
    this.trail = [];      // recent places of the mouse, to throw with
    this.lastCursor = null; // where it was a moment ago
    this.bursts = 0;      // fireworks so far
    this.wiggle = 0;      // rises while the mouse goes quickly to and fro, like a toy on a string
    this.heading = 0;
    this.agenda = createAgenda(this);
  }

  /** Nobody has a hand on the mouse: it just lies there. */
  get mouseLeft() { return this.time - this.mouseMoved > (this.overBar ? 60 : 15); }

  get floor() { return this.area.y + this.area.height; }
  get left() { return this.area.x + HALF * this.scale; }
  get right() { return Math.max(this.left, this.area.x + this.area.width - HALF * this.scale); }
  get empty() { return !this.pets.length && !this.items.length && !this.bits.length && !this.carry; }
  between(lo, hi) { return lo + this.random() * (hi - lo); }
  pick(list) { return list[Math.floor(this.random() * list.length)]; }
  someX() { return this.between(this.left, this.right); }
  others(pet) { return this.pets.filter((p) => p !== pet); }
  has(point, { x, y, width, height } = this.area) {
    return Boolean(point) && point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height;
  }

  // ------------------------------------------------------------- the place

  /** With `ride`, the ground itself moved and takes everything along. */
  setArea(next, { ride = false } = {}) {
    const dx = ride ? next.x - this.area.x : 0;
    const dy = ride ? next.y + next.height - this.floor : 0;
    const before = this.area;
    this.area = { ...next };
    if (this.site) { this.site.x += dx; if ((before.width !== next.width || before.height !== next.height || !ride) && !this.site.settle()) this.site.clear(); }
    for (const p of this.pets) {
      if (p.mode === 'held') continue;
      p.x = clamp(p.x + dx, this.left, this.right);
      p.y = Math.min(p.y + dy, this.floor);
      if (p.mode === 'wall' || (p.mode === 'ground' && p.y < this.floor - 1)) this.dropPet(p);
    }
    for (const i of [...this.items, ...this.scenery]) {
      i.x = clamp(i.x + dx, this.area.x, this.area.x + this.area.width);
      i.y = i.rooted ? this.floor : Math.min(i.y + dy, this.floor);
      i.resting = false;
    }
  }

  setScale(scale) {
    if (scale === this.scale) return;
    this.scale = scale;
    this.setArea(this.area);
  }

  /** On another screen: whoever is not in the user's hand comes falling after it. */
  arrive(area) {
    this.site?.clear();
    this.area = { ...area };
    this.items = this.items.filter((i) => i === this.carry?.item);
    this.scenery = []; this.bits = [];
    for (const p of this.pets) {
      if (p === this.carry?.pet) continue;
      p.x = this.someX();
      p.y = area.y - this.between(0, 30) * this.scale;
      this.dropPet(p);
    }
  }

  // ------------------------------------------------------------- the hand

  setCursor(point, overBar = false) {
    const before = this.cursor;
    if (point?.x !== before?.x || point?.y !== before?.y) this.mouseMoved = this.time;
    this.cursor = point;
    this.overBar = overBar;
    if (!point) return;
    const dx = before ? point.x - before.x : 0;
    if (Math.abs(dx) > 1.5 * this.scale) {
      if (Math.sign(dx) === -this.heading) {
        this.wiggle = Math.min(6, this.wiggle + 1);
        const held = this.carry?.pet;
        if (held) held.shaken = Math.min(12, held.shaken + 1);
      }
      this.heading = Math.sign(dx);
    }
    this.trail.push({ ...point, t: this.time });
    while (this.trail.length > 2 && this.trail[0].t < this.time - 0.1) this.trail.shift();
    if (this.press && Math.hypot(point.x - this.press.x, point.y - this.press.y) > 5) this.lift();
  }

  /** The pet, treat or ball at a point; pets that were let in last are in front. */
  at(point) {
    const pet = this.pets.findLast((p) => this.has(point, p.box));
    if (pet) return { pet };
    const item = this.items.findLast((i) => !i.eater && !i.hidden && !i.flying && Math.hypot(point.x - i.x, point.y - i.y) < (REACH[i.type] ?? Math.max(9, RADIUS[i.type] + 1)) * this.scale);
    return item ? { item } : null;
  }

  pressed(point) {
    if (this.passive || this.carry) return;
    const found = this.at(point);
    if (found) this.touched = this.time;
    if (found) this.press = { ...found, ...point };
  }

  released() {
    if (this.press?.pet) this.poke(this.press.pet);
    if (this.press?.item) this.use(this.press.item);
    this.press = null;
    if (this.carry) this.letGo();
  }

  /** A click on a toy. */
  use(item) { if (this.items.includes(item)) TOYS[item.type]?.use(item, this); }

  /** Nothing in hand any more, without throwing or poking. */
  cancel() { this.press = null; if (this.carry) { this.trail = []; this.letGo(); } }

  lift() {
    const { pet, item } = this.press;
    this.press = null;
    this.hold(pet ? { pet } : { item });
  }

  hold(what) {
    this.care = this.near = null;
    this.trail = this.trail.slice(-1);
    this.carry = what;
    if (what.pet) {
      what.pet.stop();
      Object.assign(what.pet, { mode: 'held', vx: 0, vy: 0, thought: null, doing: 'being carried' });
      // The one in hand is in front.
      this.pets = [...this.pets.filter((p) => p !== what.pet), what.pet];
    } else Object.assign(what.item, { resting: false, lit: undefined, angle: 0 });
    this.follow();
  }

  /** Take something out of the pet box, by its name there. A pet that is already out comes to hand. */
  take(what, point) {
    this.touched = this.time;
    if (this.carry) this.letGo();
    this.press = null;
    this.setCursor(point);
    if (what.startsWith('pet:')) this.hold({ pet: this.pet(what.slice(4)) ?? this.add(what.slice(4), point.x, point.y) });
    else this.hold({ item: this.item(what, point.x, point.y) });
  }

  /** Send something in from above, without carrying it there. */
  send(what, forPet = null) {
    this.touched = this.time;
    if (what.startsWith('pet:')) {
      const id = what.slice(4), here = this.pet(id);
      if (here) { here.think('friend'); this.poke(here); } else this.add(id, this.someX(), this.area.y + 4 * this.scale);
      return;
    }
    const pet = this.pet(forPet);
    const item = this.bring(what, pet ? clamp(pet.x + pet.dir * 15 * this.scale, this.left, this.right) : this.someX());
    if (pet && !FLYING.has(what)) item.y = Math.max(this.area.y, pet.y - 45 * this.scale);
    item.for = pet && isTreat(what) ? pet.id : null;
    if (pet && pet.asleep) this.poke(pet);
  }

  letGo() {
    const { pet, item } = this.carry;
    this.carry = null;
    const now = this.trail.at(-1), then = this.trail[0];
    const fastest = FASTEST * this.scale, span = Math.max(0.03, this.time - (then?.t ?? this.time));
    const speed = (k) => (now && this.time - now.t < 0.1 ? clamp((now[k] - then[k]) / span, -fastest, fastest) : 0);
    Object.assign(pet ?? item, { vx: speed('x'), vy: speed('y') });
    if (pet) this.dropPet(pet);
    else item.born = this.time;
  }

  /** What is in hand goes where the hand goes. */
  follow(dt = 0) {
    if (!this.carry || !this.cursor) return;
    const { pet, item } = this.carry, u = this.scale;
    if (item) {
      const r = RADIUS[item.type] * u;
      item.x = clamp(this.cursor.x, this.area.x + r, this.area.x + this.area.width - r);
      item.y = clamp(this.cursor.y, this.area.y + r, this.floor - r);
      return;
    }
    const before = pet.x;
    pet.x = clamp(this.cursor.x, this.left, this.right);
    pet.y = clamp(this.cursor.y + 21 * u, this.area.y + 24 * u, this.floor);
    if (!dt) return;
    pet.shaken = Math.max(0, pet.shaken - dt * 1.2);
    // It hangs from the hand like a pendulum.
    const speed = (pet.x - before) / dt / u;
    pet.turning += (-pet.swing * 95 - pet.turning * 5 + clamp(speed - (pet.pulled ?? 0), -200, 200) * 0.28) * dt;
    pet.pulled = speed;
    pet.swing = clamp(pet.swing + pet.turning * dt, -1.1, 1.1);
    pet.angle = pet.swing;
    pet.phase += dt * 6;
    const wild = Math.abs(pet.swing) > 0.25;
    const dizzy = pet.shaken > 6;
    if (dizzy && this.random() < dt * 5) this.above(pet, 'star', { vy: -12, wave: 12 });
    pet.pose = { body: 'hang', step: Math.floor(pet.phase) % 2, eyes: dizzy ? 'dizzy' : wild ? 'wide' : pet.blink < 0 ? 'shut' : 'open', mouth: wild || dizzy ? 'wow' : 'smile', lookY: -1, tail: Math.floor(pet.phase) % 2 };
  }

  // ------------------------------------------------------------ coming and going

  nameOf(pet) { return this.names[pet.id] ?? pet.info.name; }

  pet(id) { return this.pets.find((p) => p.id === id) ?? null; }

  /** How close two pets are. Some take to each other at once. */
  bond(a, b) { return this.bonds.get([a.id, b.id].sort().join()) ?? firstImpression(a.id, b.id); }

  closer(a, b, amount = 0.05) { this.bonds.set([a.id, b.id].sort().join(), clamp(this.bond(a, b) + amount, 0, 1)); }

  bestFriend(pet) {
    const best = this.others(pet).filter((o) => o.met).sort((a, b) => this.bond(pet, b) - this.bond(pet, a))[0];
    return best ? { name: this.nameOf(best), level: Math.round(this.bond(pet, best) * 3) } : null;
  }

  /** The user wants them to play something together, now: whatever they are doing ends here. */
  play(id) {
    this.touched = this.time;
    this.site?.clear();
    this.asked = { id, since: this.time, until: this.time + 8 };
    for (const p of this.pets) {
      if (!p.met || p.mode === 'held' || (p.mode === 'air' && !p.leaping) || ['goodbye', 'eat'].includes(p.task)) continue;
      const { lift } = p, up = p.mode !== 'ground' || lift > 0;
      p.lift = 0; // comes down from where it is
      p.stop();
      if (up) { p.y -= lift; this.dropPet(p); }
    }
  }

  add(id, x, y) {
    const pet = new Pet(this, id, clamp(x, this.left, this.right), y);
    this.pets.push(pet);
    return pet;
  }

  /** A treat or toy falls from the top of the screen, or hangs in the air if that is where it belongs. */
  bring(what, x = this.someX()) {
    const inAir = FLYING.has(what), u = this.scale;
    return this.item(what, clamp(x, this.left, this.right), inAir ? Math.max(this.area.y + 16 * u, this.floor - 95 * u) : this.area.y + 6 * u);
  }

  item(type, x, y) {
    if (isToy(type) && !SEVERAL.has(type)) this.items = this.items.filter((i) => i.type !== type); // there is one
    const item = { type, x, y, vx: 0, vy: 0, angle: 0, resting: false, eater: null, for: null, born: this.time, look: TOY_LIST.find((t) => t.id === type)?.art };
    this.items.push(item);
    if (this.items.length > 12) this.items.shift();
    return item;
  }

  remove(pet) {
    pet.stop();
    this.pets = this.pets.filter((p) => p !== pet);
    if (this.carry?.pet === pet) this.carry = null;
    if (this.press?.pet === pet) this.press = null;
    if (this.care?.pet === pet) this.care = null;
    if (this.near?.pet === pet) this.near = null;
    this.puff(pet.x, pet.y - 10 * this.scale, 10);
  }

  sendHome(id) {
    const pet = this.pet(id);
    if (!pet) return;
    if (this.care?.pet === pet) this.care = null;
    if (pet.mode !== 'ground') this.remove(pet);
    else pet.start('goodbye', scripts.goodbye(pet, this), { firm: true, doing: 'going home' });
  }

  clear() {
    this.agenda.stop();
    this.site?.clear();
    this.asked = null;
    for (const p of [...this.pets]) this.remove(p);
    this.items = []; this.scenery = [];
    this.carry = this.press = null;
  }

  /** Away with all treats and toys; the pets stay. */
  tidy() {
    this.touched = this.time; // nothing new by itself for a while
    this.agenda.stop();
    for (const p of this.pets) if (this.items.some((i) => i.eater === p.id)) p.stop();
    for (const i of this.items) if (!i.hidden) this.puff(i.x, i.y, 4);
    this.items = [];
    if (this.carry?.item) this.carry = null;
    if (this.press?.item) this.press = null;
  }

  dropPet(p) {
    p.stop();
    Object.assign(p, { mode: 'air', hardest: 0, doing: 'falling' });
  }

  // -------------------------------------------------------------- effects

  bit(name, x, y, { vx = 0, vy = -14, life = 1.2, gravity = 0, wave = 0 } = {}) {
    if (this.bits.length > 180) return;
    const u = this.scale;
    this.bits.push({ name, x, y, vx: vx * u, vy: vy * u, gravity: gravity * u, wave: wave * u, age: 0, life });
  }

  puff(x, y, n = 4) {
    for (let i = 0; i < n; i++) {
      const a = this.between(Math.PI, 2 * Math.PI);
      this.bit('dust', x + Math.cos(a) * 4 * this.scale, y, { vx: Math.cos(a) * this.between(12, 34), vy: Math.sin(a) * this.between(4, 16), life: this.between(0.3, 0.6) });
    }
  }

  above(pet, name, extra = {}) {
    const u = this.scale, top = (['lie', 'back'].includes(pet.pose.body) ? 17 : 29) * (pet.shown.size ?? 1);
    this.bit(name, pet.x + (pet.dir * 4 + this.between(-6, 6)) * u, pet.y - pet.lift - top * u, { vx: this.between(-4, 4), wave: 2, ...extra });
  }

  poke(pet) {
    if (pet.mode !== 'ground' || pet.task === 'goodbye' || pet.task === 'eat') return;
    pet.pokes = [...pet.pokes.filter((t) => t > this.time - 2.5), this.time];
    pet.feel('company', 0.05);
    pet.thought = null;
    const [task, doing] = pet.asleep ? ['startled', 'waking up'] : pet.pokes.length >= 4 ? ['tickled', 'being tickled'] : ['boop', 'saying hello'];
    pet.start(task, scripts[task](pet, this), { firm: true, doing });
    if (pet.mode === 'air') this.dropPet(pet); // poked out of the sky
  }

  trick(id) {
    const pet = this.pet(id);
    if (!pet || pet.mode !== 'ground' || pet.lift || ['eat', 'goodbye', 'trick'].includes(pet.task)) return;
    pet.start('trick', scripts.trick(pet, this), { firm: true, doing: 'doing a trick' });
  }

  // ---------------------------------------------------------------- time

  step(dt) {
    this.time += dt;
    this.wiggle = Math.max(0, this.wiggle - dt * 2.5);
    this.follow(dt);
    this.attention(dt);
    this.agenda.step(dt);
    this.site?.step(dt);
    if (this.asked && (party(this, this.asked.id, this.time - this.asked.since > (this.asked.patience ?? 4)) || this.asked.until < this.time)) this.asked = null;
    for (const p of [...this.pets]) {
      this.stepPet(p, dt);
      if (this.pets.includes(p)) this.moveBody(p, dt);
    }
    for (const i of [...this.items]) this.stepItem(i, dt);
    for (const s of this.scenery) s.step?.(dt);
    this.scenery = this.scenery.filter((s) => !s.gone);
    this.lastCursor = this.cursor;
    for (const b of this.bits) {
      b.age += dt;
      b.vy += b.gravity * dt;
      b.x += (b.vx + Math.sin(b.age * 5) * b.wave) * dt;
      b.y = Math.min(b.y + b.vy * dt, this.floor - this.scale);
    }
    this.bits = this.bits.filter((b) => b.age < b.life);
  }

  /** Who the mouse is near, and whether it is stroking someone. */
  attention(dt) {
    for (const p of this.pets) {
      p.stroked = Math.max(0, p.stroked - dt * 70);
      p.teased = Math.max(0, p.teased - dt * 0.5);
    }
    if (this.passive || this.carry || this.press) { this.care = this.near = null; return; }
    const c = this.mouseLeft ? null : this.cursor, grown = (p, by) => ({ x: p.box.x - by, y: p.box.y - by, width: p.box.width + 2 * by, height: p.box.height + 2 * by });
    if (c) {
      const over = this.at(c)?.pet, last = this.stroke;
      if (over && last?.pet === over) over.stroked = Math.min(130, over.stroked + Math.hypot(c.x - last.x, c.y - last.y) * 0.6);
      this.stroke = over ? { pet: over, ...c } : null;
    }
    if (this.care) {
      const stay = c && (this.overBar || this.has(c, grown(this.care.pet, 26)));
      this.care.for += dt;
      this.care.left = stay ? CARE_LINGERS : this.care.left - dt;
      if (this.care.left > 0 && !['held', 'air'].includes(this.care.pet.leaping ? '' : this.care.pet.mode)) return;
      this.care = null;
    }
    const pet = c && this.pets.filter((p) => p.mode === 'ground' && p.task !== 'goodbye' && this.has(c, grown(p, 14))).sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x))[0];
    this.near = pet ? { pet, for: this.near?.pet === pet ? this.near.for + dt : 0 } : null;
    if (this.near?.for > CARE_AFTER) { this.care = { pet, left: CARE_LINGERS, for: 0 }; this.near = null; }
  }

  stepPet(p, dt) {
    for (const need of Object.keys(p.needs)) p.feel(need, -DRAIN * p.info.drain[need] * dt);
    p.blink -= dt;
    if (p.blink < -0.13) p.blink = this.between(1.5, 5);
    if (p.thought && p.thought.until < this.time) p.thought = null;
    if (p.wears && p.wears.until < this.time) { this.puff(p.x, p.y - 28 * this.scale, 2); p.wears = null; }
    if (p.spell && p.spell.until < this.time) { this.puff(p.x, p.y - 12 * this.scale, 7); this.above(p, 'star'); p.spell = null; p.squash = 0.8; }
    if (p.mode === 'held') return;
    if (p.mode === 'air' && !p.leaping) { this.fall(p, dt); return; }

    if (p.duo && !p.duo.on) { p.duo = null; p.stop(); }
    const wanted = p.free ? reactions(p, this) : null;
    if (wanted && wanted.task !== p.task) p.start(wanted.task, wanted.script(), wanted);
    if (!p.script && p.mode === 'wall') { this.dropPet(p); return; } // the game ended while it was up there
    if (!p.script && p.mode === 'ground') choose(p, this);
    if (p.mode === 'air') this.fly(p, dt);
    const { script } = p;
    if (!script) return;
    // A script may have started another one, or left, by the time it is back.
    p.running = script;
    const { done } = script.next(dt);
    p.running = null;
    if (done && p.script === script) { p.duo = null; p.script = null; p.stop(); }
    p.x = clamp(p.x, this.left, this.right);
  }

  /** It slides on a little when it stops running, and the rest is up to its body. */
  moveBody(p, dt) {
    if (p.mode !== 'ground' || p.lift) p.speed = 0;
    else if (p.moved < this.time && p.speed) {
      p.speed *= Math.exp(-dt * 11);
      p.x = clamp(p.x + p.speed * dt, this.left, this.right);
      if (Math.abs(p.speed) < 2 * this.scale) p.speed = 0;
    }
    animate(p, this.scale, dt);
  }

  /** Moving through the air on purpose. */
  fly(p, dt) {
    p.vy += GRAVITY * this.scale * dt;
    p.x = clamp(p.x + p.vx * dt, this.left, this.right);
    p.y = Math.max(p.y + p.vy * dt, this.area.y + 20 * this.scale);
    if (p.y < this.floor || p.vy < 0) return;
    Object.assign(p, { y: this.floor, mode: 'ground', vx: 0, vy: 0, leaping: false, squash: 0.6 });
  }

  /** Falling, thrown or dropped. */
  fall(p, dt) {
    const u = this.scale;
    p.vy = Math.min(p.vy + GRAVITY * u * dt, 700 * u);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < this.left || p.x > this.right) {
      p.x = clamp(p.x, this.left, this.right);
      p.vx *= -0.55;
      if (Math.abs(p.vx) > 40 * u) this.bit('star', p.x, p.y - 14 * u, { gravity: 90 });
    }
    if (p.y - 24 * u < this.area.y && p.vy < 0) p.vy = Math.abs(p.vy) * 0.3;
    p.phase += dt * 10;
    const tumbling = Math.abs(p.vx) > 90 * u;
    if (tumbling) p.angle += (p.vx / u) * 0.035 * dt; else p.angle *= Math.exp(-dt * 8);
    p.pose = { body: 'hang', step: Math.floor(p.phase) % 2, eyes: 'wide', mouth: p.vy > 60 * u ? 'wow' : 'open', paw: p.id === 'penguin' ? 'up' : '', ears: 0, tail: 1 };
    if (p.y < this.floor) return;
    p.y = this.floor;
    const mat = this.items.find((i) => i.type === 'trampoline' && i.resting && Math.abs(i.x - p.x) < 17 * u);
    if (mat && p.vy > 70 * u) { // up again, a little less each time
      Object.assign(p, { vy: Math.max(-300 * u, p.vy * -0.86), vx: p.vx * 0.5, squash: 1, hardest: 0 });
      mat.dent = 1;
      this.bit('spark', p.x, p.y - 6 * u, { vy: -20 });
      return;
    }
    p.hardest = Math.max(p.hardest, p.vy / u);
    p.vx *= 0.65;
    if (p.vy > 170 * u) {
      p.vy *= -0.36;
      p.squash = 1;
      this.puff(p.x, p.y, 5);
      return;
    }
    const hardest = p.shaken > 6 ? 999 : p.hardest; // shaken about: just as dizzy
    p.shaken = 0;
    Object.assign(p, { mode: 'ground', vx: 0, vy: 0, angle: 0, squash: 0.8 });
    this.puff(p.x, p.y, 3);
    p.start('landed', landed(p, this, hardest), { firm: true, doing: 'getting up' });
  }

  stepItem(i, dt) {
    const u = this.scale, r = RADIUS[i.type] * u, isBall = i.type === 'ball', toy = TOYS[i.type];
    if (this.carry?.item === i || i.eater) return;
    toy?.step(i, this, dt);
    if (i.gone) { this.items = this.items.filter((o) => o !== i); return; }
    if (i.flying || i.hidden) return;
    if (this.time - i.born > (toy?.lasts ?? (isBall ? BALL_LASTS : TREAT_LASTS))) {
      this.items = this.items.filter((o) => o !== i);
      this.puff(i.x, i.y, 4);
      return;
    }
    if (i.resting || toy?.floats) return;
    i.vy += GRAVITY * u * dt;
    i.x += i.vx * dt;
    i.y += i.vy * dt;
    const lo = this.area.x + r, hi = this.area.x + this.area.width - r;
    if (i.x < lo || i.x > hi) { i.x = clamp(i.x, lo, hi); i.vx *= isBall ? -0.8 : -0.4; }
    if (i.y - r < this.area.y && i.vy < 0) i.vy *= -0.5;
    if (isBall) i.angle += (i.vx / r) * dt; else if (!i.resting) i.angle *= Math.exp(-dt * 6);
    if (i.y + r < this.floor) return;
    i.y = this.floor - r;
    const bounces = i.vy > 45 * u;
    i.vy = bounces ? -i.vy * (isBall ? 0.7 : 0.3) : 0;
    i.vx *= isBall ? Math.exp(-dt * 0.7) * (bounces ? 0.92 : 1) : 0.6;
    if (!bounces && Math.abs(i.vx) < 3 * u) { i.vx = 0; i.resting = true; }
  }

  // ------------------------------------------------------------- pictures

  /** What a pet wears and holds, in art pixels from its feet, so that it moves along with every turn. */
  extras(p) {
    const list = [], { pose } = p.shown, kind = anatomy(pose.as || p.id), [hx, hy] = HEADS[kind][pose.body ?? 'stand'];
    const x = hx + (pose.headX ?? 0), y = hy + (pose.headY ?? 0) - (pose.bob ?? 0);
    const straight = kind === 'spider' || kind === 'book'; // looks right at you; and who has glasses already, wears the others on the hat
    if (p.wears) list.push(p.wears.name === 'shades' ? { name: 'shades', x: x + (straight ? 0.5 : 1.5), y: y + (kind === 'book' ? -10.5 : straight ? 0 : 0.5) } : { name: p.wears.name, x: x + 0.5, y: y - hatOf(pose.as || p.id) });
    if (typeof p.holds === 'string') list.push(pose.paw === 'up' ? { name: p.holds, x, y: y - (TALL.has(p.id) ? 24 : 16) } : { name: p.holds, x: x + 10, y: y + 9 });
    else if (p.holds) list.push(p.holds); // knows its own place
    if (p.gear) list.push(...p.gear);
    return list;
  }

  /** Everything there is to see, for paint.js. Plain data, so it can be sent to another window. */
  picture() {
    const u = this.scale, things = [], front = [];
    const half = (v) => Math.round(v * 2) / 2; // fine enough to move smoothly
    const put = (list, name, x, y, extra = {}) => list.push({ name, x: half(x), y: half(y), ...extra });
    for (const s of this.scenery) {
      if (s.dots) for (const { name = s.name, x, y, ...more } of s.dots()) put(s.back ? things : front, name, x, y, more);
      else put(s.front ? front : things, s.name, s.x, s.y, { foot: Boolean(s.rooted), angle: Math.round((s.angle ?? 0) * 20) / 20, flip: Boolean(s.flip) });
    }
    for (const i of this.items) if (!i.hidden) put(BEHIND.has(i.type) ? things : front, i.look ?? i.type, i.x, i.y, { angle: Math.round(i.angle * 8) / 8, flip: Boolean(i.flip) });
    for (const b of this.bits) put(front, b.name, b.x, b.y, { alpha: Math.round(Math.min(1, (1 - b.age / b.life) * 2.5) * 5) / 5 });
    const pets = [...this.pets.filter((p) => !p.front), ...this.pets.filter((p) => p.front)].flatMap((p) => {
      const seen = {
        kind: p.id, pose: p.shown.pose,
        x: half(p.x + (p.mode === 'wall' ? p.dir * (HALF - 10) * u : 0)), // right up against the wall
        y: half(p.y - p.lift - p.shown.hover * u), alpha: Math.round(p.shown.fade * 20) / 20, face: Math.round(p.shown.face * 20) / 20,
        angle: Math.round(p.angle * 50) / 50, lean: Math.round(p.shown.lean * 100) / 100, stretch: Math.round(p.shown.stretch * 100) / 100,
        size: Math.round(p.shown.size * 50) / 50, pivot: p.mode === 'held' ? 21 : 13, extras: this.extras(p),
      };
      const copies = (p.clones ?? []).map((c) => ({ ...seen, x: half(seen.x + c.x), y: half(seen.y - c.lift), face: c.dir * Math.abs(seen.face), alpha: c.alpha ?? 0.92, extras: [] }));
      return [...copies, seen].filter((one) => one.alpha > 0.03);
    });
    for (const p of this.pets) {
      if (!p.thought || !this.thoughts) continue;
      const x = clamp(p.x + p.dir * 13 * u, this.area.x + 10 * u, this.area.x + this.area.width - 10 * u);
      const y = Math.max(this.area.y + 11 * u, p.y - p.lift - ((TALL.has(p.id) ? 38 : 32) * p.shown.size + 10) * u);
      put(front, 'bubble', x, y, { flip: p.dir < 0 });
      put(front, p.thought.what, x, y - 2.5 * u);
    }
    return { scale: u, things, pets, front };
  }

  /** What its little toolbar needs to know; null when there is none. */
  careInfo() {
    if (!this.care || !this.careBar) return null;
    const { pet } = this.care, { x, y, width, height } = pet.box;
    return {
      id: pet.id, name: this.nameOf(pet), friend: this.bestFriend(pet), doing: pet.doing || 'thinking', favourite: pet.info.favourite,
      needs: Object.fromEntries(Object.entries(pet.needs).map(([k, v]) => [k, Math.round(v * 20) / 20])),
      box: { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) },
    };
  }

  /** The mouse should be ours rather than the app's underneath. */
  get wantsMouse() {
    if (this.passive) return false;
    return Boolean(this.press || this.carry || (this.cursor && !this.overBar && this.at(this.cursor)));
  }

  treatFor(pet) {
    return this.items.filter((i) => isTreat(i.type) && !i.eater && i !== this.carry?.item && (!i.for || i.for === pet.id) && this.time - i.born > 0.15)
      .sort((a, b) => Math.abs(a.x - pet.x) - Math.abs(b.x - pet.x))[0] ?? null;
  }

  /** The newest toy that this pet should come and see. A party that began later is more fun. */
  toyFor(pet) {
    return this.items.findLast((i) => isToy(i.type) && i.type !== 'ball' && i !== this.carry?.item && !(pet.duo?.members && pet.duo.began > i.born)) ?? null;
  }

  get ball() { return this.items.find((i) => i.type === 'ball' && i !== this.carry?.item) ?? null; }
}
