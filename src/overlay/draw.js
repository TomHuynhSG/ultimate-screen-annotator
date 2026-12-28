import { arrowWings, trianglePoints, stepRadius } from './scene.js';

export const FONT = '"Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
export const textSize = (width) => Math.round(16 + width * 2.5);
export const LINE_HEIGHT = 1.25;
export const HIGHLIGHTER_OPACITY = 0.3;
export const LASER_TRAIL_MS = 700;
export const PREVIEW_HALF_WIDTH = 4;

function smoothPath(ctx, pts) {
  ctx.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 1) { ctx.lineTo(pts[0].x + 0.01, pts[0].y); return; }
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  const end = pts[pts.length - 1];
  ctx.lineTo(end.x, end.y);
}

function arrowPath(ctx, o) {
  const [left, right] = arrowWings(o);
  ctx.moveTo(o.a.x, o.a.y);
  ctx.lineTo(o.b.x, o.b.y);
  ctx.moveTo(left.x, left.y);
  ctx.lineTo(o.b.x, o.b.y);
  ctx.lineTo(right.x, right.y);
}

/** The part of a blur or black-out that lies on the picture, in whole pixels. */
function coveredPart({ a, b }, picture) {
  const x = Math.max(0, Math.floor(Math.min(a.x, b.x))), y = Math.max(0, Math.floor(Math.min(a.y, b.y)));
  const width = Math.min(picture.width, Math.ceil(Math.max(a.x, b.x))) - x;
  const height = Math.min(picture.height, Math.ceil(Math.max(a.y, b.y))) - y;
  return width > 0 && height > 0 ? { x, y, width, height } : null;
}

/**
 * Average the picture into large blocks, then smooth between them. The detail is
 * gone from the result, not just softened. It covers earlier drawings too.
 */
function drawBlur(ctx, area, picture, block) {
  const w = Math.max(1, Math.round(area.width / block)), h = Math.max(1, Math.round(area.height / block));
  let from = picture, box = [area.x, area.y, area.width, area.height];
  let cw = area.width, ch = area.height;
  do { // halve step by step, so that every pixel counts towards the average
    cw = Math.max(w, Math.ceil(cw / 2));
    ch = Math.max(h, Math.ceil(ch / 2));
    const half = new OffscreenCanvas(cw, ch);
    const c = half.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(from, ...box, 0, 0, cw, ch);
    from = half;
    box = [0, 0, cw, ch];
  } while (cw > w || ch > h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(from, area.x, area.y, area.width, area.height);
}

export function readableOn(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#111111' : '#ffffff';
}

/**
 * Each object is a single stroke or fill, so it stays even when see-through.
 * `picture` is the screenshot being drawn on, for blurring and blacking out.
 */
export function drawObject(ctx, o, opacity = 1, picture = null) {
  if (o.type === 'blur' || o.type === 'censor') {
    const area = picture && coveredPart(o, picture);
    if (!area) return;
    ctx.save();
    if (o.type === 'blur') drawBlur(ctx, area, picture, o.block);
    else { ctx.fillStyle = '#111111'; ctx.fillRect(area.x, area.y, area.width, area.height); }
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.globalAlpha = opacity * (o.type === 'highlighter' || o.type === 'band' ? HIGHLIGHTER_OPACITY : 1);
  ctx.strokeStyle = ctx.fillStyle = o.color;
  ctx.lineWidth = o.width;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  switch (o.type) {
    case 'pen': case 'highlighter': smoothPath(ctx, o.points); ctx.stroke(); break;
    case 'band': // a highlighter stroke fitted to a line of text
      ctx.roundRect(Math.min(o.a.x, o.b.x), o.a.y, Math.abs(o.b.x - o.a.x), o.b.y - o.a.y, 3 * (o.k ?? 1));
      ctx.fill();
      break;
    case 'line': ctx.moveTo(o.a.x, o.a.y); ctx.lineTo(o.b.x, o.b.y); ctx.stroke(); break;
    case 'arrow': arrowPath(ctx, o); ctx.stroke(); break;
    case 'rectangle': {
      const { a, b } = o;
      ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      ctx.stroke();
      break;
    }
    case 'ellipse':
      ctx.ellipse((o.a.x + o.b.x) / 2, (o.a.y + o.b.y) / 2,
        Math.abs(o.b.x - o.a.x) / 2, Math.abs(o.b.y - o.a.y) / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'triangle': {
      const [p, q, r] = trianglePoints(o);
      ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.lineTo(r.x, r.y); ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'text': {
      ctx.font = `600 ${o.size}px ${FONT}`;
      ctx.textBaseline = 'middle';
      o.text.split('\n').forEach((line, i) =>
        ctx.fillText(line, o.a.x, o.a.y + (i + 0.5) * o.size * LINE_HEIGHT));
      break;
    }
    case 'step': {
      const r = stepRadius(o);
      ctx.arc(o.a.x, o.a.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = readableOn(o.color);
      ctx.font = `700 ${Math.round(r * (o.number > 99 ? 0.8 : 1.1))}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(o.number), o.a.x, o.a.y + r * 0.06);
      break;
    }
  }
  ctx.restore();
}

/** Shows how tall a fitted highlighter stroke will be. `unit` is one screen pixel. */
export function drawBandPreview(ctx, x, { top, bottom }, color, unit) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x - PREVIEW_HALF_WIDTH * unit, top, PREVIEW_HALF_WIDTH * 2 * unit, bottom - top, 2 * unit);
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = '#333';
  ctx.lineWidth = unit;
  ctx.stroke();
  ctx.restore();
}

/** A tapering tail: thinner with age rather than fainter, so it never beads. */
export function drawLaser(ctx, trail, head, color, width, now) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    if (trail[i].start) continue;
    const life = 1 - (now - trail[i].t) / LASER_TRAIL_MS;
    if (life <= 0) continue;
    ctx.lineWidth = (width + 2) * life;
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
  if (head) {
    const r = 5 + width * 0.6;
    const glow = ctx.createRadialGradient(head.x, head.y, r * 0.5, head.x, head.y, r * 2.6);
    glow.addColorStop(0, `${color}aa`);
    glow.addColorStop(1, `${color}00`);
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(head.x, head.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(head.x, head.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.arc(head.x, head.y, r * 0.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
