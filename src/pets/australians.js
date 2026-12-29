// The pixel art of two of the four from Australia: a kangaroo and a koala. The other two have a file
// of their own, redback.js and gentleman.js. Drawn with the same brush and the same poses as the others
// in sprite.js.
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
