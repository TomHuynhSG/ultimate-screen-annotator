// Finds the line of text under the pointer by looking at pixels.
// Text rows are full of sharp left-to-right changes; the gaps between lines are not.

const EDGE = 28;           // brightness step (0-255) that counts as the side of a letter
const LOOK_ACROSS = 170;   // how far to look either side, in CSS pixels
const LOOK_DOWN = 75;      // and up and down
const MIXED = 1.4;         // this much taller than one side alone: two columns of text
const HEIGHT = [7, 64];    // plausible height of a line of text

/** Brightness of each pixel, from RGBA or BGRA data (green dominates either way). */
export function toGray(data) {
  const gray = new Uint8Array(data.length >> 2);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = (data[p] + data[p + 1] * 2 + data[p + 2]) >> 2;
  }
  return gray;
}

/**
 * picture: { gray, width, height }; x, y: a position in it; unit: its pixels per CSS pixel.
 * Returns { top, bottom } in picture pixels, or null when there is no clear line there.
 */
export function findTextLine(picture, x, y, unit = 1) {
  const near = 10; // the halves overlap a little at the pointer
  const line = lineWithin(picture, x - LOOK_ACROSS * unit, x + LOOK_ACROSS * unit, y, unit);
  if (!line) return null;
  // Close to a sidebar or another column, its lines sit at other heights and get mixed
  // in. If one side alone gives a much shorter line, the other side does not belong.
  const halves = [
    lineWithin(picture, x - LOOK_ACROSS * unit, x + near * unit, y, unit),
    lineWithin(picture, x - near * unit, x + LOOK_ACROSS * unit, y, unit),
  ].filter(Boolean);
  const size = (l) => l.bottom - l.top;
  const short = halves.sort((a, b) => size(a) - size(b))[0];
  return short && size(line) > size(short) * MIXED ? short : line;
}

function lineWithin({ gray, width, height }, from, to, y, unit) {
  const left = Math.max(0, Math.round(from));
  const right = Math.min(width - 1, Math.round(to));
  const first = Math.max(0, Math.round(y - LOOK_DOWN * unit));
  const last = Math.min(height, Math.round(y + LOOK_DOWN * unit));
  const rows = last - first;
  const at = Math.round(y) - first;
  if (rows < 8 || right - left < 8 || at < 0 || at >= rows) return null;

  const isEdge = (row, col) => {
    const i = (first + row) * width + col;
    return Math.abs(gray[i + 1] - gray[i]) > EDGE;
  };
  const count = (skip) => {
    const counts = new Uint16Array(rows);
    for (let r = 0; r < rows; r++) {
      for (let c = left; c < right; c++) if (isEdge(r, c) && !skip?.has(c)) counts[r]++;
    }
    return counts;
  };

  const counts = count(null);
  const run = findRun(counts, at, unit);
  if (!run) return null;

  // The sides of a button or table cell also change sharply, on every row. If leaving
  // out such full-height columns makes the line much shorter, they were a frame.
  const columns = new Set();
  const tall = (run.bottom - run.top) * 0.92;
  for (let c = left; c < right; c++) {
    let n = 0;
    for (let r = run.top; r < run.bottom; r++) if (isEdge(r, c)) n++;
    if (n >= tall) columns.add(c);
  }
  const inner = columns.size ? findRun(count(columns), at, unit) : null;
  const best = inner && inner.bottom - inner.top < (run.bottom - run.top) * 0.62 ? inner : run;

  const pad = Math.max(1, Math.round((best.bottom - best.top) * 0.08));
  return { top: Math.max(0, first + best.top - pad), bottom: Math.min(height, first + best.bottom + pad) };
}

/** The unbroken run of busy rows at, or right next to, row `at`. */
function findRun(counts, at, unit) {
  const sorted = [...counts].sort((a, b) => a - b);
  const base = sorted[Math.floor(sorted.length * 0.1)]; // things present on every row, such as rules
  const peak = Math.max(...counts.slice(Math.max(0, at - 12 * unit), at + 12 * unit)) - base;
  if (peak < 6) return null;

  // Start sensitive, to include tails like "g". If lines are packed so tightly
  // that they merge, ask for busier rows until they come apart.
  for (const need of [2, peak * 0.08, peak * 0.18]) {
    const busy = (r) => r >= 0 && r < counts.length && counts[r] - base >= need;
    let seed = -1;
    for (let d = 0; d <= 5 * unit && seed < 0; d++) {
      if (busy(at - d)) seed = at - d; else if (busy(at + d)) seed = at + d;
    }
    if (seed < 0) return null;
    let top = seed, bottom = seed + 1;
    while (busy(top - 1)) top--;
    while (busy(bottom)) bottom++;
    const size = (bottom - top) / unit;
    const cutOff = top === 0 || bottom === counts.length;
    if (size >= HEIGHT[0] && size <= HEIGHT[1] && !cutOff) return { top, bottom };
    if (size < HEIGHT[0]) return null;
  }
  return null;
}
