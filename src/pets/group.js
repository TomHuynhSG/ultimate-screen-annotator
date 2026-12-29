// What games for everyone have in common. `g` is the game, see createParty in parties.js.
import { alive, clamp, goTo, leap, rest } from './moves.js';

const still = { watch: false, tail: 4 };
const JOY = { body: 'sit', eyes: 'happy', mouth: 'open' };

/** A place in a row that fits the room there is. */
export function spot(p, w, g, gap = 24, list = g.order) {
  const u = w.scale, n = list.length, wide = Math.min(gap * u, (w.right - w.left) / Math.max(1, n - 1));
  const start = clamp(g.x - (wide * (n - 1)) / 2, w.left, w.right - wide * (n - 1));
  return start + wide * list.indexOf(p);
}

/** Until everybody has come this far. */
export function* together(p, w, g, what, pose = { body: 'sit' }, patience = 7) {
  (g.here[what] ??= new Set()).add(p);
  for (let t = 0; t < patience && !g.members.every((m) => g.here[what].has(m));) { alive(p, w, pose, still); t += yield; }
}

export function* gather(p, w, g, { gap = 24, looking = null, list = g.order } = {}) {
  yield* goTo(p, w, () => spot(p, w, g, gap, list), { run: true, gap: 1.5, patience: 7 });
  p.dir = looking ?? (p.x < g.x ? 1 : -1);
  yield* together(p, w, g, 'row');
}

export function confetti(w, x, y, n = 8) {
  for (let i = 0; i < n; i++) w.bit(`puff${1 + (i % 6)}`, x, y, { vx: w.between(-45, 45), vy: -w.between(40, 95), gravity: 110, wave: 8, life: w.between(1, 1.8) });
}

/** Everyone up at once, more than once. */
export function* cheer(p, w, times = 2) {
  confetti(w, p.x, p.y - 26 * w.scale, 7);
  for (let i = 0; i < times; i++) yield* leap(p, w, { up: w.between(80, 120), pose: { eyes: 'happy', paw: 'up' } });
  yield* rest(p, w, 0.8, { ...JOY, paw: 'up' }, still);
}

export function enjoyed(p, w, g) {
  p.feel('fun', 0.4); p.feel('company', 0.45);
  for (const m of g.members) if (m !== p) w.closer(p, m, 0.02);
}
