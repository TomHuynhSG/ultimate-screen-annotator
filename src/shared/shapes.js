// The library of shapes, and where a shape goes on the page. No DOM in here, so it can be unit-tested.
import { search, searchable } from './search.js';
import { GROUPS } from './shape-library.js';

const n = (v) => Math.round(v * 100) / 100;

const STEPS = 10; // straight pieces per curve: plenty to tell what is being pointed at

/** The strokes of a path, as lists of points. */
function strokesOf(path) {
  const strokes = [];
  let at = [0, 0], now = null;
  const go = (x, y) => { at = [x, y]; now.push({ x, y }); };
  for (const [, command, rest] of path.matchAll(/([MLHVCQZ])([^MLHVCQZ]*)/g)) {
    const v = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
    if (command === 'M') { now = []; strokes.push(now); }
    if (command === 'M' || command === 'L') for (let i = 0; i < v.length; i += 2) go(v[i], v[i + 1]);
    if (command === 'H') go(v[0], at[1]);
    if (command === 'V') go(at[0], v[0]);
    if (command === 'Z') go(now[0].x, now[0].y);
    if (command === 'Q' || command === 'C') {
      const [p, q, r, s] = [at, [v[0], v[1]], [v[2], v[3]], [v[4], v[5]]];
      const mix = (t, i) => (command === 'Q' ? (1 - t) ** 2 * p[i] + 2 * t * (1 - t) * q[i] + t * t * r[i]
        : (1 - t) ** 3 * p[i] + 3 * t * (1 - t) ** 2 * q[i] + 3 * t * t * (1 - t) * r[i] + t ** 3 * s[i]);
      for (let i = 1; i <= STEPS; i++) go(mix(i / STEPS, 0), mix(i / STEPS, 1));
    }
  }
  return strokes;
}

/** A shape fills its own box { x, y, w, h } exactly, so handles are where its edges are. */
function shape([id, label, keywords, { body = '', lines = '' }], group) {
  const strokes = strokesOf(body + lines), all = strokes.flat(), xs = all.map((p) => p.x), ys = all.map((p) => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { id, body, lines, strokes, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, ...searchable(label, `${keywords} ${group}`) };
}

export const SHAPES = GROUPS.map(([name, face, list]) => ({ name, face, list: list.map((s) => shape(s, name)) }));
const ALL = SHAPES.flatMap((group) => group.list), BY_ID = new Map(ALL.map((s) => [s.id, s]));

export const DEFAULT_SHAPE = 'heart';
export const isShape = (id) => BY_ID.has(id);
export const shapeOf = (id) => BY_ID.get(id) ?? BY_ID.get(DEFAULT_SHAPE);
export const searchShapes = (query) => search(ALL, query);

/** Ways to fill a shape. Symbols made of lines only have nothing to fill. */
export const FILLS = [{ id: 'none', label: 'Outline' }, { id: 'tint', label: 'Light fill' }, { id: 'solid', label: 'Solid' }];

/** A small picture of a shape, as SVG. */
export function shapeIcon({ x, y, w, h, body, lines }) {
  const size = Math.max(w, h) * 1.12;
  return `<svg viewBox="${n(x + (w - size) / 2)} ${n(y + (h - size) / 2)} ${n(size)} ${n(size)}" fill="none" stroke="currentColor" stroke-width="${n(size / 18)}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${body}${lines}"/></svg>`;
}

// ------------------------------------------------------ on the page
// A drawing of type 'shape' has { shape, a, b, turn, fill }: `a` and `b` are opposite corners, `turn` counts quarter turns.

/** Width divided by height, as it was designed. */
export const ratioOf = ({ shape, turn = 0 }) => { const { w, h } = shapeOf(shape); return turn % 2 ? h / w : w / h; };

/** From the shape's own box to the page, as [a, b, c, d, e, f] of a transform. */
export function placed({ shape, a, b, turn = 0 }) {
  const { x, y, w, h } = shapeOf(shape), left = Math.min(a.x, b.x), top = Math.min(a.y, b.y), W = Math.abs(b.x - a.x), H = Math.abs(b.y - a.y);
  const [p, q, r, s, dx, dy] = [
    [W / w, 0, 0, H / h, 0, 0],
    [0, H / w, -W / h, 0, W, 0],
    [-W / w, 0, 0, -H / h, W, H],
    [0, -H / w, W / h, 0, 0, H],
  ][turn % 4];
  return [p, q, r, s, left + dx - p * x - r * y, top + dy - q * x - s * y];
}

/** A quarter turn around the middle: the new `turn` and corners. */
export function turned({ a, b, turn = 0 }) {
  const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, w = Math.abs(b.y - a.y) / 2, h = Math.abs(b.x - a.x) / 2;
  return { turn: (turn + 1) % 4, a: { x: x - w, y: y - h }, b: { x: x + w, y: y + h } };
}

/** The strokes of a shape as it is on the page. */
export function outlineOf(o) {
  const [a, b, c, d, e, f] = placed(o);
  return shapeOf(o.shape).strokes.map((points) => points.map(({ x, y }) => ({ x: a * x + c * y + e, y: b * x + d * y + f })));
}
