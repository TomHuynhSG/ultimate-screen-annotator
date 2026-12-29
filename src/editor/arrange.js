// Where added pictures go. Plain geometry, so it can be unit-tested.
// Boxes are { left, top, right, bottom } in screenshot pixels.

export const around = (boxes) => ({
  left: Math.min(...boxes.map((b) => b.left)), top: Math.min(...boxes.map((b) => b.top)),
  right: Math.max(...boxes.map((b) => b.right)), bottom: Math.max(...boxes.map((b) => b.bottom)),
});
const wide = (b) => b.right - b.left, high = (b) => b.bottom - b.top;
const at = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height });

/** Next to everything else on the given side, lined up with its top or left edge. */
export function beside(box, others, side, gap) {
  const all = around(others), w = wide(box), h = high(box);
  if (side === 'right') return at(all.right + gap, all.top, w, h);
  if (side === 'left') return at(all.left - gap - w, all.top, w, h);
  if (side === 'below') return at(all.left, all.bottom + gap, w, h);
  return at(all.left, all.top - gap - h, w, h);
}

const isVeryWide = (box) => wide(box) > high(box) * 2;

/** A picture as it is: on the right of all others, or below something very wide. */
export const next = (box, others, gap) => beside(box, others, isVeryWide(around(others)) ? 'below' : 'right', gap);

/** A new picture. Shrunk if it is the bigger one. */
export function firstPlace(width, height, others, gap) {
  const all = around(others), below = isVeryWide(all);
  const zoom = Math.min(1, below ? wide(all) / width : high(all) / height);
  return next(at(0, 0, width * zoom, height * zoom), others, gap);
}

/** A pasted drawing: a little away from the original, or in the middle if that is nowhere near this page. */
export function pasted(box, step, page) {
  const w = wide(box), h = high(box), to = at(box.left + step, box.top + step, w, h);
  return shared(to, page) ? to : at((page.left + page.right - w) / 2, (page.top + page.bottom - h) / 2, w, h);
}

/** Same height or width as the screenshot, growing away from it. */
export function matched(box, main, what) {
  const k = what === 'height' ? high(main) / high(box) : wide(main) / wide(box);
  const w = wide(box) * k, h = high(box) * k;
  const left = box.right <= main.left ? box.right - w : box.left;
  const top = box.bottom <= main.top ? box.bottom - h : box.top;
  return at(left, top, w, h);
}

/** A picture on the screen: in the middle, smaller if it would fill more than 60%, and `step` pixels further for the next ones. */
export function centred(width, height, page, step) {
  const k = Math.min(1, (page.width * 0.6) / width, (page.height * 0.6) / height);
  return at((page.width - width * k) / 2 + step, (page.height - height * k) / 2 + step, width * k, height * k);
}

/** A box with one corner dragged. Its proportions stay, and so does the opposite corner. */
export function resized(box, corner, dx, dy, smallest) {
  const w = wide(box), h = high(box);
  const west = corner.includes('w'), north = corner.includes('n');
  const grown = ((west ? -dx : dx) * w + (north ? -dy : dy) * h) / (w * w + h * h);
  const k = Math.max(smallest / Math.min(w, h), 1 + grown);
  return at(west ? box.right - w * k : box.left, north ? box.bottom - h * k : box.top, w * k, h * k);
}

/** Pull a moved box into line with the others when it comes within `reach`. */
export function snapped(box, others, gap, reach) {
  const nudge = (low, high_, from) => {
    let best = 0, nearest = reach;
    for (const [a, b] of from) {
      for (const d of [a - low, b - high_, b + gap - low, a - gap - high_, (a + b - low - high_) / 2]) {
        if (Math.abs(d) < nearest) { nearest = Math.abs(d); best = d; }
      }
    }
    return best;
  };
  const dx = nudge(box.left, box.right, others.map((o) => [o.left, o.right]));
  const dy = nudge(box.top, box.bottom, others.map((o) => [o.top, o.bottom]));
  return { left: box.left + dx, right: box.right + dx, top: box.top + dy, bottom: box.bottom + dy };
}

const shared = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
  * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** True if a drawing belongs to this picture rather than to another one, so must move along. */
export function belongs(drawing, box, others) {
  const x = (drawing.left + drawing.right) / 2, y = (drawing.top + drawing.bottom) / 2;
  const middle = { left: x - 0.5, right: x + 0.5, top: y - 0.5, bottom: y + 0.5 };
  if (shared(middle, box)) return true;
  // A sloppy blur can have its middle outside. It goes with what it covers most.
  const mine = shared(drawing, box);
  return mine > 0 && !others.some((o) => shared(drawing, o) >= mine);
}
