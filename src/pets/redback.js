// The pixel art of Ruby, a redback spider in a sports shirt: two legs to walk on, and six arms.
// Drawn with the same brush and the same poses as the others in sprite.js.
import { hands, pace } from './creatures.js';

const SHIRT = [
  '....sssssssss....',
  '..sssssssssssss..',
  '..ssssssssssssrr.',
  '.sssssssssssrrrr.',
  '.ssssssssrrrrrww.',
  '.sssssrrrrrwwwww.',
  '.sssrrrrwwwwwrrr.',
  'srrrrwwwwrrrrrrrr',
  'rrrwwrrrrrrrrrrrr',
  'hhhhhhhhhhhhhhhhh',
];
const BELLY = ['lllllllllllllllll', 'bbbbbbbbbbbbbbbbb', '.bbbbbbbbbbbbbbb.', '.dbbbbbbbbbbbbbd.', '..ddddbbbbbdddd..', '.....ddddddd.....'];
const HEAD = [
  '....lllllll....',
  '..bbbbbbbbbbb..',
  '.bbbbbbbbbbbbb.',
  '.bbbbbbbbbbbbb.',
  'lbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbb',
  'bbbmmmmmmmmmbbb',
  'bbmmmmmmmmmmmbb',
  '.bmmbbbbbbbmmb.',
  '.bmmbbbbbbbmmb.',
  '..dbbbbbbbbbd..',
  '....ddddddd....',
];
const EYES = { // the left one; the right one is its mirror image
  open: ['.www.', 'wwwww', 'wwkkw', 'wwkkw', '.www.'],
  shut: ['.....', '.....', '.....', 'g...g', '.ggg.'],
  happy: ['.....', '.www.', 'w...w', 'w...w', '.....'],
  half: ['.....', 'ggggg', 'wwkkw', 'wwkkw', '.www.'],
  wide: ['wwwww', 'wwwww', 'wwkww', 'wwwww', 'wwwww'],
  sad: ['...ww', '.wwww', 'wwkkw', 'wwkkw', '.www.'],
  dizzy: ['kwwwk', 'wkwkw', 'wwkww', 'wkwkw', 'kwwwk'],
  love: ['.....', 'rr.rr', 'rrrrr', '.rrr.', '..r..'],
};
const MOUTHS = {
  smile: ['wgwwgwwgw', 'wgwwgwwgw', '.gwwgwwg.'],
  open: ['wgwwgwwgw', 'kkkkkkkkk', '.kkpppkk.', '..kpppk..'],
  tongue: ['wgwwgwwgw', '.gwwgppp.', '.....ppp.', '......p..'],
  chew: ['.........', 'wgwwgwwgw', '.gwwgww..'],
  flat: ['.........', 'wgwwgwwgw'],
  wow: ['...www...', '..wkkkw..', '..wkkkw..', '...www...'],
};
const flip = (rows) => rows.map((row) => [...row].reverse().join(''));

export function redback(c, look, pose, { at, paws }) {
  const x = Math.round(at[0] + pose.headX), y = Math.round(at[1] + pose.headY - pose.bob), up = -pose.bob, s = pose.tail, p = pace(pose);
  const { body } = pose, lying = body === 'lie', over = body === 'back', sitting = body === 'sit', climbing = body === 'climb', hanging = body === 'hang';
  const tones = { b: look.base, l: look.lit, d: look.dark, s: look.shirt, r: look.mark, w: look.pale, h: look.hem, m: look.tash }, busy = (i) => (pose.step + i) % 2;
  /** Two pixels thick, with light on top and a point at the end. */
  const arm = (b, points) => {
    const way = points.map((q) => q.map(Math.round));
    b.line(way.slice(0, -1), 2, look.base);
    b.line(way.slice(0, -1), 1, look.lit);
    b.line(way.slice(-2), 1, look.base);
  };
  const drawArm = (points, edge = look.edge) => c.part(edge, (b) => arm(b, points));
  const place = Boolean(paws[pose.paw]), [left, right] = hands(pose, paws, [x, y], [null, null]);
  /** An arm to where a hand has to be, with the elbow out and below. */
  const raised = ([sx, sy], [hx, hy], side) => [[sx, sy], [sx + side * 6, sy + 1], [(sx + side * 7 + hx) / 2 + side, (sy + hy) / 2], [hx, hy]];

  const head = () => {
    c.part(null, (b) => { const back = pose.ears ? 1 : 0; for (const side of [-1, 1]) { b.rect(x + side * 4, y - 7, 1, 1, look.base); b.rect(x + side * (4 + back) + (s > 0 && side > 0 ? 1 : 0), y - 8 + back, 1, 1, look.base); } }); // horns
    c.part(look.edge, (b) => b.rows(x - 7, y - 6, HEAD, tones));
    c.part(null, (b) => {
      const e = { w: '#ffffff', k: '#0c0c10', g: look.grey, r: '#f0304a', p: '#f0788a' }, rows = EYES[pose.eyes] ?? EYES.open, moves = !pose.eyes || ['open', 'wide'].includes(pose.eyes);
      const white = rows.map((row) => row.replaceAll('k', 'w')), sad = pose.eyes === 'sad', dy = moves ? Math.sign(pose.lookY) : 0, dx = moves ? Math.sign(pose.lookX) : 0;
      for (const side of [-1, 1]) {
        const ex = side < 0 ? x - 5 : x + 1;
        if (!moves) b.rows(ex, y - 3, side < 0 ? rows : flip(rows), e);
        else { b.rows(ex, y - 3, white, e); if (pose.eyes === 'wide') b.rect(ex + 2 + dx, y - 1 + dy, 1, 1, e.k); else b.rect(ex + 2 + Math.min(0, dx), y - 1 + Math.min(0, dy), 2, 2, e.k); }
        const brow = sad ? ['...g', '..g.', 'gg..'] : ['.ggg', 'g...']; // eyebrows
        b.rows(side < 0 ? ex - 1 : ex + 2, y - (sad ? 6 : 5) - (pose.eyes === 'wide' ? 1 : 0), side < 0 ? brow : flip(brow), e);
      }
      if (sad) b.rect(x - 5, y + 2, 1, 2, '#7cc8f5');
      b.rows(x - 4, y + 3, MOUTHS[pose.mouth] ?? MOUTHS.smile, e);
    });
  };

  if (lying || over) { // flat on the ground, the head to the right
    c.part(null, (b) => { // legs
      for (const i of [1, 0]) {
        const k = busy(i);
        if (over) { b.line([[-10 + i * 2, -5], [-14 + i * 4, -11 - k]], 3, i ? look.dark : look.base); b.rect(-15 + i * 4, -14 - k, 3, 4, look.lit); }
        else { b.line([[-9, -3 - i * 3], [-17, -3 - i * 3]], 3, i ? look.dark : look.base); b.rect(-20, -5 - i * 3, 3, 5, look.lit); }
      }
    });
    for (const [i, from] of [-7, -3, 1].entries()) drawArm(over ? [[from, -9], [from - 2, -14], [from + busy(i) * 2, -18 - busy(i)], [from + 1 + busy(i) * 2, -21 - busy(i)]] : [[from, -8], [from - 2, -13 - (s > 0 ? 1 : 0)], [from - 5, -13], [from - 7, -9]]);
    c.part(look.edge, (b) => { // the shirt lies on its side as well
      const flat = [...SHIRT, ...BELLY].map((row) => [...row].filter((_, i) => i % 2 === 0 || i > 11)); // squeezed a little
      flat.forEach((row, j) => row.forEach((t, i) => { if (tones[t]) b.rect(4 - j, -11 + i, 1, 1, tones[t]); }));
    });
    for (const [i, from] of (over ? [-8, 0] : [-10, 4]).entries()) drawArm(over ? [[from + 3, -9], [from + 5, -13], [from + 4 - busy(i), -17], [from + 2 - busy(i), -19]] : [[from, -5], [from + 3, -5], [from + 5, -1]]);
    head();
    if (place && !over) for (const [h, side] of [[pose.paw === 'up' ? left : null, -1], [right, 1]]) if (h) drawArm([[x + side * 6, y + 3], [x + side * 10, y + 1], [Math.min(20, h[0]), h[1]]]);
    return;
  }

  const lean = climbing ? -3 : 0, drop = sitting ? 8 : 0, top = -24 + up + drop, a = p === null ? 0 : Math.sin(p);
  // Legs. Standing it shows its toes to both sides, walking it goes where the toes point.
  for (const side of [1, -1]) {
    c.part(look.edge, (b) => {
      const i = side > 0 ? 1 : 0;
      if (sitting) { b.line([[side * 4 - 1, -3], [side * 10 - 1, -3]], 3, look.base); b.line([[side * 4 - 1, -3], [side * 10 - 1, -3]], 1, look.lit); b.rect(side * 12 - 1, -5 - (p === null ? 0 : busy(i)), 3, 5, look.base); b.rect(side * 12 - 1, -5 - (p === null ? 0 : busy(i)), 3, 1, look.lit); return; }
      const hip = [lean + (side < 0 ? -6 : 3), -10 + up], moving = p !== null && !hanging, phase = (p ?? 0) + i * Math.PI, far = pose.run ? 5 : 3;
      const lift = Math.round(moving ? Math.max(0, Math.cos(phase)) * (pose.run ? 3 : 2) : hanging || climbing ? busy(i) * 2 : 0), foot = Math.round(hip[0] + (climbing ? (side > 0 ? 4 : 2) : moving ? Math.sin(phase) * far : 0)), ground = -lift + (hanging ? 1 : 0);
      b.line([hip, [foot, ground - 4]], 4, look.base);
      b.line([[hip[0], hip[1] + 3], [foot, ground - 3]], 1, look.lit);
      const toes = moving || climbing ? 1 : side;
      b.rect(foot - (toes < 0 ? 2 : 0), ground - 2, 6, 2, look.base); b.rect(foot + (toes < 0 ? -1 : 0), ground - 3, 5, 1, look.base);
      b.rect(foot - (toes < 0 ? 2 : -3), ground - 1, 3, 1, look.sole);
    });
  }
  // Three arms on each side, the low ones in front.
  const wave = (i) => Math.round(p === null ? (s > 0 && i % 2 ? 1 : 0) : Math.sin(p + i * 2) * (pose.run ? 2 : 1)), thinking = pose.paw === 'lick';
  for (const row of [0, 1, 2]) {
    for (const [i, side] of [-1, 1].entries()) {
      const hand = row === 0 && place ? (side > 0 ? right : pose.paw === 'up' ? left : null) : null, k = wave(row * 2 + i), edge = side < 0 ? -1 : 0; // lines grow to the right
      const out = (list) => list.map(([px, py]) => [lean + side * px + edge, top + py]);
      if (hand && thinking) continue;
      if (hand) { drawArm(raised([lean + side * 7 + edge, top + 2], hand, side)); continue; }
      if (climbing && side > 0) { const reach = busy(row) * 2; drawArm([[lean + 7, top + 3 + row * 5], [6, top - 1 + row * 6 - reach], [9, top + 1 + row * 6 - reach]].map(([px, py]) => [px, Math.min(py, -2)])); continue; }
      const points = row === 0 ? (hanging ? [[7, 2], [12, 1], [16, -4 - busy(i)], [19, -8 - busy(i)]] : [[7, 2], [12, -1], [17, 2 + k], [19, 8 + k]])
        : row === 1 ? [[8, 6], [13, 7], [17, 12 + k], [17, 17 + k]] : sitting ? [[8, 11], [11, 10], [14, 12], [15, 15]] : [[8, 12], [12, 13], [14, 18 + k], [12, 22 + k]];
      if (sitting && row === 1) { points.splice(1, 3, [13, 5], [17, 7], [19, 12]); }
      drawArm(out(points));
    }
  }
  c.part(null, (b) => b.rect(Math.round((x + lean) / 2) - 4, top - 2, 9, 4, look.dark)); // neck
  c.part(look.edge, (b) => b.rows(lean - 8, top, [...SHIRT, ...BELLY], tones));
  head();
  if (thinking) drawArm([[lean + 7, top + 2], [lean + 11, top + 5], [x + 7, y + 7], right], look.lit); // a hand at the chin
}
