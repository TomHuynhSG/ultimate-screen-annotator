// Pointer, text and rendering logic for drawing on a pair of canvases.
// Used by the screen overlay and by the screenshot editor.
import { constrain, hits, layered } from './scene.js';
import { drawObject, drawLaser, drawBandPreview, LINE_HEIGHT, LASER_TRAIL_MS } from './draw.js';
import { createSelection } from './selection.js';
import { createTextBox } from './textbox.js';
import { SIZES, strokeWidth as widthOf } from '../shared/config.js';
import { ratioOf } from '../shared/shapes.js';
import { textSize } from '../shared/text.js';

const ERASER_RADIUS = 14;
const ELSEWHERE = new Set(['image', 'move']); // tools that draw nothing: see selection.js, pictures.js and editor/images.js
const SHAPES = new Set(['arrow', 'line', 'rectangle', 'ellipse', 'triangle', 'shape', 'blur', 'censor']);
const SHAPE_SIZE = 110; // CSS pixels: the longest side of a shape that is only clicked or dropped
const now = () => performance.now();

/**
 * page, live, editor: two stacked canvases and a textarea in one positioned parent
 * scene():   the Scene being drawn on
 * pen():     { active, tool, color, size }
 * fade():    null, or { delay, duration } in ms for new drawings
 * hold():    true to pause fading while a stroke is in progress
 * textLine(p, busy): the line of text at p as { top, bottom }, or null, for the
 *            highlighter to fit; busy while a stroke is in progress
 * look(tool): { style, letters } for numbered markers, { style } for arrows
 * textLook(): how new text looks, as in the settings
 * shapeLook(): { shape, fill } for new shapes from the library
 * remember(setting, patch): change 'text' or 'shapes' in the settings
 * palette():  the colours to choose from
 * owner:     { select(o), remove() } of the drawing given to attach()
 * moves:     the move tool selects drawings here; the editor does that by itself
 * emoji():   the emoji to place, for the emoji tool
 * picture(): the screenshot being drawn on, if any, as drawObject() takes it
 * density(): pixels of that screenshot per CSS pixel of the screen it came from
 * onRender(view): everything now on the canvases, for showing it elsewhere too
 * onTyping(): the text box changed size
 * onMoving(still): a drawing is being changed: show it, but keep the view still unless told otherwise
 * onChange(reason): 'draw' after drawing or erasing, 'command' after undo, redo or clear
 */
export function createSurface({
  page, live, editor, scene, pen, onChange, fade = () => null, hold = () => false, textLine = () => null,
  look = () => ({}), emoji = () => null, picture = () => null, density = () => 1, onTyping = () => {}, onRender = null,
  textLook, shapeLook, remember, palette, owner = null, moves = false, onMoving = () => {},
}) {
  const pageCtx = page.getContext('2d');
  const liveCtx = live.getContext('2d');
  let width = 0, height = 0; // on-screen size in CSS pixels
  let scale = 1;             // drawing units per CSS pixel
  let origin = { x: 0, y: 0 }; // drawing position of the top left corner
  let current = null;        // object being drawn
  let anchor = null;         // where the current gesture started
  let erasing = false;
  let erased = false;
  let area = null;           // dragging out a box for text: { a, b, quiet }
  let revision = 0;          // raised when a drawing has changed
  let hover = null;          // highlighter over text: { p, band }
  let ghost = null;          // where the emoji would go
  let offered = null;        // a shape being dragged here from the list
  let laser = { trail: [], head: null, down: false };
  let pageDirty = true;
  let frame = 0;
  let wakeTimer = 0;

  const changed = () => { revision++; redraw(); onChange('draw'); };
  const text = createTextBox({
    live, editor, scene, changed,
    view: () => ({ scale, origin }),
    add: (o) => commit(o),
    onTyping() { redraw(); onTyping(); },
    style: (what) => selection.toggle(what),
  });
  const selection = createSelection({
    live, text, scene, moves, palette, owner, pointOf, changed,
    view: () => ({ scale, origin, width, height }),
    tool: () => (pen().active ? pen().tool : null),
    redraw() { revision++; redraw(); },
    moving: onMoving,
    remember,
  });

  // ------------------------------------------------------------- rendering

  function resize(cssWidth, cssHeight, unitsPerPixel = 1, topLeft = { x: 0, y: 0 }) {
    width = cssWidth; height = cssHeight; scale = unitsPerPixel; origin = topLeft;
    const ratio = window.devicePixelRatio || 1;
    for (const [canvas, ctx] of [[page, pageCtx], [live, liveCtx]]) {
      const w = Math.round(width * ratio), h = Math.round(height * ratio);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      const z = ratio / scale;
      ctx.setTransform(z, 0, 0, z, -origin.x * z, -origin.y * z);
    }
    text.place();
    redraw();
  }

  function redraw() { pageDirty = true; schedule(); }

  function schedule() { if (!frame) frame = requestAnimationFrame(render); }

  function render() {
    frame = 0;
    clearTimeout(wakeTimer);
    const t = now();
    const s = scene();

    // Mid-stroke, hold back the countdown so a sentence does not vanish as it is written.
    if ((current || text.draft) && hold()) s.touch(t);
    for (const o of [text.original, selection.kept]) if (o) o.born = t; // nor what is selected
    if (s.expire(t)) pageDirty = true;

    const next = s.nextChange(t);
    if (pageDirty || next === 0) {
      pageCtx.clearRect(origin.x, origin.y, width * scale, height * scale);
      for (const o of layered(s.objects)) if (o !== text.original) drawObject(pageCtx, o, s.opacity(o, t), picture);
      pageDirty = false;
    }

    liveCtx.clearRect(origin.x, origin.y, width * scale, height * scale);
    if (current) drawObject(liveCtx, current, 1, picture);
    else if (area) drawArea();
    else if (offered) drawObject(liveCtx, offered, 0.6);
    else if (ghost) drawObject(liveCtx, emojiAt(ghost), 0.6);
    else if (hover?.band) drawBandPreview(liveCtx, hover.p.x, hover.band, pen().color, scale);
    laser.trail = laser.trail.filter((p) => t - p.t < LASER_TRAIL_MS);
    if (laser.head || laser.trail.length) {
      drawLaser(liveCtx, laser.trail, laser.head, pen().color, SIZES[pen().size], t);
    }

    selection.refresh();
    const objects = s.objects.filter((o) => o !== text.original);
    onRender?.({
      objects,
      revision,
      opacities: objects.map((o) => s.opacity(o, t)),
      current,
      typing: text.draft?.text ? text.draft : null,
      laser: laser.head || laser.trail.length ? {
        head: laser.head, trail: laser.trail.map((p) => ({ ...p, t: p.t - t })), color: pen().color, width: SIZES[pen().size],
      } : null,
    });

    if (next === 0 || laser.trail.length) schedule();
    else if (next < Infinity) wakeTimer = setTimeout(schedule, next);
  }

  // --------------------------------------------------------------- drawing

  /** Width in CSS pixels, as it looks on screen. */
  const strokeWidth = () => widthOf(pen().tool, pen().size);

  const emojiAt = (p) => ({ type: 'emoji', a: p, text: emoji(), size: (16 + strokeWidth() * 4) * scale, color: pen().color });

  function commit(obj) {
    const t = now();
    if (hold()) scene().touch(t);
    const o = scene().add({ k: scale, ...obj }, t, fade());
    redraw();
    onChange('draw');
    return o;
  }

  /** A shape from the library at its usual size, around p. */
  function shapeAt(p, shape) {
    const ratio = ratioOf({ shape }), w = (SHAPE_SIZE * scale * Math.min(1, ratio)) / 2, h = w / ratio;
    return {
      type: 'shape', ...shapeLook(), shape, turn: 0, a: { x: p.x - w, y: p.y - h }, b: { x: p.x + w, y: p.y + h },
      color: pen().color, width: SIZES[pen().size] * scale, k: scale,
    };
  }

  function finishStroke() {
    const obj = current;
    current = null;
    schedule();
    if (!obj) return;
    if (obj.type === 'shape') { // a click will do; then it can be adjusted at once
      const small = Math.max(Math.abs(obj.b.x - obj.a.x), Math.abs(obj.b.y - obj.a.y)) < 8 * scale;
      selection.select(commit(small ? shapeAt(anchor, obj.shape) : obj));
      return;
    }
    const tiny = (SHAPES.has(obj.type) || obj.type === 'band')
      && Math.hypot(obj.b.x - obj.a.x, obj.type === 'band' ? 0 : obj.b.y - obj.a.y) < 3 * scale;
    if (!tiny) commit(obj);
  }

  function eraseAt(p) {
    const found = scene().objects.filter((o) => hits(o, p, ERASER_RADIUS * scale));
    if (!found.length) return;
    scene().erase(found);
    erased = true;
    redraw();
  }

  // ------------------------------------------- fitting the highlighter to text

  function lineAt(p, busy) {
    // Going over a highlighted line again: keep exactly the same height.
    const same = scene().objects.findLast((o) => o.type === 'band' && hits(o, p, 0));
    return same ? { top: same.a.y, bottom: same.b.y } : textLine(p, busy);
  }

  let pointerHidden = false; // the height preview stands in for the pointer
  const fitting = () => Boolean(hover?.band) || current?.type === 'band';

  function hoverAt(p) {
    hover = p && { p, band: lineAt(p, false) };
    if (pointerHidden !== fitting()) updateCursor();
    schedule();
  }

  /** Follow the pointer sideways only; grow a little if later letters are taller. */
  function stretchBand(p) {
    current.b = { x: p.x, y: current.b.y };
    const { a, b, height: original } = current;
    const line = lineAt({ x: p.x, y: (a.y + b.y) / 2 }, true);
    if (!line) return;
    const top = Math.min(a.y, line.top), bottom = Math.max(b.y, line.bottom);
    if (bottom - top > original * 1.35) return;
    a.y = top;
    b.y = bottom;
  }

  function pointOf(e) {
    const box = live.getBoundingClientRect();
    return { x: (e.clientX - box.left) * scale + origin.x, y: (e.clientY - box.top) * scale + origin.y };
  }

  live.addEventListener('pointerdown', (e) => {
    e.preventDefault(); // keep focus where we put it
    const { active, tool, color } = pen();
    if (!active || e.button !== 0 || current) return;
    const p = pointOf(e);
    const busy = Boolean(text.draft || selection.own);
    const typed = Boolean(text.draft);
    text.commit();
    if (selection.press(p)) { live.setPointerCapture(e.pointerId); return; }
    if (ELSEWHERE.has(tool) || (typed && tool !== 'text')) return;
    live.setPointerCapture(e.pointerId);
    anchor = p;
    const style = { color, width: strokeWidth() * scale };
    switch (tool) {
      case 'text': // a click after typing or selecting only ends that
        area = { a: p, b: p, quiet: busy };
        return;
      case 'step':
        commit({ type: 'step', a: p, number: scene().nextStepNumber(), ...look(tool), ...style });
        return;
      case 'emoji':
        ghost = null;
        current = emojiAt(p);
        schedule();
        return;
      case 'eraser':
        erasing = true;
        erased = false;
        scene().beginErase();
        eraseAt(p);
        return;
      case 'laser':
        laser.down = true;
        laser.head = p;
        laser.trail.push({ ...p, t: now(), start: true });
        schedule();
        return;
      case 'highlighter': {
        const band = e.shiftKey ? null : lineAt(p, false); // Shift: draw freely
        hover = null;
        if (band) {
          current = {
            type: 'band', a: { x: p.x, y: band.top }, b: { x: p.x, y: band.bottom }, height: band.bottom - band.top, k: scale, ...style,
          };
        } else current = { type: tool, points: [p], k: scale, ...style };
        schedule();
        return;
      }
      default:
        current = SHAPES.has(tool)
          ? { type: tool, a: p, b: p, k: scale, block: 16 * density(), ...(tool === 'arrow' ? look(tool) : tool === 'shape' ? { ...shapeLook(), turn: 0 } : {}), ...style }
          : { type: tool, points: [p], k: scale, ...style };
        schedule();
    }
  });

  live.addEventListener('pointermove', (e) => {
    const { active, tool } = pen();
    if (!active) return;
    const p = pointOf(e);
    if (selection.dragging) selection.dragTo(p, e.shiftKey);
    else if (area) { area.b = p; schedule(); } else if (selection.owns()) {
      live.style.cursor = selection.thingAt(p) ? 'move' : tool === 'text' ? 'text' : 'default';
    } else if (tool === 'laser') {
      laser.head = p;
      if (laser.down) {
        for (const c of e.getCoalescedEvents()) laser.trail.push({ ...pointOf(c), t: now() });
      }
      schedule();
    } else if (erasing) {
      for (const c of e.getCoalescedEvents()) eraseAt(pointOf(c));
    } else if (current?.type === 'band') {
      stretchBand(p);
      schedule();
    } else if (current?.type === 'emoji') { // drag away from the middle for another size
      const reach = Math.hypot(p.x - anchor.x, p.y - anchor.y);
      if (reach > 8 * scale) current.size = reach * 2;
      schedule();
    } else if (current?.points) {
      if (e.shiftKey) {
        current.points = [anchor, constrain('line', anchor, p)];
      } else {
        for (const c of e.getCoalescedEvents()) {
          const q = pointOf(c), last = current.points[current.points.length - 1];
          if (Math.hypot(q.x - last.x, q.y - last.y) >= 1.5 * scale) current.points.push(q);
        }
      }
      schedule();
    } else if (current) {
      current.b = !e.shiftKey ? p : current.type === 'shape' ? inProportion(current, p) : constrain(current.type, current.a, p);
      schedule();
    } else if (tool === 'highlighter') hoverAt(p);
    else if (tool === 'emoji') { ghost = p; schedule(); }
    else if (tool === 'shape') live.style.cursor = selection.over(p) ? 'move' : 'crosshair';
  });

  /** Shift: the far corner that keeps a shape as wide for its height as it was designed. */
  function inProportion(o, p) {
    const dx = p.x - o.a.x, dy = p.y - o.a.y, ratio = ratioOf(o), w = Math.max(Math.abs(dx), Math.abs(dy) * ratio);
    return { x: o.a.x + (dx < 0 ? -w : w), y: o.a.y + ((dy < 0 ? -w : w) / ratio) };
  }

  function endGesture() {
    selection.finish();
    area = null;
    laser.down = false;
    finishStroke();
    if (erasing) {
      erasing = false;
      if (erased) onChange('draw');
    }
  }
  live.addEventListener('pointerup', (e) => {
    const drawn = area;
    endGesture();
    if (drawn) openText(drawn);
    if (pen().tool === 'highlighter') hoverAt(pointOf(e));
  });
  live.addEventListener('pointercancel', endGesture);
  live.addEventListener('pointerleave', () => { laser.head = null; ghost = null; if (!current) hoverAt(null); });
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  // ------------------------------------------------------------------ text

  /** The size of new text, in drawing units. */
  const newSize = () => (textLook().size ?? textSize(SIZES[pen().size])) * scale;

  /** How wide a box is being dragged out; 0 for a click, or nearly one. */
  const widthOfArea = ({ a, b }) => (Math.abs(b.x - a.x) >= Math.max(newSize(), 24 * scale) ? Math.abs(b.x - a.x) : 0);

  /** After a click, a line of text goes on for as long as it takes. In a box, it stays within its width. */
  function openText({ a, b, quiet }) {
    const { size: _, ...look } = textLook(), size = newSize(), wrap = widthOfArea({ a, b });
    if (!wrap && quiet) return;
    text.open({
      ...look, size, wrap, k: scale, color: pen().color, width: SIZES[pen().size] * scale,
      a: wrap ? { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) } : { x: a.x, y: a.y - (size * LINE_HEIGHT) / 2 },
    });
  }

  function drawArea() {
    if (!widthOfArea(area)) return;
    const { a, b } = area;
    liveCtx.save();
    liveCtx.lineWidth = 1.5 * scale;
    for (const [color, dash] of [['#12382a', []], ['#6cc79f', [5 * scale, 4 * scale]]]) { // to be seen on any background
      liveCtx.strokeStyle = color;
      liveCtx.setLineDash(dash);
      liveCtx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    }
    liveCtx.restore();
  }

  live.parentElement.addEventListener('dblclick', (e) => {
    const { active, tool } = pen();
    if (!active || (tool !== 'text' && tool !== 'move') || e.target.closest('.style-bar, .select-box, #editor')) return;
    const o = selection.thingAt(pointOf(e));
    if (o?.type !== 'text') return;
    selection.finish();
    if (selection.own) selection.letGo();
    text.edit(o);
  });

  // ---------------------------------------------------------------- cursor

  function dotCursor(color, diameter) {
    const d = Math.min(56, Math.max(7, diameter));
    const box = Math.ceil(d + 6), c = box / 2;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box}" height="${box}">`
      + `<circle cx="${c}" cy="${c}" r="${d / 2 + 1.5}" fill="none" stroke="#000" stroke-opacity=".45"/>`
      + `<circle cx="${c}" cy="${c}" r="${d / 2}" fill="${color}" stroke="#fff"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${Math.floor(c)} ${Math.floor(c)}, crosshair`;
  }

  /** Call after the tool, colour, size or active state changes. */
  function penChanged() {
    const { active, tool } = pen();
    if (!active) { text.commit(); selection.letGo(); }
    if (!active || tool !== 'laser') laser = { trail: [], head: null, down: false };
    if (!active || tool !== 'highlighter') hover = null;
    if (!active || tool !== 'emoji') ghost = null;
    updateCursor();
    schedule();
  }

  function updateCursor() {
    const { active, tool, color } = pen();
    let cursor = 'default';
    if (active) {
      pointerHidden = fitting();
      if (tool === 'laser' || tool === 'emoji' || pointerHidden) cursor = 'none';
      else if (ELSEWHERE.has(tool)) cursor = 'default';
      else if (tool === 'text') cursor = 'text';
      else if (tool === 'eraser') cursor = dotCursor('rgba(255,255,255,.35)', ERASER_RADIUS * 2);
      else if (tool === 'highlighter') cursor = dotCursor(`${color}80`, strokeWidth());
      else if (SHAPES.has(tool)) cursor = 'crosshair';
      else cursor = dotCursor(color, strokeWidth());
    }
    live.style.cursor = cursor;
  }

  return {
    resize,
    redraw,
    penChanged,
    /** The answer from textLine() may have changed; look again. */
    recheckText() { if (hover && !current) hoverAt(hover.p); },
    /** The text being typed, as an object to measure, or null. */
    typing: () => (text.draft?.text ? text.draft : null),
    /** The drawing on the page that is being typed in, or null. */
    typingIn: () => text.original,
    /** Handles and a bar for a drawing selected elsewhere, or null. */
    attach: selection.attach,
    /** The drawing selected here, or null. */
    selected: () => selection.own,
    /** Is there a drawing here for the move tool? */
    isThing: (e) => Boolean(selection.owns() && selection.thingAt(pointOf(e))),
    remove: selection.remove,
    /** A colour or thickness was chosen: `id` is the action, `color` the colour if it is one. */
    pick(id, color = null) {
      if (!selection.pick(id, color) && !color && pen().active && pen().tool === 'text') remember('text', { size: null });
    },
    /** A shape is dragged here from the list: `at` is the mouse, `state` is 'move', 'drop' or 'cancel'. */
    offer(shape, at, state) {
      offered = state === 'move' ? shapeAt(pointOf(at), shape) : null;
      schedule();
      if (state !== 'drop') return;
      text.commit();
      selection.select(commit(shapeAt(pointOf(at), shape)));
    },
    /** Where the height preview is showing now, or null. */
    previewX: () => (hover?.band ? hover.p.x : null),
    /** Keep whatever is half-finished; call before switching tool or page. */
    settle() { text.commit(); endGesture(); selection.letGo(); },
    /** Abandon the shape in progress. True if there was one. */
    cancel() {
      const had = Boolean(current || area);
      current = area = null;
      schedule();
      return had || selection.cancel();
    },
    command(name) {
      if (name === 'clear') {
        current = area = null;
        text.drop();
        scene().clear();
      } else text.commit();
      if (name === 'undo') scene().undo(now());
      else if (name === 'redo') scene().redo(now());
      revision++;
      redraw();
      onChange('command');
    },
  };
}
