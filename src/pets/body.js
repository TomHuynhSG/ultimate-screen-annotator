// Makes movement smooth. Scripts say how a pet should look from one moment to the next; this is how its
// body gets there: heads and paws travel instead of jumping, bodies stretch and bounce like jelly,
// lean into a run and turn round instead of flipping over.
import { HEADS, PAWS, anatomy } from './sprite.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const towards = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
const HEIGHT = { stand: 2, hang: 2, climb: 2, sit: 1, lie: 0, back: 0 };
const STIFF = 420, DAMP = 15; // of the spring that a body is

export const newBody = (dir) => ({ face: dir, stretch: 0, push: 0, lean: 0, speed: 0, x: null, head: null, paw: null, tail: 0, posture: '', hover: 0, time: 0, fade: 1, size: 1 });

/** Work out what to show of a pet now. */
export function animate(p, u, dt) {
  const b = p.body, { pose } = p, posture = pose.body ?? 'stand', as = p.guise || p.spell?.as || '', kind = anatomy(as || p.id), heads = HEADS[kind];

  // Turning round takes a moment.
  b.face += clamp(p.dir - b.face, -15 * dt, 15 * dt);

  // Jelly: squashed by a landing, stretched by speed in the air, a nudge when it sits or gets up.
  if (p.squash) { b.push -= p.squash * 4.6; p.squash = 0; }
  if (b.posture && b.posture !== posture) b.push += (HEIGHT[posture] - HEIGHT[b.posture]) * 1.3;
  b.posture = posture;
  const goal = p.mode === 'air' ? clamp(Math.abs(p.vy) / u / 1300, 0, 0.16) : p.stretchTo ?? 0;
  b.push += ((goal - b.stretch) * STIFF - b.push * DAMP) * dt;
  b.stretch = clamp(b.stretch + b.push * dt, Math.min(-0.34, goal - 0.04, b.stretch), 0.3); // only a script can make it flatter than that

  // Leaning: forward when it speeds up, back when it brakes.
  const speed = b.x === null || !dt ? 0 : (p.x - b.x) / dt;
  b.x = p.x;
  const usual = Math.abs(speed) < 260 * u && p.mode === 'ground' && !p.angle ? speed : 0; // not by magic
  const before = b.speed;
  b.speed = towards(b.speed, usual, 16, dt);
  const gained = dt ? (b.speed - before) / dt : 0;
  const low = HEIGHT[posture] === 0 ? 0.25 : 1;
  b.lean = towards(b.lean, low * (clamp(gained / (900 * u), -0.13, 0.13) + clamp(b.speed / (62 * u), -1, 1) * 0.07), 14, dt);

  // Some never touch the ground.
  const floating = kind === 'ghost' && p.mode === 'ground' && !p.lift && !p.angle;
  b.time += dt;
  b.hover = towards(b.hover, floating ? (HEIGHT[posture] ? 5 : 2) + Math.sin(b.time * 2.3) * 1.6 : 0, 7, dt);
  b.fade = towards(b.fade, p.fade, 9, dt);
  b.size = towards(b.size, p.size * (p.spell?.size ?? 1), 8, dt);

  // The head keeps its own course, so it follows the body a moment later.
  const [hx, hy] = heads[posture] ?? heads.stand, bob = pose.bob ?? 0;
  const want = { x: hx + (pose.headX ?? 0), y: hy + (pose.headY ?? 0) - bob };
  b.head = b.head ? { x: towards(b.head.x, want.x, 26, dt), y: towards(b.head.y, want.y, 26, dt) } : want;

  // So does a paw that is doing something.
  const paws = PAWS[kind], place = paws[pose.paw];
  let pawX = 0, pawY = 0;
  if (place) {
    b.paw ??= { x: paws.rest[0], y: paws.rest[1] };
    b.paw = { x: towards(b.paw.x, place[0], 24, dt), y: towards(b.paw.y, place[1], 24, dt) };
    pawX = Math.round(b.paw.x - place[0]);
    pawY = Math.round(b.paw.y - place[1]);
  } else b.paw = null;

  b.tail = towards(b.tail, pose.tail ?? 0, 15, dt);
  p.shown = {
    hover: b.hover,
    fade: b.fade,
    size: b.size,
    pose: { ...pose, as: as === p.id ? '' : as, headX: Math.round(b.head.x - hx), headY: Math.round(b.head.y - hy + bob), pawX, pawY, tail: Math.round(b.tail * 2) / 2 },
    face: Math.sign(b.face || p.dir) * Math.max(0.5, Math.abs(b.face)), // never as thin as paper
    stretch: b.stretch,
    lean: b.lean,
  };
}
