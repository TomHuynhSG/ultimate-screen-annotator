// The colour of the border around a screenshot: that of the picture next to it, so that they look like one.

const SPARE = ['#ffffff', '#1d2421', '#808080']; // for drawings that would not show on that colour
const ALIKE = 24; // colours this close in red, green and blue can hardly be told apart

const hex = (rgb) => `#${rgb.toString(16).padStart(6, '0')}`;
const channels = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));

function alike(a, b) {
  const other = channels(b);
  return channels(a).every((v, i) => Math.abs(v - other[i]) <= ALIKE);
}

/** Strips of the picture, `depth` deep, along the sides where the page goes on: [x, y, width, height]. */
export function edgesOf(width, height, page, depth) {
  const w = Math.min(depth, width), h = Math.min(depth, height);
  return [
    page.left < 0 && [0, 0, w, height],
    page.top < 0 && [0, 0, width, h],
    page.right > width && [width - w, 0, w, height],
    page.bottom > height && [0, height - h, width, h],
  ].filter(Boolean);
}

/** The most common colour in some RGBA pixel data, or null if it is all see-through. */
export function commonColor(strips) {
  // First the most common kind of colour, so that a noisy background beats a small even spot.
  const kinds = new Uint32Array(4096);
  const kindAt = (d, i) => ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
  for (const d of strips) for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 127) kinds[kindAt(d, i)]++;
  let kind = 0;
  for (let k = 1; k < kinds.length; k++) if (kinds[k] > kinds[kind]) kind = k;
  if (!kinds[kind]) return null;
  // Then the exact colour, so that no seam shows.
  const counts = new Map();
  let best = 0, most = 0;
  for (const d of strips) {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] <= 127 || kindAt(d, i) !== kind) continue;
      const rgb = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2], count = (counts.get(rgb) ?? 0) + 1;
      counts.set(rgb, count);
      if (count > most) { most = count; best = rgb; }
    }
  }
  return hex(best);
}

/** `edge`, unless a drawing on the border has nearly that colour: then one on which all of them show. */
export function paperFor(edge, drawn) {
  return [edge, ...SPARE].find((paper) => !drawn.some((color) => alike(color, paper))) ?? edge;
}
