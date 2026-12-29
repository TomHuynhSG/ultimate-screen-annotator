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

/** A new picture: on the right, or below something very wide. Shrunk if it is the bigger one. */
export function firstPlace(width, height, others, gap) {
  const all = around(others);
  const below = wide(all) > high(all) * 2;
  const zoom = Math.min(1, below ? wide(all) / width : high(all) / height);
  return beside(at(0, 0, width * zoom, height * zoom), others, below ? 'below' : 'right', gap);
}

/** Same height or width as the screenshot, growing away from it. */
export function matched(box, main, what) {
  const k = what === 'height' ? high(main) / high(box) : wide(main) / wide(box);
  const w = wide(box) * k, h = high(box) * k;
  const left = box.right <= main.left ? box.right - w : box.left;
  const top = box.bottom <= main.top ? box.bottom - h : box.top;
  return at(left, top, w, h);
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
