// What small drawings are made of: shapes with a dark outline, a little darker below on the right.
export const INK = '#3a2530';

export const oval = (cx, cy, rx, ry, color, shade = color, line = INK) => ({
  has: (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, color: (x, y) => ((x - cx) / rx + (y - cy) / ry > 0.75 ? shade : color), line,
});
export const box = (x0, y0, width, height, color, shade = color, line = INK) => ({
  has: (x, y) => x > x0 && x < x0 + width && y > y0 && y < y0 + height, color: (x, y) => (y > y0 + height - Math.min(3, height / 3) || x > x0 + width - 1 ? shade : color), line,
});
export const poly = (points, color, line = INK, shade = color) => {
  const middle = points.reduce((s, [x]) => s + x, 0) / points.length;
  return {
    has: (x, y) => points.reduce((inside, [ax, ay], i) => { const [bx, by] = points[(i || points.length) - 1]; return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !inside : inside; }, false),
    color: (x) => (x > middle ? shade : color), line,
  };
};
export const bar = (ax, ay, bx, by, thick, color, line = INK) => {
  const dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy || 1;
  return { has: (x, y) => { const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long)); return Math.hypot(x - ax - dx * k, y - ay - dy * k) <= thick / 2; }, color: () => color, line };
};
/** The same without an outline: spots, eyes, stripes. */
export const flat = (make, ...args) => ({ ...make(...args), line: null });
export const spot = (x, y, r, color) => flat(oval, x, y, r, r, color);
/** Only where another shape is. */
export const within = (shape, color) => ({ has: (x, y) => shape.has(x, y) && Boolean(color(x, y)), color, line: null });

const bytes = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function render([width, height, ...shapes]) {
  const data = new Uint8ClampedArray(width * height * 4);
  const set = (x, y, hex, alpha = 255) => data.set([...bytes(hex), alpha], (y * width + x) * 4);
  for (const { has, color, line, alpha } of shapes) {
    const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height && has(x + 0.5, y + 0.5);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (inside(x, y)) set(x, y, color(x + 0.5, y + 0.5), alpha);
        else if (line && (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1))) set(x, y, line);
      }
    }
  }
  return { width, height, data };
}

export const range = (n, make) => Array.from({ length: n }, (_, i) => make(i));
