// The pixel art. A pet is put together from parts for each pose, so that every animation works
// for every pet. No DOM in here: a sprite is { width, height, data } with RGBA bytes.

import { ghost, ninja, robot, slime, topping } from './creatures.js';
import { kangaroo, koala } from './australians.js';
import { gentleman } from './gentleman.js';
import { redback } from './redback.js';
import { PROPS, propSprite } from './props.js';
import { artSprite, isArt } from './projects/gallery.js';

export const GRID = 48;            // sprites are square
export const FOOT = { x: 24, y: 42 }; // the point of a sprite that stands on the ground

const LOOKS = {
  cat: {
    base: '#f8ab55', dark: '#e58c3b', pale: '#fff1dc', mark: '#d0702b', inner: '#f8b0a8', soft: '#b5602a', line: '#4a2a1f', blush: '#f58e7c', nose: '#d9596a',
  },
  dog: {
    base: '#f7e6ca', dark: '#dec39b', pale: '#fffaf0', mark: '#ad7349', inner: '#8f5a38', soft: '#b08a62', line: '#46301f', blush: '#f5a58c', nose: '#46301f',
  },
  bunny: {
    base: '#fdf8f7', dark: '#e0d3dc', pale: '#ffffff', mark: '#efe3ea', inner: '#f9b7c6', soft: '#b9a3b3', line: '#5d4858', blush: '#fbb0c0', nose: '#ee8199',
  },
  dragon: {
    base: '#63cfae', dark: '#41ac90', pale: '#fff3cf', mark: '#2f8f7c', inner: '#ff9a76', soft: '#2f8272', line: '#1d4242', blush: '#ff9d8c', nose: '#2f8272', iris: '#ff9a4a',
  },
  fox: {
    base: '#ab9cf0', dark: '#8b7ad8', pale: '#fdf6ff', mark: '#ffe08a', inner: '#f4b6e2', soft: '#6f5fbd', line: '#33285c', blush: '#ff9fd0', nose: '#4a3a80', iris: '#5fd0f5',
  },
  axolotl: {
    base: '#ffbccb', dark: '#f297ae', pale: '#fff0ee', mark: '#e85f8a', inner: '#ff7fa3', soft: '#cf6f8c', line: '#63304a', blush: '#ff7f9f', nose: '#d9688a', iris: '#b06ae8',
  },
  lamb: {
    base: '#fbe6d2', dark: '#e6c8ae', pale: '#ffffff', mark: '#c4e3f8', inner: '#f6b9b0', soft: '#86a9c9', line: '#40506e', blush: '#ff9f98', nose: '#a8685a', iris: '#4a9be8',
  },
  penguin: {
    base: '#4a6a94', dark: '#36507a', pale: '#ffffff', mark: '#5f82ae', inner: '#ffb638', soft: '#24375a', line: '#1b2742', blush: '#ffa9a0', nose: '#ffb638',
  },
  slime: { // melon soda
    base: '#a8e86a', dark: '#7ccb4c', pale: '#d9f7a6', soft: '#5fa53c', line: '#2f6b33', blush: '#ff9d8c', nose: '#5fa53c', iris: '#2f9b57',
    fizz: '#effcd0', shine: '#ffffff', cream: '#fffaf0', creamy: '#ecdcc8', cherry: '#f0445c', cherries: '#c02c48', stalk: '#6b8f3a',
  },
  ghost: {
    base: '#f3efff', dark: '#d3c8f6', pale: '#ffffff', mark: '#4fb4f7', inner: '#bdeaff', soft: '#a597dc', line: '#5b4c94', blush: '#ff9fc4', nose: '#a597dc', iris: '#8a6cf0',
    thin: '#b9adee', star: '#ffc94a',
  },
  robot: {
    base: '#f7f8fc', dark: '#cfd6e6', soft: '#8f9ab5', line: '#2a3350', glass: '#1d2b4a', glare: '#4a6390', light: '#74f3e6', lamp: '#ffe066',
    red: '#ff7d5c', red2: '#df5f42', metal: '#9aa6c0', teal: '#45c4b8', fire: '#ffab3d',
  },
  ninja: {
    base: '#4b4a72', dark: '#37365a', pale: '#fff0dc', mark: '#5f5e8c', inner: '#f8aeb0', soft: '#2a2948', line: '#1c1a30', blush: '#ff9a8c', nose: '#d9717a', iris: '#d9663a',
    fur: '#eeb272', scarf: '#ee4a5a', scarf2: '#c23048', gold: '#e8b84a',
  },
};
Object.assign(LOOKS, {
  kangaroo: {
    base: '#d9925a', dark: '#b87243', pale: '#ffe9cf', mark: '#a55f35', inner: '#f7b3a0', soft: '#8a4f2e', line: '#432419', blush: '#ff9478', nose: '#3a2020', pouch: '#ecc9a4',
  },
  koala: {
    base: '#b4bccb', dark: '#929cb0', pale: '#f6f7fb', mark: '#7f8aa0', inner: '#f6c3cb', soft: '#717b92', line: '#343a4d', blush: '#ffa3ad', nose: '#3a3a4a', shine: '#8f93a8',
  },
  spider: {
    base: '#2a2a31', dark: '#19191e', pale: '#f6f6fa', mark: '#e5222d', inner: '#ff9aa0', soft: '#19191e', line: '#0b0b0e', blush: '#ff6f7a', nose: '#ff9aa0', iris: '#ff5a66',
    lit: '#4a4a55', edge: '#0f0f13', shirt: '#3a3640', hem: '#b01822', tash: '#50505c', grey: '#a5a5b0', sole: '#8d8d98',
    // Black on black would be hard to see when she is dressed up as somebody else.
    coat: { base: '#5c5c68', dark: '#45454f', soft: '#2c2c33', line: '#1a1a1e', mark: '#e5222d' },
  },
  book: {
    base: '#e51e2a', dark: '#bd1622', pale: '#ffffff', mark: '#e51e2a', inner: '#ffc9c4', soft: '#8e0f1a', line: '#000051', blush: '#ff9d8c', nose: '#000051', iris: '#4f7fe0',
    limb: '#2b3590', shoe: '#1b2270', tear: '#7cc8f5', tongue: '#ff8f98',
  },
});
/** What can be seen through, and how much of it is there. */
const CLEAR = { slime: { base: 205, dark: 220, pale: 225 }, ghost: { base: 235, dark: 215, thin: 150 } };
const INK = '#2b1d22', SHINE = '#ffffff', TONGUE = '#f0788a', BOOK = '#3f7fd0', PAGE = '#fff8e6', TEAR = '#7cc8f5';

/** How a pet can look. Whatever a pose leaves out is as here. */
const NEUTRAL = {
  body: 'stand', // stand, sit, lie, hang, climb, back
  step: 0,       // 1 to 4: busy feet
  walk: 0,       // 1 to 8: walking
  run: 0,        // 1 to 6: at a gallop
  bob: 0,        // head and body up by this much
  headX: 0, headY: 0,
  eyes: 'open',  // open, shut, happy, wide, half, sad, dizzy, love
  lookX: 0, lookY: 0,
  mouth: 'smile', // smile, open, tongue, chew, flat, wow
  tail: 0,       // -1, 0, 1, 2
  ears: 0,       // 1: back
  paw: '',       // wave, wave2, lick, up
  pawX: 0, pawY: 0, // on its way there
  prop: '',      // book
  as: '',        // disguised as another pet
  wings: 0,      // 1: up, 2: down
};

class Canvas {
  constructor() { this.pixels = new Array(GRID * GRID).fill(null); }

  get(x, y) { return x < 0 || y < 0 || x >= GRID || y >= GRID ? null : this.pixels[y * GRID + x]; }

  /** Paint a part. Where it covers earlier parts it gets a soft edge, so that it stands out from them. */
  part(edge, draw) {
    const found = new Map();
    const dot = (x, y, color) => {
      const px = Math.round(x) + FOOT.x, py = Math.round(y) + FOOT.y;
      if (px >= 1 && py >= 1 && px < GRID - 1 && py < GRID - 1) found.set(py * GRID + px, color);
    };
    draw(new Brush(dot));
    if (edge) {
      for (const at of found.keys()) {
        for (const next of [at - 1, at + 1, at - GRID, at + GRID]) if (!found.has(next) && this.pixels[next]) this.pixels[next] = edge;
      }
    }
    for (const [at, color] of found) this.pixels[at] = color;
  }

  outline(color) {
    const before = [...this.pixels];
    for (let y = 1; y < GRID - 1; y++) {
      for (let x = 1; x < GRID - 1; x++) {
        const at = y * GRID + x;
        if (!before[at] && (before[at - 1] || before[at + 1] || before[at - GRID] || before[at + GRID])) this.pixels[at] = color;
      }
    }
  }

  /** `clear`: how opaque some colours are. */
  image(clear = {}) {
    const data = new Uint8ClampedArray(GRID * GRID * 4);
    this.pixels.forEach((c, i) => {
      if (!c) return;
      const n = parseInt(c.slice(1), 16);
      data.set([n >> 16, (n >> 8) & 255, n & 255, clear[c] ?? 255], i * 4);
    });
    return { width: GRID, height: GRID, data };
  }
}

/** Shapes in pixels around the foot point: x to the right, y down, so that most of a pet is at negative y. */
class Brush {
  constructor(dot) { this.dot = dot; }

  rect(x, y, width, height, color) {
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) this.dot(x + i, y + j, color);
  }

  oval(cx, cy, rx, ry, color, shade = null, from = 0.45) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy > 1) continue;
        this.dot(x, y, shade && dy - dx * 0.25 > from ? shade : color);
      }
    }
  }

  /** Rows of characters, each standing for a colour; a space or dot leaves it open. */
  rows(x, y, rows, colors) {
    rows.forEach((row, j) => [...row].forEach((c, i) => { if (colors[c]) this.dot(x + i, y + j, colors[c]); }));
  }

  line(points, width, color) {
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
      for (let k = 0; k <= n; k++) this.rect(Math.round(ax + ((bx - ax) * k) / n), Math.round(ay + ((by - ay) * k) / n), width, width, color);
    }
  }
}

// -------------------------------------------------------------------- faces

function eye(b, x, y, kind, lookX, lookY, second, iris) {
  const at = (rows, dx = 0, dy = 0) => b.rows(x + dx, y + dy, rows, { k: INK, w: SHINE, r: '#ee4f6b', t: TEAR, i: iris });
  switch (kind) {
    case 'shut': at(['kkk'], 0, 2); break;
    case 'happy': at(['.k.', 'k.k'], 0, 1); break;
    case 'half': at(['kkk', '.kk'], 0, 1); break;
    case 'dizzy': at(['k.k', '.k.', 'k.k']); break;
    case 'love': at(['r.r', 'rrr', '.r.']); break;
    case 'wide': at(['wkkk', 'kkkk', 'kkkk', 'kkkw'], lookX, lookY); break;
    case 'sad': at(second ? ['k..', 'wkk', 'kkk'] : ['..k', 'wkk', 'kkk', 't..'], lookX, lookY); break;
    default: at(iris ? ['.kk.', 'wwkk', 'wkkk', 'kkik', '.kk.'] : ['wkk', 'kkk', 'kkk', 'kkk'], lookX, lookY - (iris ? 1 : 0));
  }
}

function mouth(b, x, y, kind) {
  const at = (rows) => b.rows(x, y, rows, { k: INK, p: TONGUE });
  switch (kind) {
    case 'open': at(['kkk', 'kpk', '.k.']); break;
    case 'wow': at(['.k.', 'k.k', '.k.']); break;
    case 'tongue': at(['kkk', '.pp', '.pp']); break;
    case 'chew': at(['.kk', 'k..']); break;
    case 'flat': at(['kkk']); break;
    default: at(['k.k', '.k.']);
  }
}

/** The face looks a little to the right, the way the pet is going. */
function face(c, look, pose, x, y, { nose = true, gap = 7, low = 0 } = {}) {
  c.part(null, (b) => {
    b.rect(x - 5, y + 2, 2, 1, look.blush);
    b.rect(x + gap - 1, y + 2, 2, 1, look.blush);
    eye(b, x - 4, y - 2, pose.eyes, pose.lookX, pose.lookY, false, look.iris);
    eye(b, x - 4 + gap, y - 2, pose.eyes, pose.lookX, pose.lookY, true, look.iris);
    if (nose) {
      b.rect(x, y + 1, 2, 1, look.nose);
      mouth(b, x - 1, y + 2 + low, pose.mouth);
    }
  });
}

// ----------------------------------------------- cat, dog and bunny

const HEAD = { stand: [4, -15], sit: [2, -18], lie: [6, -8], hang: [1, -23], climb: [2, -20], back: [8, -6] };

/** Where heads are for each posture, and paws beside the head for what they do. */
export const HEADS = {
  other: HEAD,
  penguin: { stand: [1, -20], sit: [1, -18], lie: [6, -9], hang: [1, -20], climb: [1, -20], back: [6, -9] },
  slime: { stand: [0, -10], sit: [0, -9], lie: [0, -6], hang: [0, -12], climb: [1, -12], back: [0, -6] },
  ghost: { stand: [0, -16], sit: [0, -15], lie: [4, -11], hang: [0, -18], climb: [1, -18], back: [4, -11] },
  robot: { stand: [0, -23], sit: [0, -20], lie: [6, -9], hang: [0, -23], climb: [0, -22], back: [6, -9] },
  ninja: { stand: [1, -19], sit: [1, -17], lie: [6, -9], hang: [1, -20], climb: [1, -20], back: [6, -9] },
  kangaroo: { stand: [5, -23], sit: [4, -21], lie: [8, -9], hang: [3, -23], climb: [2, -21], back: [8, -8] },
  koala: { stand: [1, -19], sit: [1, -17], lie: [6, -9], hang: [1, -20], climb: [1, -20], back: [6, -9] },
  spider: { stand: [0, -30], sit: [0, -22], lie: [11, -7], hang: [0, -30], climb: [-2, -30], back: [11, -7] },
  book: { stand: [0, -21], sit: [0, -17], lie: [0, -17], hang: [0, -21], climb: [-4, -21], back: [0, -17] },
};
/** From the middle of the head up to where a hat sits. */
const HATS = { lamb: 11.5, slime: 12, ghost: 11, robot: 10, ninja: 10, koala: 10, book: 17 };
export const hatOf = (id) => HATS[id] ?? 9;
/** Which of the tables above is for this pet. */
export const anatomy = (id) => (HEADS[id] ? id : 'other');
export const PAWS = {
  other: { rest: [5, 11], wave: [10, -5], wave2: [9, -1], lick: [3, 5], up: [9, -2] },
  penguin: { rest: [8, 13], wave: [11, -1], wave2: [12, 3], lick: [4, 5], up: [10, 3] },
  slime: { rest: [9, 5], wave: [13, -5], wave2: [14, -2], lick: [6, 5], up: [13, -5] },
  ghost: { rest: [9, 7], wave: [13, -4], wave2: [13, 0], lick: [5, 6], up: [12, -5] },
  robot: { rest: [9, 15], wave: [14, -5], wave2: [15, 0], lick: [5, 9], up: [14, -5] },
  ninja: { rest: [7, 13], wave: [12, -5], wave2: [12, 0], lick: [5, 7], up: [11, -5] },
  kangaroo: { rest: [4, 12], wave: [11, -3], wave2: [11, 2], lick: [5, 6], up: [11, -4] },
  koala: { rest: [7, 13], wave: [13, 0], wave2: [13, 4], lick: [5, 6], up: [13, 1] },
  spider: { rest: [18, 14], wave: [16, -6], wave2: [19, 0], lick: [3, 6], up: [15, -7] },
  book: { rest: [17, 10], wave: [18, -7], wave2: [19, -1], lick: [6, 8], up: [18, -8], hat: [8, -11] },
};

function tail(c, look, pose, kind, x, y) {
  const s = pose.tail;
  c.part(look.soft, (b) => {
    if (kind === 'bunny') { b.oval(x - 1, y, 2.6, 2.6, look.pale, look.dark); return; }
    if (kind === 'dog') {
      b.line([[x, y], [x - 3, y - 2], [x - 4 + s, y - 6]], 2, look.base);
      b.rect(x - 4 + s, y - 7, 3, 3, look.pale);
      return;
    }
    if (kind === 'dragon') { // ends in a little leaf shape
      b.line([[x, y], [x - 4, y - 1], [x - 6 - (s > 0 ? 1 : 0), y - 5]], 2, look.base);
      b.rows(x - 9 - (s > 0 ? 1 : 0), y - 10, ['..i..', '.iii.', 'iiiii', '.iii.'], { i: look.inner });
      return;
    }
    if (kind === 'fox') { // big and bushy, dipped in starlight
      b.oval(x - 4, y - 4, 4, 4.4, look.base, look.dark);
      b.oval(x - 6 - s * 0.6, y - 9, 3.2, 3.8, look.pale);
      b.rect(x - 7, y - 9, 1, 1, look.mark); b.rect(x - 5, y - 11, 1, 1, look.mark);
      return;
    }
    if (kind === 'axolotl') { // a fin
      b.line([[x + 2, y], [x - 4, y - 1 - s]], 4, look.base);
      b.line([[x + 1, y - 2], [x - 6, y - 3 - s]], 2, look.inner);
      return;
    }
    if (kind === 'lamb') { b.oval(x - 1, y, 2.8, 2.6, look.pale, look.mark); return; }
    const bend = (s + 1) * 0.62, tip = [Math.round(x - 5 - Math.cos(bend) * 4.5), Math.round(y - 4 - Math.sin(bend) * 6)]; // swings in an arc
    b.line([[x, y], [x - 4, y - 1], [x - 5, y - 4], tip], 2, look.base);
    b.rect(tip[0], tip[1], 2, 2, look.mark);
  });
}

function ears(c, look, pose, kind, x, y) {
  const back = pose.ears;
  c.part(null, (b) => {
    if (kind === 'cat') {
      const ear = ['..o...', '.ooo..', '.oioo.', 'ooiioo', 'ooiioo', 'oooooo'];
      const flat = ['.oo...', 'ooooo.', 'oioooo'];
      const at = (dx, rows) => b.rows(x + dx, y - (back ? 8 : 11), rows, { o: look.base, i: look.inner });
      at(-8, back ? flat : ear);
      at(3, (back ? flat : ear).map((r) => [...r].reverse().join('')));
    } else if (kind === 'fox') {
      const ear = ['..o....', '.ooo...', '.oioo..', '.oiioo.', 'ooiiioo', 'ooiiioo', 'ooooooo'], low = ['ooo....', 'oiiooo.', '.oiiooo'];
      b.rows(x - 10, y - (back ? 7 : 12), back ? low : ear, { o: look.base, i: look.inner });
      b.rows(x + 4, y - (back ? 7 : 12), (back ? low : ear).map((r) => [...r].reverse().join('')), { o: look.base, i: look.inner });
    } else if (kind === 'dragon') {
      const horn = ['.p..', 'pp..', 'ppp.', 'pppp', '.ppp'];
      b.rows(x - 7 - (back ? 1 : 0), y - (back ? 9 : 10), horn, { p: look.pale });
      b.rows(x + 4, y - (back ? 9 : 10), horn.map((r) => [...r].reverse().join('')), { p: look.pale });
      for (const [dx, h] of [[-2, 2], [1, 3]]) b.rect(x + dx, y - 7 - h, 2, h, look.inner); // crest
    } else if (kind === 'axolotl') {
      const sway = pose.tail > 0 ? 1 : 0;
      for (const side of [-1, 1]) {
        for (const [i, dy] of [-5, -1, 3].entries()) {
          const from = x + side * 8, to = from + side * (4 + (i === 1 ? 1 : 0)), rise = back ? 1 : -2 - (i + sway) % 2;
          b.line([[from, y + dy], [to, y + dy + rise]], 2, look.mark);
          b.rect(to, y + dy + rise, 1, 1, look.inner);
        }
      }
    } else if (kind === 'lamb') {
      b.oval(x - 10, y - (back ? 0 : 2), 3.4, 1.9, look.base, look.inner, 0.2);
      b.oval(x + 11, y - (back ? 0 : 2), 3, 1.9, look.base, look.inner, 0.2);
    } else if (kind === 'bunny') {
      if (back) {
        for (const dy of [0, 3]) { b.line([[x - 5, y - 6 + dy], [x - 13, y - 7 + dy]], 3, look.base); b.line([[x - 6, y - 5 + dy], [x - 12, y - 6 + dy]], 1, look.inner); }
      } else {
        b.oval(x - 4, y - 12, 2.6, 7.5, look.base);
        b.oval(x - 4, y - 12, 1.1, 5.5, look.inner);
        b.oval(x + 4 + (pose.tail > 0 ? 1 : 0), y - 12, 2.6, 7.5, look.base);
        b.oval(x + 4 + (pose.tail > 0 ? 1 : 0), y - 12, 1.1, 5.5, look.inner);
      }
    }
  });
}

/** Dog ears hang over the side of the head, so they come after it. */
function floppyEars(c, look, pose, x, y) {
  const lift = pose.ears || pose.bob > 1 ? 2 : 0;
  c.part(look.soft, (b) => {
    b.oval(x - 8 - lift / 2, y - 1 - lift, 2.7, 5.2, look.mark, look.inner, 0.3);
    b.oval(x + 9 + lift / 2, y - 1 - lift, 2.2, 5, look.mark, look.inner, 0.3);
  });
}

function head(c, look, pose, kind, x, y) {
  ears(c, look, pose, kind, x, y);
  c.part(look.soft, (b) => {
    b.oval(x, y, 9.4, 7.6, look.base, look.dark, 0.68);
    if (kind === 'cat') { // forehead stripes
      for (const [dx, h] of [[-2, 3], [1, 4], [4, 3]]) b.rect(x + dx, y - 7, 1, h, look.mark);
      b.rect(x - 9, y, 2, 1, look.mark); b.rect(x - 8, y + 2, 2, 1, look.mark);
    }
    if (kind === 'dog') b.oval(x - 3, y - 3.5, 4.2, 4, look.mark); // patch over one eye
    if (kind === 'fox') b.rows(x, y - 6, ['.s.', 'sss', '.s.'], { s: look.mark }); // a star on its forehead
    if (kind === 'axolotl') { b.rect(x - 3, y - 5, 1, 1, look.mark); b.rect(x + 1, y - 6, 1, 1, look.mark); b.rect(x + 5, y - 5, 1, 1, look.mark); }
    if (!['bunny', 'axolotl', 'lamb'].includes(kind)) b.oval(x + 2, y + 3.6, 4.4, 2.9, look.pale);
  });
  if (kind === 'dog') floppyEars(c, look, pose, x, y);
  if (kind === 'fox') { // fluffy cheeks and a tuft of hair
    c.part(null, (b) => { b.rows(x - 11, y + 1, ['.ww', 'www', '.ww', '..w'], { w: look.pale }); b.rows(x + 9, y + 1, ['ww.', 'www', 'ww.', 'w..'], { w: look.pale }); b.rows(x - 1, y - 9, ['.o.', 'oo.', 'ooo'], { o: look.base }); });
  }
  if (kind === 'dragon') c.part(null, (b) => { b.rect(x - 6, y - 3, 1, 1, look.dark); b.rect(x - 4, y - 5, 1, 1, look.dark); b.rect(x - 7, y - 1, 1, 1, look.dark); });
  if (kind === 'axolotl') c.part(null, (b) => b.rows(x + 3, y - 9, ['.y.', 'yoy', '.y.'], { y: look.pale, o: '#ffd84a' })); // a flower
  if (kind === 'lamb') { // a cloud for a hairdo
    c.part(look.soft, (b) => { for (const [dx, dy, r] of [[-6, -4, 3.4], [6, -4, 3.2], [-2, -7, 3.8], [3, -7, 3.6]]) b.oval(x + dx, y + dy, r, r * 0.9, look.pale, look.mark, 0.55); });
  }
  face(c, look, pose, x + 1, y + 1);
}

function leg(b, look, x, top, height, lift = 0, shade = false) {
  b.rect(x, top, 3, height - lift, shade ? look.dark : look.base);
  b.rect(x, top + height - lift - 1, 3, 1, shade ? look.soft : look.pale);
}

/** What they wear: a scarf for the fox, a bell for the lamb. */
function neck(c, look, kind, pose, [hx, hy]) {
  if (pose.body === 'back' || pose.body === 'lie') return;
  if (kind === 'fox') c.part(look.soft, (b) => { b.rect(hx - 5, hy + 7, 10, 3, '#ff8fb5'); b.rect(hx - 7, hy + 8, 3, 5, '#ff8fb5'); b.rect(hx - 7, hy + 12, 3, 1, '#ffd0e0'); });
  if (kind === 'lamb') c.part(look.soft, (b) => { b.rect(hx - 5, hy + 7, 10, 2, '#f0718f'); b.rows(hx, hy + 8, ['.y.', 'yyy', 'yky'], { y: '#ffd84a', k: '#a8742a' }); });
}

/** Behind the body. They beat while it flies. */
function wings(c, look, pose, [hx, hy]) {
  if (pose.body === 'back') return;
  const beat = pose.wings || 0, stand = pose.body === 'stand';
  const x = hx - (stand ? 9 : 8), y = hy + (pose.body === 'lie' ? 1 : stand ? 3 : 6);
  const rows = beat === 1 ? ['w.........', 'ww..w.....', 'wiw.ww....', 'wiiwiiw...', '.wiiiiiw..', '.wiiiiiiw.', '..wiiiiiii', '...wiiiiii', '....wwiiii']
    : beat === 2 ? ['.....wwiii', '...wwiiiii', '..wiiiiiii', '.wiiiiiiw.', 'wiiwiiiw..', 'wiw.wiw...', 'ww...w....'] : ['..w.......', '.wiw.w....', '.wiiwiw...', 'wiiiiiiw..', 'wwiiiiiiw.', '..wwiiiiii', '....wwiiii'];
  c.part(null, (b) => b.rows(x - 8, y - (beat === 1 ? 9 : beat === 2 ? 0 : 5), rows, { w: look.mark, i: look.inner }));
}

function quadruped(c, look, pose, kind) {
  const [hx, hy] = HEAD[pose.body] ?? HEAD.stand;
  const up = -pose.bob;
  const headAt = [hx + pose.headX, hy + pose.headY + up];
  const belly = look.pale;
  const stripes = (b, x, y) => {
    if (kind === 'lamb') for (const [dx, dy, r] of [[0, 3, 3.6], [5, 1, 4], [10, 3, 3.6], [3, 6, 3.4], [8, 6, 3.4]]) b.oval(x + dx, y + dy, r, r, look.pale, look.mark, 0.6);
    if (kind === 'cat') for (const dx of [0, 3, 6]) b.rect(x + dx, y, 1, 3, look.mark);
  };
  if (kind === 'dragon') wings(c, look, pose, headAt);

  switch (pose.body) {
    case 'sit':
      tail(c, look, pose, kind, -7, -3);
      c.part(null, (b) => {
        b.oval(-1, -7 + up / 2, 7.2, 7.6, look.base, look.dark, 0.6);
        b.oval(2.5, -7 + up / 2, 3.6, 5.2, belly);
        stripes(b, -7, -9);
      });
      c.part(look.soft, (b) => { b.oval(-4, -3, 4, 3.4, look.base, look.dark, 0.3); b.rect(-5, -1, 5, 1, look.pale); });
      break;
    case 'lie':
      tail(c, look, pose, kind, -11, -2);
      c.part(null, (b) => { b.oval(-2, -5 + (pose.bob ? -0.6 : 0), 10.4, 5.4, look.base, look.dark, 0.35); stripes(b, -8, -10); });
      c.part(look.soft, (b) => { b.rect(1, -2, 6, 2, look.base); b.rect(6, -2, 2, 2, look.pale); });
      break;
    case 'back': // belly up
      tail(c, look, pose, kind, -11, -2);
      c.part(null, (b) => { b.oval(-3, -5, 9.4, 5.2, look.base, look.dark, 0.5); b.oval(-3, -7, 6.4, 3, belly); });
      c.part(look.soft, (b) => { for (const [i, x] of [-8, -4, 0].entries()) { const h = 4 + ((pose.step + i) % 2); b.rect(x, -9 - h + 1, 3, h, look.base); b.rect(x, -9 - h + 1, 3, 1, look.pale); } });
      break;
    case 'hang': {
      const kick = pose.step % 2;
      tail(c, look, pose, kind, -5, -7);
      c.part(null, (b) => {
        leg(b, look, -5 + kick, -5, 5, 0, true); leg(b, look, 2 - kick, -5, 5, kick, true);
        b.oval(0, -11, 6, 7.5, look.base, look.dark, 0.7);
        b.oval(1, -10, 3.4, 5.4, belly);
      });
      c.part(look.soft, (b) => { b.rect(-7, -15 + kick, 3, 5, look.base); b.rect(-7, -11 + kick, 3, 1, look.pale); b.rect(5, -15 - kick, 3, 5, look.base); b.rect(5, -11 - kick, 3, 1, look.pale); });
      break;
    }
    case 'climb': { // up the wall on its right
      const s = pose.step % 2 ? 2 : 0;
      tail(c, look, pose, kind, -4, -3);
      c.part(null, (b) => {
        b.rect(2, -5 - s, 7, 3, look.dark); b.rect(2, -14 + s, 7, 3, look.dark);
        b.oval(0, -9, 5.6, 8.4, look.base, look.dark, 0.6);
        stripes(b, -5, -10);
      });
      c.part(look.soft, (b) => { b.rect(4, -7 + s, 5, 3, look.base); b.rect(8, -7 + s, 2, 3, look.pale); b.rect(4, -16 - s, 5, 3, look.base); b.rect(8, -16 - s, 2, 3, look.pale); });
      break;
    }
    default: {
      if (pose.walk || pose.run) { paces(c, look, pose, kind, up, stripes); break; }
      const lift = [[0, 0, 0, 0], [2, 0, 0, 1], [1, 0, 0, 2], [0, 2, 1, 0], [0, 1, 2, 0]][pose.step] ?? [0, 0, 0, 0];
      const swing = [0, 1, 0, -1, 0][pose.step] ?? 0;
      tail(c, look, pose, kind, -8, -7 + up);
      c.part(null, (b) => { leg(b, look, -5 - swing, -4, 4, lift[1], true); leg(b, look, 5 - swing, -4, 4, lift[3], true); });
      c.part(null, (b) => {
        b.oval(-1, -7 + up, 8.6, 4.9, look.base, look.dark, 0.5);
        stripes(b, -6, -12 + up);
      });
      c.part(null, (b) => { leg(b, look, -8 + swing, -5, 5, lift[0]); leg(b, look, 2 + swing, -5, 5, lift[2]); });
    }
  }
  neck(c, look, kind, pose, headAt);
  head(c, look, pose, kind, ...headAt);
  paws(c, look, pose, headAt, (b, x, y) => { b.rect(x, y, 3, 4, look.base); b.rect(x, y, 3, 2, look.pale); });
}

/** Walking: legs in diagonal pairs, each on the ground half the time. Running: gather, push off, stretch. */
function paces(c, look, pose, kind, up, stripes) {
  const legs = []; // near back, near front, far back, far front
  let long = 0;
  if (pose.run) {
    const q = ((pose.run - 1) / 6) * 2 * Math.PI, reach = Math.cos(q);
    long = Math.max(0, reach);
    for (const late of [0, 0.5]) {
      const r = Math.cos(q - late), high = Math.max(0, Math.sin(q - late));
      legs.push([-7 - r * 4, high * 2], [3 + r * 4, Math.max(0, -Math.sin(q - late)) * 2]);
    }
  } else {
    for (const [x, start] of [[-7, 0], [3, 0.5], [-5, 0.5], [5, 0]]) {
      const q = ((pose.walk - 1) / 8 + start) % 1;
      legs.push(q < 0.5 ? [x + 2.4 - q * 9.6, 0] : [x - 2.4 + (q - 0.5) * 9.6, Math.sin((q - 0.5) * 2 * Math.PI) * 2]);
    }
  }
  const [backNear, frontNear, backFar, frontFar] = legs.map(([x, lift]) => [Math.round(x), Math.round(lift)]);
  tail(c, look, pose, kind, -8 - Math.round(long), -7 + up);
  c.part(null, (b) => { for (const [x, lift] of [backFar, frontFar]) leg(b, look, x, -4, 4, lift, true); });
  c.part(null, (b) => { b.oval(-1, -7 + up, 8.6 + long, 4.9 - long * 0.5, look.base, look.dark, 0.5); stripes(b, -6, -12 + up); });
  c.part(null, (b) => { for (const [x, lift] of [backNear, frontNear]) leg(b, look, x, -5, 5, lift); });
}

/** Front paws while sitting, or doing something. */
function paws(c, look, pose, [hx, hy], paw) {
  c.part(look.soft, (b) => {
    if (pose.paw) {
      const [px, py] = PAWS.other[pose.paw];
      paw(b, hx + px + pose.pawX, hy + py + pose.pawY);
      if (pose.paw === 'up') paw(b, hx - px - 1 - pose.pawX, hy + py + pose.pawY);
    }
    if (pose.body === 'sit' && pose.paw !== 'up') {
      b.rect(0, -4, 3, 4, look.base); b.rect(0, -1, 3, 1, look.pale);
      if (!pose.paw) { b.rect(5, -4, 3, 4, look.base); b.rect(5, -1, 3, 1, look.pale); }
    }
  });
}

// ------------------------------------------------------------------ penguin

function penguin(c, look, pose) {
  const flat = pose.body === 'lie' || pose.body === 'back';
  const up = -pose.bob;
  const orange = look.inner;
  if (flat) {
    const over = pose.body === 'back';
    c.part(null, (b) => { b.rect(-13, over ? -8 : -5, 4, 2, orange); b.rect(-13, over ? -5 : -2, 4, 2, orange); });
    c.part(null, (b) => {
      b.oval(-1, -6, 10.5, 6, over ? look.pale : look.base, null);
      if (!over) b.oval(1, -2.2, 9.4, 2.4, look.pale);
      else b.oval(-1, -2, 9.4, 2.4, look.base);
    });
    const x = 6 + pose.headX, y = -9 + pose.headY + up;
    crown(c, look, pose, x, y);
    c.part(look.soft, (b) => b.oval(-3 - (pose.step % 2), over ? -8 : -6, 4, 1.8, look.dark));
    return;
  }
  const sitting = pose.body === 'sit', hanging = pose.body === 'hang' || pose.body === 'climb';
  const pace = pose.walk ? ((pose.walk - 1) / 8) * 2 * Math.PI : 0;
  const lift = pose.walk ? Math.round(Math.max(0, Math.sin(pace)) * 2.4) : [0, 1, 2, 0, 0][pose.step] ?? 0;
  const other = pose.walk ? Math.round(Math.max(0, -Math.sin(pace)) * 2.4) : [0, 0, 0, 1, 2][pose.step] ?? 0;
  const low = sitting ? 2 : 0;
  c.part(null, (b) => {
    if (sitting) { b.rect(-6, -2, 5, 2, orange); b.rect(3, -2, 5, 2, orange); return; }
    const drop = hanging ? 1 : 0;
    b.rect(-5, -2 - lift + drop, 5, 2, orange);
    b.rect(2, -2 - other + drop, 5, 2, orange);
  });
  c.part(null, (b) => {
    b.oval(0, -10 + low + up, 7.8, 9, look.base, look.dark, 0.75);
    b.oval(2, -8 + low + up, 5.4, 7, look.pale);
  });
  const x = 1 + pose.headX, y = -20 + low + pose.headY + up;
  crown(c, look, pose, x, y);
  // Flippers: hanging, waving or flapping.
  const y0 = -14 + low + up;
  c.part(look.soft, (b) => {
    const flap = pose.wings === 1 ? -5 : pose.wings === 2 ? 4 : 0;
    const left = pose.paw === 'up' ? [-10 - pose.pawX, -3 + pose.pawY] : hanging ? [-11, pose.step % 2 ? -1 : -3] : [-10, 7];
    b.line([[-8, y0], [left[0], y0 + left[1] + flap]], 2, look.dark);
    const at = PAWS.penguin[pose.paw];
    const right = at ? [1 + at[0] + pose.pawX, -6 + at[1] + pose.pawY] : hanging ? [11, pose.step % 2 ? -3 : -1] : [9, 7];
    b.line([[7, y0], [right[0], y0 + right[1] + flap]], 2, look.dark);
  });
}

function crown(c, look, pose, x, y) {
  c.part(look.soft, (b) => {
    b.oval(x, y, 8.8, 7.4, look.base, look.dark, 0.8);
    b.oval(x - 1.5, y + 1.4, 4.4, 4.4, look.pale);
    b.oval(x + 4.5, y + 1.4, 3.8, 4.4, look.pale);
    b.rect(x - 1, y - 9, 1, 2, look.mark); b.rect(x + 1, y - 9, 1, 2, look.mark);
  });
  face(c, look, pose, x + 1, y + 1, { nose: false });
  c.part(null, (b) => {
    const open = ['open', 'wow', 'tongue', 'chew'].includes(pose.mouth);
    b.rect(x, y + 1, 4, 2, look.nose);
    b.rect(x + 1, y + 3 + (open ? 1 : 0), 2, 1, '#e08a1e');
    if (open) b.rect(x, y + 3, 4, 1, TONGUE);
  });
}

// -------------------------------------------------------------------- props

function book(c, pose) {
  c.part('#24406b', (b) => {
    const y = -8;
    b.rect(3, y, 7, 7, BOOK); b.rect(10, y, 7, 7, BOOK);
    b.rect(4, y - 1, 6, 6, PAGE); b.rect(11, y - 1, 5, 6, PAGE);
    b.rect(10, y - 1, 1, 8, '#2f62a5');
    for (const i of [1, 3]) { b.rect(5, y - 1 + i, 4, 1, '#c9bda0'); b.rect(12, y - 1 + i, 3, 1, '#c9bda0'); }
    if (pose.step % 2) b.rect(9, y - 3, 3, 5, '#ffffff'); // turning a page
  });
}

const poseKeys = Object.keys(NEUTRAL);
export const poseKey = (kind, pose) => `${kind}|${poseKeys.map((k) => pose[k] ?? NEUTRAL[k]).join(',')}`;

/** The shape of another pet in this one's own colours. Nobody is fooled for long. */
function disguise(kind, shape) {
  const own = { ...LOOKS[kind], ...LOOKS[kind].coat }, tones = { base: own.base, dark: own.dark, pale: own.pale, mark: LOOKS[kind].coat?.mark ?? own.soft, inner: own.pale, soft: own.soft, line: own.line };
  return { ...LOOKS[shape], ...tones, blush: own.blush, light: own.pale, limb: own.dark, shoe: own.soft, pouch: own.dark, lit: own.base, edge: own.soft, shirt: own.dark, hem: own.soft, tash: own.dark, sole: own.pale, iris: own.iris, fur: own.pale, thin: own.dark, scarf: own.soft, scarf2: own.dark, metal: own.soft, red: own.soft, red2: own.dark, cream: own.pale };
}

export function petSprite(kind, given = {}) {
  const pose = { ...NEUTRAL, ...given }, shape = pose.as || kind, c = new Canvas();
  if (pose.paw && !PAWS[anatomy(shape)][pose.paw]) pose.paw = 'wave'; // has no hat to take off
  const look = shape === kind ? LOOKS[kind] : disguise(kind, shape);
  const make = { slime, ghost, robot, ninja, kangaroo, koala, spider: redback, book: gentleman }[shape];
  if (make) make(c, look, pose, { at: HEADS[shape][pose.body] ?? HEADS[shape].stand, paws: PAWS[shape], face: (x, y, how) => face(c, look, pose, x, y, how) });
  else if (shape === 'penguin') penguin(c, look, pose);
  else quadruped(c, look, pose, shape);
  if (shape !== kind && LOOKS[kind].cream) { // it always gives itself away
    const [x, y] = HEADS[anatomy(shape)][pose.body] ?? HEADS[anatomy(shape)].stand;
    topping(c, LOOKS[kind], pose, x + pose.headX, Math.round(y + pose.headY - pose.bob - hatOf(shape) + 1));
  }
  if (pose.prop === 'book') book(c, pose);
  c.outline(look.line);
  return c.image(Object.fromEntries(Object.entries(CLEAR[kind] ?? {}).map(([name, much]) => [LOOKS[kind][name], much])));
}

// ------------------------------------------------------------- small things

const COLORS = {
  k: '#3a2530', w: '#ffffff', r: '#e8425a', R: '#b62843', p: '#ff9db3', P: '#e0708f', o: '#ff9838', O: '#d96f1c', y: '#ffd84a', Y: '#e5ac25',
  m: '#a8e86a', g: '#58b95a', G: '#347f45', b: '#5aa9ee', B: '#2f74bd', c: '#d99a55', C: '#a8692f', d: '#5b3220', v: '#b98cf0', V: '#8155c4', s: '#dfe7ee', S: '#a9b8c6', n: '#8b5e3c',
};

const ART = {
  cookie: ['..kkkkk..', '.kccccck.', 'kccdccccck', 'kcccccdcck', 'kcdccccccCk', 'kccccdccCk', 'kcccdccCCk', '.kccccCCk.', '..kkkkk..'],
  fish: ['....kkkk....k', '..kkbbbbkk.kbk', '.kbwkbbbbbkbbk', 'kbbkkbbBbbbBbk', 'kbbbbbbbBbbBbk', '.kwwwbbBbbkbbk', '..kkwwwwkk.kbk', '....kkkk....k'],
  carrot: ['.......kk.kk', '......kggkgk', '.....kkgggk.', '...kkookggk.', '..koooookkk.', '.kooOoook...', '.koooook....', 'kooOook.....', 'koookk......', '.kkk........'],
  berry: ['...kGk...', '.kkgggkk.', 'krggGggrk', 'krrrgrrrk', 'krwrrrwrk', '.krrwrrk.', '.krrrrRk.', '..krwRk..', '...krk...', '....k....'],
  ball: ['...kkkkk...', '.kkrrrwwkk.', '.krrrrwwwk.', 'krrrrrwwwbk', 'krrrrwwwbbk', 'kwwwwwwbbbk', 'kwwwybbbbbk', 'kyyyyybbbBk', '.kyyyybbBk.', '.kkyyybBkk.', '...kkkkk...'],
  bone: ['.kk.......kk.', 'kwwk.....kwwk', 'kwwwkkkkkwwwk', '.kwwwwwwwwwk.', 'kwwskkkkkswwk', 'kwsk.....kswk', '.kk.......kk.'],
  gem: ['..kkkkkk..', '.kwvvvvVk.', 'kwvvvvvVVk', 'kkkkkkkkkk', '.kvwvvVVk.', '..kvwvVk..', '...kvVk...', '....kk....'],
  butterfly1: ['kk....kk', 'kvvk.kvvk', 'kvpvkvpvk', '.kvvkvvk.', '.kpvkvpk.', '..kk.kk..'],
  butterfly2: ['..kk.k', '..kvkvk', '..kvkpk', '...kkvk', '...kkpk', '....kk'],
  flower1: ['..k..', '.kgk.', '..G..', '..G..'],
  flower2: ['...kk...', '..kggk..', '.kgkgk..', '..kGk...', '...G....', '...G....'],
  flower3: ['...kkk...', '..kpppk..', '..kpppk..', '...kkk...', '....G....', '.kk.G....', 'kggkG.kk.', '.kkgGkggk', '....Gkkk.', '....G....'],
  flower4: ['...kkk...', '..kpppk..', '.kkpppkk.', 'kppkykppk', 'kppyyyppk', 'kppkykppk', '.kkpppkk.', '..kpppk..', '...kkk...', '....G....', '.kk.G....', 'kggkG.kk.', '.kkgGkggk', '....Gkkk.', '....G....'],
  heart: ['.rr.rr.', 'rprrrrr', 'rrrrrrr', '.rrrrR.', '..rrR..', '...R...'],
  note: ['..VVVV', '..V..V', '..V..V', '.VV.VV', 'VVV.VV', '.V..V.'],
  zzz: ['bbbb', '..b.', '.b..', 'bbbb'],
  star: ['..Y..', '.YyY.', 'YyyyY', '.yyy.', '.Y.Y.'],
  spark: ['..w..', '..y..', 'wyyyw', '..y..', '..w..'],
  dust: ['.ss.', 'ssss', 'sssS', '.SS.'],
  dirt: ['.n.', 'nnC', '.C.'],
  crumb: ['cC', 'C.'],
  drop: ['.b.', '.b.', 'bbb', 'bwb', '.b.'],
  flame: ['..r..', '.rr..', '.ror.', 'royor', 'roywr', '.ryr.'],
  cloud: ['.....kkkk......', '...kkwwwwkk....', '..kwwwwwwwwkkk.', '.kwwwwwwwwwwwwk', 'kwwwwwwwwwwwwwk', 'kwwwwwwwwwwwwwk', 'kssswwwssswwssk', '.kkkkkkkkkkkkk.'],
  rainbow: ['.....rrrrrrr.....', '...rroooooooorr..', '..roooyyyyyooor..', '.rooyyggggggyyor.', '.royygbbbbbgyyor.', 'rooygbbvvvbbgyoor', 'royygbv...vbgyyor', 'royygbv...vbgyyor'],
  fire1: ['.....r.....', '....rr..r..', '..r.ror.r..', '..rrooorr..', '.rroyyoorr.', '.royywyyor.', '.rryywyyrr.', '.knnnnnnnk.', 'knnCnnnCnnk', '.kkkkkkkkk.'],
  fire2: ['....r......', '..r.rr.....', '..rrror..r.', '.rrooorr.r.', '.roooyorrr.', '.royyyyoor.', '.rrywwyyrr.', '.knnnnnnnk.', 'knnCnnnCnnk', '.kkkkkkkkk.'],
  fire3: ['......r....', '.r...rr....', '.r..rorr...', '.rrrooorr..', '.rrooyoorr.', '.rooyyyyor.', '.rryywwyrr.', '.knnnnnnnk.', 'knnCnnnCnnk', '.kkkkkkkkk.'],
  drum: ['..kkkkkkkkk..', '.kwwwwwwwwwk.', 'kwwwwwwwwwwwk', 'kyyyyyyyyyyyk', 'krrwrrwrrwrrk', 'krwrrwrrwrrrk', 'krrwrrwrrwrrk', 'kyyyyyyyyyyyk', '.kkkkkkkkkkk.'],
  guitar: ['............kkk', '...........kook', '..........kdkk.', '.........kdk...', '..kkk...kdk....', '.koookkkdk.....', 'kooooodkk......', 'koookdkook.....', 'kooodkkook.....', '.kooooook......', '..kooook.......', '...kkkk........'],
  maraca: ['..kkkk..', '.krrrrk.', 'krryyrrk', 'krrrrrrk', 'kggggggk', '.krrrrk.', '..kkkk..', '...cc...', '...cc...', '...cc...'],
  horn: ['..........kk', '.........kyk', 'kk......kyyk', 'kykkkkkkyyyk', 'kyyyyyyyyyyk', 'kykykykkyyyk', 'kk.k.k..kyyk', '.........kyk', '..........kk'],
  mic: ['..kkk..', '.kSsSk.', 'kSsSsSk', 'ksSsSsk', '.kSsSk.', '..kkk..', '..kBk..', '..kBk..', '..kBk..', '...k...'],
  bells: ['..kkkk..', '.kyyyyk.', 'ky....yk', 'kr....rk', 'ky....yk', 'kr....rk', '.kyyyyk.', '..kkkk..'],
  box: ['.kkkkkkkkkkkkkkkkkkkkkkkkkk.', 'kccccccccccccccccccccccccccck', 'kCCCCCCCCCCCCCCCCCCCCCCCCCCCk', '.kcccccccccccwwcccccccccccck.', '.kcccccccccccwwcccccccccccck.', '.kcccccccccccwwcccccccccccck.', '.kcccccccccccccccccccccccck..', '.kccccccccccccccccccccccccck.', '.kcccrrcrrcccccccccccccccck..', '.kcccrrrrrccccccccccccccccck.', '.kccccrrrcccccccccccccccccck.', '.kcccccrccccccccccccccccccCk.', '.kcccccccccccccccccccccccCCk.', '.kCCCCCCCCCCCCCCCCCCCCCCCCCk.', '.kkkkkkkkkkkkkkkkkkkkkkkkkkk.'],
  board: ['nnnnnnnnnnnnnnnnnnnnnnnnnnnn', ...Array.from({ length: 17 }, () => 'nGGGGGGGGGGGGGGGGGGGGGGGGGGn'), 'nnnnnnnnnnnnnnnnnnnnnnnnnnnn', '....nn................nn....', '....nn................nn....', '...nn..................nn...', '...nn..................nn...'],
  chili: ['.........kG', '........kGk', '.....kkkgk.', '....krrrgk.', '...krwrrk..', '..krrrRk...', 'kkrrrRk....', 'krrrRk.....', '.kkkk......'],
  gum: ['kk.......kk', 'kpk.kkk.kpk', 'kppkpppkppk', '.kkpwpppkk.', '.kpwppppPk.', '.kkppppPkk.', 'kppkPPPkppk', 'kpk.kkk.kpk', 'kk.......kk'],
  gum1: ['.kkk.', 'kpwpk', 'kpppk', 'kpPPk', '.kkk.'],
  gum2: ['...kkkkk...', '.kkpppppkk.', '.kpwwppppk.', 'kpwwppppppk', 'kpwpppppppk', 'kpppppppppk', 'kppppppppPk', 'kpppppppPPk', '.kppppPPPk.', '.kkpPPPPkk.', '...kkkkk...'],
  gum3: ['......kkkkkk......', '....kkppppppkk....', '...kppppppppppk...', '..kppwwpppppppPk..', '.kppwwwppppppppPk.', '.kpwwwpppppppppPk.', 'kppwwpppppppppppPk', 'kpppppppppppppppPk', 'kpppppppppppppppPk', 'kpppppppppppppppPk', 'kppppppppppppppPPk', 'kppppppppppppppPPk', '.kppppppppppppPPk.', '.kpppppppppppPPPk.', '..kpppppppppPPPk..', '...kPpppppPPPPk...', '....kkPPPPPPkk....', '......kkkkkk......'],
  firework: ['....kk....', '...krrk...', '..krrrrk..', '.krrrrrrk.', '.kkkkkkkk.', '..kwwbbk..', '..kwbbwk..', '..kbbwwk..', '..kbwwbk..', '..kwwbbk..', '..kwbbwk..', '..kkkkkk..', '....nk.y..', '....n.k...', '....n.....', '....n.....', '....n.....', '....n.....', '....n.....', '....n.....'],
  balloon: ['....kkkkkk....', '..kkrrrrrrkk..', '.krrwwrrrrrrk.', '.krwwrrrrrrrk.', 'krrwrrrrrrrrRk', 'krrrrrrrrrrrRk', 'krrrrrrrrrrrRk', 'krrrrrrrrrrRRk', '.krrrrrrrrrRk.', '.krrrrrrrrRRk.', '..krrrrrrRRk..', '...kkrrRRkk...', '.....kRRk.....', '....krrRRk....', '....kkkkkk....', '......s.......', '.......s......', '.......s......', '......s.......', '.....s........', '.....s........', '......s.......'],
  wand: ['...kkkkkk...', '..kvbbbbvk..', '.kv..ww..vk.', '.kb.w....bk.', '.kb......bk.', '.kb.....pbk.', '.kv....p.vk.', '..kvbbbbvk..', '...kkvvkk...', '....kvvk....', '....kvVk....', '....kvVk....', '....kvVk....', '.....kk.....'],
  radio: ['.............kk..', '............k....', '...........k.....', '.kkkkkkkkkkkkkkk.', 'kvvvvvvvvvvvvvvVk', 'kvkkkkvwwwvkkkkVk', 'kksSSskyyykksSSsk', 'kkSwsSkwwwkkSwsSk', 'kkSssSkvvvkkSssSk', 'kksSSskrgbkksSSsk', 'kvkkkkvvvvvkkkkVk', 'kVVVVVVVVVVVVVVVk', '.kkkkkkkkkkkkkkk.', '..kk.........kk..'],
  gift: ['...kkk...kkk...', '..kyyyk.kyyyk..', '..kykyykyykyk..', '...kkyyyyykk...', '.kkkkkkykkkkkk.', 'kbbbbbyyybbbbBk', 'kbbbbbyyybbbbBk', 'kkkkkkkkkkkkkkk', '.kbbbbyyybbbBk.', '.kbwbbyyybbbBk.', '.kbbbbyyybbbBk.', '.kbbbbyyybwbBk.', '.kbbbbyyybbbBk.', '.kBBBByyyBBBBk.', '.kkkkkkkkkkkkk.'],
  partyhat: ['.....yy...', '....yyyy..', '.....yy...', '....kbbk..', '....kppk..', '...kbbbbk.', '...kppppk.', '..kbbbbbbk', '..kkkkkkkk'],
  crown: ['k...k...k', 'yk.kyk.ky', 'yykyyykyy', 'yyyyyyyyy', 'yryybyyry', 'YYYYYYYYY'],
  wreath: ['..p...w..', '.pyp.wyw.', 'g.pggGwgp', '.gGg.gGpy', '.......gp'],
  puff1: ['rr', 'rr'], puff2: ['yy', 'yy'], puff3: ['bb', 'bb'], puff4: ['gg', 'gg'], puff5: ['vv', 'vv'], puff6: ['pp', 'pp'],
  cord: ['cc', 'CC'],
  mini1: ['...kk...', '..krrk..', '..kwwk..', '.kwwwwk.', 'kmmmmmmk', 'kmkmmkmk', 'kmmmmmmk', '.kkkkkk.'],
  mini2: ['...kk...', '..krrk..', '.kwwwwk.', '.kmmmmk.', '.kkmmkk.', '.kmmmmk.', '.kmmmmk.', '..kkkk..'],
  wisp1: ['...b..', '..bb..', '.bbwb.', '.bwwb.', '.bwwbb', '..bbb.'],
  wisp2: ['..b...', '..bb..', '.bwbb.', '.bwwb.', 'bbwwb.', '.bbb..'],
  smoke: ['..www...', '.wwwwww.', 'wwwwwsww', 'wwwwwwss', '.swwwss.', '..ssss..'],
  sun: ['..........YY..........', '..........YY..........', '...Y..............Y...', '....Y..kkkkkkkk..Y....', '.....kkyyyyyyyykk.....', '....kyywwyyyyyyyyk....', '....kywwyyyyyyyyyk....', '...kyywyyyyyyyyyYYk...', '...kyyyykyyyykyyyYk...', '...kyyyykyyyykyyyYk...', 'YY.kyypyyyyyyyypyYk.YY', 'YY.kyyyyykyykyyyyYk.YY', '...kyyyyyykkyyyyyYk...', '...kyyyyyyyyyyyyYYk...', '....kyyyyyyyyyyYYk....', '....kYyyyyyyyyYYYk....', '.....kkYYYYYYYYkk.....', '....Y..kkkkkkkk..Y....', '...Y..............Y...', '..........YY..........', '..........YY..........'],
  fullmoon: ['.....kkkkkkkk.....', '...kkwwwwwwwwkk...', '..kwwwwwwwwwwwwk..', '.kwwwsswwwwwwwwwk.', '.kwwwsswwwwwwwssk.', 'kwwwwwwwwwwwwwsssk', 'kwwwwwwwwwwwwwwssk', 'kwwkkkwwwwkkkwwwsk', 'kwwwwwwwwwwwwwwwsk', 'kwwwpwwwwwwpwwwssk', 'kwwwwwkkkwwwwwwssk', 'kwswwwwwwwwwwwsssk', '.kwwwwwwwsswwssSk.', '.kswwwwwwsswsssSk.', '..kssswwwwsssSSk..', '...kkssssssSSkk...', '.....kkkkkkkk.....'],
  raincloud: ['.........kkkkkk...........', '.......kkssssssk..kkkk....', '......kssssssssskkssssk...', '...kkkssssssssssssssssskk.', '..kssssssssssssssssssssssk', '.kssssskkssssskksssssssssk', '.kssssskkssssskkssssssssSk', '.ksssspsssskssssspsssssSSk', '.kSssssssskskssssssssssSSk', '..kSSssssssssssssssssSSSk.', '...kkSSSSSSSSSSSSSSSSSkk..', '.....kkkkkkkkkkkkkkkkk....'],
  rain: ['b', 'b', 'B'], splash: ['b..b', '.bb.'],
  bolt: ['....kkkkk', '...kyyyk.', '..kyyyk..', '.kyyyk...', 'kyyyykkk.', 'kkkyyyyk.', '..kyyyk..', '.kyyyk...', '.kyyk....', 'kyyk.....', 'kyk......', 'kk.......'],
  trampoline: ['.kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.', 'kbbbbvvvvvvvvvvvvvvvvvvvvvvbbbbk', 'kBBBBVVVVVVVVVVVVVVVVVVVVVVBBBBk', '.kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.', '...kSk....................kSk...', '...kSk....................kSk...', '..kSk......................kSk..', '..kSk......................kSk..', '..kkk......................kkk..'],
  trampoline2: ['.kkkkkk..................kkkkkk.', 'kbbbbvvkkkk..........kkkkvvbbbbk', 'kBBBBVVvvvvkkkkkkkkkkvvvvVVBBBBk', '.kkkkkkVVVVvvvvvvvvvvVVVVkkkkkk.', '...kSk.kkkkVVVVVVVVVVkkkk.kSk...', '...kSk.....kkkkkkkkkk.....kSk...', '..kSk......................kSk..', '..kSk......................kSk..', '..kkk......................kkk..'],
  umbrella: ['...........kk...........', '........kkkrrkkk........', '......kkrrwrrwrrkk......', '....kkrrrwwrrwwrrrkk....', '...krrrrrwwrrwwrrrrrk...', '..krrrrrwwwrrwwwrrrrrk..', '.krrrrrrwwwrrwwwrrrrrrk.', 'krrkkrrkkwkkkkwkkrrkkrrk', 'kkk..kk..k.kk.k..kk..kkk', '...........kk...........', '...........nn...........', '...........nn...........', '...........nn...........', '...........nn...........', '...........nn...........', '...........nn...........', '...........nn...........', '...........nnn..........'],
  leaf: ['........kkkkkk..........', '.....kkkggggggkkk.......', '...kkggggGggggggGkk.....', '..kgggggggGgggGggggkk...', '.kggggggggGggGgggggggk..', 'kgggggggggGGgggggggggggk', '.kkgggGGGGGGGGGGggggkkk.', '...kkkkkkkkGkkkkkkkk....', '..........kGk...........', '..........kGk...........', '..........kGk...........', '..........kGk...........', '..........kGk...........', '..........kGk...........', '..........kGk...........', '..........kGk...........', '..........kGk...........', '..........kGk...........', '..........kGk...........', '..........kGk...........', '..........kGk...........', '..........kGk...........', '..........kGk...........', '..........kGk...........', '...........kGk..........', '...........kGk..........', '...........kGk..........', '............k...........'],
  shades: ['kkkkkkkkkkkkkkk', 'kkwkkkk.kkwkkkk', '.kkwkk...kkwkk.', '..kkk.....kkk..'],
  icecream: ['....kkkk....', '..kkppppkk..', '.kpwwppppPk.', '.kpwpppppPk.', 'kpppppppppPk', 'kppppppppPPk', '.kkpkpppkkk.', '.kckckkkcck.', '..kcCccCck..', '..kcccCcck..', '...kcCcck...', '...kccCck...', '....kcck....', '.....kk.....'],
  candy: ['.....kk.....', '....kyyk....', '....kyyk....', 'kkkkywyykkkk', 'kyyywwyyyyyk', '.kyywyyyyYk.', '..kyyyyyYk..', '..kyyyyyYk..', '.kyyyYYyyYk.', '.kyyYkkYyYk.', '.kYkk..kkYk.', '..k......k..'],
  ice: ['.BBBBBBBBBBBBBBBBBBBBBBBBBBBBB.', ...Array.from({ length: 30 }, (_, y) => `B${[...Array(29)].map((_, x) => ((x + y === 14 || x + y === 15 || x + y === 19) ? 'w' : (y === 29 || x === 28) ? 'b' : '.')).join('')}B`), '.BBBBBBBBBBBBBBBBBBBBBBBBBBBBB.'],
  shard: ['.w.', 'wbb', '.b.'],
  log: ['.kkkkkkkkkkkkkkk..', 'kcckCCCnCCCCCCCCk.', 'kcckCCCCCCnCCCCCCk', 'kcdkCCnCCCCCCCkGkk', 'kcckCCCCCnCCCCCGgk', 'kcckCCCCCCCCCCCCk.', '.kkkkkkkkkkkkkkk..'],
  fist: ['.kkkkk.', 'krrrrrk', 'krwrrrk', 'krrrrrk', 'kRRRRRk', '.kkkkk.'],
  steam: ['.w.', 'w..', '.w.', '..w', '.w.'],
  soap1: ['..bbbb..', '.b....b.', 'b.ww...b', 'b.w....b', 'b......b', 'b.....pb', '.b...pb.', '..bbbb..'],
  soap2: ['.bbb.', 'b.w.b', 'b...b', 'b..pb', '.bbb.'],
  huff: ['..ss...', '.ssss..', 'ssssss.', '.sssssS', '..ssSS.'],
  alert: ['kkkk', 'krrk', 'krrk', 'krrk', 'krrk', 'kkkk', 'krrk', 'kkkk'],
  ask: ['.kkkk.', 'kbbbbk', 'kbkkbk', 'kk.kbk', '..kbbk', '..kkk.', '..kbk.', '..kkk.'],
  bulb: ['..kkk..', '.kyyyk.', 'kywyyyk', 'kyyyyyk', 'kyyyYyk', '.kyYyk.', '..kkk..', '..kSk..', '..kkk..'],
  book: ['.kkkk.kkkk.', 'kwwwwkwwwwk', 'kwSSwkwSSwk', 'kwwwwkwwwwk', 'kwSSwkwSSwk', 'kwwwwkwwwwk', 'kBBBBkBBBBk', '.kkkkkkkkk.'],
  moon: ['..kkkk.', '.kyyk..', 'kyyk...', 'kyyk...', 'kyyyk.k', '.kyyykk', '..kkkk.'],
  shovel: ['....kk.', '...knnk', '..knkk.', '.kknk..', 'kSSk...', 'kSSSk..', '.kkk...'],
  friend: ['.kk.kk.', 'krrkrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...'],
  hand: ['.kkk.k.', 'kwkwkwk', 'kwwwwwk', 'kwwwwwk', '.kwwwk.', '..kkk..'],
  // A thought: the picture of what is on its mind goes in the middle.
  bubble: ['...kkkkkkkkkkkk...', '.kkwwwwwwwwwwwwkk.', '.kwwwwwwwwwwwwwwk.', 'kwwwwwwwwwwwwwwwwk', 'kwwwwwwwwwwwwwwwwk', 'kwwwwwwwwwwwwwwwwk', 'kwwwwwwwwwwwwwwwwk', 'kwwwwwwwwwwwwwwwwk', 'kwwwwwwwwwwwwwwwwk', 'kwwwwwwwwwwwwwwwwk', 'kwwwwwwwwwwwwwwwwk', 'kwwwwwwwwwwwwwwwwk', 'kwwwwwwwwwwwwwwwwk', '.kwwwwwwwwwwwwwwk.', '.kkwwwwwwwwwwwwkk.', '...kkkkkkkkkkkk...', '......kwwk........', '.......kk.........', '..................', '.....kk...........', '.....kk...........'],
};

export const THINGS = [...Object.keys(ART), ...PROPS, 'orb', 'rainbow2', 'aura1', 'aura2'];
const known = new Set(THINGS);
/** Is there a picture with this name? */
export const isThing = (name) => known.has(name) || isArt(name);

/** A bubble big enough for a pet. */
function orb() {
  const size = 46, r = 22, data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - 22.5, dy = y - 22.5, d = Math.hypot(dx, dy), shine = Math.hypot(dx + 11, dy + 11) < 3.6 || Math.hypot(dx + 15, dy + 4) < 1.6;
      if (d > r) continue;
      const edge = d > r - 1.4;
      data.set(shine ? [255, 255, 255, 235] : edge ? [104, 182, 240, 235] : dx + dy > 21 ? [255, 176, 214, 95] : [176, 222, 250, 52], (y * size + x) * 4);
    }
  }
  return { width: size, height: size, data };
}

/** Painted dot by dot: `paint` gives a colour with its opacity, or nothing. */
function dots(width, height, paint) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const c = paint(x + 0.5, y + 0.5); if (c) data.set(c, (y * width + x) * 4); }
  return { width, height, data };
}

const BOW = [[255, 96, 110], [255, 160, 66], [255, 220, 84], [110, 205, 110], [96, 172, 240], [176, 142, 240]];
const bow = () => dots(110, 56, (x, y) => { const band = Math.floor((54 - Math.hypot(x - 55, y - 56)) / 3); return BOW[band] && [...BOW[band], 175]; });

/** The glow around someone with power: tongues of light, wide below. */
const aura = (turn) => dots(48, 50, (x, y) => {
  const k = y / 50, side = Math.abs(x - 24), foot = k > 0.82 ? Math.sqrt(1 - ((k - 0.82) / 0.18) ** 2) : 1, edge = foot * (6 + 16 * Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.62) + Math.sin(y * 0.55 + turn * Math.PI) * 2.2 * (1 - k * 0.5) - (side < 7 ? 0 : 1));
  const top = 9 - 8 * Math.abs(Math.cos(x * 0.42 + turn * 1.6)) + side * 0.35;
  if (side > edge || y < top) return null;
  return side > edge - 2.5 || y < top + 3 ? [255, 214, 74, 215] : side > edge - 6 ? [255, 236, 140, 150] : [255, 248, 205, 90];
});

/** A treat, a toy, a heart… drawn around its middle. */
export function thingSprite(name) {
  if (isArt(name)) return artSprite(name);
  if (name === 'orb') return orb();
  if (name === 'rainbow2') return bow();
  if (name === 'aura1' || name === 'aura2') return aura(name === 'aura1' ? 0 : 1);
  if (!ART[name]) return propSprite(name);
  const rows = ART[name], width = Math.max(...rows.map((r) => r.length)), height = rows.length;
  const data = new Uint8ClampedArray(width * height * 4);
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (!COLORS[c]) return;
    const n = parseInt(COLORS[c].slice(1), 16);
    data.set([n >> 16, (n >> 8) & 255, n & 255, 255], (y * width + x) * 4);
  }));
  return { width, height, data };
}
