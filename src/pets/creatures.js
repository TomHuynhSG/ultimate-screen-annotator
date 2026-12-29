// The pixel art of the pets that are no animals: a jelly, a spirit, a robot, and a ninja with a style
// of its own. Drawn with the same brush and the same poses as the others in sprite.js.

const TAU = 2 * Math.PI;
export const pace = (pose) => (pose.run ? ((pose.run - 1) / 6) * TAU : pose.walk ? ((pose.walk - 1) / 8) * TAU : pose.step ? ((pose.step - 1) / 4) * TAU : null);
export const LOW = ['lie', 'back'];

/** Two arms from the shoulders to where the paws are, or hanging down. */
export function hands(pose, at, [hx, hy], rest) {
  const place = at[pose.paw];
  const right = place ? [hx + place[0] + pose.pawX, hy + place[1] + pose.pawY] : rest[1];
  const left = pose.paw === 'up' ? [hx - place[0] - pose.pawX, hy + place[1] + pose.pawY] : rest[0];
  return [left, right];
}

/**
 * Soda, a jelly. All of it follows from where its face is, so it flows from one posture into the next:
 * the lower the wider, as if there is always as much of it.
 */
export function slime(c, look, pose, { at, paws, face }) {
  const hx = at[0] + pose.headX, hy = Math.min(-4.5, at[1] + pose.headY - pose.bob);
  const height = Math.min(27, -hy * 1.95), wide = 12.4 * (19 / height) ** 0.42, hanging = pose.body === 'hang';
  const p = pace(pose), ripple = p === null ? pose.tail * 0.4 : Math.sin(p) * 1.4;
  const top = Math.round(-height);
  const half = (k) => { // half its width, k from 0 at the ground to 1 at the top
    const round = k > 0.24 ? Math.sqrt(Math.max(0, 1 - ((k - 0.24) / 0.8) ** 2)) : hanging ? 0.6 + k * 1.66 : 0.88 + Math.sin((k / 0.24) * (Math.PI / 2)) * 0.12;
    return wide * round;
  };
  const middle = (k) => hx * (0.2 + k * 0.9) + Math.sin(k * 5 + ripple) * ripple * 0.35;
  c.part(null, (b) => {
    for (let y = top; y < 0; y++) {
      const k = (-y - 0.5) / height, w = half(k), x = middle(k), from = Math.round(x - w), to = Math.round(x + w);
      for (let i = from; i <= to; i++) b.dot(i, y, i <= from + 1 ? look.pale : i >= to - 2 || y >= -2 ? look.dark : look.base);
    }
    if (p !== null) for (const s of [-1, 1]) b.oval(s * (wide - 1) + ripple, -1, 2.4, 1.2, look.dark); // it flows along
  });
  // Fizz inside, and light on its shoulder.
  c.part(null, (b) => {
    const rise = Math.round(pose.tail) + (pose.walk || pose.step);
    for (const [i, dx] of [-6, 6, 3, -3].entries()) b.rect(Math.round(hx * 0.4 + dx), Math.round(-3 - ((i * 5 + rise * 2) % Math.max(4, height - 9))), i % 2 ? 1 : 2, i % 2 ? 1 : 2, look.fizz);
    const x = Math.round(middle(0.75) - half(0.75) + 3), y = Math.round(-height * 0.78);
    b.rect(x, y, 2, 3, look.shine); b.rect(x + 1, y - 1, 2, 1, look.shine);
  });
  if (pose.paw) {
    const [left, right] = hands(pose, paws, [hx, hy], [null, null]);
    c.part(look.soft, (b) => { for (const h of [pose.paw === 'up' ? left : null, right]) if (h) b.oval(h[0], h[1] + 1, 2.8, 3, look.base, look.dark, 0.4); });
  }
  // Cream for a hairdo, and a cherry on top.
  topping(c, look, pose, Math.round(middle(1)), top);
  face(Math.round(hx) + 1, Math.round(hy) + 1);
}

/** Its cream and cherry stay on whatever it turns into. */
export function topping(c, look, pose, x, top) {
  c.part(look.soft, (b) => { b.oval(x - 3, top + 1, 3.6, 2.4, look.cream, look.creamy, 0.3); b.oval(x + 3, top + 1, 3.6, 2.4, look.cream, look.creamy, 0.3); b.oval(x, top - 1, 4, 2.8, look.cream); });
  c.part(look.soft, (b) => { b.oval(x + 1, top - 5, 2.2, 2.2, look.cherry, look.cherries, 0.3); b.rect(x, top - 6, 1, 1, '#ffffff'); b.line([[x + 1, top - 7], [x + 3 + Math.round(pose.tail / 2), top - 10]], 1, look.stalk); });
}

/** Yume, a spirit: never touches the ground, and thins out towards its tail. */
export function ghost(c, look, pose, { at, paws, face }) {
  const x = at[0] + pose.headX, y = at[1] + pose.headY - pose.bob, s = pose.tail, lying = LOW.includes(pose.body);
  const p = pace(pose), sway = p === null ? s : Math.sin(p) * 2;
  c.part(null, (b) => { // tail
    const far = lying || pose.run ? 15 : 13;
    for (let i = far; i >= 5; i--) {
      const k = (i - 5) / (far - 5), w = 7.6 * (1 - k) ** 0.75 + 0.6;
      const tx = lying || pose.run ? x - 3 - k * 13 : x - k * k * 5 + Math.sin(k * 3 + sway) * k * 2.6;
      const ty = lying || pose.run ? y + 4 + k * 3 + Math.sin(k * 4 + sway) * 1.2 : y + i;
      b.oval(tx, ty, w, Math.max(1.2, w * 0.7), k > 0.7 ? look.thin : k > 0.35 ? look.dark : look.base);
    }
  });
  c.part(null, (b) => { b.oval(x, y, 10, 8.8, look.base, look.dark, 0.72); b.oval(x - 5, y - 4, 2, 1.6, '#ffffff'); });
  // A flame for hair: it leans back when moving and never burns still.
  c.part(null, (b) => {
    const back = pose.run ? -3 : pose.walk ? -1 : 0, flick = Math.round(sway);
    const rows = flick > 0 ? ['...f......', '..ff...f..', '..fff.ff..', '.ffeffeff.', '.feeefeeff', 'ffeeeeeeff'] : ['.....f....', '.f...ff...', '.ff.fff...', '.fffeeff..', 'ffeeeeeff.', 'ffeeeeeeff'];
    rows.forEach((row, j) => b.rows(Math.round(x - 5 + back * (1 - j / 6)), Math.round(y - 14 + j), [row], { f: look.mark, e: look.inner }));
  });
  c.part(null, (b) => b.rows(Math.round(x) - 1, Math.round(y) - 6, ['.d.', 'ddd', '.d.'], { d: look.star }));
  const rest = [[x - 9, y + 7], [x + 9, y + 7]];
  const [left, right] = hands(pose, paws, [x, y], rest);
  c.part(look.soft, (b) => { for (const h of [left, right]) b.oval(h[0], h[1], 2.3, 2, look.base, look.dark, 0.4); });
  face(Math.round(x) + 1, Math.round(y) + 1);
}

/** On Pico's screen everything is light: its eyes and mouth are pictures of what it feels. */
function screen(b, x, y, pose, look) {
  const e = { l: look.light, r: '#ff6f91', y: '#ffe066' }, dx = pose.lookX, dy = pose.lookY;
  const eyes = {
    shut: ['....', '....', 'llll', '....'], happy: ['.ll.', 'l..l', 'l..l', '....'], half: ['....', 'llll', '.ll.', '....'], wide: ['.ll.', 'llll', 'llll', '.ll.'],
    sad: ['l...', 'lll.', '.ll.', '....'], dizzy: ['y..y', '.yy.', '.yy.', 'y..y'], love: ['r..r', 'rrrr', 'rrrr', '.rr.'],
  }[pose.eyes] ?? ['.ll.', '.ll.', '.ll.', '.ll.'];
  const still = ['shut', 'happy', 'half'].includes(pose.eyes);
  b.rows(x - 6 + (still ? 0 : dx), y - 3 + (still ? 0 : dy), eyes, e);
  b.rows(x + 3 + (still ? 0 : dx), y - 3 + (still ? 0 : dy), pose.eyes === 'sad' ? ['...l', '.lll', '.ll.', '....'] : eyes, e);
  const mouth = { open: ['llll', '.ll.'], wow: ['.ll.', '.ll.'], tongue: ['llll', '..rr'], chew: ['l.l.', '.l.l'], flat: ['....', 'llll'] }[pose.mouth] ?? ['l..l', '.ll.'];
  b.rows(x - 1, y + 2, mouth, e);
}

/** Pico, a robot. */
export function robot(c, look, pose, { at, paws }) {
  const x = Math.round(at[0] + pose.headX), y = Math.round(at[1] + pose.headY - pose.bob), up = -pose.bob, lying = LOW.includes(pose.body), sitting = pose.body === 'sit';
  const p = pace(pose), a = p === null ? 0 : Math.sin(p), air = pose.body === 'hang' || pose.run;
  const boot = (b, bx, by, far) => { b.rect(bx, by - 4, 3, 2, look.metal); b.rect(bx - 1, by - 3, 6, 3, far ? look.red2 : look.red); b.rect(bx - 1, by - 1, 6, 1, look.soft); };
  if (lying) {
    const over = pose.body === 'back';
    c.part(null, (b) => { b.rect(-14, over ? -8 : -4, 4, 4, look.red); b.rect(-14, over ? -3 : -4, 4, 3, look.red2); });
    c.part(null, (b) => { b.rect(-10, -9, 12, 9, look.base); b.rect(-10, -2, 12, 2, look.dark); b.rect(-7, -7, 4, 4, over ? look.light : look.dark); });
  } else {
    const hip = sitting ? -5 : -7, drop = pose.body === 'hang' ? 1 : 0;
    c.part(null, (b) => {
      if (sitting) { boot(b, 3, 0, true); boot(b, -5, 0, false); return; }
      boot(b, 2 - Math.round(a * 2.4), -Math.round(Math.max(0, -a) * 2) + drop, true);
      boot(b, -5 + Math.round(a * 2.4), -Math.round(Math.max(0, a) * 2) + drop, false);
    });
    if (air) c.part(null, (b) => { for (const bx of [-5, 2]) { const h = 2 + ((pose.run + pose.step) % 2); b.rect(bx, 0, 3, h, look.fire); b.rect(bx + 1, 0, 1, h + 1, '#fff2a8'); } }); // jets
    c.part(null, (b) => {
      b.rect(-6, hip - 8 + up, 13, 9, look.base); b.rect(-5, hip - 9 + up, 11, 11, look.base);
      b.rect(-5, hip + up, 11, 2, look.dark);
      b.rect(-5, hip - 2 + up, 11, 1, look.teal);
      b.rows(0, hip - 7 + up, ['.g.', 'ggg', '.g.'], { g: pose.tail > 0 ? look.lamp : look.light }); // the heart of the machine
    });
  }
  // Head: antenna, ears, and the screen.
  c.part(look.soft, (b) => { const lean = Math.round(pose.tail / 2) - (pose.run ? 1 : 0); b.line([[x, y - 7], [x + lean, y - 11]], 1, look.metal); b.oval(x + lean, y - 12, 1.7, 1.7, pose.tail > 0 ? look.lamp : look.red); });
  c.part(null, (b) => { b.rect(x - 12, y - 3, 3, 6, look.red); b.rect(x + 10, y - 3, 3, 6, look.red2); });
  c.part(look.soft, (b) => {
    b.rect(x - 10, y - 6, 21, 13, look.base); b.rect(x - 9, y - 7, 19, 15, look.base);
    b.rect(x - 9, y + 6, 19, 2, look.dark); b.rect(x + 9, y - 5, 2, 11, look.dark);
    b.rect(x - 8, y - 4, 17, 9, look.glass); b.rect(x - 7, y - 5, 15, 11, look.glass);
    b.rect(x - 6, y - 4, 3, 1, look.glare);
  });
  c.part(null, (b) => screen(b, x, y, pose, look));
  if (pose.body === 'climb') { c.part(look.soft, (b) => { const s = pose.step % 2 ? 2 : 0; b.rect(5, -13 + s, 5, 4, look.red); b.rect(5, -20 - s, 5, 4, look.red); }); return; }
  const swing = Math.round(a * 2), rest = lying ? [[-2, -2], [1, -2]] : [[-9, (sitting ? -5 : -8) + up + swing], [9, (sitting ? -5 : -8) + up - swing]];
  const [left, right] = hands(pose, paws, [x, y], rest);
  c.part(look.soft, (b) => {
    for (const [i, h] of [left, right].entries()) {
      const shoulder = lying ? [i ? 1 : -2, -5] : [i ? 7 : -7, (sitting ? -12 : -14) + up];
      b.line([shoulder, h], 1, look.metal);
      b.rect(Math.round(h[0]) - 1, Math.round(h[1]) - 1, 4, 4, i ? look.red : look.red2);
    }
  });
}

/** Kuro, a hamster under a hood, with a scarf that shows how fast it goes. */
export function ninja(c, look, pose, { at, paws, face }) {
  const x = Math.round(at[0] + pose.headX), y = Math.round(at[1] + pose.headY - pose.bob), up = -pose.bob, lying = LOW.includes(pose.body), sitting = pose.body === 'sit';
  const p = pace(pose), a = p === null ? 0 : Math.sin(p), fast = Boolean(pose.run), s = pose.tail;
  // The ends of the scarf, behind everything.
  c.part(null, (b) => {
    const far = fast ? 15 : pose.walk ? 11 : 8, from = [x - 6, y + 7];
    for (const [i, hang] of [[0, 0], [1, 3]]) {
      let before = from;
      for (let k = 1; k <= 4; k++) {
        const t = k / 4, next = [from[0] - far * t * (i ? 0.8 : 1), from[1] + hang * t + (fast ? -1 : 5 * t * t) + Math.sin(t * 4 + s * 1.5 + i) * 1.6 * t];
        b.line([before, next].map(([px, py]) => [px, Math.min(py, -2)]), k > 3 ? 1 : 2, i ? look.scarf2 : look.scarf);
        before = next;
      }
    }
  });
  if (!lying) c.part(null, (b) => { b.line([[x - 4, y + 9], [x - 11, y - 3]], 2, look.gold); b.line([[x - 11, y - 3], [x - 13, y - 7]], 2, look.scarf2); }); // a wooden sword on its back
  if (lying) {
    const over = pose.body === 'back';
    c.part(null, (b) => { b.oval(-3, -5, 8.6, 4.8, look.base, look.dark, 0.4); if (over) b.oval(-3, -6, 5, 3, look.mark); });
    c.part(look.soft, (b) => { for (const [i, fx] of [-11, -7].entries()) b.rect(fx, over ? -9 - ((pose.step + i) % 2) : -2, 4, 2, look.pale); });
  } else {
    const drop = pose.body === 'hang' ? 1 : 0;
    c.part(null, (b) => {
      if (sitting) { b.rect(-6, -2, 5, 2, look.pale); b.rect(3, -2, 5, 2, look.pale); return; }
      const long = fast ? 5 : 2.4;
      for (const [i, side] of [[0, -4], [1, 2]]) {
        const way = i ? -a : a, fx = side + Math.round(way * long), lift = Math.round(Math.max(0, i ? -(p === null ? 0 : Math.cos(p)) : p === null ? 0 : Math.cos(p)) * (fast ? 3 : 2));
        b.line([[side + 1, -5 + up], [fx + 1, -3 - lift + drop]], 2, look.dark);
        b.rect(fx, -2 - lift + drop, 4, 2, look.pale);
      }
    });
    c.part(null, (b) => {
      b.oval(fast ? 1 : 0, -8 + (sitting ? 2 : 0) + up, 6.6, 6, look.base, look.dark, 0.6);
      b.rect(-6 + (fast ? 1 : 0), -6 + (sitting ? 2 : 0) + up, 12, 2, look.scarf); // belt
    });
  }
  // Ears stick out of the hood.
  c.part(null, (b) => { const back = pose.ears ? 2 : 0; for (const side of [-1, 1]) { b.oval(x + side * (7 + back / 2), y - 7 + back, 3, 3, look.fur); b.oval(x + side * (7 + back / 2), y - 6.6 + back, 1.5, 1.6, look.inner); } });
  c.part(look.soft, (b) => {
    b.oval(x, y, 10, 8, look.base, look.dark, 0.62);
    b.oval(x + 1, y + 1.4, 8.2, 5, look.pale); // the face in its window
    b.oval(x + 1, y - 2.2, 7, 2.2, look.fur);
    b.rect(x - 1, y - 4, 4, 2, look.pale);
  });
  c.part(null, (b) => { b.rect(x - 8, y - 6, 17, 2, look.scarf); b.rows(x - 1, y - 7, ['ggggg', 'gwggg', 'ggggg'], { g: look.gold, w: '#fff6c8' }); }); // headband
  face(x + 1, y + 2);
  c.part(look.soft, (b) => { if (pose.body !== 'back') { b.oval(x - 1, y + 7.4, 7.4, 1.8, look.scarf, look.scarf2, 0.3); } });
  if (pose.body === 'climb') { c.part(look.soft, (b) => { const k = pose.step % 2 ? 2 : 0; b.rect(5, -7 + k, 5, 3, look.pale); b.rect(5, -16 - k, 5, 3, look.pale); }); return; }
  if (lying && !pose.paw) return;
  // It runs with its arms stretched out behind it.
  const rest = fast ? [[-12, -9 + up], [-9, -6 + up]] : [[-8, (sitting ? -3 : -6) + up + Math.round(a)], [7, (sitting ? -3 : -6) + up - Math.round(a)]];
  const [left, right] = hands(pose, paws, [x, y], rest);
  c.part(look.soft, (b) => {
    for (const [i, h] of [left, right].entries()) {
      b.line([[i ? 5 : -5, (sitting ? -8 : -10) + up], h], 2, look.base);
      b.rect(Math.round(h[0]), Math.round(h[1]) - 1, 3, 3, look.pale);
    }
  });
}
