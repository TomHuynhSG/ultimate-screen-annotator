// A wallpaper around the screenshot, which then looks like a window on a desk.
import { readableOn } from '../overlay/draw.js';
import { WALLPAPERS } from '../shared/wallpapers.js';

const BAR = { mac: 30, windows: 32 }; // CSS pixels: how tall the window bar is
const LIGHTS = ['#ff5f57', '#febc2e', '#28c840'];
const SMALL = 480; // CSS pixels: the padding of anything smaller than this square is not smaller

/**
 * Where everything goes around a page, all in screenshot pixels: the box of the frame itself,
 * the `card` that floats on the wallpaper (the page with its window bar) and its `radius`.
 */
export function frameAround(page, look, unit) {
  const bar = Math.round((BAR[look.bar] ?? 0) * unit);
  const card = { left: page.left, top: page.top - bar, right: page.right, bottom: page.bottom };
  const width = card.right - card.left, height = card.bottom - card.top;
  const room = Math.round(look.padding * Math.max(SMALL * unit, Math.sqrt(width * height)));
  return {
    left: card.left - room, top: card.top - room, right: card.right + room, bottom: card.bottom + room,
    card, bar, radius: Math.min(look.corners * unit, width / 2, height / 2),
  };
}

/** The card's outline, to fill or to clip by. */
export function cardPath(ctx, { card, radius }) {
  ctx.beginPath();
  ctx.roundRect(card.left, card.top, card.right - card.left, card.bottom - card.top, radius);
}

/** Fill a box with a wallpaper. */
export function drawWallpaper(ctx, id, { left, top, right, bottom }) {
  const { base, glows = [], hills = [], petals, beams = [] } = WALLPAPERS.find((w) => w.id === id) ?? WALLPAPERS[0];
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, right - left, bottom - top);
  ctx.clip();
  ctx.translate(left, top);
  ctx.save();
  ctx.scale(right - left, bottom - top); // everything from 0 to 1
  const across = (from, to, x2, y2) => {
    const g = ctx.createLinearGradient(0, 0, x2, y2);
    g.addColorStop(0, from);
    g.addColorStop(1, to);
    return g;
  };
  ctx.fillStyle = across(...base, 1, 1);
  ctx.fillRect(0, 0, 1, 1);
  for (const [x, y, r, color] of glows) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    // Fades like light does: evenly would leave a visible edge.
    for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, color + Math.round(255 * (0.5 + 0.5 * Math.cos((Math.PI * i) / 8))).toString(16).padStart(2, '0'));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1, 1);
  }
  for (const [y1, bend1, bend2, y2, from, to] of hills) {
    ctx.beginPath();
    ctx.moveTo(0, y1);
    ctx.bezierCurveTo(0.35, bend1, 0.65, bend2, 1, y2);
    ctx.lineTo(1, 1);
    ctx.lineTo(0, 1);
    ctx.closePath();
    ctx.fillStyle = across(from, to, 1, 0.35);
    ctx.fill();
  }
  ctx.restore();
  const width = right - left, height = bottom - top, longest = Math.max(width, height);
  for (const beam of beams) drawBeam(ctx, beam, width, height);
  if (petals) drawPetals(ctx, petals, width, height, longest);
  ctx.restore();
}

function drawBeam(ctx, [x, y, angle, spread, color], width, height) {
  const cx = x * width, cy = y * height, part = spread / 360;
  const g = ctx.createConicGradient(((angle - spread / 2) * Math.PI) / 180, cx, cy);
  for (let i = 0; i <= 8; i++) g.addColorStop((part * i) / 8, color + Math.round(55 * (1 - Math.cos((Math.PI * i) / 4))).toString(16).padStart(2, '0'));
  g.addColorStop(1, `${color}00`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}

function drawPetals(ctx, { x, y, rings }, width, height, size) {
  ctx.save();
  ctx.translate(x * width, y * height);
  ctx.scale(size, size);
  for (const [count, first, length, wide, light, dark] of rings) {
    for (let i = 0; i < count; i++) {
      ctx.save();
      ctx.rotate(((first + (i * 360) / count) * Math.PI) / 180);
      const g = ctx.createLinearGradient(0, -wide * 0.8, 0, wide * 0.8);
      g.addColorStop(0, light);
      g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(length * 0.3, -wide, length * 0.95, -wide, length, 0);
      ctx.bezierCurveTo(length * 0.9, wide * 0.7, length * 0.35, wide * 0.9, 0, 0);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

/** The buttons of a window: coloured on the left, or thin lines on the right. */
function drawButtons(ctx, { card, bar }, style, unit, color) {
  const middle = card.top + bar / 2;
  if (style === 'mac') {
    LIGHTS.forEach((light, i) => {
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(card.left + (18 + i * 20) * unit, middle, 6 * unit, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 0, 0, .18)';
      ctx.lineWidth = 0.5 * unit;
      ctx.stroke();
    });
    return;
  }
  const r = 5 * unit, at = (i) => card.right - (23 + i * 46) * unit;
  ctx.strokeStyle = readableOn(color);
  ctx.lineWidth = unit;
  ctx.beginPath();
  ctx.moveTo(at(0) - r, middle - r); ctx.lineTo(at(0) + r, middle + r);
  ctx.moveTo(at(0) + r, middle - r); ctx.lineTo(at(0) - r, middle + r);
  ctx.roundRect(at(1) - r, middle - r, r * 2, r * 2, unit);
  ctx.moveTo(at(2) - r, middle); ctx.lineTo(at(2) + r, middle);
  ctx.stroke();
}

/**
 * The wallpaper with an empty card on it. `barColor` is for the window bar and `zoom` is how many
 * canvas pixels one screenshot pixel takes, as shadows do not follow the canvas's own scale.
 */
export function drawFrame(ctx, frame, look, { unit, zoom, barColor }) {
  const { left, top, right, bottom } = frame;
  drawWallpaper(ctx, look.wallpaper, frame);
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, right - left, bottom - top);
  ctx.clip();
  ctx.fillStyle = barColor;
  // A wide soft shadow below, and a thin one all around that keeps the edge crisp.
  for (const [blur, down, dark] of look.shadow ? [[56, 20, 0.45], [5, 1, 0.3]] : [[0, 0, 0]]) {
    ctx.shadowColor = `rgba(0, 0, 0, ${dark})`;
    ctx.shadowBlur = blur * unit * zoom;
    ctx.shadowOffsetY = down * unit * zoom;
    cardPath(ctx, frame);
    ctx.fill();
  }
  ctx.shadowColor = 'transparent';
  cardPath(ctx, frame);
  ctx.clip(); // a narrow picture may not have room for all buttons
  if (frame.bar) drawButtons(ctx, frame, look.bar, unit, barColor);
  ctx.restore();
}
