// Pictures on the screen and on the boards: from a file or the clipboard, to move, resize and draw on.
import { bounds, reshape, snapshot } from './scene.js';
import { decodePicture } from './decode.js';
import { belongs, centred, resized, snapped } from '../editor/arrange.js';

const SMALLEST = 24, GAP = 12, REACH = 8, STEP = 28; // CSS pixels

/**
 * scene():      the page being drawn on
 * active():     the picture tool or the move tool is in use
 * adding():     it is the picture tool
 * taken(e):     a drawing is taken hold of there, not the picture under it
 * use(on):      ask for that tool, or for the one before it
 * moving():     something is being moved: show it
 * changed():    a change is finished
 * say(message): tell the user what went wrong
 */
export function createPictures({ live, frame, scene, active, adding, taken, use, moving, changed, say }) {
  let selected = null;
  let fresh = null; // just added: selected as soon as the picture tool is in use
  let drag = null;  // { corner, x, y, objs, before, box, moved }
  let count = 0;

  const pictures = () => scene().objects.filter((o) => o.type === 'image');
  const boxesBut = (picture) => pictures().filter((o) => o !== picture).map(bounds);

  /** `files`: blobs, with a name if they have one. */
  async function add(files) {
    for (const file of files) {
      let image;
      try { image = await decodePicture(file); } catch { say(`"${file.name || 'That'}" is not a picture this app can open`); continue; }
      const ratio = window.devicePixelRatio || 1;
      const box = centred(image.width / ratio, image.height / ratio, { width: innerWidth, height: innerHeight }, (pictures().length % 6) * STEP);
      // Pictures do not fade: they are there to draw on.
      fresh = scene().add({
        type: 'image', image, file, key: ++count, a: { x: box.left, y: box.top }, b: { x: box.right, y: box.bottom }, width: 0, color: '#808080',
      }, performance.now());
      changed();
      if (!active()) use(true);
      show();
    }
    leave();
  }

  /** Without any picture there is nothing to do with this tool. */
  function leave() { if (active() && adding() && !pictures().length) use(false); }

  document.addEventListener('paste', (e) => {
    if (e.target.closest?.('textarea')) return;
    e.preventDefault();
    const files = [...(e.clipboardData?.files ?? [])];
    if (files.length) add(files); else say('There is no picture on the clipboard to paste');
  });

  // ------------------------------------------------- moving and resizing

  /** The picture and every drawing on it, which move as one. */
  function together(picture) {
    const box = bounds(picture), others = boxesBut(picture);
    return [picture, ...scene().objects.filter((o) => o.type !== 'image' && belongs(bounds(o), box, others))];
  }

  function begin(e, corner) {
    const objs = together(selected);
    drag = { corner, x: e.clientX, y: e.clientY, objs, before: objs.map(snapshot), box: bounds(selected), moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    show();
  }

  function dragTo(e) {
    if (!drag) return;
    const { corner, box, objs, before } = drag, dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    drag.moved = true;
    let to;
    if (corner) to = resized(box, corner, dx, dy, SMALLEST);
    else {
      to = { left: box.left + dx, right: box.right + dx, top: box.top + dy, bottom: box.bottom + dy };
      if (!e.altKey) to = snapped(to, boxesBut(selected), GAP, REACH);
    }
    const k = (to.right - to.left) / (box.right - box.left);
    objs.forEach((o, i) => reshape(o, before[i], k, to.left - box.left * k, to.top - box.top * k));
    moving();
    show();
  }

  function finish(keep = true) {
    if (!drag) return false;
    const { objs, before, moved } = drag;
    drag = null;
    if (moved && keep) {
      const there = objs.map((o) => scene().objects.includes(o)); // some may have faded meanwhile
      scene().change(objs.filter((_, i) => there[i]), before.filter((_, i) => there[i]));
      changed();
    } else if (moved) { objs.forEach((o, i) => Object.assign(o, before[i])); moving(); }
    show();
    return true;
  }

  function pictureAt(e) {
    return pictures().findLast((o) => {
      const b = bounds(o);
      return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom;
    }) ?? null;
  }

  live.addEventListener('pointerdown', (e) => {
    if (!active() || e.button !== 0) return;
    selected = taken(e) ? null : pictureAt(e);
    if (selected) begin(e, null); else show();
  });
  live.addEventListener('pointermove', (e) => { if (active() && !drag && !taken(e)) live.style.cursor = pictureAt(e) ? 'move' : 'default'; });
  frame.addEventListener('pointerdown', (e) => {
    const { corner } = e.target.dataset;
    if (e.button === 0 && selected && corner) begin(e, corner);
  });
  for (const el of [live, frame]) {
    el.addEventListener('pointermove', dragTo);
    el.addEventListener('pointerup', () => finish());
    el.addEventListener('pointercancel', () => finish());
  }

  /** Take away the selected picture with the drawings on it. */
  function remove() {
    if (!selected || drag) return;
    scene().beginErase();
    scene().erase(together(selected));
    changed();
    show();
    leave();
  }
  frame.querySelector('button').addEventListener('click', remove);

  /** Bring the frame around the selected picture up to date. */
  function show() {
    if (active() && fresh) { selected = fresh; fresh = null; }
    if (!active() || !scene().objects.includes(selected)) selected = null;
    frame.hidden = !selected;
    if (!selected) return;
    const b = bounds(selected);
    Object.assign(frame.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.right - b.left}px`, height: `${b.bottom - b.top}px` });
  }

  return {
    add,
    show,
    remove,
    leave,
    any: () => pictures().length > 0,
    /** Take hold of the picture added last. */
    pick() { selected = pictures().at(-1) ?? null; show(); },
    settle: () => finish(),
    /** Esc: give up the move, or let go of the picture. True if there was either. */
    cancel() {
      if (finish(false)) return true;
      if (!selected) return false;
      selected = null;
      show();
      return true;
    },
  };
}
