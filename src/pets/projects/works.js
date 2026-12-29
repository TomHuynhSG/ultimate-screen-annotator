// The pixel art of the big projects. WORKS are put together from shapes, as in props.js;
// PAINTED ones are worked out dot by dot: steel, wood and leaves.
import { INK, bar, box, flat, oval, poly, range, spot, within } from '../shapes.js';

const bytes = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, k) => { const [p, q] = [bytes(a), bytes(b)]; return `#${p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
/** Always the same luck for the same place. */
const luck = (x, y = 0) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

/** `color(x, y)` or nothing for each dot. With a `line`, dots at the edge get that colour. */
function dots(width, height, color, line = null) {
  const data = new Uint8ClampedArray(width * height * 4), at = (x, y) => (x >= 0 && y >= 0 && x < width && y < height ? color(x, y) : null);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = at(x, y);
      if (c) data.set([...bytes(line && !(at(x - 1, y) && at(x + 1, y)) ? line : c), 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

// ---------------------------------------------------------- the spaceship

const WIDE = 42, STEEL = [[-1, '#80868e'], [-0.7, '#a9adb0'], [-0.2, '#c9c8c4'], [0.3, '#dbd9d3'], [0.52, '#ffffff'], [0.64, '#ecebe6'], [0.8, '#b9bab9'], [1, '#7c8189']];
/** Polished steel round a cylinder; `k` from the left edge, -1, to the right one, 1. */
const steel = (k) => { const i = Math.max(1, STEEL.findIndex(([s]) => s >= k)), [a, p] = STEEL[i - 1], [b, q] = STEEL[i]; return mix(p, q, (k - a) / (b - a)); };
const NOSE = 58, noseAt = (y) => 21 * (1 - ((NOSE - y) / (NOSE + 0.5)) ** 2.1) ** 0.72; // half the width, at a height from the top
const plate = (x, y, half) => {
  const k = (x + 0.5 - WIDE / 2) / half, base = steel(Math.max(-1, Math.min(1, k)));
  if (y % 14 === 13) return mix(base, '#4c525c', 0.42); // where rings are welded together
  if (y % 14 === 12) return mix(base, '#ffffff', 0.35);
  if (Math.round(Math.asin(Math.max(-1, Math.min(1, k))) * 9 + 30) % 5 === 0 && luck(x, Math.floor(y / 14)) > 0.45) return mix(base, '#6d737c', 0.16);
  return luck(x * 3, y) > 0.94 ? mix(base, '#6d737c', 0.2) : base;
};
const tile = (x, y) => ((x + (Math.floor(y / 3) % 2) * 2) % 4 === 0 || y % 3 === 0 ? '#2d3038' : luck(Math.floor(x / 4), Math.floor(y / 3)) > 0.7 ? '#555b67' : '#434852');
const barrel = () => dots(WIDE, 28, (x, y) => plate(x, y, 21), '#4c525c');
const nose = () => dots(WIDE, NOSE, (x, y) => (Math.abs(x + 0.5 - 21) < noseAt(y + 0.5) ? plate(x, y + 12, Math.max(1, noseAt(y + 0.5))) : null), '#4c525c');
/** The black tiles of the heat shield on the right, put on from below in three goes. */
const shield = (stage) => dots(WIDE, 28, (x, y) => (y >= 28 - (stage * 28) / 3 && x < 41 && x > 31 + (Math.floor(y / 3) % 2) * 1.5 ? tile(x, y) : null));
const cap = (stage) => dots(WIDE, NOSE, (x, y) => {
  const half = noseAt(y + 0.5), k = (x + 0.5 - 21) / half;
  if (Math.abs(k) >= 1 || y < NOSE - (stage * NOSE) / 3) return null;
  const edge = y < 9 ? -2 : y > 47 ? 0.12 + (Math.floor(y / 3) % 2) * 0.08 : 0.3 + ((y - 9) / 38) * 0.28 + (Math.floor(y / 3) % 2) * 0.09;
  return k > edge ? tile(x, y) : null;
});
const DIGITS = { 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '.##', '..#', '###'] };
const digit = (n) => [17, 27, { has: (x, y) => DIGITS[n][Math.floor((y - 1) / 5)]?.[Math.floor((x - 1) / 5)] === '#' && x > 1 && y > 1, color: (x, y) => (y > 15 ? '#ffb938' : '#ffe58a'), line: INK }];
const plume = (k) => [36, 70, poly([[2, 0], [34, 0], [k ? 22 : 15, 69]], '#ff7a3c', null), poly([[6, 0], [30, 0], [k ? 16 : 20, 52]], '#ffb938', null), poly([[10, 0], [26, 0], [18, 34]], '#fff3c9', null), poly([[13, 0], [23, 0], [18, 16]], '#bfe4ff', null)];
const FLAP = '#b4b5b1', flap = (height, top) => [16, height, poly([[14.5, 1], [14.5, height - 1], [1, height - 1], [1, top]], FLAP, '#3c414a', '#9a9c9b'), ...range(Math.floor((height - top) / 9), (i) => flat(bar, 2, top + 4 + i * 9, 13, top + 4 + i * 9, 0.8, '#8c8f90')), flat(box, 12, 3, 2.6, height - 5, '#2a2d34'), ...range(3, (i) => flat(box, 11, 6 + (i * (height - 14)) / 2, 4, 2, '#7c8189'))];

// --------------------------------------------------------------- the tree

export const STAGES = 10;
const TREE = { width: 176, height: 164 };
/** Branches and the places of leaves, always the same ones, for a tree of size 1. */
const tree = (() => {
  const wood = [], tips = [];
  let n = 0;
  const grow = (x, y, angle, long, thick, depth) => {
    n++;
    const bx = x + Math.cos(angle) * long, by = y + Math.sin(angle) * long;
    wood.push([x, y, bx, by, thick]);
    if (depth >= 3) tips.push([bx, by, 11 + luck(n) * 5]);
    if (depth === 5) return;
    const spread = 0.36 + luck(n, 2) * 0.26, less = 0.7 + luck(n, 3) * 0.13;
    grow(bx, by, angle - spread, long * less, thick * 0.68, depth + 1);
    grow(bx, by, angle + spread * (0.8 + luck(n, 4) * 0.4), long * less, thick * 0.66, depth + 1);
    if (depth === 1) grow(bx, by, angle + (luck(n, 5) - 0.5) * 0.3, long * less, thick * 0.6, depth + 2);
  };
  grow(0, 0, -Math.PI / 2, 44, 13, 0);
  return { wood, tips };
})();
/** A place for something in the tree, from its foot, when it is fully grown. */
export const perch = (i, many) => { const all = [...tree.tips].filter(([x, y]) => Math.abs(x) < 70 && y > -135 && y < -48).sort((a, b) => a[0] - b[0]), [x, y] = all[Math.floor(((i + 0.5) / many) * all.length)]; return [x, -y]; };
/** The size of the picture is that of the tree, so that small ones cost less. */
const frame = (size) => { const width = Math.ceil((TREE.width * size) / 2) * 2 + 4, height = Math.ceil(TREE.height * size) + 3; return { width, height, put: (x, y) => [width / 2 + x * size, height - 1 + y * size] }; };
function stamp(size, draw) {
  const { width, height, put } = frame(size), data = new Uint8ClampedArray(width * height * 4);
  const disc = (cx, cy, r, color) => {
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(height - 1, cy + r); y++) {
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(width - 1, cx + r); x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        if (dx * dx + dy * dy > r * r) continue;
        const c = color(dx / r, dy / r, x, y);
        if (c) data.set([...bytes(c), 255], (y * width + x) * 4);
      }
    }
  };
  draw(disc, put);
  return { width, height, data };
}
const sizeOf = (stage) => 0.1 + 0.9 * (stage / STAGES);
const wood = (stage) => {
  const size = sizeOf(stage), thick = (t) => Math.max(1, (t * (0.35 + size * 0.65)) / 2);
  return stamp(size, (disc, put) => {
    const along = (grow, color) => { for (const [ax, ay, bx, by, t] of tree.wood) for (let k = 0; k <= 1; k += 0.04) { const [x, y] = put(ax + (bx - ax) * k, ay + (by - ay) * k); disc(x, y, thick(t * (1 - k * 0.25)) + grow, color); } };
    along(0.9, () => '#4a2c22');
    along(0, (dx, dy, x, y) => (dx > 0.35 ? '#7a4d33' : dx < -0.4 && luck(x, Math.floor(y / 3)) > 0.4 ? '#b98258' : '#9a6442'));
  });
};
const LOOKS = {
  spring: ['#cdee9a', '#a5d86f', '#79b954', '#4d8a45'], blossom: ['#fff3f7', '#ffd0df', '#ff9fbd', '#c96a8c'], summer: ['#8fd86a', '#5cb84f', '#3f9447', '#2b6a3c'],
  autumn1: ['#f4e06a', '#c9b93e', '#7ea245', '#6b6f35'], autumn2: ['#ffd84a', '#ff9d3c', '#e8663a', '#99402c'], autumn3: ['#ffc04a', '#f0803a', '#cf4c34', '#8a3528'], snow: ['#ffffff', '#ffffff', '#dcebfa', '#a5bfdc'],
};
/** Autumn takes the leaves away bit by bit; snow only lies on top. */
const leaves = (look, stage) => {
  const size = sizeOf(stage), tones = LOOKS[look], few = { autumn2: 0.75, autumn3: 0.42 }[look] ?? 1, snow = look === 'snow';
  return stamp(size, (disc, put) => {
    const all = tree.tips.filter((_, i) => luck(i, 9) < few).sort((a, b) => a[1] - b[1]);
    const ring = (grow, color) => { for (const [x, y, r] of all) { const [cx, cy] = put(x, y); disc(cx, cy, r * size * (snow ? 0.62 : 1) + grow, color); } };
    if (!snow) ring(0.9, () => tones[3]);
    ring(0, (dx, dy, x, y) => {
      if (snow) return dy < -0.1 + Math.abs(dx) * 0.3 ? (dy > -0.3 ? tones[2] : tones[0]) : null;
      const light = -dy - dx * 0.4 + (luck(x >> 1, y >> 1) - 0.5) * 0.9;
      return light > 0.55 ? tones[0] : light > -0.15 ? tones[1] : light > -0.9 ? tones[2] : tones[3];
    });
  });
};
const pile = (n) => { const wide = 20 + n * 9, high = 5 + n * 4; return dots(wide, high, (x, y) => (((x + 0.5 - wide / 2) / (wide / 2)) ** 2 + ((high - y - 0.5) / high) ** 2 < 1 - luck(x, y) * 0.12 ? ['#ff9d3c', '#e8663a', '#ffd84a', '#cf4c34', '#c98a3c'][Math.floor(luck(x >> 1, y >> 1) * 5)] : null), '#8a3528'); };

// ------------------------------------------------------------ the pyramid

const STONES = [['#f0d08e', '#d6ac62'], ['#eac681', '#cfa258'], ['#f5d99c', '#dcb56e']];
const stone = (k) => { const [light, dark] = STONES[k]; return [22, 16, box(0.5, 0.5, 21, 15, light, dark, '#8f6a36'), flat(bar, 3, 3, 13 + k * 2, 3, 1, '#fbe9bd'), flat(bar, 6 + k * 4, 8, 9 + k * 4, 9, 1, dark), flat(bar, 14 - k * 4, 11, 16 - k * 4, 11, 1, dark), ...(k === 2 ? [flat(oval, 11, 8, 3.4, 2, '#b98a45'), spot(11, 8, 1, light)] : [])]; };
const mummy = (k) => {
  const body = oval(13, 21, 7.5, 9.5, '#f4ecd8', '#d8cbab', '#8a7a58'), head = oval(13, 9, 8.6, 7.6, '#f4ecd8', '#d8cbab', '#8a7a58'), wraps = (shape) => within(shape, (x, y) => ((y + Math.sin(x * 0.5) * 1.2) % 4 < 1 ? '#c8b98f' : null));
  return [34, 34, box(k ? 7 : 9, 28, 4.5, 5.4, '#e6dabd', '#d8cbab', '#8a7a58'), box(k ? 15 : 13.5, 28, 4.5, 5.4, '#e6dabd', '#d8cbab', '#8a7a58'), body, wraps(body), head, wraps(head), bar(14, 17 + k, 27, 16 - k, 4, '#f4ecd8', '#8a7a58'), flat(bar, 28, 17 - k, 28.5, 22, 1.4, '#e6dabd'), box(8, 7, 11, 4, '#3a2530', undefined, null), spot(11, 9, 1.4, '#a8f07a'), spot(16, 9, 1.4, '#a8f07a')];
};

// ----------------------------------------------------------------- at sea

const WOOD = '#b9753f', WOOD2 = '#8d5429', PALE = '#d99a55';
const planks = (width, height) => range(Math.floor(height / 6), (i) => flat(bar, 2, 5 + i * 6, width - 2, 5 + i * 6, 0.9, WOOD2));
const sea = (tones, turn) => { const width = 48; return dots(width, 15, (x, y) => { const top = 4 + Math.sin(((x / width) * 4 + turn) * Math.PI) * 2.6; return y < top - 0.8 ? null : y < top + 0.8 ? '#ffffff' : y < top + 3 ? tones[0] : luck(x >> 2, y >> 1) > 0.88 ? tones[0] : tones[1]; }); };
const kraken = (glad) => { const head = oval(28, 24, 24, 22, '#b98cf0', '#8155c4', '#4a2f7a'); return [56, 44, head, within(head, (x, y) => (Math.hypot(x - 14, y - 9) < 3 || Math.hypot(x - 41, y - 8) < 3.4 || Math.hypot(x - 27, y - 5) < 2 ? '#d3b3ff' : null)),
  ...(glad ? [flat(bar, 14, 23, 17, 19, 2, INK), flat(bar, 17, 19, 20, 23, 2, INK), flat(bar, 35, 23, 38, 19, 2, INK), flat(bar, 38, 19, 41, 23, 2, INK), oval(28, 30, 6, 5, '#e8425a', '#b62843'), flat(box, 21, 24, 14, 4, '#b98cf0'), spot(10, 29, 3, '#ff9db3'), spot(46, 29, 3, '#ff9db3')]
    : [oval(18, 20, 7, 8, '#ffffff'), oval(38, 20, 7, 8, '#ffffff'), spot(19, 22, 3.2, INK), spot(37, 22, 3.2, INK), spot(20, 20.6, 1, '#ffffff'), spot(38, 20.6, 1, '#ffffff'), flat(bar, 10, 10, 23, 14, 2.6, '#4a2f7a'), flat(bar, 46, 10, 33, 14, 2.6, '#4a2f7a'), flat(bar, 23, 34, 28, 32, 1.6, INK), flat(bar, 28, 32, 33, 34, 1.6, INK)])]; };
const coil = (r) => [r * 2 + 2, r * 2 + 2, oval(r + 1, r + 1, r, r, '#b98cf0', '#8155c4', '#4a2f7a'), spot(r + 1 - r * 0.4, r + 1, r * 0.3, '#ffd0ea')];
const chest = (open) => [30, 26, ...(open ? [box(3, 2, 24, 9, '#8d5429', '#6d3f1d'), ...[7, 12, 17, 22].map((x, i) => oval(x, 13 - (i % 2) * 2, 3, 3, '#ffd84a', '#e5ac25', '#a8692f')), oval(15, 10, 2.6, 2.6, '#ff6f91', '#d94a70')] : [oval(15, 11, 12, 7.5, WOOD, WOOD2)]), box(2, 13, 26, 12, WOOD, WOOD2), flat(box, 2.5, 17, 25, 1.4, '#ffd84a'), box(12.5, 12, 5, 7, '#ffd84a', '#e5ac25')];

// ---------------------------------------------------------- the workshop

const slab = (color, shade) => [7, 20, box(0.5, 0.5, 6, 19, color, shade), flat(bar, 1.6, 10, 5.4, 10, 1, '#ffffff'), spot(3.5, 5.5, 1, '#ffffff'), spot(3.5, 14.5, 1, '#ffffff')];
const PAINTS = ['#e8425a', '#ffb938', '#58b95a', '#5aa9ee', '#b98cf0'];
const palm = () => [44, 58, ...range(6, (i) => bar(20 + Math.sin(i * 0.5) * 3, 56 - i * 7, 20 + Math.sin((i + 1) * 0.5) * 3, 49 - i * 7, 5 - i * 0.3, i % 2 ? '#c08a52' : '#a8733f')), ...[[3, 20], [6, 8], [22, 3], [38, 8], [42, 21]].map(([x, y]) => bar(22, 14, x, y, 4.4, '#58b95a', '#2f6b3d')), flat(bar, 22, 14, 7, 9, 1.4, '#a5dd7a'), flat(bar, 22, 14, 36, 9, 1.4, '#a5dd7a'), oval(19, 17, 2.8, 2.8, '#8d5429'), oval(25, 18, 2.8, 2.8, '#8d5429')];

export const WORKS = {
  // what they wear and work with
  hardhat: [18, 10, oval(9, 7, 6.6, 6, '#ffd23f', '#e5a51e'), box(1, 6.6, 16, 2.6, '#ffd23f', '#e5a51e'), flat(bar, 9, 1.6, 9, 6, 1.6, '#fff0b0')],
  strawhat: [22, 10, oval(11, 6, 5.6, 5, '#f4d98c', '#d9b45a'), oval(11, 7.6, 10, 2, '#f4d98c', '#d9b45a'), flat(box, 6, 5, 10, 1.6, '#e8425a')],
  beret: [18, 8, oval(9, 4.6, 7.8, 3, '#e8425a', '#b62843'), bar(10, 0.8, 9.6, 2, 1.2, '#b62843')],
  sailor: [16, 8, oval(8, 3.4, 7, 2.6, '#ffffff', '#dfe7ee'), box(3, 4, 10, 3.4, '#ffffff', '#dfe7ee'), flat(box, 3.4, 5, 9, 1.4, '#2f74bd')],
  captain: [18, 10, oval(9, 3.6, 8, 3, '#2f4a86', '#22376a'), box(3, 5, 12, 3, '#22376a'), flat(box, 3.4, 5.4, 11, 1.2, '#ffd84a'), spot(9, 3.4, 1.4, '#ffd84a'), oval(12, 8.6, 5, 1.2, INK)],
  beanie: [16, 12, oval(8, 8, 6.8, 6, '#5aa9ee', '#2f74bd'), flat(bar, 2.6, 6.6, 13.4, 6.6, 1.4, '#ffffff'), box(1, 8, 14, 3.4, '#e8425a', '#b62843'), oval(8, 1.9, 2, 1.8, '#ffffff')],
  propcap: [18, 11, oval(9, 8, 6.4, 5, '#58b95a', '#347f45'), within(oval(9, 8, 6.4, 5), (x) => (x > 6.6 && x < 11.4 ? '#ffd84a' : null)), bar(9, 4, 9, 1.8, 1, INK, null), bar(2, 1.6, 16, 1.6, 1.8, '#e8425a')],
  hammer: [9, 14, bar(4.5, 5, 4.5, 13, 2, '#d99a55'), box(0.5, 1, 8, 4.4, '#a9b8c6', '#7d8c9b')],
  torch: [10, 8, bar(1, 6, 6, 4, 2.6, '#5aa9ee'), bar(6, 4, 8.6, 2.6, 1.6, '#ffd84a')],
  pick: [14, 14, bar(4, 13, 8, 3, 2, '#d99a55'), bar(1.4, 5, 7, 1.8, 2, '#a9b8c6'), bar(7, 1.8, 12.6, 5.6, 2, '#a9b8c6')],
  spade: [8, 16, bar(4, 1.4, 4, 9, 1.8, '#d99a55'), poly([[1, 8], [7, 8], [6, 14], [4, 15.4], [2, 14]], '#a9b8c6', INK, '#7d8c9b')],
  rake: [12, 18, bar(6, 1, 6, 13, 1.8, '#d99a55'), bar(1.4, 13, 10.6, 13, 1.6, '#58b95a'), ...[2, 4.6, 7.4, 10].map((x) => bar(x, 14, x, 16.6, 1, '#58b95a', null))],
  can: [17, 13, bar(12, 9, 16, 3, 2, '#5aa9ee'), oval(3.6, 6, 2.8, 3.6, '#2f74bd'), box(3.5, 3, 9, 9, '#5aa9ee', '#2f74bd')],
  bucket: [12, 11, poly([[1, 2], [11, 2], [9.4, 10], [2.6, 10]], '#a9b8c6', INK, '#7d8c9b'), flat(oval, 6, 2.6, 4.2, 1, '#5aa9ee')],
  rod: [22, 22, bar(1, 20, 20, 2, 1.4, '#a8692f'), ...range(6, (i) => flat(box, 20, 3 + i * 3, 1, 2, '#ffffff'))],
  plan: [18, 13, box(0.5, 1, 17, 11, '#4f86d6', '#3b6ab4'), ...[4, 9, 14].map((x) => flat(bar, x, 2, x, 11, 0.6, '#7fabe8')), flat(bar, 4, 9, 9, 3, 1, '#ffffff'), flat(bar, 9, 3, 14, 9, 1, '#ffffff'), flat(bar, 4, 9, 14, 9, 1, '#ffffff')],
  // the spaceship
  engines: [38, 9, ...[8, 19, 30].map((x) => poly([[x - 3, 0], [x + 3, 0], [x + 5.4, 8], [x - 5.4, 8]], '#8c93a0', INK, '#5b616d'))],
  aftflap: flap(56, 24), foreflap: flap(33, 18),
  raceway: [8, 28, flat(box, 0, 0, 8, 28, '#c9c4bd'), flat(box, 0, 0, 1.2, 28, '#a8362c'), flat(box, 6.8, 0, 1.2, 28, '#a8362c'), ...[2.5, 4.5].map((x) => flat(box, x, 0, 1, 28, '#8c9097')), flat(box, 0, 9, 8, 1, '#8c4038'), flat(box, 0, 22, 8, 1, '#8c4038')],
  porthole: [10, 10, oval(5, 5, 4, 4, '#20242c', '#20242c', '#6b717b'), flat(bar, 3.4, 4, 4.6, 3, 1.2, '#5aa9ee')], bigport: [17, 17, oval(8.5, 8.5, 7.4, 7.4, '#2a3a55', '#20242c', '#5b616d'), flat(bar, 4.6, 6.4, 6.4, 4.4, 1.6, '#7fb7e6')],
  mount: [70, 12, box(1, 1, 68, 4.6, '#7d8c9b', '#5b6775'), ...[5, 20, 46, 61].map((x) => box(x, 5, 5, 7, '#5b6775', '#434d59')), ...range(8, (i) => flat(poly, [[3 + i * 8.4, 2], [6 + i * 8.4, 2], [4 + i * 8.4, 5], [1.6 + i * 8.4, 5]], '#ffd23f', null))],
  truss: [16, 24, ...[2, 14].map((x) => bar(x, 0, x, 24, 2, '#ff9838', '#8a4a1c')), flat(bar, 2, 23, 14, 1, 1.4, '#d96f1c'), flat(bar, 2, 1, 14, 23, 1.4, '#d96f1c'), flat(bar, 2, 0.6, 14, 0.6, 1.4, '#ff9838')],
  jib: [24, 9, ...[1.8, 7].map((y) => bar(0, y, 24, y, 1.8, '#ff9838', '#8a4a1c')), ...[0, 12].map((x) => flat(bar, x, 7, x + 6, 2, 1.2, '#d96f1c')), ...[6, 18].map((x) => flat(bar, x, 2, x + 6, 7, 1.2, '#d96f1c'))],
  cab: [26, 18, box(3, 1, 18, 13, '#ff9838', '#d96f1c'), box(12, 3, 7, 6, '#9ddcff', '#5aa9ee'), box(1, 13, 24, 4.4, '#5b6775', '#434d59')],
  hook: [10, 11, box(2, 0.6, 6, 4, '#ffd23f', '#e5a51e'), flat(bar, 5, 5, 5, 7, 1.6, INK), flat(bar, 5, 9.6, 8, 8, 1.6, INK), flat(bar, 5, 9.6, 2.6, 8.4, 1.6, INK)],
  cable: [2, 24, flat(box, 0, 0, 2, 24, '#4c525c')],
  dolly: [50, 9, box(1, 1, 48, 3.4, '#5b6775', '#434d59'), ...[8, 25, 42].map((x) => oval(x, 6, 2.6, 2.6, '#ffd23f', '#e5a51e'))],
  plume1: plume(0), plume2: plume(1), count1: digit(1), count2: digit(2), count3: digit(3),
  bigsmoke: [26, 20, flat(oval, 8, 12, 7.6, 7, '#ffffff', '#dfe7ee'), flat(oval, 18, 12, 7.6, 7, '#ffffff', '#cfd8e0'), flat(oval, 13, 7, 8, 7, '#ffffff', '#eef2f6')],
  starship: [22, 28, poly([[7, 14], [1, 21], [1, 27], [7, 27]], FLAP, INK), poly([[15, 14], [21, 21], [21, 27], [15, 27]], FLAP, INK), oval(11, 11, 5.6, 10.6, '#dbd9d3', '#434852'), box(5.6, 11, 11, 15.6, '#dbd9d3', '#8c9097'), flat(box, 14, 9, 2.4, 17, '#434852'), flat(oval, 11, 3, 2, 2.4, '#434852'), spot(10, 11, 1.8, '#2f74bd'), poly([[6, 5], [2, 9], [2, 11], [6, 11]], FLAP, INK)],
  // the pyramid
  stone1: stone(0), stone2: stone(1), stone3: stone(2),
  capstone: [24, 18, poly([[12, 0.5], [23, 17], [1, 17]], '#ffe58a', '#a8692f', '#ffc12e'), flat(bar, 11, 5, 6, 14, 1.4, '#ffffff')],
  quarry: [46, 28, poly([[1, 27], [5, 12], [14, 8], [18, 2], [31, 4], [36, 13], [44, 17], [45, 27]], '#e2bb72', '#8f6a36', '#c9994f'), flat(bar, 10, 14, 16, 22, 1.2, '#a87a3c'), flat(bar, 28, 9, 25, 18, 1.2, '#a87a3c'), flat(bar, 20, 6, 27, 6, 1.2, '#fbe9bd')],
  dune: [90, 13, flat(oval, 45, 13, 44, 11.6, '#f7dfa2', '#eccb82'), flat(oval, 32, 13, 20, 7, '#fbe9bd', '#f2d690')],
  palm: palm(),
  door1: [24, 26, box(0.5, 0.5, 23, 25, '#b98a45', '#8f6a36', '#6d4f28'), flat(box, 4, 4, 16, 22, '#a07436'), ...range(4, (i) => flat(bar, 6, 8 + i * 4.5, 10 + (i % 2) * 8, 8 + i * 4.5, 1.2, '#6d4f28'))],
  door2: [24, 26, box(0.5, 0.5, 23, 25, '#b98a45', '#8f6a36', '#6d4f28'), flat(box, 4, 4, 16, 22, '#1c1420')], doorlook: [24, 26, box(0.5, 0.5, 23, 25, '#b98a45', '#8f6a36', '#6d4f28'), flat(box, 4, 4, 16, 22, '#1c1420'), spot(9.4, 14, 1.6, '#a8f07a'), spot(14.8, 14, 1.6, '#a8f07a')],
  mummy1: mummy(0), mummy2: mummy(1), sunray: [5, 34, poly([[2.5, 0], [4.6, 33], [0.4, 33]], '#ffe58a', null)],
  pyramid: [28, 20, poly([[14, 1], [27, 19], [1, 19]], '#f0d08e', '#8f6a36', '#d6ac62'), poly([[14, 1], [17.4, 5.8], [10.6, 5.8]], '#ffd84a', '#8f6a36'), flat(bar, 7, 12, 21, 12, 0.9, '#b98a45'), flat(bar, 11, 7.6, 17, 7.6, 0.9, '#b98a45'), flat(bar, 4, 16, 24, 16, 0.9, '#b98a45')],
  // the tree
  mound: [30, 8, oval(15, 8, 14, 6.6, '#a8692f', '#7a4d33')], seed: [6, 7, oval(3, 3.6, 2.2, 2.8, '#d99a55', '#a8692f')],
  cask: [24, 24, box(2, 3, 20, 20, '#b9753f', '#8d5429'), flat(box, 2.4, 7, 19, 1.6, '#7d8c9b'), flat(box, 2.4, 17, 19, 1.6, '#7d8c9b'), oval(12, 3.6, 9.6, 2.4, '#5aa9ee', '#2f74bd')],
  apple: [10, 11, oval(5, 6.4, 4, 3.8, '#e8425a', '#b62843'), flat(bar, 5, 3, 6, 0.8, 1.2, '#7a4d33'), spot(3.6, 5.2, 0.9, '#ffb1bf')],
  ...Object.fromEntries(range(5, (n) => [`basket${n}`, [30, 22, ...range(n, (i) => oval(6 + i * 6, 9 - (i % 2) * 3, 4, 4, '#e8425a', '#b62843')), poly([[1, 9], [29, 9], [25, 21], [5, 21]], '#d99a55', INK, '#b9753f'), flat(bar, 4, 13, 26, 13, 1, '#8d5429'), flat(bar, 5, 17, 25, 17, 1, '#8d5429')]])),
  ...Object.fromEntries(['#e8425a', '#ffd84a', '#5aa9ee', '#b98cf0', '#58b95a'].map((c, i) => [`bauble${i + 1}`, [9, 10, oval(4.5, 5.8, 3.6, 3.6, c, mix(c, '#3a2530', 0.3)), flat(box, 3.6, 0.6, 2, 2, '#e5ac25'), spot(3.4, 4.6, 0.9, '#ffffff')]])),
  ...Object.fromEntries(['#ffd84a', '#ff9db3', '#9ddcff', '#c9ff9a'].map((c, i) => [`glim${i + 1}`, [11, 11, { ...flat(oval, 5.5, 5.5, 5.2, 5.2, c), alpha: 90 }, { ...flat(oval, 5.5, 5.5, 3, 3, c), alpha: 170 }, spot(5.5, 5.5, 1.4, '#ffffff')]])),
  leafbit1: [4, 3, flat(oval, 2, 1.5, 1.9, 1.3, '#ff9d3c')], leafbit2: [4, 3, flat(oval, 2, 1.5, 1.9, 1.3, '#e8663a')], leafbit3: [4, 3, flat(oval, 2, 1.5, 1.9, 1.3, '#ffd84a')], petal: [3, 3, flat(oval, 1.5, 1.5, 1.5, 1.2, '#ffb9cf')],
  snowbank: [96, 9, flat(oval, 48, 10, 47, 8, '#ffffff', '#e3effa'), flat(oval, 26, 10, 20, 9, '#ffffff', '#ffffff')],
  topstar: [22, 22, poly(range(10, (i) => { const a = (i / 10) * 2 * Math.PI - Math.PI / 2, r = i % 2 ? 4.4 : 10; return [11 + Math.cos(a) * r, 11.6 + Math.sin(a) * r]; }), '#ffe58a', '#a8692f', '#ffc12e'), spot(9, 9.6, 1.2, '#ffffff')],
  seasons: [26, 26, bar(13, 25, 13, 13, 3.4, '#9a6442'), oval(8, 8, 6.6, 6.6, '#ff9fbd', '#ff9fbd'), oval(18, 8, 6.6, 6.6, '#5cb84f', '#3f9447'), oval(18, 15, 6.6, 5.4, '#ff9d3c', '#e8663a'), oval(8, 15, 6.6, 5.4, '#ffffff', '#dcebfa')],
  // at sea
  hull: [26, 27, box(-1, 1, 28, 25, WOOD, WOOD2, null), flat(box, 0, 0, 26, 1, INK), flat(box, 0, 1, 26, 3, PALE), flat(box, 0, 4, 26, 1, WOOD2), flat(bar, 0, 11, 26, 11, 0.9, WOOD2), flat(bar, 0, 17, 26, 17, 0.9, WOOD2), oval(13, 9.4, 2.8, 2.8, '#ffe58a', '#ffd84a')],
  bow: [44, 40, poly([[0, 14], [14, 13], [42, 1], [30, 30], [18, 39], [0, 39]], WOOD, INK, WOOD2), flat(poly, [[0, 14.6], [14, 13.6], [40, 2.6], [38, 7], [14, 17.6], [0, 17.6]], PALE, null), flat(bar, 0, 24, 30, 23, 0.9, WOOD2), flat(bar, 0, 31, 26, 30, 0.9, WOOD2), spot(28, 15, 2.2, '#ffe58a')],
  stern: [40, 46, poly([[1, 1], [32, 4], [32, 18], [40, 19], [40, 45], [12, 45], [5, 30]], WOOD, INK, WOOD2), flat(poly, [[2, 2], [32, 5], [32, 9], [2, 6]], PALE, null), flat(box, 32, 19.6, 8, 3, PALE), box(9, 13, 7, 8, '#ffe58a', '#ffd84a'), box(20, 14, 7, 8, '#ffe58a', '#ffd84a'), flat(bar, 7, 30, 40, 30, 0.9, WOOD2), flat(bar, 10, 37, 40, 37, 0.9, WOOD2)],
  ribs: [26, 27, ...[4, 13, 22].map((x) => bar(x, 3, x, 26, 2, PALE, WOOD2)), bar(1, 25, 25, 25, 2.4, PALE, WOOD2), bar(1, 14, 25, 14, 1.4, PALE, WOOD2)],
  mast: [8, 100, bar(4, 2, 4, 99, 4, '#a8692f'), flat(bar, 3.4, 4, 3.4, 98, 1, PALE)], yard: [70, 5, bar(2, 2.5, 68, 2.5, 3, '#a8692f')],
  sail: [64, 48, poly([[4, 1], [60, 1], [63, 22], [58, 45], [44, 41], [32, 46], [20, 41], [6, 45], [1, 22]], '#fff7ec', '#8a7a68', '#efe0cb'), ...[16, 48].map((x) => flat(bar, x, 3, x, 40, 1, '#e6d3bd')), flat(oval, 32, 27, 7, 5.6, '#e8425a'), ...[[23, 20], [29, 15], [36, 15], [42, 20]].map(([x, y]) => flat(oval, x, y, 2.8, 3.4, '#e8425a'))],
  nest: [20, 11, box(1, 2, 18, 8, PALE, WOOD2), flat(bar, 7, 3, 7, 9, 1, WOOD2), flat(bar, 13, 3, 13, 9, 1, WOOD2)],
  pennant1: [20, 10, poly([[1, 1], [19, 4], [1, 9]], '#e8425a', INK)], pennant2: [20, 10, poly([[1, 1], [10, 3], [18, 7], [9, 7], [1, 9]], '#e8425a', INK)],
  wheel: [16, 16, ...range(4, (i) => bar(8 - Math.cos((i * Math.PI) / 4) * 7, 8 - Math.sin((i * Math.PI) / 4) * 7, 8 + Math.cos((i * Math.PI) / 4) * 7, 8 + Math.sin((i * Math.PI) / 4) * 7, 1.2, PALE, WOOD2)), oval(8, 8, 5, 5, WOOD, WOOD2), oval(8, 8, 2.8, 2.8, PALE)],
  dolphin: [30, 18, poly([[13, 4], [18, 1], [19, 7]], '#5aa9ee', INK), oval(15, 9, 11, 5, '#5aa9ee', '#2f74bd'), poly([[5, 9], [0.6, 4], [1, 14]], '#5aa9ee', INK), poly([[24, 7], [29.4, 10], [24, 12]], '#5aa9ee', INK), flat(oval, 17, 12, 7.6, 1.8, '#dff1ff'), spot(22, 8, 1.1, INK)],
  kraken1: kraken(false), kraken2: kraken(true), coil1: coil(3), coil2: coil(4), coil3: coil(5), coil4: coil(6), coil5: coil(7),
  island: [110, 20, flat(oval, 55, 20, 54, 18, '#fbe3a6', '#eccb82'), flat(oval, 40, 20, 28, 13, '#fff0c4', '#f7dfa2')],
  cross: [16, 7, bar(2, 1.6, 14, 5.4, 2, '#e8425a', null), bar(14, 1.6, 2, 5.4, 2, '#e8425a', null)],
  chest1: chest(false), chest2: chest(true), boot: [13, 13, poly([[2, 1], [8, 1], [8, 7], [12, 8], [12, 12], [2, 12]], '#8d5429', INK, '#6d3f1d')],
  lifebuoy: [16, 16, oval(8, 8, 7, 7, '#ffffff', '#dfe7ee'), ...range(4, (i) => spot(8 + Math.cos(i * Math.PI / 2) * 5, 8 + Math.sin(i * Math.PI / 2) * 5, 1.9, '#e8425a')), oval(8, 8, 3, 3, '#9ddcff')],
  parchment: [96, 30, box(1, 2, 94, 26, '#f7e2b0', '#e6c98a', '#8f6a36'), flat(oval, 82, 13, 8, 5.4, '#a5d86f'), flat(bar, 79, 10, 85, 16, 1.8, '#e8425a'), flat(bar, 85, 10, 79, 16, 1.8, '#e8425a'), flat(oval, 10, 20, 5, 3.4, '#a5d86f'), ...[[30, 23], [48, 6], [64, 22]].map(([x, y]) => flat(bar, x, y, x + 5, y, 1, '#8fb9d8'))],
  galleon: [28, 26, bar(14, 1, 14, 19, 1.8, '#a8692f'), poly([[5, 3], [23, 3], [24, 14], [4, 14]], '#fff7ec', INK, '#efe0cb'), flat(oval, 14, 9, 2.6, 2.2, '#e8425a'), poly([[1, 16], [27, 16], [23, 25], [5, 25]], WOOD, INK, WOOD2)],
  // the portrait
  frame: [118, 116, bar(26, 92, 12, 115, 4, '#a8692f'), bar(92, 92, 106, 115, 4, '#a8692f'), bar(59, 92, 59, 112, 3.4, '#8d5429'), box(3, 1, 112, 96, '#ffd84a', '#d99a1c', '#7a4a18'), flat(box, 6, 4, 106, 90, '#e5ac25'), box(10, 8, 98, 82, '#fffaf0', '#fffaf0', '#7a4a18'), box(8, 97, 102, 4, PALE, WOOD2)],
  easel: [26, 26, bar(8, 16, 3, 25, 1.8, '#a8692f'), bar(18, 16, 23, 25, 1.8, '#a8692f'), box(3, 2, 20, 15, '#fffaf0', '#fffaf0', '#7a4a18'), spot(9, 8, 2.6, '#ffd84a'), spot(16, 10, 3, '#5aa9ee'), spot(12, 13, 2, '#e8425a')],
  drape: [124, 104, poly([[1, 4], [30, 1], [62, 3], [94, 1], [123, 4], [121, 60], [123, 101], [104, 96], [84, 103], [62, 97], [40, 103], [20, 96], [1, 101]], '#d9405a', '#6d1c30', '#c03550'), ...[16, 38, 60, 84, 106].map((x, i) => flat(bar, x, 6, x + (i % 2 ? 4 : -4), 92, 3, i % 2 ? '#b62843' : '#f0647c'))],
  podium: [36, 13, box(1, 1, 34, 5, '#b98cf0', '#8155c4'), box(4, 5, 28, 8, '#8155c4', '#6a4bb0')],
  palette: [16, 12, oval(8, 6, 7, 5, PALE, WOOD2), ...PAINTS.slice(0, 4).map((c, i) => spot(4 + i * 2.8, i % 3 ? 3.6 : 5.6, 1.3, c)), spot(9, 8.4, 1.3, '#3a2530')],
  ...Object.fromEntries(PAINTS.map((c, i) => [`brush${i + 1}`, [6, 17, bar(3, 7, 3, 16, 1.8, PALE), box(1.4, 4.6, 3.4, 3, '#a9b8c6'), oval(3, 2.8, 1.9, 2.2, c)]])),
  ...Object.fromEntries(PAINTS.map((c, i) => [`splat${i + 1}`, [16, 14, flat(oval, 8, 7, 5, 4.4, c), flat(oval, 3, 4, 1.8, 1.6, c), flat(oval, 13, 3.4, 2, 1.6, c), flat(oval, 12.6, 11.4, 1.8, 1.6, c), flat(oval, 4, 11.6, 1.4, 1.4, c), spot(6.4, 5.6, 1, '#ffffff')]])),
  ...Object.fromEntries([...PAINTS, '#ff9db3'].map((c, i) => [`paw${i + 1}`, [9, 8, flat(oval, 4.5, 5.6, 2.4, 1.9, c), ...[[1.4, 3.4], [3.4, 1.5], [5.8, 1.5], [7.7, 3.4]].map(([x, y]) => spot(x, y, 1.05, c))]])),
  pot: [18, 15, box(1, 3, 16, 11, '#dfe7ee', '#a9b8c6'), oval(9, 3.4, 7.4, 2, '#5aa9ee'), flat(bar, 5, 4, 5, 9, 1.8, '#5aa9ee')], flash: [15, 15, poly(range(12, (i) => { const a = (i / 12) * 2 * Math.PI, r = i % 2 ? 2.4 : 7.4; return [7.5 + Math.cos(a) * r, 7.5 + Math.sin(a) * r]; }), '#ffffff', null)],
  // the machine
  slab1: slab('#e8425a', '#b62843'), slab2: slab('#ff9838', '#d96f1c'), slab3: slab('#58b95a', '#347f45'), slab4: slab('#5aa9ee', '#2f74bd'), slab5: slab('#b98cf0', '#8155c4'),
  ramp: [50, 34, bar(4, 7, 4, 33, 2.6, PALE), bar(22, 18, 22, 33, 2.6, PALE), bar(2, 6, 34, 28, 3.4, '#5aa9ee'), bar(34, 28, 48, 31, 3.4, '#5aa9ee'), flat(bar, 4, 32, 22, 19, 1.4, WOOD2)],
  marble: [10, 10, oval(5, 5, 4, 4, '#ff6f91', '#d94a70'), spot(3.8, 3.8, 1.1, '#ffffff')],
  plank: [46, 5, bar(2.5, 2.5, 43.5, 2.5, 3.4, '#ff9db3')], pivot: [14, 11, poly([[7, 0.6], [13, 10], [1, 10]], '#ffd84a', INK, '#e5ac25')],
  gong: [26, 38, bar(3, 3, 3, 37, 2.6, WOOD), bar(23, 3, 23, 37, 2.6, WOOD), bar(1.6, 2.4, 24.4, 2.4, 2.8, WOOD)], bell: [15, 16, oval(7.5, 13, 2, 2, '#a8692f'), poly([[7.5, 1], [11, 4], [12, 10], [14, 13], [1, 13], [3, 10], [4, 4]], '#ffd84a', INK, '#e5ac25'), flat(bar, 5.4, 5, 5, 10, 1.3, '#fff3c9')],
  fanbase: [18, 26, bar(9, 10, 9, 23, 2.6, '#a9b8c6'), box(2, 22, 14, 3.4, '#5b6775', '#434d59')], blades: [22, 22, ...range(3, (i) => oval(11 + Math.cos((i * 2 * Math.PI) / 3) * 5.4, 11 + Math.sin((i * 2 * Math.PI) / 3) * 5.4, 4, 4, '#9ddcff', '#5aa9ee')), spot(11, 11, 2.2, '#ffd84a')],
  toycar: [28, 24, bar(13, 2, 13, 15, 1.6, WOOD), poly([[14, 2], [25, 11], [14, 12]], '#ffffff', INK, '#dfe7ee'), box(2, 14, 24, 5.4, '#e8425a', '#b62843'), oval(7, 20, 3, 3, '#3a2530'), oval(21, 20, 3, 3, '#3a2530'), spot(7, 20, 1, '#dfe7ee'), spot(21, 20, 1, '#dfe7ee')],
  gibbet: [30, 44, bar(5, 3, 5, 42, 3, PALE), bar(4, 3, 27, 3, 3, PALE), flat(bar, 6, 12, 15, 4, 1.8, WOOD2), bar(1.6, 42, 12, 42, 2.4, PALE)], anvil: [18, 13, box(3, 1, 12, 5, '#7d8c9b', '#5b6775'), box(6, 5, 6, 3, '#5b6775'), box(2, 8, 14, 4.4, '#7d8c9b', '#5b6775')], candle: [8, 14, box(1.4, 4.6, 5, 9, '#fff7ec', '#e6d3bd'), flat(bar, 4, 4.4, 4, 3, 1, INK)],
  plunger1: [28, 17, box(1, 9, 26, 7, '#5b6775', '#434d59'), oval(14, 7, 8.6, 5.4, '#e8425a', '#b62843'), flat(bar, 9, 4.6, 12, 3.4, 1.4, '#ffb1bf')], plunger2: [28, 17, oval(14, 10, 8.6, 3, '#a8e86a', '#7ccb4c'), box(1, 9, 26, 7, '#5b6775', '#434d59')],
  bigbox1: [44, 40, box(3, 12, 38, 27, '#b98cf0', '#8155c4'), box(1, 7, 42, 8, '#d3b3ff', '#b98cf0'), box(18, 7, 8, 32, '#ffd84a', '#e5ac25'), oval(16, 4, 5, 3, '#ffd84a', '#e5ac25'), oval(28, 4, 5, 3, '#ffd84a', '#e5ac25')], bigbox2: [44, 40, box(3, 12, 38, 27, '#8155c4', '#6a4bb0'), box(18, 12, 8, 27, '#ffd84a', '#e5ac25'), flat(box, 3.6, 12, 37, 3, '#3a2530')],
  party: [46, 52, box(3, 34, 40, 17, '#ff9db3', '#e8738f'), box(9, 20, 28, 15, '#ffffff', '#dfe7ee'), box(15, 9, 16, 12, '#9ddcff', '#5aa9ee'), ...range(6, (i) => spot(7 + i * 6.4, 36, 2.6, '#ffffff')), ...range(4, (i) => spot(13 + i * 6.8, 22, 2.4, '#ff9db3')), ...range(5, (i) => spot(8 + i * 7.4, 45, 1.6, '#e8425a')), bar(23, 9, 23, 4, 1.8, '#ffd84a'), spot(23, 2, 1.7, '#ff9838')],
  gadget: [26, 24, ...range(8, (i) => bar(10, 13, 10 + Math.cos((i * Math.PI) / 4) * 8.4, 13 + Math.sin((i * Math.PI) / 4) * 8.4, 3, '#a9b8c6')), oval(10, 13, 6.4, 6.4, '#a9b8c6', '#7d8c9b'), oval(10, 13, 2.4, 2.4, '#3a2530'), ...range(5, (i) => bar(19.4, 6, 19.4 + Math.cos(i * 1.256) * 4.6, 6 + Math.sin(i * 1.256) * 4.6, 2.2, '#ffd84a')), oval(19.4, 6, 3, 3, '#ffd84a', '#e5ac25')],
};

export const PAINTED = {
  barrel, nosecone: nose, shield1: () => shield(1), shield2: () => shield(2), shield3: () => shield(3), cap1: () => cap(1), cap2: () => cap(2), cap3: () => cap(3),
  ...Object.fromEntries(range(STAGES, (i) => [`wood${i + 1}`, () => wood(i + 1)])),
  ...Object.fromEntries(range(STAGES, (i) => [`spring${i + 1}`, () => leaves('spring', i + 1)])),
  ...Object.fromEntries(['blossom', 'summer', 'autumn1', 'autumn2', 'autumn3', 'snow'].map((look) => [`${look}${STAGES}`, () => leaves(look, STAGES)])),
  ...Object.fromEntries(range(6, (i) => [`heap${i + 1}`, () => pile(i + 1)])),
  sea1: () => sea(['#7cc4f4', '#4a9fe0'], 0), sea2: () => sea(['#5aa9ee', '#2f74bd'], 0.5), storm1: () => sea(['#7d93b8', '#566a92'], 0), storm2: () => sea(['#5f759c', '#3d4f75'], 0.5),
};
