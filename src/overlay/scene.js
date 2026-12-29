// The drawings on one page (the screen, the whiteboard or the blackboard),
// with undo history and auto-fade. No DOM in here, so it can be unit-tested.

import { outlineOf, shapeOf } from '../shared/shapes.js';

const MOST_UNDO = 200; // steps; cleared drawings are kept for as long as they can come back

export class Scene {
  constructor() {
    this.objects = [];
    this.undoStack = []; // { type: 'add' | 'remove', objs }
    this.redoStack = [];
    this.nextId = 1;
    this.eraseOp = null;
  }

  /** `fade` is { delay, duration } in ms, or null to stay until cleared. */
  add(obj, now, fade = null) {
    this.addAll([obj], now, fade);
    return obj;
  }

  /** Several at once, undone in one step. */
  addAll(objs, now, fade = null) {
    for (const o of objs) Object.assign(o, { id: this.nextId++, born: now, fade });
    this.objects.push(...objs);
    this.#record({ type: 'add', objs });
  }

  clear() {
    if (!this.objects.length) return;
    this.#record({ type: 'remove', objs: this.objects });
    this.objects = [];
  }

  /** Everything erased between beginErase() calls is undone in one step. */
  beginErase() { this.eraseOp = null; }

  erase(objs) {
    if (!objs.length) return;
    if (!this.eraseOp) {
      this.eraseOp = { type: 'remove', objs: [] };
      this.#record(this.eraseOp);
    }
    this.eraseOp.objs.push(...objs);
    this.#take(objs);
  }

  undo(now) { this.#step(this.undoStack, this.redoStack, 'remove', now); }

  redo(now) { this.#step(this.redoStack, this.undoStack, 'add', now); }

  /** Some drawings now have another place or size; `before` holds their snapshots. */
  change(objs, before) { this.#record({ type: 'change', objs, before, after: objs.map(snapshot) }); }

  #step(from, to, restoreType, now) {
    this.eraseOp = null;
    const op = from.pop();
    if (!op) return;
    to.push(op);
    if (op.type === 'change') {
      const states = restoreType === 'remove' ? op.before : op.after; // undoing or redoing
      op.objs.forEach((o, i) => Object.assign(o, states[i]));
    } else if (op.type === restoreType) this.#restore(op.objs, now);
    else this.#take(op.objs);
  }

  #record(op) {
    this.undoStack.push(op);
    if (this.undoStack.length > MOST_UNDO) this.undoStack.shift();
    this.redoStack = [];
  }

  #take(objs) {
    const gone = new Set(objs);
    this.objects = this.objects.filter((o) => !gone.has(o));
  }

  #restore(objs, now) {
    for (const o of objs) o.born = now;
    this.objects = [...this.objects, ...objs].sort((a, b) => a.id - b.id);
  }

  opacity(obj, now) {
    if (!obj.fade) return 1;
    const t = now - obj.born - obj.fade.delay;
    return t <= 0 ? 1 : Math.max(0, 1 - t / obj.fade.duration);
  }

  /** Restart the countdown of drawings that have not begun to fade. */
  touch(now) {
    for (const o of this.objects) if (o.fade && this.opacity(o, now) === 1) o.born = now;
  }

  /** Drop fully faded drawings, including from history. True if any went. */
  expire(now) {
    const gone = new Set(this.objects.filter((o) => o.fade && this.opacity(o, now) === 0));
    if (!gone.size) return false;
    this.objects = this.objects.filter((o) => !gone.has(o));
    const prune = (stack) => stack
      .map((op) => {
        const stay = (list) => list.filter((_, i) => !gone.has(op.objs[i])); // `before` and `after` go with `objs`
        return { ...op, ...Object.fromEntries(['objs', 'before', 'after'].filter((key) => op[key]).map((key) => [key, stay(op[key])])) };
      })
      .filter((op) => op.objs.length);
    this.undoStack = prune(this.undoStack);
    this.redoStack = prune(this.redoStack);
    this.eraseOp = null;
    return true;
  }

  /** Ms until the picture next changes by itself: 0 = now, Infinity = never. */
  nextChange(now) {
    let next = Infinity;
    for (const o of this.objects) {
      if (o.fade) next = Math.min(next, Math.max(0, o.born + o.fade.delay - now));
    }
    return next;
  }

  nextStepNumber() {
    return Math.max(0, ...this.objects.filter((o) => o.type === 'step').map((o) => o.number)) + 1;
  }
}

// ---------------------------------------------------------------- geometry

const LENGTHS = ['width', 'size', 'w', 'h', 'k', 'block', 'height', 'wrap'];
const LOOKS = ['color', 'style', 'letters', 'text', 'lines', 'font', 'bold', 'italic', 'underline', 'strike', 'align', 'shape', 'fill', 'turn', 'dash'];

/** Everything about an object that can be changed: its place, size and looks. */
export function snapshot(o) {
  return structuredClone(Object.fromEntries(['a', 'b', 'points', ...LENGTHS, ...LOOKS].filter((key) => key in o).map((key) => [key, o[key]])));
}

/** Give an object the place and size in a snapshot, made `k` times bigger and then moved. */
export function reshape(o, from, k, dx, dy) {
  const put = (p) => ({ ...p, x: p.x * k + dx, y: p.y * k + dy });
  for (const key of LENGTHS) if (key in from) o[key] = from[key] * k;
  if (from.a) o.a = put(from.a);
  if (from.b) o.b = put(from.b);
  if (from.points) o.points = from.points.map(put);
}

/** Added pictures lie under all drawings, whichever came first. */
export const layered = (objects) => [...objects.filter((o) => o.type === 'image'), ...objects.filter((o) => o.type !== 'image')];

/** Shift: snap lines to 15° steps, make boxes square. */
export function constrain(tool, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (tool !== 'line' && tool !== 'arrow') {
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    return { x: a.x + (dx < 0 ? -side : side), y: a.y + (dy < 0 ? -side : side) };
  }
  const step = Math.PI / 12;
  const angle = Math.round(Math.atan2(dy, dx) / step) * step;
  const length = Math.hypot(dx, dy);
  return { x: a.x + Math.cos(angle) * length, y: a.y + Math.sin(angle) * length };
}

export function trianglePoints({ a, b }) {
  return [{ x: (a.x + b.x) / 2, y: a.y }, { x: b.x, y: b.y }, { x: a.x, y: b.y }];
}

/** `k` is the object's drawing scale: 1 on the screen, more on large screenshots. */
export const stepRadius = ({ width, k = 1 }) => 13 * k + width * 1.2;

const lengthOf = ({ a, b }) => Math.hypot(b.x - a.x, b.y - a.y);

const SOLID = new Set(['solid', 'tapered', 'dot']); // arrows whose head is filled

/** Length of the edges of an arrow's head; two heads must fit on one that points both ways. */
export const arrowHead = (o) =>
  Math.min(lengthOf(o) * (o.style === 'double' ? 0.4 : 0.6), 12 * (o.k ?? 1) + o.width * (SOLID.has(o.style) ? 3.6 : 2.6));

/** Radius of the dot some arrows start with. */
export const arrowDot = (o) => (o.style === 'dot' ? Math.min(lengthOf(o) * 0.3, 3 * (o.k ?? 1) + o.width * 0.9) : 0);

/** The two outer corners of an arrow's head, and then of the head at its start if it points both ways. */
export function arrowWings(o) {
  const { a, b } = o, head = arrowHead(o), angle = Math.atan2(b.y - a.y, b.x - a.x);
  const wings = (tip, direction) => [0.5, -0.5].map((side) => ({
    x: tip.x - head * Math.cos(direction + side), y: tip.y - head * Math.sin(direction + side),
  }));
  return [...wings(b, angle), ...(o.style === 'double' ? wings(a, angle + Math.PI) : [])];
}

/** Drawings with an inside that can be filled, besides shapes from the library. */
export const FILLABLE = new Set(['rectangle', 'ellipse', 'triangle']);
const isFilled = (o) => FILLABLE.has(o.type) && Boolean(o.fill) && o.fill !== 'none';

const FILLED = new Set(['band', 'blur', 'censor', 'image']);

/** An emoji fills a square around the point `a`. */
const emojiBox = ({ a, size }) => ({ left: a.x - size / 2, top: a.y - size / 2, right: a.x + size / 2, bottom: a.y + size / 2 });

/** The smallest box containing everything an object draws. */
export function bounds(o) {
  if (o.type === 'text') return { left: o.a.x, top: o.a.y, right: o.a.x + o.w, bottom: o.a.y + o.h };
  if (o.type === 'emoji') return emojiBox(o);
  let points = o.points ?? [o.a, o.b];
  let around = o.width / 2;
  if (FILLED.has(o.type)) around = 0;
  else if (o.type === 'step') { points = [o.a]; around = stepRadius(o); } else if (o.type === 'arrow') {
    const dot = Math.max(0, arrowDot(o) - around);
    points = [...points, ...arrowWings(o), { x: o.a.x - dot, y: o.a.y - dot }, { x: o.a.x + dot, y: o.a.y + dot }];
  }
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const { x, y } of points) {
    box.left = Math.min(box.left, x - around);
    box.right = Math.max(box.right, x + around);
    box.top = Math.min(box.top, y - around);
    box.bottom = Math.max(box.bottom, y + around);
  }
  return box;
}

/**
 * The page needed to show a width x height picture and everything drawn on it.
 * It is just the picture unless something sticks out; those sides get `margin` more.
 */
export function pageAround(width, height, boxes, margin) {
  const page = { left: 0, top: 0, right: width, bottom: height };
  for (const box of boxes) {
    if (box.left < 0) page.left = Math.min(page.left, Math.floor(box.left - margin));
    if (box.top < 0) page.top = Math.min(page.top, Math.floor(box.top - margin));
    if (box.right > width) page.right = Math.max(page.right, Math.ceil(box.right + margin));
    if (box.bottom > height) page.bottom = Math.max(page.bottom, Math.ceil(box.bottom + margin));
  }
  return page;
}

/** Outline of an object as points, for hit-testing. */
function outline(o) {
  switch (o.type) {
    case 'pen': case 'highlighter': return o.points;
    case 'rectangle': {
      const { a, b } = o;
      return [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }, a];
    }
    case 'triangle': { const t = trianglePoints(o); return [...t, t[0]]; }
    case 'arrow': { // around each head
      const [left, right, ...start] = arrowWings(o);
      return [...(start.length ? [o.a, ...start] : []), o.a, o.b, left, right, o.b];
    }
    case 'ellipse': {
      const cx = (o.a.x + o.b.x) / 2, cy = (o.a.y + o.b.y) / 2;
      const rx = Math.abs(o.b.x - o.a.x) / 2, ry = Math.abs(o.b.y - o.a.y) / 2;
      return Array.from({ length: 49 }, (_, i) => {
        const t = (i / 48) * Math.PI * 2;
        return { x: cx + rx * Math.cos(t), y: cy + ry * Math.sin(t) };
      });
    }
    default: return [o.a, o.b];
  }
}

function distanceToSegment(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

export function hits(o, p, radius) {
  if (o.type === 'image') return false; // the eraser is for drawings, also those on a picture
  if (o.type === 'text') {
    return p.x >= o.a.x - radius && p.x <= o.a.x + o.w + radius
      && p.y >= o.a.y - radius && p.y <= o.a.y + o.h + radius;
  }
  if (o.type === 'emoji') {
    const box = emojiBox(o);
    return p.x >= box.left - radius && p.x <= box.right + radius && p.y >= box.top - radius && p.y <= box.bottom + radius;
  }
  if (o.type === 'step') {
    return Math.hypot(p.x - o.a.x, p.y - o.a.y) <= stepRadius(o) + radius;
  }
  if (FILLED.has(o.type)) {
    return p.x >= Math.min(o.a.x, o.b.x) - radius && p.x <= Math.max(o.a.x, o.b.x) + radius
      && p.y >= Math.min(o.a.y, o.b.y) - radius && p.y <= Math.max(o.a.y, o.b.y) + radius;
  }
  const reach = radius + o.width / 2;
  if (o.type === 'shape') {
    const { left, top, right, bottom } = bounds(o);
    if (p.x < left - radius || p.x > right + radius || p.y < top - radius || p.y > bottom + radius) return false;
    return (o.fill !== 'none' && Boolean(shapeOf(o.shape).body)) || outlineOf(o).some((points) => near(points, p, reach));
  }
  if (isFilled(o)) {
    const { left, top, right, bottom } = bounds(o);
    if (p.x >= left && p.x <= right && p.y >= top && p.y <= bottom) return true;
  }
  return near(outline(o), p, reach);
}

/** Is p within reach of a line through these points? */
function near(pts, p, reach) {
  if (pts.length === 1) return Math.hypot(p.x - pts[0].x, p.y - pts[0].y) <= reach;
  for (let i = 1; i < pts.length; i++) {
    if (distanceToSegment(p, pts[i - 1], pts[i]) <= reach) return true;
  }
  return false;
}

const REACH = [3, 8]; // CSS pixels: how far off a drawing can be grabbed, a precise hit first

/** The drawing to take hold of at p, or null. The selected one also by its empty middle. `unit`: drawing units per CSS pixel. */
export function grabbed(objects, p, unit, selected = null) {
  for (const reach of REACH) {
    const found = objects.findLast((o) => hits(o, p, reach * unit));
    if (found) return found;
  }
  const b = selected && bounds(selected);
  return b && p.x >= b.left && p.x <= b.right && p.y >= b.top && p.y <= b.bottom ? selected : null;
}
