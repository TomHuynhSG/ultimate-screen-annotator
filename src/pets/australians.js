// The pixel art of the four from Australia: a kangaroo, a koala, a redback spider, and a book
// that teaches there. Drawn with the same brush and the same poses as the others in sprite.js.
import { LOW, hands, pace } from './creatures.js';

const up2 = (pose) => (pose.step % 2 ? 2 : 0);

/** Tilly, a kangaroo. Someone lives in her pouch. */
export function kangaroo(c, look, pose, { at, paws, face }) {
  const x = Math.round(at[0] + pose.headX), y = Math.round(at[1] + pose.headY - pose.bob), up = -pose.bob, s = pose.tail;
  const lying = LOW.includes(pose.body), sitting = pose.body === 'sit', climbing = pose.body === 'climb', air = Boolean(pose.run) || pose.body === 'hang';
  const joey = (b, jx, jy) => {
    b.rect(jx - 3, jy - 5 - (s > 0 ? 1 : 0), 2, 4, look.dark); b.rect(jx + 2, jy - 5, 2, 4, look.dark);
    b.oval(jx + 0.5, jy, 3.4, 2.9, look.base);
    b.rect(jx - 1, jy - 1, 1, 2, look.nose); b.rect(jx + 2, jy - 1, 1, 2, look.nose); b.rect(jx, jy + 1, 2, 1, look.soft);
  };
  if (lying) {
    const over = pose.body === 'back';
    c.part(null, (b) => b.line([[-9, -4], [-15, -2], [-20, -2 - Math.max(0, s)]], 3, look.dark));
    c.part(null, (b) => { b.oval(-4, -5, 9.6, 5, look.base, look.dark, 0.4); if (over) b.oval(-3, -7, 6, 3, look.pale); });
    c.part(look.soft, (b) => {
      if (over) for (const [i, fx] of [-11, -6].entries()) { const h = 6 + ((pose.step + i) % 2); b.rect(fx, -8 - h, 3, h, look.base); b.rect(fx, -9 - h, 3, 2, look.soft); }
      else { b.oval(-7, -4, 4.4, 3.6, look.base, look.dark, 0.3); b.rect(-9, -2, 10, 2, look.soft); }
    });
    if (over) c.part(look.soft, (b) => joey(b, -2, -10));
  } else {
    const low = sitting ? 2 : 0;
    // A tail to lean on. In a jump it streams out behind.
    c.part(null, (b) => {
      const tip = air ? [-18, -9 + s] : climbing ? [-10, 1] : [-18, -2 - Math.max(0, s)];
      b.line([[-5, -8 + up + low], [-10, air ? -7 : -4], tip], 3, look.dark); b.line([[-4, -6 + up + low], [-9, air ? -5 : -3]], 3, look.dark);
    });
    const foot = (b, dx, far) => {
      const color = far ? look.dark : look.base, sole = far ? look.dark : look.soft;
      if (climbing) { b.rect(2, -5 + dx, 7, 3, color); return; }
      if (pose.run === 1 || pose.run === 6) { b.line([[-4 + dx, -5], [-9 + dx, -1]], 3, color); b.line([[-9 + dx, 0], [-14 + dx, 1]], 2, sole); } // pushes off
      else if (pose.run === 2 || pose.run === 3) { b.line([[-3 + dx, -5], [-6 + dx, -2]], 3, color); b.rect(-6 + dx, -1, 9, 2, sole); } // tucked in
      else if (pose.run) { b.line([[0 + dx, -5], [5 + dx, -2]], 3, color); b.rect(4 + dx, -1, 8, 2, sole); } // reaches out
      else if (pose.body === 'hang') { const k = up2(pose); b.line([[-3 + dx, -5], [-3 + dx, -1 + k / 2]], 3, color); b.rect(-3 + dx, 1, 7, 2, sole); }
      else b.rect(-5 + dx, -2, sitting ? 13 : 11, 2, sole);
    };
    c.part(null, (b) => foot(b, 3, true));
    c.part(null, (b) => {
      b.oval(2, -14 + up + low, 5, 6, look.base, look.dark, 0.8);
      b.oval(-1, -8 + up / 2 + low, 7.4, 6.6, look.base, look.dark, 0.6);
      b.oval(3.5, -10 + up + low, 3.8, 7, look.pale);
    });
    c.part(look.soft, (b) => joey(b, 4, -10 + up + low));
    c.part(look.soft, (b) => b.oval(4, -5.5 + up + low, 4.6, 3, look.pale, look.pouch, 0.1));
    c.part(look.soft, (b) => { if (!climbing) b.oval(-4, -5 + low / 2, 4.6, 4.2, look.base, look.dark, 0.35); });
    c.part(null, (b) => foot(b, 0, false));
  }
  // Ears that hear everything.
  c.part(null, (b) => {
    if (pose.ears) { for (const dy of [0, 3]) { b.line([[x - 4, y - 5 + dy], [x - 12, y - 8 + dy]], 3, look.base); b.line([[x - 5, y - 4 + dy], [x - 11, y - 7 + dy]], 1, look.inner); } return; }
    for (const [ex, tip] of [[-5, -2], [4, s > 0 ? 3 : 1]]) {
      b.line([[x + ex, y - 6], [x + ex + tip / 2, y - 12]], 4, look.base); b.rect(x + ex + tip, y - 14, 3, 3, look.base);
      b.line([[x + ex + 1, y - 7], [x + ex + 1 + tip / 2, y - 12]], 2, look.inner);
    }
  });
  c.part(look.soft, (b) => {
    b.oval(x, y, 8.8, 7, look.base, look.dark, 0.7);
    b.oval(x + 2.5, y + 3.6, 5.6, 3.2, look.pale);
  });
  face(x + 1, y);
  c.part(null, (b) => b.rect(x + 1, y + 1, 3, 2, look.nose));
  if (climbing) { c.part(look.soft, (b) => { const k = up2(pose); b.rect(5, -8 + k, 5, 3, look.base); b.rect(5, -16 - k, 5, 3, look.base); }); return; }
  if (lying && !pose.paw) return;
  const drop = sitting ? 2 : 0, rest = lying ? [[2, -2], [5, -2]] : [[1, -9 + up + drop], [9, -10 + up + drop]];
  const [left, right] = hands(pose, paws, [x, y], rest);
  c.part(look.soft, (b) => {
    for (const [i, h] of [left, right].entries()) {
      if (!i && pose.paw !== 'up') continue;
      b.line([lying ? [3, -5] : [i ? 6 : -2, -15 + up + drop], h], 2, look.base);
      b.rect(Math.round(h[0]), Math.round(h[1]), 3, 2, look.soft);
    }
  });
}

/** Banjo, a koala: mostly ears and nose. */
export function koala(c, look, pose, { at, paws, face }) {
  const x = Math.round(at[0] + pose.headX), y = Math.round(at[1] + pose.headY - pose.bob), up = -pose.bob;
  const lying = LOW.includes(pose.body), sitting = pose.body === 'sit', climbing = pose.body === 'climb', p = pace(pose), a = p === null ? 0 : Math.sin(p);
  if (lying) {
    const over = pose.body === 'back';
    c.part(null, (b) => { b.oval(-5, -5, 9.6, 5.4, look.base, look.dark, 0.4); if (over) b.oval(-4, -7, 6.4, 3.4, look.pale); });
    c.part(look.soft, (b) => { for (const [i, fx] of [-12, -6].entries()) b.oval(fx, over ? -10 - ((pose.step + i) % 2) : -1.5, 2.8, over ? 2.6 : 1.8, look.dark); });
  } else {
    const low = sitting ? 1 : 0, drop = pose.body === 'hang' ? 1 : 0;
    c.part(null, (b) => {
      if (climbing) { const k = up2(pose); b.rect(2, -5 - k, 7, 4, look.dark); return; }
      if (sitting) return;
      const long = pose.run ? 4.5 : 2.4;
      for (const [i, side] of [[0, -4], [1, 4]]) { const way = i ? -a : a, lift = p === null ? 0 : Math.max(0, (i ? -1 : 1) * Math.cos(p)) * 2.4; b.oval(side + way * long, -2 - lift + drop, 3.4, 2.6, look.dark); }
    });
    c.part(null, (b) => { b.oval(0, -8 + low + up / 2, 8, 7.4, look.base, look.dark, 0.6); b.oval(2, -7 + low + up / 2, 5, 5.6, look.pale); });
    if (sitting) c.part(look.soft, (b) => { for (const side of [-5, 7]) { b.oval(side, -2, 3.2, 2.6, look.base, look.dark, 0.3); b.rect(side - 1, -2, 2, 1, look.inner); } }); // soles
  }
  // Fluffy ears, too big for its head.
  c.part(null, (b) => {
    const back = pose.ears ? 2 : 0, twitch = pose.tail > 0 ? 1 : 0;
    for (const side of [-1, 1]) {
      const ex = x + side * 10, ey = y - 5 + back - (side > 0 ? twitch : 0);
      b.oval(ex, ey, 5, 4.8, look.base, look.dark, 0.7); b.oval(ex + side * 0.4, ey + 0.6, 3, 2.8, look.inner);
      for (const [dx, dy] of [[5, -2], [5, 2], [2, 5]]) b.rect(ex + side * dx, ey + dy, 1, 1, look.pale); // tufts
    }
  });
  c.part(look.soft, (b) => { b.oval(x, y, 10, 8, look.base, look.dark, 0.7); b.oval(x + 1.5, y + 5, 5, 2.4, look.pale); });
  face(x + 1, y, { low: 2 });
  c.part(null, (b) => { b.oval(x + 1.5, y + 1, 2.2, 3, look.nose); b.rect(x + 1, y - 1, 1, 1, look.shine); });
  if (climbing) { c.part(look.soft, (b) => { const k = up2(pose); b.rect(4, -8 + k, 6, 4, look.base); b.rect(4, -17 - k, 6, 4, look.base); b.rect(9, -8 + k, 1, 4, look.nose); b.rect(9, -17 - k, 1, 4, look.nose); }); return; }
  if (lying && !pose.paw) { c.part(look.soft, (b) => b.oval(3, -1.4, 3.6, 1.8, look.base)); return; }
  const rest = [[-8, (sitting ? -5 : -6) + up + a], [8, (sitting ? -5 : -6) + up - a]], [left, right] = hands(pose, paws, [x, y], rest);
  c.part(look.soft, (b) => {
    for (const [i, h] of [left, right].entries()) { if (lying && !i && pose.paw !== 'up') continue; b.line([lying ? [2, -5] : [i ? 5 : -7, -11 + up], h], 3, look.base); b.oval(h[0] + 1, h[1] + 1, 2.3, 2, look.base, look.dark, 0.2); }
  });
}

/** Ruby, a redback spider. The stripe is a warning, the flowers are not. */
export function spider(c, look, pose, { at, paws, face }) {
  const x = Math.round(at[0] + pose.headX), y = Math.round(at[1] + pose.headY - pose.bob), up = -pose.bob, s = pose.tail;
  const lying = pose.body === 'lie', over = pose.body === 'back', sitting = pose.body === 'sit', climbing = pose.body === 'climb', hanging = pose.body === 'hang';
  const p = pace(pose), waves = Boolean(paws[pose.paw]) && !over && !climbing, dots = (list) => list.map((d) => d.map(Math.round));
  // Eight legs, from left to right. While one half of them stands, the other half steps.
  const leg = (b, i) => {
    const side = i < 4 ? -1 : 1, n = side < 0 ? 3 - i : i - 4, far = n % 2 === 1, turn = i % 2 ? Math.PI : 0; // n: 0 inside, 3 outside
    const step = p === null ? 0 : Math.sin(p + turn), lift = p === null ? ((pose.step + i) % 4 === 1 && pose.step ? 2 : 0) : Math.max(0, Math.cos(p + turn)) * 3;
    const hip = [side * (3 + n), (lying ? -4 : sitting ? -6 : -8) + up], reach = [7, 11, 16, 20][n];
    let knee = [side * (reach - 2 + n * 0.3) + step, [-8, -11, -14, -16][n] + (lying ? 7 - n : sitting ? 1 : 0) + up - lift / 2], foot = [side * reach + step * (pose.run ? 3 : 2), -1 - lift];
    if (over) { const k = (pose.step + i) % 2; hip[1] = -5; knee = [side * (4 + n * 4), -13 - k - (3 - n)]; foot = [side * (2 + n * 4), -16 - k * 2 - (3 - n)]; }
    else if (climbing) { const k = ((pose.step + i) % 2) * 2, fy = -1 - i * 3.6 - k; hip[0] = 2; hip[1] = -4 - i * 1.6; knee = [7, fy - 2]; foot = [10, fy]; }
    else if (hanging) { const k = (pose.step + i) % 2; knee = [side * (6 + n * 4), -13 - n - k]; foot = [side * (5 + n * 4.6) + k, -1 - n + k * 2]; }
    const color = far ? look.soft : look.base;
    b.line(dots([hip, knee, foot]), 1, color);
    b.rect(Math.round(knee[0]), Math.round(knee[1]), 1, 2, look.joint); b.rect(Math.round(foot[0]), Math.round(foot[1]), 1, 1, look.joint);
  };
  const lifted = (i) => waves && (i === 7 || (i === 0 && pose.paw === 'up'));
  c.part(null, (b) => { for (let i = 0; i < 8; i++) if (!lifted(i)) leg(b, i); });
  // Her round behind, with the red stripe.
  const bx = climbing ? -2 : -7 - (pose.run ? 1 : 0), by = climbing ? -5 : (lying ? -7 : over ? -6 : sitting ? -10 : -13) + up + Math.round(s / 2), r = lying ? 6 : 7.2;
  c.part(null, (b) => {
    b.oval(bx, by, 7.6, r, look.base, look.dark, 0.5);
    if (over) { b.rows(bx - 4, by - 3, ['rrrrr', '.rrr.', '..r..', '.rrr.', 'rrrrr'], { r: look.mark }); return; } // an hourglass, below
    b.rows(bx - 4, by - Math.round(r), ['..rrr.', '.rrrr.', '.rpr..', '.rrr..', 'rrrr..', '.rr...', '.rrr..', '..r...'], { r: look.mark, p: look.inner });
    b.rect(bx - 6, by - 2, 1, 2, look.shine);
  });
  c.part(look.soft, (b) => { b.oval(x, y, 9, 7.2, look.base, look.dark, 0.7); b.oval(x + 1.5, y + 1.2, 7.4, 4.8, look.face); });
  c.part(null, (b) => { for (const dx of [-1, 1, 3, 5]) b.rect(x + dx - 1, y - 5 - (dx === 1 || dx === 3 ? 1 : 0), 1, 1, look.shine); }); // four more eyes, small ones
  face(x + 1, y + 1);
  c.part(look.soft, (b) => { // a sprig of wattle
    b.line([[x + 5, y - 6], [x + 9, y - 9]], 1, look.leaf);
    for (const [dx, dy] of [[4, -8], [7, -6], [8, -9]]) { b.oval(x + dx, y + dy, 1.5, 1.5, look.wattle); b.rect(x + dx, y + dy - 1, 1, 1, look.pale); }
  });
  if (waves) {
    const [left, right] = hands(pose, paws, [x, y], [null, null]);
    c.part(null, (b) => { for (const [i, h] of [pose.paw === 'up' ? left : null, right].entries()) if (h) { const side = i ? 1 : -1; b.line(dots([[x + side * 6, y + 5], [x + side * 11, y + 2], h]), 1, look.base); b.rect(Math.round(h[0]), Math.round(h[1]), 2, 2, look.joint); } });
  }
}

/** Folio, a book of good manners. The covers are its wings, the bookmark is its tail. */
export function book(c, look, pose, { at, paws, face }) {
  const x = Math.round(at[0] + pose.headX), y = Math.round(at[1] + pose.headY - pose.bob), s = pose.tail, p = pace(pose), a = p === null ? 0 : Math.sin(p);
  const lying = pose.body === 'lie', open = pose.body === 'back', sitting = pose.body === 'sit', climbing = pose.body === 'climb', hanging = pose.body === 'hang', flying = Boolean(pose.wings);
  const monocle = (b, mx, my) => { // round the eye in front, on a chain
    for (const [dx, dy] of [[0, -3], [1, -3], [2, -3], [3, -2], [4, -1], [4, 0], [4, 1], [4, 2], [3, 3], [2, 4], [1, 4], [0, 4], [-1, 3], [-2, 2], [-2, 1], [-2, 0], [-2, -1], [-1, -2]]) b.rect(mx + dx, my + dy, 1, 1, look.gold);
    b.line([[mx + 4, my + 3], [mx + 5, my + 6]], 1, look.gold);
  };
  const bow = (b, bx, by) => { b.rows(bx - 4, by, ['rr...rr', 'rrrkrrr', 'rrrkrrr', 'rr...rr'], { r: look.bow, k: look.bow2 }); };
  if (open || lying) {
    c.part(null, (b) => b.line([[-13, -3], [-18, -2 - Math.max(0, s)], [-21, -1]], 2, look.ribbon));
    const top = lying ? -12 : -11;
    c.part(null, (b) => {
      b.rect(-14, top, 28, -top, look.base); b.rect(-14, -2, 28, 2, look.dark); b.rect(-14, top, 3, -top, look.dark);
      if (open) { b.rect(-13, top - 2, 26, 10, look.page); b.rect(-13, top + 7, 26, 1, look.edge); b.rect(-1, top - 1, 1, 9, look.edge); for (const k of [0, 2, 4, 6]) b.rect(-11, top + k, 6, 1, look.edge); }
      else { b.rect(12, top + 1, 2, -top - 3, look.page); for (const cx of [-11, 9]) b.rect(cx, top, 3, 2, look.gold); }
    });
    face(x, y); c.part(null, (b) => monocle(b, x + 3, y - 1));
    if (pose.paw) { const [left, right] = hands(pose, paws, [x, y], [null, null]); c.part(null, (b) => { for (const h of [pose.paw === 'up' ? left : null, right]) if (h) b.rect(Math.round(h[0]), Math.round(h[1]), 3, 3, look.page); }); }
    return;
  }
  const foot = sitting ? 0 : 3, height = sitting ? 21 : 22, bottom = -foot - (flying ? 1 : 0), lean = (row) => Math.round((x - at[0]) * (1 - row / height)), rise = Math.round((y - at[1]) * 0.7), top = bottom - height + rise;
  c.part(null, (b) => b.line([[-6, bottom - 2], [-10, bottom + (sitting ? -1 : 1)], [-13 - Math.round(s), Math.min(-1, bottom + 1 - Math.max(0, Math.round(s)) * 2)]], 2, look.ribbon));
  if (flying) c.part(null, (b) => { // both covers wide open, and pages between
    const up = pose.wings === 1;
    for (const side of [-1, 1]) for (let i = 0; i < 12; i++) { const wx = side * (9 + i) - (side < 0 ? 1 : 0), dy = Math.round((up ? -i * 0.8 : i * 0.55)); b.rect(wx, top + 2 + dy, 1, 15, i > 9 ? look.dark : look.base); b.rect(wx, top + 4 + dy, 1, 10, i % 3 === 2 ? look.edge : look.page); }
  });
  c.part(null, (b) => { // shoes
    if (climbing) { const k = up2(pose); b.rect(3, -4 - k, 7, 3, look.shoe); return; }
    if (sitting) { b.rect(-7, -2, 5, 2, look.shoe); b.rect(4, -2, 5, 2, look.shoe); return; }
    for (const [i, side] of [-6, 3].entries()) {
      const way = i ? -a : a, lift = p === null ? 0 : Math.round(Math.max(0, (i ? -1 : 1) * Math.cos(p)) * 2.4), kick = hanging ? 1 + ((pose.step + i) % 2) : 0;
      b.rect(Math.round(side + way * (pose.run ? 4 : 2.4)), -2 - lift + kick, 5, 2, look.shoe); b.rect(Math.round(side + way * 1.2) + 1, -4 - lift + kick, 2, 2, look.dark);
    }
  });
  c.part(null, (b) => {
    for (let row = 0; row < bottom - top; row++) {
      const l = lean((row / (bottom - top)) * height), ry = top + row;
      b.rect(-10 + l, ry, 20, 1, row > bottom - top - 3 ? look.dark : look.base);
      b.rect(-10 + l, ry, 3, 1, look.dark); b.rect(-9 + l, ry, 1, 1, look.soft);
      if (row > 0 && row < bottom - top - 1) b.rect(9 + l, ry, 2, 1, row % 2 ? look.page : look.edge); // its pages
      if (row < 2 || row > bottom - top - 3) { b.rect(6 + l, ry, 3, 1, look.gold); }
    }
    b.rect(-7 + lean(0), top, 15, 1, look.light);
    b.oval(x + 1, y + 1, 7, 5, look.light);
  });
  face(x, y); c.part(null, (b) => monocle(b, x + 3, y - 1));
  c.part(null, (b) => bow(b, x + 1, y + 8));
  if (climbing) { c.part(look.soft, (b) => { const k = up2(pose); b.rect(8, -10 + k, 4, 3, look.page); b.rect(8, -19 - k, 4, 3, look.page); }); return; }
  const rest = [[-14, y + 9 + Math.round(a * 2)], [12, y + 9 - Math.round(a * 2)]], [left, right] = hands(pose, paws, [x, y], rest);
  if (flying && !pose.paw) return;
  c.part(null, (b) => { for (const [i, h] of [left, right].entries()) { b.line([[i ? 10 : -10, y + 5], [i ? 12 : -12, y + 6], h].map((d) => d.map(Math.round)), 1, look.dark); b.rect(Math.round(h[0]) - 1, Math.round(h[1]) - 1, 3, 3, look.page); } }); // white gloves
}
