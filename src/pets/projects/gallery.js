// The portrait on the big canvas: whoever sits for it, twice as large, before green hills. It comes in
// squares, so that it can be painted bit by bit: first as a sketch, then in colour.
import { petSprite } from '../sprite.js';

const SQUARE = 8, COLS = 12, ROWS = 10, WIDTH = COLS * SQUARE, HEIGHT = ROWS * SQUARE;
export const SQUARES = COLS * ROWS;
export const placeOf = (i) => ({ dx: ((i % COLS) - (COLS - 1) / 2) * SQUARE, dy: 27 + (ROWS - 1 - Math.floor(i / COLS)) * SQUARE });
const kept = new Map();

/** The whole painting: { color, sketch, figure } for every dot. */
function painting(kind, wink) {
  const key = `${kind}${wink}`;
  if (kept.has(key)) return kept.get(key);
  const { width, data } = petSprite(kind, { body: 'sit', eyes: wink ? 'happy' : 'open', mouth: wink ? 'open' : 'smile' });
  const pet = (x, y) => { const px = Math.floor((x - WIDTH / 2) / 2) + 24, py = Math.floor((y - HEIGHT - 2) / 2) + 42; return px >= 0 && py >= 0 && px < width && py < width ? (py * width + px) * 4 : -1; };
  const solid = (x, y) => { const i = pet(x, y); return i >= 0 && data[i + 3] > 60; };
  const made = { color: new Uint8ClampedArray(WIDTH * HEIGHT * 4), sketch: new Uint8ClampedArray(WIDTH * HEIGHT * 4), figure: new Set() };
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const hill = 52 + Math.sin(x / 13) * 5, near = 63 + Math.sin(x / 19 + 2) * 4, sun = Math.hypot(x - 78, y - 16), stroke = (x + y * 2) % 7 < 2 ? 9 : 0;
      const back = y > near ? [94, 176, 92] : y > hill ? [137, 206, 118] : sun < 9 ? [255, 226, 110] : sun < 13 ? [255, 214, 160] : y < 18 ? [120, 184, 240] : y < 36 ? [156, 206, 246] : [255, 208, 190];
      const i = (y * WIDTH + x) * 4, p = pet(x, y), inside = solid(x, y);
      made.color.set(inside ? [data[p], data[p + 1], data[p + 2], 255] : [...back.map((c) => c + stroke), 255], i);
      if (inside) made.figure.add(Math.floor(y / SQUARE) * COLS + Math.floor(x / SQUARE));
      const dark = inside && data[p] + data[p + 1] + data[p + 2] < 300, line = dark || Math.abs(y - hill) < 0.7 || Math.abs(y - near) < 0.7 || Math.abs(sun - 9) < 0.7;
      made.sketch.set(line && (dark || !inside) ? [126, 120, 128, 255] : [255, 250, 240, 255], i);
    }
  }
  kept.set(key, made);
  return made;
}

/** Which squares show the pet, and which only what is behind it. */
export const figureOf = (kind) => painting(kind, 0).figure;

const NAME = /^art-([a-z]+)-(?:(sketch|color)-(\d+)|(whole|wink))$/;
export const isArt = (name) => NAME.test(name);
export function artSprite(name) {
  const [, kind, layer, square, all] = NAME.exec(name);
  if (all) return { width: WIDTH, height: HEIGHT, data: painting(kind, all === 'wink' ? 1 : 0).color };
  const from = painting(kind, 0)[layer], data = new Uint8ClampedArray(SQUARE * SQUARE * 4), left = (square % COLS) * SQUARE, top = Math.floor(square / COLS) * SQUARE;
  for (let y = 0; y < SQUARE; y++) data.set(from.subarray(((top + y) * WIDTH + left) * 4, ((top + y) * WIDTH + left + SQUARE) * 4), y * SQUARE * 4);
  return { width: SQUARE, height: SQUARE, data };
}
