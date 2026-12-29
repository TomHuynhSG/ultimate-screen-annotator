// Draws a picture made by World.picture(): on the screen, and again in the presentation window.
import { FOOT, GRID, petSprite, poseKey, thingSprite } from './sprite.js';

// Many pets strike thousands of poses, most of them only once. Those used lately are kept: when the
// new ones are many, the ones before that are dropped, except those that were needed again.
const MOST = 400;
let recent = new Map(), older = new Map();
function image(key, make) {
  let picture = recent.get(key);
  if (picture) return picture;
  picture = older.get(key);
  if (picture) older.delete(key); else picture = bitmap(make());
  if (recent.size >= MOST) {
    for (const old of older.values()) old.close();
    older = recent;
    recent = new Map();
  }
  recent.set(key, picture);
  return picture;
}

/** A plain picture. A canvas for each would take a piece of the graphics card, and give it back late. */
function bitmap({ width, height, data }) {
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext('2d', { willReadFrequently: true }).putImageData(new ImageData(data, width, height), 0, 0);
  return canvas.transferToImageBitmap();
}

export const petImage = (kind, pose = {}) => image(poseKey(kind, pose), () => petSprite(kind, pose));
export const thingImage = (name) => image(name, () => thingSprite(name));

function paintThing(ctx, { name, x, y, angle = 0, alpha = 1, foot = false, flip = false, size = 1 }, u) {
  const picture = thingImage(name), width = picture.width * u * size, height = picture.height * u * size;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, foot ? y - height / 2 : y);
  if (angle) ctx.rotate(angle);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(picture, -width / 2, -height / 2, width, height);
  ctx.restore();
}

function paintPet(ctx, { kind, pose, x, y, face, angle, lean, stretch, pivot, extras, alpha = 1, size = 1 }, u) {
  const middle = pivot * u; // what it turns around: the middle of its body, or the hand that holds it
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  if (size !== 1) ctx.scale(size, size);
  if (lean) ctx.rotate(lean);
  if (angle) { ctx.translate(0, -middle); ctx.rotate(angle); ctx.translate(0, middle); }
  ctx.scale(face * (1 - stretch * 0.8), 1 + stretch);
  ctx.drawImage(petImage(kind, pose), -FOOT.x * u, -FOOT.y * u, GRID * u, GRID * u);
  for (const e of extras ?? []) paintThing(ctx, { ...e, x: e.x * u, y: e.y * u, alpha }, u); // in its own coordinates
  ctx.restore();
}

export function paint(ctx, { scale, things, pets, front }) {
  ctx.imageSmoothingEnabled = false;
  for (const t of things) paintThing(ctx, t, scale);
  for (const p of pets) paintPet(ctx, p, scale);
  for (const t of front) paintThing(ctx, t, scale);
}
