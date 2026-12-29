// The pixel art of the giant robot and its hangar. The robot is one drawing of 120 by 170, cut into
// the parts that they put on it one at a time.
import { INK, bar, box, flat, oval, poly, range, render, spot, within } from '../shapes.js';

export const BOT = { width: 120, height: 170 };
const LINE = '#262a38', W = ['#f6f8fa', '#c3ccd7'], B = ['#4166c8', '#2b4694'], R = ['#ea3f42', '#ab2733'], Y = ['#ffcb35', '#db9a1f'], D = ['#5b6270', '#3c424f'];
const shape = (points, [color, shade]) => poly(points, color, LINE, shade), plate = (x, y, w, h, [color, shade]) => box(x, y, w, h, color, shade, LINE), rod = (ax, ay, bx, by, thick, [color]) => bar(ax, ay, bx, by, thick, color, LINE), ball = (x, y, r, [color, shade]) => oval(x, y, r, r, color, shade, LINE);
const seam = (ax, ay, bx, by, color = '#8d99a8') => flat(bar, ax, ay, bx, by, 0.9, color);
/** The same on the other side. The light still comes from the left. */
const flip = (s) => ({ ...s, has: (x, y) => s.has(BOT.width - x, y) });
const both = (shapes) => [...shapes, ...shapes.map(flip)];

const legBones = [rod(51, 76, 47, 104, 6, D), rod(46, 106, 43, 150, 6, D), ball(51, 77, 4.4, ['#8b94a3', '#5b6270']), ball(46.5, 105, 4.6, ['#8b94a3', '#5b6270']), rod(50, 110, 47, 142, 1.6, ['#c98a3c']), plate(33, 158, 19, 11, D), ball(43, 153, 4, ['#8b94a3', '#5b6270'])];
const armBones = [ball(36, 30, 5.2, ['#8b94a3', '#5b6270']), rod(35.6, 34, 35, 54, 5, D), ball(35, 55, 4, ['#8b94a3', '#5b6270']), rod(35, 59, 35, 76, 5, D), plate(31, 76, 8, 7, D)];
const foot = [shape([[29, 160], [35, 147], [50, 147], [54, 160]], W), shape([[23, 163], [27, 157], [36, 160], [53, 157], [55, 163], [55, 169], [22, 169]], R), seam(27, 165.5, 52, 165.5, '#ff8a80')];
const ankle = [shape([[29, 141], [33, 136], [51, 136], [55, 141], [52, 152], [31, 152]], W), seam(33, 143, 51, 143), ball(53, 146, 2.8, ['#dfe5ec', '#aeb9c6'])];
const shin = [shape([[37, 106], [41, 98], [51, 98], [56, 106], [56, 120], [52, 138], [34, 138], [33, 119]], W), shape([[40, 98], [50, 98], [52, 108], [48, 120], [42, 120], [38.5, 108]], ['#ffffff', '#dde4ec']), seam(42, 126, 41, 136), seam(48, 126, 48, 136), flat(bar, 42, 104, 47, 104, 1.2, '#5b6270'), flat(bar, 42, 107, 45, 107, 0.9, '#8d99a8'), ball(55, 111, 2.6, D)];
const thigh = [shape([[41, 78], [56, 78], [55, 101], [42, 101]], W), seam(46, 82, 46, 97)];
const skirt = [shape([[38, 67], [54, 64], [55, 84], [41, 87], [35, 81]], W), plate(41.5, 69, 9, 10, Y), seam(43, 81.5, 51, 81.5)];
const shoulder = [plate(31, 39, 10, 13, W), shape([[25, 25], [30, 19], [42, 19], [45, 24], [43, 41], [27, 41]], W), seam(28, 36, 42, 36), flat(bar, 31, 26, 38, 26, 1.6, '#3c424f'), flat(bar, 31, 29.4, 35, 29.4, 0.9, '#8d99a8')];
const forearm = [plate(31, 76, 8.6, 8, D), seam(34, 78, 34, 83, '#262a38'), seam(37, 78, 37, 83, '#262a38'), shape([[29, 57], [41, 57], [43, 75], [27, 75]], W), seam(28, 71, 42, 71), ball(41.5, 57, 2.6, ['#dfe5ec', '#aeb9c6'])];

/** Each has the corner of its piece of the drawing, the size, which part of the body it moves with, and what is on it. */
const PARTS = {
  pack: [36, 0, 48, 50, 'body', both([rod(45, 26, 41.5, 3, 5, W), seam(39.6, 9, 44.6, 8.4), seam(40.8, 14, 45.6, 13.4)])],
  bones1: [28, 68, 64, 102, 'body', [plate(48, 70, 24, 8, D), ...both(legBones)]],
  bones2: [46, 20, 28, 54, 'body', [rod(60, 22, 60, 72, 7, D), ...range(5, (i) => rod(54, 50 + i * 4.4, 66, 50 + i * 4.4, 1.6, ['#8b94a3'])), plate(48, 28, 24, 18, D), ball(60, 37, 5.4, ['#7fe3ff', '#3fa3d8']), seam(50, 31, 53, 31, '#ffcb35'), seam(67, 31, 70, 31, '#ffcb35')]],
  bonesL: [28, 23, 18, 61, 'left', armBones], bonesR: [74, 23, 18, 61, 'right', armBones.map(flip)],
  bones4: [51, 4, 18, 22, 'head', [rod(60, 18, 60, 25, 5, D), oval(60, 13, 7, 7.6, ...D, LINE), flat(box, 54.6, 11, 4, 2.4, '#262a38'), flat(box, 61.4, 11, 4, 2.4, '#262a38'), spot(60, 7, 1.6, '#7fe3ff')]],
  thighL: [39, 76, 19, 27, 'body', thigh], thighR: [62, 76, 19, 27, 'body', thigh.map(flip)],
  shinL: [31, 96, 28, 44, 'body', shin], shinR: [61, 96, 28, 44, 'body', shin.map(flip)],
  footL: [20, 145, 37, 25, 'body', foot], footR: [63, 145, 37, 25, 'body', foot.map(flip)],
  ankleL: [27, 134, 31, 20, 'body', ankle], ankleR: [62, 134, 31, 20, 'body', ankle.map(flip)],
  belly: [45, 44, 30, 22, 'body', [shape([[47, 46], [73, 46], [71, 64], [49, 64]], R), seam(49, 55, 71, 55, '#ab2733')]],
  skirt: [33, 61, 54, 28, 'body', [...both(skirt), plate(55, 62.5, 10, 23, W), plate(56.6, 64, 6.8, 9, R), flat(bar, 57.8, 66, 60, 69, 1.5, Y[0]), flat(bar, 62.2, 66, 60, 69, 1.5, Y[0])]],
  chest: [39, 22, 42, 42, 'body', [shape([[41, 29], [48, 24], [72, 24], [79, 29], [78, 45], [70, 51], [50, 51], [42, 45]], B), shape([[54, 36], [66, 36], [64, 61], [56, 61]], ['#4f77dc', '#34549f']), seam(56, 48, 64, 48, '#2b4694'), seam(44, 31, 49, 28, '#7d9cf0')]],
  vents: [41, 19, 38, 30, 'body', [shape([[49, 21], [71, 21], [67, 33], [53, 33]], Y), seam(53, 26, 67, 26, '#db9a1f'), seam(54, 29.5, 66, 29.5, '#db9a1f'), ...both([plate(43, 37, 9.4, 9, Y), seam(44.5, 40, 51, 40, '#8a5a1a'), seam(44.5, 43, 51, 43, '#8a5a1a')])]],
  shoulderL: [23, 17, 24, 37, 'left', shoulder], shoulderR: [73, 17, 24, 37, 'right', shoulder.map(flip)],
  forearmL: [25, 53, 21, 33, 'left', forearm], forearmR: [74, 53, 21, 33, 'right', forearm.map(flip)],
  helmet: [48, 1, 24, 26, 'head', [oval(60, 12.5, 9.4, 9.6, ...W, LINE), shape([[50.6, 12], [69.4, 12], [67, 22], [62, 25], [58, 25], [53, 22]], W), flat(box, 53.6, 11.4, 12.8, 3.6, '#262a38'), flat(box, 54.4, 12, 4, 2, '#ffd84a'), flat(box, 61.6, 12, 4, 2, '#ffd84a'), flat(box, 58.6, 21.4, 2.8, 3, R[0]), flat(bar, 57.4, 18, 62.6, 18, 0.9, '#8d99a8'), ...both([seam(51.6, 16, 53.4, 16, '#262a38'), seam(52, 18.4, 53.8, 18.4, '#262a38')]), plate(57.6, 2.4, 4.8, 6, D)]],
  fin: [41, 0, 38, 13, 'head', [...both([shape([[58, 10], [59, 7], [43, 1]], W)]), shape([[60, 5.6], [63, 9], [60, 12], [57, 9]], R)]],
  rifle: [6, 56, 38, 88, 'left', [rod(34, 60, 24, 98, 8, D), rod(24, 98, 14, 130, 4.4, D), rod(14, 130, 10.6, 140, 2.6, D), plate(33, 84, 5, 11, D), rod(26, 78, 18, 90, 4, D), oval(17, 91, 6, 4, ...D, LINE), flat(oval, 16.4, 92, 4, 2.4, Y[0]), seam(35, 64, 28, 92, '#8b94a3')]],
  shield: [80, 10, 33, 100, 'right', [shape([[84, 15], [104, 12], [111, 23], [111, 98], [104, 108], [87, 104], [82, 95], [82, 27]], W), shape([[88, 21], [102, 18.5], [107, 27], [107, 94], [102, 102], [89, 98.5], [86, 92], [86, 29]], R), plate(92, 25, 9, 6, ['#dfe5ec', '#aeb9c6']), flat(box, 94, 27, 5, 2.6, '#262a38'), shape([[96.5, 48], [99, 69], [104, 72], [99, 75], [96.5, 94], [94, 75], [89, 72], [94, 69]], Y)]],
  badge: [28, 30, 12, 8, 'left', [spot(33, 34.4, 2.2, '#e8425a'), ...[[30, 32.6], [32, 31], [34.4, 31], [36.2, 32.8]].map(([x, y]) => spot(x, y, 1, '#e8425a'))]],
  crest: [89, 34, 16, 12, 'right', [spot(96.5, 41.5, 3, '#ffffff'), ...[[92, 39], [94.8, 36.6], [98.4, 36.6], [101, 39]].map(([x, y]) => spot(x, y, 1.3, '#ffffff'))]],
  eyes: [53, 10, 14, 5, 'head', [flat(box, 54, 11.4, 4.8, 2.9, '#f9ffd0'), flat(box, 61.2, 11.4, 4.8, 2.9, '#f9ffd0')]],
};
/** In this order, from behind. */
export const LAYERS = ['pack', 'bones1', 'bones2', 'bonesL', 'bonesR', 'belly', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'ankleL', 'ankleR', 'skirt', 'chest', 'vents', 'bones4', 'helmet', 'fin', 'eyes', 'rifle', 'forearmL', 'shoulderL', 'badge', 'forearmR', 'shoulderR', 'shield', 'crest'];
/** Where the middle of a part is, from the ground between the feet, and what it moves with. */
export const placeOf = (name) => { const [x, y, width, height, limb] = PARTS[name]; return { dx: x + width / 2 - BOT.width / 2, dy: BOT.height - y - height / 2, width, height, limb }; };
const cut = ([x0, y0, width, height, , shapes]) => render([width, height, ...shapes.map((s) => ({ ...s, has: (x, y) => s.has(x + x0, y + y0), color: (x, y) => s.color(x + x0, y + y0) }))]);
export const ARMOUR = Object.fromEntries(Object.entries(PARTS).map(([name, part]) => [`bot-${name}`, () => cut(part)]));

const STEEL = '#7f93ad', STEEL2 = '#566982', wheel = oval(21, 21, 19.5, 19.5, '#9ddcff');
const stripes = (shapeOf) => within(shapeOf, (x, y) => ((x + y) % 8 < 4 ? '#3a3f4c' : null));
export const HANGAR = {
  post: [14, 24, box(1, -2, 3, 28, STEEL, STEEL2), box(10, -2, 3, 28, STEEL, STEEL2), flat(bar, 4, 1, 10, 12, 1.4, STEEL2), flat(bar, 10, 12, 4, 23, 1.4, STEEL2)],
  beam: [24, 11, box(-2, 1, 28, 2.6, STEEL, STEEL2), box(-2, 7, 28, 2.6, STEEL, STEEL2), flat(bar, 1, 6.6, 12, 3.8, 1.3, STEEL2), flat(bar, 12, 3.8, 23, 6.6, 1.3, STEEL2)],
  catwalk: [48, 13, ...range(5, (i) => flat(bar, 2 + i * 11, 1, 2 + i * 11, 8, 1.1, '#e5ac25')), flat(bar, 1, 1.2, 47, 1.2, 1.3, '#ffd23f'), box(0.5, 8, 47, 4.4, '#ffd23f', '#e5a51e'), stripes(box(1, 8.4, 46, 3.6))],
  lamp: [16, 9, bar(8, 0, 8, 3, 1.4, STEEL2), box(2, 3, 12, 3, '#5b6775', '#434d59'), flat(box, 3, 6.4, 10, 1.8, '#fff3b0')],
  hazard: [24, 4, box(-2, 0.5, 28, 3, '#ffd23f', '#e5a51e'), stripes(box(-2, 0.5, 28, 3))],
  panel: [24, 24, flat(box, 0, 0, 24, 24, '#8ea2bb'), flat(box, 0.9, 0.9, 22.2, 22.2, '#a3b5cb'), ...[[3, 3], [21, 3], [3, 21], [21, 21]].map(([x, y]) => spot(x, y, 0.8, '#6f84a0'))],
  trolley: [16, 8, box(1, 2, 14, 5, '#ffd23f', '#e5a51e'), spot(4, 2, 1.6, '#3a3f4c'), spot(12, 2, 1.6, '#3a3f4c')],
  runwheel: [42, 42, { ...wheel, has: (x, y) => Math.abs(Math.hypot(x - 21, y - 21) - 18) < 1.7, color: () => '#5aa9ee' }, ...range(8, (i) => flat(bar, 21 + Math.cos(i * 0.785) * 15.4, 21 + Math.sin(i * 0.785) * 15.4, 21 + Math.cos(i * 0.785) * 13, 21 + Math.sin(i * 0.785) * 13, 1.6, '#2f74bd'))],
  wheelstand: [30, 24, bar(15, 3, 4, 22, 2.4, '#7d8c9b'), bar(15, 3, 26, 22, 2.4, '#7d8c9b'), oval(15, 3, 2.4, 2.4, '#ffd84a')],
  crate: [24, 18, box(1, 1, 22, 16, '#d99a55', '#b9753f'), flat(bar, 2, 6, 22, 6, 1, '#8d5429'), flat(bar, 2, 11.6, 22, 11.6, 1, '#8d5429'), flat(box, 4, 1.4, 2.4, 15, '#b9753f'), flat(box, 17.6, 1.4, 2.4, 15, '#b9753f'), spot(12, 9, 2.4, '#e8425a')],
  jet: [12, 26, poly([[1, 0], [11, 0], [6, 25]], '#5aa9ee', null), poly([[2.6, 0], [9.4, 0], [6, 17]], '#bfe4ff', null), poly([[4, 0], [8, 0], [6, 9]], '#ffffff', null)],
  mecha: [26, 26, poly([[12, 9], [13, 5], [1, 1]], ...['#f6f8fa', INK, '#c3ccd7']), poly([[14, 9], [13, 5], [25, 1]], ...['#f6f8fa', INK, '#c3ccd7']), oval(13, 14, 9.6, 9, '#f6f8fa', '#c3ccd7'), poly([[4, 14], [22, 14], [19, 23], [15, 25], [11, 25], [7, 23]], '#f6f8fa', INK, '#dde4ec'), flat(box, 6, 12.4, 14, 5, '#262a38'), flat(box, 7, 13.4, 4.6, 2.8, '#ffd84a'), flat(box, 14.4, 13.4, 4.6, 2.8, '#ffd84a'), poly([[13, 4], [16.4, 8], [13, 12], [9.6, 8]], '#ea3f42'), box(11.4, 21, 3.4, 4, '#ea3f42')],
};
