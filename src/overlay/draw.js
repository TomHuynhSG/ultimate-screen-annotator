import { FILLABLE, arrowDot, arrowHead, arrowWings, bounds, trianglePoints, stepRadius } from './scene.js';
import { placed, shapeOf } from '../shared/shapes.js';
import { stepLabel } from '../shared/steps.js';
import { SYSTEM_FONT, fontOf } from '../shared/text.js';

export const LINE_HEIGHT = 1.25;
export const HIGHLIGHTER_OPACITY = 0.3;
const TINT = 0.25; // of a light fill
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

/** A closed shape with rounded corners, each { x, y, r }. It starts halfway its last side. */
function roundedPath(ctx, corners) {
  const first = corners[0], last = corners.at(-1);
  ctx.moveTo((first.x + last.x) / 2, (first.y + last.y) / 2);
  corners.forEach(({ x, y, r }, i) => { const to = corners[(i + 1) % corners.length]; ctx.arcTo(x, y, to.x, to.y, r); });
  ctx.closePath();
}

/** Dashes from the head to the very start, so that both ends of the line are always clear. */
function dashes(ctx, { a, b, width, k = 1 }, head) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const count = Math.round((length - head) / (7 * k + width * 3.5));
  const at = (d) => [b.x + ((a.x - b.x) * d) / length, b.y + ((a.y - b.y) * d) / length];
  if (!count) { ctx.moveTo(b.x, b.y); ctx.lineTo(a.x, a.y); return; }
  const every = (length - head) / count;
  ctx.moveTo(b.x, b.y);
  ctx.lineTo(...at(head));
  for (let i = 1; i <= count; i++) {
    ctx.moveTo(...at(head + every * (i - 0.42)));
    ctx.lineTo(...at(head + every * i));
  }
}

/** One path for the whole arrow, as parts that overlap would show while it fades. */
function drawArrow(ctx, o) {
  const { a, b, width, k = 1, style = 'open' } = o;
  const [left, right, ...start] = arrowWings(o), head = arrowHead(o);
  if (style === 'open' || style === 'double' || style === 'dashed') {
    if (style === 'dashed') dashes(ctx, o, head);
    else { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    for (const [from, tip, to] of [[left, b, right], ...(start.length ? [[start[0], a, start[1]]] : [])]) {
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.lineTo(to.x, to.y);
    }
    ctx.stroke();
    return;
  }
  const angle = Math.atan2(b.y - a.y, b.x - a.x), cos = Math.cos(angle), sin = Math.sin(angle);
  /** A corner this far from the middle line, at a point on it. */
  const beside = (p, out, r) => ({ x: p.x + out * sin, y: p.y - out * cos, r });
  const back = (d) => ({ x: b.x - d * cos, y: b.y - d * sin });
  const wide = head * Math.sin(0.5), r = Math.min(width * 0.35, head * 0.1); // half the head's width
  const tapered = style === 'tapered';
  const neck = tapered ? Math.min(width * 0.5 + 1.5 * k, wide * 0.5) : Math.min(width / 2, wide * 0.6);
  const tail = tapered ? Math.min(width * 0.15 + 0.3 * k, neck) : neck;
  const joint = back(head * (tapered ? 0.74 : Math.cos(0.5)));
  roundedPath(ctx, [
    beside(a, tail, tail), beside(joint, neck, 0), { ...left, r }, { ...b, r }, { ...right, r }, beside(joint, -neck, 0), beside(a, -tail, tail),
  ]);
  const dot = arrowDot(o); // the same way round as the arrow, or it would cut a hole
  if (dot) { ctx.moveTo(a.x + dot, a.y); ctx.arc(a.x, a.y, dot, 0, Math.PI * 2); }
  ctx.fill();
}

/** The part of a blur or black-out that lies on the picture, in whole pixels. */
function coveredPart({ a, b }, picture) {
  const { left = 0, top = 0 } = picture;
  const x = Math.max(left, Math.floor(Math.min(a.x, b.x))), y = Math.max(top, Math.floor(Math.min(a.y, b.y)));
  const width = Math.min(left + picture.width, Math.ceil(Math.max(a.x, b.x))) - x;
  const height = Math.min(top + picture.height, Math.ceil(Math.max(a.y, b.y))) - y;
  return width > 0 && height > 0 ? { x, y, width, height } : null;
}

/**
 * Average the picture into large blocks, then smooth between them. The detail is
 * gone from the result, not just softened. It covers earlier drawings too.
 */
function drawBlur(ctx, area, picture, block) {
  const w = Math.max(1, Math.round(area.width / block)), h = Math.max(1, Math.round(area.height / block));
  const { left = 0, top = 0, source = picture } = picture;
  let from = source, box = [area.x - left, area.y - top, area.width, area.height];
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

/** From 0 to 255. */
export function brightness(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114;
}
export const readableOn = (hex) => (brightness(hex) > 150 ? '#111111' : '#ffffff');

function drawStep(ctx, o) {
  const r = stepRadius(o), { style = 'filled' } = o;
  const label = stepLabel(o.number, o.letters);
  const inside = readableOn(o.color) === '#ffffff' ? '#ffffff' : '#111111'; // behind a coloured number
  const line = Math.max(r * 0.16, 1);
  const filled = style === 'filled' || style === 'square';
  if (style !== 'plain') {
    const edge = filled ? 0 : line / 2; // keep the line within the same size
    if (style.startsWith('square')) ctx.roundRect(o.a.x - r * 0.92 + edge, o.a.y - r * 0.92 + edge, r * 1.84 - edge * 2, r * 1.84 - edge * 2, r * 0.35);
    else ctx.arc(o.a.x, o.a.y, r - edge, 0, Math.PI * 2);
    if (style !== 'ring') { ctx.fillStyle = filled ? o.color : inside; ctx.fill(); }
    ctx.lineWidth = line;
    if (!filled) ctx.stroke();
  }
  const px = r * (style === 'plain' ? 1.6 : [1.1, 1.1, 0.95, 0.75][label.length - 1] ?? 0.6);
  ctx.font = `700 ${Math.round(px)}px ${SYSTEM_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (style === 'plain') { // a pale edge keeps it readable on any background
    ctx.strokeStyle = inside;
    ctx.lineWidth = r * 0.24;
    ctx.strokeText(label, o.a.x, o.a.y + r * 0.06);
  }
  ctx.fillStyle = filled ? readableOn(o.color) : o.color;
  ctx.fillText(label, o.a.x, o.a.y + r * 0.06);
}

export function setFont(ctx, o) {
  ctx.font = `${o.italic ? 'italic ' : ''}${o.bold ? 600 : 400} ${o.size}px ${fontOf(o.font).family}`;
  ctx.textRendering = 'geometricPrecision'; // the same widths at every zoom
}

/** Draw something made of several parts as one, or they would show through each other while it fades. */
function drawAsOne(ctx, o, edge) {
  const { a: zoom } = ctx.getTransform(), box = bounds(o), left = box.left - edge, top = box.top - edge;
  const layer = new OffscreenCanvas(Math.ceil((box.right + edge - left) * zoom), Math.ceil((box.bottom + edge - top) * zoom));
  const c = layer.getContext('2d');
  c.setTransform(zoom, 0, 0, zoom, -left * zoom, -top * zoom);
  drawObject(c, o);
  ctx.drawImage(layer, left, top, layer.width / zoom, layer.height / zoom);
}

/** A shape from the library: its outline, perhaps filled, and the lines on and around it. */
function drawShape(ctx, o, opacity) {
  const { body, lines } = shapeOf(o.shape), filled = body && o.fill !== 'none';
  if (filled && opacity < 1) { drawAsOne(ctx, o, 1); return; }
  const at = new DOMMatrix(placed(o));
  const path = (d) => { const p = new Path2D(); p.addPath(new Path2D(d), at); return p; };
  if (!filled) { ctx.stroke(path(body + lines)); return; }
  const outline = path(body), inner = path(lines);
  if (o.fill === 'tint') ctx.globalAlpha = TINT;
  ctx.fill(outline);
  ctx.globalAlpha = 1;
  ctx.stroke(outline);
  ctx.stroke(inner);
  if (o.fill !== 'solid') return;
  ctx.clip(outline); // on the colour itself they need another one
  ctx.strokeStyle = readableOn(o.color);
  ctx.stroke(inner);
}

/** Text, in the lines that textbox.js has broken it into, each where the textarea had it. */
function drawText(ctx, o, opacity) {
  if (opacity < 1 && (o.underline || o.strike)) { drawAsOne(ctx, o, o.size); return; } // slanted letters stick out
  setFont(ctx, o);
  const step = o.size * LINE_HEIGHT, part = { left: 0, center: 0.5, right: 1 }[o.align] ?? 0;
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = ctx.measureText('x');
  const { k = 1 } = o, above = Math.floor((step - up - down) / 2 / k) * k; // the browser rounds this down
  o.lines.forEach((line, i) => {
    const length = ctx.measureText(line).width;
    const x = o.a.x + (o.w - length) * part, y = o.a.y + i * step + above + up;
    ctx.fillText(line, x, y);
    if (o.underline) ctx.fillRect(x, y + o.size * 0.1, length, o.size * 0.07);
    if (o.strike) ctx.fillRect(x, y - o.size * 0.29, length, o.size * 0.07);
  });
}

/** A picture of a marker or an arrow, for choosing one. `look` is its style, and for markers `letters`. */
export function lookPreview(tool, look, color, size = 30) {
  const canvas = document.createElement('canvas'), ratio = window.devicePixelRatio || 1;
  canvas.width = canvas.height = Math.round(size * ratio);
  canvas.style.width = canvas.style.height = `${size}px`;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  const middle = { x: size / 2, y: size / 2 }, low = size * 0.15, high = size - low;
  drawObject(ctx, tool === 'arrow'
    ? { type: 'arrow', a: { x: low, y: high }, b: { x: high, y: low }, k: size / 60, width: size / 13, color, ...look }
    : { type: 'step', a: middle, k: (size / 2 - 1) / 13, width: 0, number: 1, color, ...look });
  return canvas;
}

/**
 * Each object is a single stroke or fill, so it stays even when see-through.
 * `picture` gives what is being drawn on, for blurring and blacking out: an image, or
 * { source, left, top, width, height } if its corner is not at 0, 0.
 */
export function drawObject(ctx, o, opacity = 1, getPicture = null) {
  if (o.type === 'blur' || o.type === 'censor') {
    const picture = getPicture?.();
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
  if (o.dash) ctx.setLineDash([o.width * 1.5 + 3 * (o.k ?? 1), o.width * 2.2 + 4 * (o.k ?? 1)]);
  const filled = FILLABLE.has(o.type) && o.fill && o.fill !== 'none';
  if (filled && opacity < 1) { drawAsOne(ctx, o, 1); ctx.restore(); return; }
  /** The outline just made, perhaps filled. */
  const close = () => {
    if (filled) {
      if (o.fill === 'tint') ctx.globalAlpha = TINT;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.stroke();
  };
  ctx.beginPath();
  switch (o.type) {
    case 'pen': case 'highlighter': smoothPath(ctx, o.points); ctx.stroke(); break;
    case 'band': // a highlighter stroke fitted to a line of text
      ctx.roundRect(Math.min(o.a.x, o.b.x), o.a.y, Math.abs(o.b.x - o.a.x), o.b.y - o.a.y, 3 * (o.k ?? 1));
      ctx.fill();
      break;
    case 'line': ctx.moveTo(o.a.x, o.a.y); ctx.lineTo(o.b.x, o.b.y); ctx.stroke(); break;
    case 'arrow': drawArrow(ctx, o); break;
    case 'rectangle': {
      const { a, b } = o;
      ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      close();
      break;
    }
    case 'ellipse':
      ctx.ellipse((o.a.x + o.b.x) / 2, (o.a.y + o.b.y) / 2,
        Math.abs(o.b.x - o.a.x) / 2, Math.abs(o.b.y - o.a.y) / 2, 0, 0, Math.PI * 2);
      close();
      break;
    case 'triangle': {
      const [p, q, r] = trianglePoints(o);
      ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.lineTo(r.x, r.y); ctx.closePath();
      close();
      break;
    }
    case 'shape': drawShape(ctx, o, opacity); break;
    case 'text': drawText(ctx, o, opacity); break;
    case 'image':
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(o.image, o.a.x, o.a.y, o.b.x - o.a.x, o.b.y - o.a.y);
      break;
    case 'emoji': { // scaled and centred by what is really drawn, as emoji differ in shape
      const font = (px) => `${px}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
      ctx.font = font(100);
      const m = ctx.measureText(o.text);
      const w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
      const zoom = o.size / Math.max(w, h, 1);
      ctx.font = font(100 * zoom);
      ctx.fillText(o.text, o.a.x + (m.actualBoundingBoxLeft - w / 2) * zoom, o.a.y + (m.actualBoundingBoxAscent - h / 2) * zoom);
      break;
    }
    case 'step': drawStep(ctx, o); break;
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
