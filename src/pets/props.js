// More small things, put together from shapes: each shape gets its own dark outline, and is a little
// darker below on the right. A drawing is [width, height, ...shapes], from back to front.
const INK = '#3a2530';

const oval = (cx, cy, rx, ry, color, shade = color, line = INK) => ({
  has: (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, color: (x, y) => ((x - cx) / rx + (y - cy) / ry > 0.75 ? shade : color), line,
});
const box = (x0, y0, width, height, color, shade = color, line = INK) => ({
  has: (x, y) => x > x0 && x < x0 + width && y > y0 && y < y0 + height, color: (x, y) => (y > y0 + height - Math.min(3, height / 3) || x > x0 + width - 1 ? shade : color), line,
});
const poly = (points, color, line = INK, shade = color) => {
  const middle = points.reduce((s, [x]) => s + x, 0) / points.length;
  return {
    has: (x, y) => points.reduce((inside, [ax, ay], i) => { const [bx, by] = points[(i || points.length) - 1]; return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !inside : inside; }, false),
    color: (x) => (x > middle ? shade : color), line,
  };
};
const bar = (ax, ay, bx, by, thick, color, line = INK) => {
  const dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy || 1;
  return { has: (x, y) => { const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long)); return Math.hypot(x - ax - dx * k, y - ay - dy * k) <= thick / 2; }, color: () => color, line };
};
/** The same without an outline: spots, eyes, stripes. */
const flat = (make, ...args) => ({ ...make(...args), line: null });
const spot = (x, y, r, color) => flat(oval, x, y, r, r, color);
/** Only where another shape is. */
const within = (shape, color) => ({ has: (x, y) => shape.has(x, y) && Boolean(color(x, y)), color, line: null });

const bytes = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function render([width, height, ...shapes]) {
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

const range = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const RAINBOW = ['#e8425a', '#ff9838', '#ffd84a', '#58b95a', '#5aa9ee', '#b98cf0'];

const ufo = (on) => [38, 22,
  oval(19, 9, 8.5, 7.5, '#c9efff', '#9fd6f2'), oval(19, 8.5, 4.4, 4.6, '#a8e86a', '#7ccb4c', null), spot(17.4, 7.5, 1, INK), spot(20.8, 7.5, 1, INK), flat(bar, 15, 4.5, 14, 7, 1.4, '#ffffff'),
  oval(19, 14.5, 17.5, 4.8, '#dfe7ee', '#a9b8c6'), oval(19, 18, 8, 2, '#8155c4'),
  ...range(5, (i) => spot(6.5 + i * 6.2, 14.5, 1.5, (i + on) % 2 ? '#ffd84a' : '#ff5f8a'))];
const hole = (color, light, dark, turn) => {
  const rim = oval(17, 6, 16, 5, color, color, dark);
  return [34, 12, rim, flat(oval, 17, 6, 12.5, 3.6, dark),
    within(oval(17, 6, 15, 4.6), (x, y) => { const a = Math.atan2((y - 6) * 3.2, x - 17), r = Math.hypot(x - 17, (y - 6) * 3.2); return Math.sin(a * 3 + r * 0.5 + turn * Math.PI) > 0.72 ? light : null; })];
};
const pinata = (torn) => {
  const body = oval(17, 15, 12, 8, '#ff9db3');
  return [34, 32, poly([[25, 12], [33, 5], [32, 21]], '#ffd84a', INK, '#e5ac25'), // a paper whale
    body, within(body, (x, y) => RAINBOW[(Math.floor((x + Math.sin(y * 1.6)) / 4) + 6) % 6]),
    oval(8, 14, 6.5, 6.5, '#ffffff', '#dfe7ee'), spot(7, 13, 1.3, INK), spot(11, 16, 1.2, '#ff9db3'), bar(4, 17, 7, 17.5, 1.2, INK, null),
    bar(17, 2, 17, 7, 1.6, '#d99a55'), ...range(5, (i) => flat(bar, 10 + i * 3.6, 23, 9.5 + i * 3.8, 28 + (i % 2) * 2, 1.7, RAINBOW[(i * 2) % 6])),
    ...(torn ? [poly([[15, 8], [18, 14], [16, 17], [20, 22], [21, 16], [19, 13], [21, 8]], INK, null)] : [])];
};
const disco = (turn) => {
  const ball = oval(12, 14, 10.5, 10.5, '#c3ccf0');
  return [24, 26, bar(12, 0, 12, 4, 1.6, '#a9b8c6'), ball, within(ball, (x, y) => {
    const row = Math.floor(y / 3), col = Math.floor((x - 12) / Math.max(0.35, Math.sqrt(1 - ((y - 14) / 11) ** 2)) / 3 + 20 + turn);
    return Math.floor(y) % 3 === 0 ? '#8c93c9' : ['#ffffff', '#c3ccf0', '#ff9db3', '#9ddcff', '#dfe7ee', '#ffe58a', '#b98cf0'][(row * 5 + col * 3) % 7];
  }), flat(bar, 6, 9, 8, 7, 1.8, '#ffffff')];
};
const snowman = (stage) => [30, 44,
  ...(stage > 2 ? [bar(6, 24, 0, 17, 1.6, '#8b5e3c', null), bar(24, 24, 30, 16, 1.6, '#8b5e3c', null)] : []),
  oval(15, 34, 11.5, 9, '#ffffff', '#cfe3f5', '#7f9fc4'), ...(stage > 1 ? [oval(15, 23, 8.5, 7, '#ffffff', '#cfe3f5', '#7f9fc4')] : []),
  ...(stage > 2 ? [oval(15, 13, 6.8, 6.4, '#ffffff', '#cfe3f5', '#7f9fc4'), bar(9, 18.5, 21, 18.5, 2.6, '#e8425a'), box(18, 19, 3, 6, '#e8425a', '#b62843'), spot(13, 12, 1.1, INK), spot(18, 12, 1.1, INK), poly([[15, 13], [23, 15], [15, 16]], '#ff9838', null), spot(11, 15, 1, '#ff9db3'), spot(15, 24, 1, INK), spot(15, 28, 1, INK), box(8, 6, 14, 1.8, '#8155c4'), box(11, 1, 8, 5, '#b98cf0', '#8155c4')] : [])];
const duck = (foot) => [32, 32,
  box(foot ? 9 : 11, 27, 6, 3, '#ff9838', '#d96f1c'), box(foot ? 18 : 16, 27, 6, 3, '#ff9838', '#d96f1c'),
  bar(3, 14, 9, 17, 2, '#a9b8c6'), oval(3, 12, 2.4, 2.8, '#dfe7ee', '#a9b8c6'), poly([[4, 14], [12, 17], [8, 25]], '#ffd84a', INK),
  oval(15, 20, 11, 8, '#ffd84a', '#e5ac25'), oval(13, 20, 5, 3.6, '#ffe58a', '#e5ac25', '#c98a1c'), oval(22, 10, 7, 7, '#ffd84a', '#e5ac25'),
  poly([[27, 9], [32, 11], [27, 14]], '#ff9838', INK), spot(23.5, 8.5, 1.4, INK), spot(23.9, 8, 0.6, '#ffffff'), spot(20.5, 12, 1.4, '#ff9db3')];
const bigball = () => {
  const ball = oval(19, 19, 17.6, 17.6, '#ffffff');
  return [38, 38, ball, within(ball, (x, y) => { const a = Math.floor(((Math.atan2(y - 19, x - 19) + Math.PI) / (2 * Math.PI)) * 8); return Math.hypot(x - 19, y - 19) < 3.6 ? '#ffd84a' : a % 2 ? '#fff7ec' : ['#ff6f91', '#5aa9ee', '#58b95a', '#ff9838'][a / 2]; }), flat(bar, 10, 10, 13, 7.5, 2.4, '#ffffff')];
};
const house = (width, height, color, shade, roof) => [width + 4, height + 8,
  box(2, 8, width, height, color, shade), poly([[0, 9], [width / 2 + 2, 1], [width + 4, 9]], roof),
  ...range(Math.floor((height - 9) / 7), (r) => range(Math.floor((width - 3) / 6), (c) => box(5 + c * 6, 12 + r * 7, 3, 3.6, (r + c) % 3 ? '#ffe58a' : '#7fb7e6', undefined, null))).flat(), box(width / 2, height + 2, 5, 6, '#8b5e3c')];
const rocket = () => [36, 58,
  poly([[8, 34], [1, 50], [10, 47]], '#ff6f91', INK, '#d94a70'), poly([[28, 34], [35, 50], [26, 47]], '#ff6f91', INK, '#d94a70'),
  oval(18, 28, 10.5, 25, '#fff7ec', '#e6d3bd'), within(oval(18, 28, 10.5, 25), (x, y) => (y < 14 ? '#ff6f91' : y > 40 && y < 43 ? '#5aa9ee' : null)),
  oval(18, 24, 5.4, 5.4, '#9ddcff', '#5aa9ee'), flat(bar, 15.5, 23, 17, 21, 1.4, '#ffffff'), box(12, 50, 12, 4, '#a9b8c6', '#7d8c9b'), flat(bar, 9, 47, 27, 34, 1.6, '#d99a55')]; // held together with tape
const fire = (k) => [18, 22, poly([[1, 0], [17, 0], [k ? 11 : 7, 21]], '#ff6a3c', null), poly([[4, 0], [14, 0], [k ? 8 : 10, 15]], '#ffd84a', null), poly([[7, 0], [11, 0], [9, 8]], '#ffffff', null)];
const DIGITS = { 1: ['.#.', '##.', '.#.', '.#.', '###'], 0: ['###', '#.#', '#.#', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '###'], 3: ['###', '..#', '.##', '..#', '###'] };
const card = (text, color) => [17, 22, bar(8.5, 14, 8.5, 22, 1.8, '#8b5e3c'), box(1, 1, 15, 13, '#ffffff', '#dfe7ee'),
  ...[...text].map((d, i) => ({ has: (x, y) => DIGITS[d][Math.floor((y - 3.5) / 1.6)]?.[Math.floor((x - (text.length > 1 ? 2.5 + i * 6.5 : 6)) / 1.7)] === '#', color: () => color, line: null }))];
const glow = (color, width, height) => [width, height, { ...flat(oval, width / 2, height / 2, width / 2, height / 2, color), alpha: 120 }, { ...flat(oval, width / 2, height / 2, width / 3.2, height / 3.2, '#ffffff'), alpha: 110 }];
const cloud = () => [34, 20, oval(8, 12, 7, 6, '#ffffff', '#cfe3f5', '#7f9fc4'), oval(26, 12, 7, 6, '#ffffff', '#cfe3f5', '#7f9fc4'), oval(17, 9, 9, 8, '#ffffff', '#ffffff', '#7f9fc4'), flat(box, 7, 9, 20, 9, '#ffffff', '#cfe3f5'), flat(box, 7, 18, 20, 1, '#7f9fc4'),
  spot(12.5, 10, 1.3, INK), spot(20.5, 10, 1.3, INK), spot(10, 13, 1.4, '#9ddcff'), spot(23, 13, 1.4, '#9ddcff'), flat(bar, 15, 13, 18, 13, 1.3, INK)];

const gum = () => [40, 74, bar(20, 73, 20, 34, 6, '#f0e6d6'), bar(20, 40, 10, 24, 3.4, '#f0e6d6'), bar(20, 38, 31, 22, 3.4, '#f0e6d6'), flat(bar, 21.6, 72, 21.6, 40, 1.4, '#cbbba6'), flat(bar, 18, 62, 20, 60, 1.2, '#cbbba6'), flat(bar, 18.4, 50, 20.6, 48.6, 1.2, '#cbbba6'),
  oval(10, 20, 9, 7.5, '#8fc49a', '#6ba67c'), oval(30, 18, 9, 7.5, '#8fc49a', '#6ba67c'), oval(20, 11, 11, 9.5, '#a5d6ac', '#7db78b'), ...[[14, 8], [23, 7], [8, 18], [31, 15], [19, 14], [27, 21]].map(([x, y]) => flat(bar, x, y, x + 2.4, y + 1.4, 1.2, '#d3efd3'))];
/** Spokes, and more rings as it grows. */
const web = (rings) => {
  const line = '#b9c4dc', at = (i, r) => [22 + Math.cos((i / 8) * 2 * Math.PI + 0.2) * r, 22 + Math.sin((i / 8) * 2 * Math.PI + 0.2) * r];
  return [44, 44, ...range(8, (i) => flat(bar, 22, 22, ...at(i, 20), 1, line)), ...range(rings * 2, (k) => range(8, (i) => flat(bar, ...at(i, 3 + k * 3.1), ...at(i + 1, 3 + k * 3.1), 1, line))).flat()];
};

const cup = (x, y) => [oval(x + 4.4, y, 1.9, 1.9, '#ffffff'), poly([[x - 4, y - 3], [x + 4, y - 3], [x + 2.4, y + 3], [x - 2.4, y + 3]], '#ffffff', INK, '#dfe7ee'), flat(box, x - 3, y - 3, 6, 1, '#a8692f'), flat(box, x - 2, y, 4, 1, '#ff9db3')];
/** With a cloth, a pot of tea and a biscuit. His cup is on it, or in his hand. */
const teatable = (full) => [34, 30,
  bar(17, 20, 17, 28, 2.6, '#a8692f'), bar(11, 28.4, 23, 28.4, 1.8, '#a8692f'), poly([[3, 16], [31, 16], [29, 22], [24, 20], [17, 23], [10, 20], [5, 22]], '#ffffff', INK, '#dfe7ee'), flat(bar, 5, 17.6, 29, 17.6, 1, '#ff9db3'),
  bar(17, 11, 21, 7, 1.8, '#9ddcff'), oval(7, 10.5, 2.6, 2.8, '#9ddcff'), flat(oval, 7, 10.5, 1.2, 1.4, '#ffffff'), oval(12.5, 11, 5, 4.4, '#9ddcff', '#5aa9ee'), oval(12.5, 5.8, 1.3, 1.3, '#ffd84a'),
  ...(full ? cup(26, 12) : [oval(26, 14.6, 4, 1, '#ffffff')])];

const DRAWINGS = {
  // toys
  ufo1: ufo(0), ufo2: ufo(1),
  hole1: hole('#38d6c4', '#c9fff4', '#17395c', 0), hole1b: hole('#38d6c4', '#c9fff4', '#17395c', 1), hole2: hole('#ff7ac0', '#ffe0f2', '#4c1f5e', 0), hole2b: hole('#ff7ac0', '#ffe0f2', '#4c1f5e', 1),
  cannon: [36, 28, bar(13, 17, 26, 7, 11, '#6f7fd6'), bar(24, 8.5, 29, 4.7, 13, '#8f9df0'), flat(bar, 12, 13, 21, 6, 2, '#b9c3ff'), flat(oval, 28.5, 5, 2.6, 4.6, '#2a2440'), spot(16, 16, 1.6, '#ffd84a'), bar(5, 14, 8, 17, 1.6, '#d99a55'), oval(13, 20, 7, 7, '#d99a55', '#a8692f'), oval(13, 20, 3.8, 3.8, '#ffe0b0', '#d99a55'), spot(13, 20, 1.4, INK)],
  pinata: pinata(false), pinata2: pinata(true), disco1: disco(0), disco2: disco(1), snowcloud: cloud(),
  snowman1: snowman(1), snowman2: snowman(2), snowman3: snowman(3), snowball: [9, 9, oval(4.5, 4.5, 3.6, 3.6, '#ffffff', '#cfe3f5', '#7f9fc4')],
  skateboard: [32, 9, oval(8, 6.5, 2.2, 2.2, '#ffd84a', '#e5ac25'), oval(24, 6.5, 2.2, 2.2, '#ffd84a', '#e5ac25'), bar(2.5, 2, 6, 3.6, 2.4, '#ff6f91'), bar(29.5, 2, 26, 3.6, 2.4, '#ff6f91'), bar(6, 3.6, 26, 3.6, 2.4, '#ff6f91'), flat(bar, 9, 3.4, 23, 3.4, 1, '#ffd0dc')],
  magichat: [30, 22, box(7, 8, 16, 13, '#6a4bb0', '#4c3388'), box(7, 9, 16, 3.4, '#ffd84a', '#e5ac25'), oval(15, 6, 13, 3.6, '#8155c4', '#6a4bb0'), flat(oval, 15, 6, 8.5, 1.9, '#241a3d'), poly([[15, 13], [16.4, 16], [19, 16.3], [17, 18], [17.6, 20.5], [15, 19], [12.4, 20.5], [13, 18], [11, 16.3], [13.6, 16]], '#ffe58a', null)],
  duck1: duck(0), duck2: duck(1), duckling: [14, 13, oval(6, 8.5, 5, 3.8, '#ffe58a', '#ffd84a'), oval(9, 4.8, 3.4, 3.4, '#ffe58a', '#ffd84a'), spot(10, 4.4, 0.8, INK), flat(bar, 12, 5, 13.4, 5.4, 1.4, '#ff9838')],
  egg: [11, 13, oval(5.5, 7, 4.4, 5.4, '#fff7ec', '#e6d3bd'), spot(4, 5, 1, '#9ddcff'), spot(7, 8, 1, '#ff9db3'), spot(4.6, 9.6, 0.8, '#ffd84a')],
  bigball: bigball(),
  snowflake: [5, 5, flat(box, 0, 2, 5, 1, '#8fc4f0'), flat(box, 2, 0, 1, 5, '#8fc4f0'), flat(box, 2, 2, 1, 1, '#ffffff')],
  // treats
  popcorn: [14, 17, oval(4, 5, 2.8, 2.8, '#fff3c9', '#ffe08a'), oval(10, 5, 2.8, 2.8, '#fff3c9', '#ffe08a'), oval(7, 3.6, 2.8, 2.8, '#fffbe8', '#ffe08a'), poly([[1.5, 7], [12.5, 7], [11, 16], [3, 16]], '#ffffff'), ...[3, 7, 11].map((x) => flat(bar, x, 8, 7 + (x - 7) * 0.7, 15, 1.7, '#e8425a'))],
  popped: [6, 6, oval(3, 3, 2.2, 2, '#fff3c9', '#ffd84a', '#c98a1c')],
  lemon: [14, 11, oval(7, 5.5, 5, 4.2, '#ffe64a', '#e5c425'), box(11, 4.4, 2, 2.2, '#ffe64a', '#e5c425'), flat(bar, 5, 4, 6.4, 3, 1.4, '#ffffff'), bar(1, 5.5, 2.2, 5.5, 1.6, '#58b95a')],
  fizz: [13, 19, bar(7, 8, 10.5, 1.4, 1.6, '#ff6f91'), poly([[1.5, 6.5], [11.5, 6.5], [10, 17.5], [3, 17.5]], '#ff9838', INK, '#e87d1c'), flat(box, 2, 6.5, 9, 2.6, '#fff3e0'), spot(5, 11, 0.9, '#ffe0a8'), spot(8, 13, 0.9, '#ffe0a8'), spot(6, 15, 0.8, '#ffe0a8')],
  bigcake: [17, 16, poly([[1, 9], [12, 4], [16, 8], [16, 15], [1, 15]], '#ffe0b0', INK, '#f0c890'), flat(box, 1.5, 11, 14.5, 1.8, '#e8425a'), poly([[1, 9], [12, 4], [16, 8], [16, 9.4], [1, 9.4]], '#ffffff', null), oval(10, 3.8, 2.4, 2.4, '#e8425a', '#b62843')],
  tinytea: [15, 12, oval(12, 6, 2.2, 2.4, '#ffffff'), spot(12, 6, 1, '#b7e3d8'), poly([[1.5, 3], [11.5, 3], [9.5, 10.5], [3.5, 10.5]], '#ffffff', INK, '#dfe7ee'), flat(oval, 6.5, 3.4, 4.4, 1, '#58b95a'), spot(5, 6.6, 1, '#ff9db3'), spot(8, 7.4, 1, '#ff9db3')],
  jelly: [15, 12, poly([[4, 2], [11, 2], [14, 10.5], [1, 10.5]], '#ff7ac0', INK, '#e0559f'), flat(bar, 5, 4, 4, 7.5, 1.5, '#ffd0ea'), spot(9, 7, 0.9, INK), spot(6.4, 7, 0.9, INK)],
  antennas: [15, 9, bar(7.5, 8, 2.5, 3, 1.2, '#7ccb4c', null), bar(7.5, 8, 12.5, 3, 1.2, '#7ccb4c', null), oval(2.6, 2.8, 1.7, 1.7, '#ffd84a'), oval(12.4, 2.8, 1.7, 1.7, '#ffd84a')],
  // games
  chair: [18, 24, bar(4, 13, 3.6, 23, 2, '#a8692f'), bar(14, 13, 14.4, 23, 2, '#a8692f'), box(3, 2, 12, 9, '#ff9db3', '#e8738f'), box(2, 12, 14, 3.4, '#ffd84a', '#e5ac25')],
  pillow: [17, 12, poly([[1, 1], [8.5, 2.2], [16, 1], [15, 6], [16, 11], [8.5, 9.8], [1, 11], [2, 6]], '#c9e6ff', INK, '#a5cdf0'), spot(5.5, 6, 0.9, '#ffffff'), spot(11, 5, 0.9, '#ffffff'), spot(8.5, 8, 0.8, '#ffffff')],
  feather: [6, 4, flat(bar, 0.8, 3, 5, 1, 1.7, '#ffffff'), flat(bar, 0.6, 3.4, 3, 2.2, 0.8, '#a9b8c6')],
  loco: [36, 26, box(24, 2, 5, 9, '#5aa9ee', '#2f74bd'), box(22.5, 1, 8, 3, '#ffd84a', '#e5ac25'), box(16, 10, 17, 10, '#d99a55', '#a8692f'), box(2, 7, 14, 13, '#d99a55', '#a8692f'), flat(box, 20, 13, 9, 1.4, '#e8b87a'), spot(31, 14, 1.6, '#ffe58a'), poly([[31, 19], [36, 23], [30, 23]], '#e8425a'), ...[7, 18, 27].map((x) => oval(x, 21.5, 3.4, 3.4, '#ff6f91', '#d94a70')), ...[7, 18, 27].map((x) => spot(x, 21.5, 1, '#ffffff'))],
  wagon: [28, 20, box(2, 4, 24, 10, '#d99a55', '#a8692f'), flat(box, 3, 7, 22, 1.4, '#e8b87a'), ...[7, 21].map((x) => oval(x, 15.5, 3.2, 3.2, '#5aa9ee', '#2f74bd')), ...[7, 21].map((x) => spot(x, 15.5, 1, '#ffffff'))],
  house1: house(15, 22, '#ffb1a0', '#e8907e', '#b98cf0'), house2: house(21, 36, '#9ddcff', '#74bde6', '#ff6f91'), house3: house(15, 29, '#c9efae', '#a3d485', '#ff9838'),
  rocket: rocket(), rocketfire1: fire(0), rocketfire2: fire(1),
  planet: [34, 22, oval(17, 11, 9, 9, '#ffb876', '#f0924a'), flat(bar, 11, 8, 22, 6.5, 1.8, '#ffd9a8'), flat(bar, 10, 14, 20, 13.4, 1.6, '#ffd9a8'), bar(2, 15, 32, 7, 2.2, '#b98cf0'), within(oval(17, 11, 9, 9), (x, y) => (y < 10 && x > 10 && x < 24 ? (Math.abs(y - 6.5) < 1 ? '#ffd9a8' : '#ffb876') : null))],
  earth: [22, 22, oval(11, 11, 9.6, 9.6, '#5aa9ee', '#2f74bd'), flat(oval, 8, 8, 4.4, 3.4, '#58b95a'), flat(oval, 14, 14, 3.6, 2.8, '#58b95a'), flat(oval, 15, 6, 2, 1.4, '#ffffff')],
  tile: [12, 19, box(1.5, 1.5, 9, 16, '#fff7ec', '#e6d3bd'), flat(bar, 3, 9.5, 9, 9.5, 1, INK), spot(6, 5.4, 1.2, INK), spot(4, 12, 1, INK), spot(8, 15, 1, INK)],
  knot: [18, 14, bar(1.5, 5, 16.5, 9, 2.8, '#d99a55'), oval(9, 7, 3.6, 3.6, '#ffe0b0', '#d99a55'), box(7.6, 9, 3, 4.4, '#e8425a', '#b62843')],
  card10: card('10', '#58b95a'), card9: card('9', '#2f74bd'), card3: card('3', '#e8425a'),
  // the bush
  gumtree1: [40, 74, bar(20, 73, 20, 62, 3, '#e8dccb'), oval(20, 59, 5, 4, '#8fc49a', '#6ba67c')],
  gumtree2: [40, 74, bar(20, 73, 20, 40, 5, '#e8dccb'), oval(15, 38, 8, 6, '#8fc49a', '#6ba67c'), oval(26, 34, 8, 7, '#9fd0a6', '#6ba67c')],
  gumtree3: gum(), gumleaf: [8, 5, flat(oval, 4, 2.5, 3.6, 1.6, '#8fc49a', '#6ba67c')],
  silk: [1, 1, flat(box, -1, -1, 3, 3, '#b9c4dc')],
  web1: web(1), web2: web(2), web3: web(3),
  wattle: [10, 12, flat(bar, 5, 11, 5, 5, 1.2, '#6fb36a'), oval(3, 5, 2, 2, '#ffd23f', '#e5ac25'), oval(7, 5, 2, 2, '#ffd23f', '#e5ac25'), oval(5, 2.8, 2, 2, '#ffe58a', '#ffd23f')],
  bat: [8, 26, bar(4, 2, 4, 8, 2.4, '#5aa9ee'), box(1, 8, 6, 17, '#f0d29a', '#d9b06c')],
  wicket: [14, 24, ...[2.5, 7, 11.5].map((x) => bar(x, 3, x, 23, 1.8, '#f0d29a')), bar(2, 1.8, 12, 1.8, 1.4, '#d9b06c')],
  cricketball: [9, 9, oval(4.5, 4.5, 3.4, 3.4, '#e8425a', '#b62843'), flat(bar, 3, 3, 6, 6, 0.9, '#ffffff')],
  teatable1: teatable(true), teatable2: teatable(false), teacup: [13, 10, ...cup(5.5, 5)],
  cane: [8, 24, bar(4, 4, 4, 22, 2, '#4b3a34'), oval(4, 3, 2.4, 2.4, '#ffd84a', '#e5ac25'), flat(box, 3, 20, 2, 3, '#dfe7ee')],
  rose: [9, 16, flat(bar, 4.5, 15, 4.5, 7, 1.4, '#58b95a'), flat(oval, 6.5, 11, 1.8, 1, '#58b95a'), oval(4.5, 4.4, 3.4, 3.4, '#e8425a', '#b62843'), flat(bar, 3.6, 4.4, 5.6, 3.6, 1, '#ff9db3')],
  spot1: glow('#ff6f91', 34, 8), spot2: glow('#ffd84a', 34, 8), spot3: glow('#5aa9ee', 34, 8), spot4: glow('#a8e86a', 34, 8),
};

/** Light from above, in slices of 12, wider and wider. */
const beam = (i, color, stripe) => { const top = 7 + i * 2.2; return [Math.ceil((top + 3) * 2), 12, { has: (x, y) => Math.abs(x - Math.ceil(top + 3)) < top + y * 0.183, color: (x, y) => ((y + i * 12) % 8 < 2 ? stripe : color), line: null, alpha: 105 }]; };
export const BEAMS = 9;
for (let i = 0; i < BEAMS; i++) { DRAWINGS[`beam${i}`] = beam(i, '#c9ff9a', '#ffffff'); DRAWINGS[`light${i}`] = beam(i, '#fff0a8', '#fff0a8'); }

export const PROPS = Object.keys(DRAWINGS);
export const propSprite = (name) => (DRAWINGS[name] ? render(DRAWINGS[name]) : null);
