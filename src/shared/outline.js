const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const contains = (a, b) => b.x >= a.x && b.y >= a.y && b.x + b.width <= a.x + a.width && b.y + b.height <= a.y + a.height;

/** Around a window, but not past the edge of the screen: there the outline is drawn over the window. */
export function outlineBox(at, thickness, screens) {
  const used = screens.filter((s) => overlaps(s.bounds, at));
  const work = used.find((s) => contains(s.workArea, at));
  const room = work ? [work.workArea] : used.map((s) => s.bounds);
  if (!room.length) return null;
  const x = Math.max(at.x - thickness, Math.min(...room.map((r) => r.x)));
  const y = Math.max(at.y - thickness, Math.min(...room.map((r) => r.y)));
  const right = Math.min(at.x + at.width + thickness, Math.max(...room.map((r) => r.x + r.width)));
  const bottom = Math.min(at.y + at.height + thickness, Math.max(...room.map((r) => r.y + r.height)));
  const filled = (x >= at.x && right <= at.x + at.width) || (y >= at.y && bottom <= at.y + at.height);
  return { box: { x, y, width: right - x, height: bottom - y }, square: filled }; // maximised and snapped windows have square corners
}
