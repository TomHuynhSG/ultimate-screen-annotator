// The handles of a selected drawing, and what dragging one does. Plain geometry, so it can be unit-tested.
import { bounds, constrain } from './scene.js';
import { resized } from '../editor/arrange.js';

const isLine = (o) => o.type === 'line' || o.type === 'arrow';

/** { id, x, y } of each handle: both ends of a line, or the corners. A marker has none: it goes by thickness. */
export function gripsOf(o) {
  if (isLine(o)) return [{ id: 'a', ...o.a }, { id: 'b', ...o.b }];
  if (o.type === 'step') return [];
  const { left, top, right, bottom } = bounds(o);
  return [{ id: 'nw', x: left, y: top }, { id: 'ne', x: right, y: top }, { id: 'sw', x: left, y: bottom }, { id: 'se', x: right, y: bottom }];
}

/**
 * Drag a handle of `o` this far from where it was in the snapshot `from`. The thickness stays.
 * Text only gets another width: call measure() after this. `even`: 15° steps for a line, else in proportion.
 */
export function pull(o, from, grip, dx, dy, { even = false, smallest = 8 } = {}) {
  if (isLine(o)) {
    const to = { x: from[grip].x + dx, y: from[grip].y + dy };
    o[grip] = even ? constrain(o.type, from[grip === 'a' ? 'b' : 'a'], to) : to;
    return;
  }
  const west = grip.includes('w'), north = grip.includes('n');
  if (o.type === 'text') {
    o.wrap = Math.max(from.size * 1.5, from.w + (west ? -dx : dx));
    o.a = { x: west ? from.a.x + from.w - o.wrap : from.a.x, y: from.a.y };
    return;
  }
  if (o.type === 'emoji') {
    const box = resized(bounds({ ...from, type: 'emoji' }), grip, dx, dy, smallest);
    o.size = box.right - box.left;
    o.a = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
    return;
  }
  const points = from.points ?? [from.a, from.b];
  /** How much longer one side gets, never turning inside out. A flat stroke stays flat. */
  const grown = (values, d) => {
    const low = Math.min(...values), high = Math.max(...values), length = high - low;
    return { low, high, k: length ? Math.max(Math.min(smallest, length), length + d) / length : 1, flat: !length };
  };
  const x = grown(points.map((p) => p.x), west ? -dx : dx), y = grown(points.map((p) => p.y), north ? -dy : dy);
  if (even && !x.flat && !y.flat) x.k = y.k = Math.max(x.k, y.k);
  const fixed = { x: west ? x.high : x.low, y: north ? y.high : y.low };
  const put = (p) => ({ ...p, x: fixed.x + (p.x - fixed.x) * x.k, y: fixed.y + (p.y - fixed.y) * y.k });
  if (from.points) o.points = from.points.map(put);
  else { o.a = put(from.a); o.b = put(from.b); }
}
