// Pointer, text and rendering logic for drawing on a pair of canvases.
// Used by the screen overlay and by the screenshot editor.
import { constrain, hits, layered } from './scene.js';
import { drawObject, drawLaser, drawBandPreview, textSize, FONT, LINE_HEIGHT, LASER_TRAIL_MS } from './draw.js';
import { SIZES } from '../shared/config.js';

const ERASER_RADIUS = 14;
const ELSEWHERE = new Set(['image', 'move']); // tools that draw nothing: see editor/images.js
const SHAPES = new Set(['arrow', 'line', 'rectangle', 'ellipse', 'triangle', 'blur', 'censor']);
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
 * emoji():   the emoji to place, for the emoji tool
 * picture(): the screenshot being drawn on, if any, as drawObject() takes it
 * density(): pixels of that screenshot per CSS pixel of the screen it came from
 * onRender(view): everything now on the canvases, for showing it elsewhere too
 * onTyping(): the text box changed size
 * onChange(reason): 'draw' after drawing or erasing, 'command' after undo, redo or clear
 */
export function createSurface({
  page, live, editor, scene, pen, onChange, fade = () => null, hold = () => false, textLine = () => null,
  look = () => ({}), emoji = () => null, picture = () => null, density = () => 1, onTyping = () => {}, onRender = null,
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
  let editing = null;        // text being typed: { a, width, size, k, color }
  let hover = null;          // highlighter over text: { p, band }
  let ghost = null;          // where the emoji would go
  let laser = { trail: [], head: null, down: false };
  let pageDirty = true;
  let frame = 0;
  let wakeTimer = 0;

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
    if (editing) placeEditor();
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
    if ((current || editing) && hold()) s.touch(t);
    if (s.expire(t)) pageDirty = true;

    const next = s.nextChange(t);
    if (pageDirty || next === 0) {
      pageCtx.clearRect(origin.x, origin.y, width * scale, height * scale);
      for (const o of layered(s.objects)) drawObject(pageCtx, o, s.opacity(o, t), picture);
      pageDirty = false;
    }

    liveCtx.clearRect(origin.x, origin.y, width * scale, height * scale);
    if (current) drawObject(liveCtx, current, 1, picture);
    else if (ghost) drawObject(liveCtx, emojiAt(ghost), 0.6);
    else if (hover?.band) drawBandPreview(liveCtx, hover.p.x, hover.band, pen().color, scale);
    laser.trail = laser.trail.filter((p) => t - p.t < LASER_TRAIL_MS);
    if (laser.head || laser.trail.length) {
      drawLaser(liveCtx, laser.trail, laser.head, pen().color, SIZES[pen().size], t);
    }

    onRender?.({
      objects: s.objects,
      opacities: s.objects.map((o) => s.opacity(o, t)),
      current,
      typing: editing && editor.value ? { type: 'text', ...editing, text: editor.value } : null,
      laser: laser.head || laser.trail.length ? {
        head: laser.head, trail: laser.trail.map((p) => ({ ...p, t: p.t - t })), color: pen().color, width: SIZES[pen().size],
      } : null,
    });

    if (next === 0 || laser.trail.length) schedule();
    else if (next < Infinity) wakeTimer = setTimeout(schedule, next);
  }

  // --------------------------------------------------------------- drawing

  /** Width in CSS pixels, as it looks on screen. */
  function strokeWidth() {
    const { tool, size } = pen();
    return tool === 'highlighter' ? SIZES[size] * 3 + 6 : SIZES[size];
  }

  const emojiAt = (p) => ({ type: 'emoji', a: p, text: emoji(), size: (16 + strokeWidth() * 4) * scale, color: pen().color });

  function commit(obj) {
    const t = now();
    if (hold()) scene().touch(t);
    scene().add({ k: scale, ...obj }, t, fade());
    redraw();
    onChange('draw');
  }

  function finishStroke() {
    const obj = current;
    current = null;
    schedule();
    if (!obj) return;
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
    if (editing) { commitText(); return; }
    if (ELSEWHERE.has(tool)) return;
    live.setPointerCapture(e.pointerId);
    anchor = p;
    const style = { color, width: strokeWidth() * scale };
    switch (tool) {
      case 'text': openEditor(p); return;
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
          ? { type: tool, a: p, b: p, k: scale, block: 16 * density(), ...(tool === 'arrow' ? look(tool) : {}), ...style }
          : { type: tool, points: [p], k: scale, ...style };
        schedule();
    }
  });

  live.addEventListener('pointermove', (e) => {
    const { active, tool } = pen();
    if (!active) return;
    const p = pointOf(e);
    if (tool === 'laser') {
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
      current.b = e.shiftKey ? constrain(current.type, current.a, p) : p;
      schedule();
    } else if (tool === 'highlighter') hoverAt(p);
    else if (tool === 'emoji') { ghost = p; schedule(); }
  });

  function endGesture() {
    laser.down = false;
    finishStroke();
    if (erasing) {
      erasing = false;
      if (erased) onChange('draw');
    }
  }
  live.addEventListener('pointerup', (e) => {
    endGesture();
    if (pen().tool === 'highlighter') hoverAt(pointOf(e));
  });
  live.addEventListener('pointercancel', endGesture);
  live.addEventListener('pointerleave', () => { laser.head = null; ghost = null; if (!current) hoverAt(null); });
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  // ------------------------------------------------------------------ text

  function openEditor(p) {
    const size = textSize(strokeWidth()) * scale;
    editing = { a: { x: p.x, y: p.y - (size * LINE_HEIGHT) / 2 } };
    editor.value = '';
    editor.hidden = false;
    styleEditor();
    editor.focus();
  }

  function measure(text, size) {
    pageCtx.save();
    pageCtx.font = `600 ${size}px ${FONT}`;
    const lines = text.split('\n');
    const w = Math.max(...lines.map((l) => pageCtx.measureText(l).width));
    pageCtx.restore();
    return { w, h: lines.length * size * LINE_HEIGHT };
  }

  /** Take on the current colour and thickness. */
  function styleEditor() {
    const width = strokeWidth();
    Object.assign(editing, {
      color: pen().color, k: scale, width: width * scale, size: textSize(width) * scale,
    });
    placeEditor();
  }

  function placeEditor() {
    const { a, size, color } = editing;
    const { w, h } = measure(editor.value, size);
    Object.assign(editor.style, {
      color,
      font: `600 ${size / scale}px/${LINE_HEIGHT} ${FONT}`,
      left: `${(a.x - origin.x) / scale}px`,
      top: `${(a.y - origin.y) / scale}px`,
      width: `${(Math.max(w, size) + size) / scale}px`,
      height: `${h / scale}px`,
    });
  }

  function commitText() {
    if (!editing) return;
    const { color, ...rest } = editing;
    const text = editor.value.replace(/\s+$/, '');
    editing = null;
    editor.hidden = true;
    if (!text) { onTyping(); return; }
    commit({ type: 'text', ...rest, text, color, ...measure(text, rest.size) });
  }

  editor.addEventListener('input', () => { placeEditor(); onTyping(); schedule(); });
  editor.addEventListener('keydown', (e) => {
    e.stopPropagation(); // typing must never trigger shortcuts
    if (e.isComposing) return;
    if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) {
      e.preventDefault();
      commitText();
    }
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
    if (editing) styleEditor();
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
    typing: () => (editing && editor.value
      ? { type: 'text', a: editing.a, color: editing.color, ...measure(editor.value, editing.size) } : null),
    /** Where the height preview is showing now, or null. */
    previewX: () => (hover?.band ? hover.p.x : null),
    /** Keep whatever is half-finished; call before switching tool or page. */
    settle() { commitText(); endGesture(); },
    /** Abandon the shape in progress. True if there was one. */
    cancel() {
      const had = Boolean(current);
      current = null;
      schedule();
      return had;
    },
    command(name) {
      if (name === 'clear') {
        current = null;
        editing = null;
        editor.hidden = true;
        scene().clear();
      } else if (name === 'undo') scene().undo(now());
      else if (name === 'redo') scene().redo(now());
      redraw();
      onChange('command');
    },
  };
}
