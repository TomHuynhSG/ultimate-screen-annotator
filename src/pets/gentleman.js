// The pixel art of Sir Stache, a gentleman of few corners: a red disc that ends in steps on one side,
// with a top hat, thick glasses and a moustache. Drawn with the same brush and the same poses as the
// others in sprite.js.
import { hands, pace } from './creatures.js';

const HAT = ['..wwwwwwwww..', '..wnnnnnnnw..', '..wnnnnnnnw..', '..wnnnnnnnw..', '..wnnnnnnnw..', '..wwwwwwwww..', 'w.wnnnnnnnw.w', 'wwwnnnnnnnwww', 'wnnnnnnnnnnnw', '.wwwwwwwwwww.'];
const GLASSES = [
  '....nnnnnnnn...nnnnnnnn....',
  '...nnnnnnnnnn.nnnnnnnnnn...',
  'nn.nnwwwwwwnn.nnwwwwwwnn.n',
  'nnnnnwwwwwwnnnnnwwwwwwnnnn',
  '...nnwwwwwwnnnnnwwwwwwnn...',
  '...nnwwwwwwnn.nnwwwwwwnn...',
  '...nnwwwwwwnn.nnwwwwwwnn...',
  '...nnnnnnnnnn.nnnnnnnnnn...',
  '....nnnnnnnn...nnnnnnnn....',
];
const MOUSTACHE = ['n...........n', 'n..nnn.nnn..n', 'nnnnnnnnnnnnn', '.nnnnnnnnnnn.', '..nnn...nnn..'];
/** What can be seen in his glasses. Nothing, most of the time. */
const EYES = {
  shut: ['......', '......', '......', 'nnnnnn', '......'],
  happy: ['......', '..nn..', '.n..n.', 'n....n', '......'],
  half: ['nnnnnn', 'nnnnnn', '......', '......', '......'],
  sad: ['nnnn..', 'nn....', '..nn..', '..nn..', '......'], // the left one; the other is its mirror image
  dizzy: ['n...n.', '.n.n..', '..n...', '.n.n..', 'n...n.'],
  love: ['.r.r..', 'rrrrr.', 'rrrrr.', '.rrr..', '..r...'],
};
const flip = (rows) => rows.map((row) => [...row].reverse().join(''));

/** His body, row by row from the middle: round on the right, three steps on the left. */
function disc(b, x, y, look) {
  for (let j = -14; j < 14; j++) {
    const k = Math.abs(j + 0.5), round = Math.round(Math.sqrt(14.2 * 14.2 - k * k) - 0.5), left = k < 5 ? -14 : k < 11 ? -9 : -3;
    for (let i = left; i <= round; i++) b.dot(x + i, y + j, i > round - 2 && j > -8 || j > 11 || (k < 11 && j === 10 && i < -3) || (j === 4 && i < -9) ? look.dark : look.base);
  }
}

export function gentleman(c, look, pose, { at, paws }) {
  const x = Math.round(at[0] + pose.headX), y = Math.round(at[1] + pose.headY - pose.bob), s = pose.tail, p = pace(pose), a = p === null ? 0 : Math.sin(p);
  const { body, wings } = pose, lying = body === 'lie', over = body === 'back', sitting = body === 'sit', climbing = body === 'climb', hanging = body === 'hang', low = lying || over || sitting;
  const middle = y + 2, busy = (i) => (pose.step + i) % 2, ink = look.line, tones = { n: ink, w: look.pale, r: look.mark };

  const legs = () => {
    for (const side of [1, -1]) {
      c.part(ink, (b) => {
        const i = side > 0 ? 1 : 0;
        if (low) { const k = over ? 3 + busy(i) * 2 : 0, fx = x + side * 9 - 1; b.line([[x + side * 4, -3 - k / 2], [fx, -3 - k]], 2, look.limb); b.rect(fx + (side > 0 ? 1 : -1), -5 - k, 3, 5, look.shoe); b.rect(fx + (side > 0 ? 1 : -1), -5 - k, 3, 1, look.pale); return; }
        const moving = p !== null && !hanging, phase = (p ?? 0) + i * Math.PI, hip = x + (side < 0 ? -5 : 3), lift = Math.round(moving ? Math.max(0, Math.cos(phase)) * (pose.run ? 3 : 2) : hanging || climbing ? busy(i) * 2 : 0);
        const foot = Math.round(hip + (moving ? Math.sin(phase) * (pose.run ? 5 : 3) : climbing ? 4 : 0)), ground = -lift + (hanging ? 1 : 0), toes = moving || climbing ? 1 : side;
        b.line([[hip, middle + 12], [foot, ground - 4]], 2, look.limb);
        b.rect(foot, ground - 3, 2, 1, look.pale); // spats
        b.rect(foot - (toes < 0 ? 3 : 0), ground - 2, 5, 2, look.shoe);
      });
    }
  };
  const greets = pose.paw === 'hat', [left, right] = hands(pose, paws, [x, y], [null, null]), swing = Math.round(a * 2);
  const arms = (front) => {
    for (const [i, side] of [-1, 1].entries()) {
      const given = side > 0 ? right : left, before = (Boolean(given) && ['lick', 'hat'].includes(pose.paw)) || climbing;
      if (before !== front) continue;
      const shoulder = [x + (side < 0 ? -14 : 13), middle + 2];
      const hand = (given ?? (climbing ? [9, side > 0 ? y - 6 - busy(0) * 2 : y + 9 + busy(0) * 2] : wings ? [x + side * 19, middle + (wings === 1 ? -9 : 8)] : over || hanging ? [x + side * 18, middle - 6 - busy(i) * 2] : [x + side * 17, lying ? -2 : middle + 8 - side * swing])).map(Math.round);
      const elbow = front && !greets ? [climbing ? 2 : x + side * 14, middle + 7] : [x + side * 17, Math.round((shoulder[1] + hand[1]) / 2)];
      c.part(ink, (b) => { b.line([climbing ? [x + side * 6, middle + 4] : shoulder, elbow, hand], 2, look.limb); });
      c.part(ink, (b) => { b.rect(hand[0] - 1, hand[1] - 1, 4, 3, look.pale); b.rect(hand[0], hand[1] - 2, 2, 5, look.pale); }); // white gloves
    }
  };

  if (!low) legs();
  arms(false);
  c.part(null, (b) => disc(b, x, middle, look));
  c.part(null, (b) => {
    b.rows(x - 13, y - 4, GLASSES, tones);
    for (const side of [-1, 1]) {
      const ex = side < 0 ? x - 8 : x + 3;
      if (pose.eyes === 'wide') b.rect(ex + 2 + Math.sign(pose.lookX), y - 1 + Math.sign(pose.lookY), 2, 2, ink);
      else if (EYES[pose.eyes]) b.rows(ex, y - 2, side > 0 && pose.eyes === 'sad' ? flip(EYES.sad) : EYES[pose.eyes], tones);
    }
    if (pose.eyes === 'sad') b.rect(x - 9, y + 5, 1, 2, look.tear);
    const m = { k: ink, p: look.tongue };
    if (pose.mouth === 'open') b.rows(x - 3, y + 9, ['.......', 'kkkkkkk', '.kpppk.', '..kkk..'], m);
    if (pose.mouth === 'wow') b.rows(x - 1, y + 10, ['kkk', 'kkk', '.k.'], m);
    if (pose.mouth === 'tongue') b.rows(x - 1, y + 10, ['kkkk', '.ppp', '.ppp', '..p.'], m);
    const curl = pose.mouth === 'flat' ? 1 : 0; // the moustache says something as well
    b.rows(x - 6 + (pose.mouth === 'chew' ? 1 : 0), y + 6 + curl - (s > 0 ? 1 : 0) + (s > 0 && curl ? 1 : 0), curl ? MOUSTACHE.slice(1) : MOUSTACHE, tones);
  });
  // The hat comes off for a greeting, jumps when he is startled, and comes down over his eyes when he sleeps.
  const asleep = lying && pose.eyes === 'shut', off = greets && Math.abs(pose.pawY) < 4 ? -4 : ['wide', 'dizzy'].includes(pose.eyes) ? -1 : 0;
  c.part(null, (b) => b.rows(x - 6, y - 15 + (asleep ? 5 : off), HAT, tones));
  if (low) legs();
  arms(true);
}
