// Selecting in the screenshot editor. The move tool takes hold of any drawing or added picture,
// to move, copy or delete it. The picture tool adds pictures, resizes them and lines them up.
import { bounds, grabbed, reshape, snapshot } from '../overlay/scene.js';
import { around, belongs, beside, firstPlace, matched, next, pasted, resized, snapped } from './arrange.js';

const $ = (id) => document.getElementById(id);
const SMALLEST = 24; // CSS pixels
const PASTE_STEP = 18; // CSS pixels between a drawing and its pasted copy

/**
 * view():     { zoom, topLeft } of the page on screen
 * main():     the screenshot's own box
 * tool():     the tool in use
 * choose(id): choose another one
 * attach(o):  show handles and a bar for this drawing, or for none
 * typingIn(): the drawing that is being typed in, or null
 * shot:       hold() and held(), for copied drawings
 * moving():   something is being moved: show it, but keep the view still
 * changed():  a change is finished
 * say(message, problem)
 */
export function createImages({ scene, unit, view, main, tool, choose, attach, typingIn, shot, moving, changed, say }) {
  const live = $('live'), frame = $('frame'), bar = $('image-bar'), file = $('image-file');
  let selected = null;
  let drag = null; // { corner, x, y, before, box, objs }

  const images = () => scene.objects.filter(isImage);
  const boxesBut = (image) => [main(), ...images().filter((o) => o !== image).map(bounds)];
  const gap = () => Math.round(12 * unit());
  const isImage = (o) => o.type === 'image';
  const active = () => tool() === 'image' || tool() === 'move';

  // ------------------------------------------------------------- adding

  async function add(files) {
    let added = 0;
    for (const f of files) {
      let image;
      try { image = await createImageBitmap(f); } catch { say(`"${f.name}" is not a picture this app can open`, true); continue; }
      const box = firstPlace(image.width, image.height, boxesBut(null), gap());
      choose('image');
      selected = scene.add({
        type: 'image', image, a: { x: box.left, y: box.top }, b: { x: box.right, y: box.bottom }, width: 0, color: '#808080',
      }, performance.now());
      added++;
      changed();
    }
    show();
    return added;
  }

  const filesIn = (data) => [...(data?.files ?? [])];

  document.addEventListener('paste', async (e) => {
    if (e.target.closest?.('input, textarea') || document.querySelector('dialog[open]')) return;
    e.preventDefault();
    const files = filesIn(e.clipboardData); // gone once this event is over
    const drawings = await shot.held();
    if (drawings) await paste(drawings);
    else if (files.length) await add(files);
    else say('There is no picture on the clipboard to paste', true);
  });

  // ---------------------------------------------- copying and pasting drawings

  /** Copy what the move tool has selected, or `other`; a picture takes the drawings on it along. False if nothing is. */
  function copy(other = null) {
    const thing = other ?? (tool() === 'move' ? selected : null);
    if (!thing) return false;
    finish();
    const what = isImage(thing) ? 'picture' : 'drawing';
    Promise.all(together(thing).map(packed)).then(shot.hold).then(
      () => say(`Copied this ${what}, ready to paste. To copy everything, press Esc first`),
      (err) => say(`Could not copy: ${err.message}`, true),
    );
    return true;
  }

  /** Pictures travel between windows as PNG files. */
  async function packed(o) {
    if (!isImage(o)) return o;
    const canvas = new OffscreenCanvas(o.image.width, o.image.height);
    canvas.getContext('2d').drawImage(o.image, 0, 0);
    return { ...o, image: new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer()) };
  }

  /** `times`: how often these were pasted, so that copies do not hide each other. */
  async function paste({ drawings: objs, times }) {
    for (const o of objs) if (isImage(o)) o.image = await createImageBitmap(new Blob([o.image]));
    const [first] = objs, box = bounds(first);
    const page = around([main(), ...scene.objects.map(bounds)]);
    // A picture on top of its original would take along the drawings on that one when moved.
    const to = isImage(first) ? next(box, boxesBut(null), gap()) : pasted(box, (times * PASTE_STEP) / view().zoom, page);
    put(objs, objs.map(snapshot), box, to);
    if (tool() !== 'move') choose('move');
    finish();
    scene.addAll(objs, performance.now());
    selected = first;
    changed();
    show();
  }

  let inside = 0; // dragenter and dragleave come in pairs for every element passed
  const isFiles = (e) => e.dataTransfer?.types.includes('Files') && !document.querySelector('dialog[open]');
  const hint = (on) => { if (!on) inside = 0; $('drop').hidden = !on; };
  window.addEventListener('dragenter', (e) => { if (isFiles(e)) { inside++; hint(true); } });
  window.addEventListener('dragleave', () => { if (inside && !--inside) hint(false); });
  window.addEventListener('dragover', (e) => { e.preventDefault(); if (!isFiles(e)) e.dataTransfer.dropEffect = 'none'; });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    hint(false);
    if (isFiles(e)) add(filesIn(e.dataTransfer));
  });

  $('image-add').addEventListener('click', () => file.click());
  file.addEventListener('change', async () => { const files = [...file.files]; file.value = ''; await add(files); });

  // ------------------------------------------------- moving and resizing

  /** What moves as one: a drawing by itself, or a picture and every drawing on it. */
  function together(image) {
    if (!isImage(image)) return [image];
    const box = bounds(image), others = boxesBut(image);
    return [image, ...scene.objects.filter((o) => !isImage(o) && belongs(bounds(o), box, others))];
  }

  function put(objs, before, from, to) {
    const k = (to.right - to.left) / (from.right - from.left);
    objs.forEach((o, i) => reshape(o, before[i], k, to.left - from.left * k, to.top - from.top * k));
  }

  /** One finished step, that can be undone. */
  function place(image, to) {
    const objs = together(image), before = objs.map(snapshot);
    put(objs, before, bounds(image), to);
    scene.change(objs, before);
    changed();
    show();
  }

  function begin(e, corner) {
    const objs = together(selected);
    drag = { corner, x: e.clientX, y: e.clientY, objs, before: objs.map(snapshot), box: bounds(selected), moved: false };
    frame.setPointerCapture(e.pointerId);
    show();
  }

  function dragTo(e) {
    const { zoom } = view(), { corner, box } = drag;
    const dx = (e.clientX - drag.x) / zoom, dy = (e.clientY - drag.y) / zoom;
    if (!drag.moved && Math.hypot(dx, dy) * zoom < 3) return;
    drag.moved = true;
    let to;
    if (!corner) {
      to = { left: box.left + dx, right: box.right + dx, top: box.top + dy, bottom: box.bottom + dy };
      if (isImage(selected) && !e.altKey) to = snapped(to, boxesBut(selected), gap(), 8 / zoom);
    } else to = resized(box, corner, dx, dy, SMALLEST / zoom);
    put(drag.objs, drag.before, box, to);
    moving();
    show();
  }

  function finish(keep = true) {
    if (!drag) return false;
    const { objs, before, moved } = drag;
    drag = null;
    if (moved && keep) { scene.change(objs, before); changed(); }
    else if (moved) { objs.forEach((o, i) => Object.assign(o, before[i])); moving(false); }
    show();
    return true;
  }

  /** The drawing or picture under the mouse, or null. */
  function thingAt(e) {
    const { zoom, topLeft } = view(), r = live.getBoundingClientRect();
    const p = { x: (e.clientX - r.left) / zoom + topLeft.x, y: (e.clientY - r.top) / zoom + topLeft.y };
    const within = (o) => { const b = bounds(o); return p.x >= b.left && p.x <= b.right && p.y >= b.top && p.y <= b.bottom; };
    if (tool() === 'move') {
      const drawing = grabbed(scene.objects, p, 1 / zoom, selected);
      if (drawing) return drawing;
    }
    return images().findLast(within) ?? null;
  }
  live.addEventListener('pointerdown', (e) => {
    if (!active() || e.button !== 0) return;
    selected = thingAt(e);
    if (selected) begin(e, null); else show();
  });
  live.addEventListener('pointermove', (e) => { if (active()) live.style.cursor = thingAt(e) ? 'move' : 'default'; });
  frame.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.button === 0 && selected) begin(e, e.target.dataset.corner ?? null);
  });
  frame.addEventListener('pointermove', (e) => { if (drag) dragTo(e); });
  frame.addEventListener('pointerup', () => finish());
  frame.addEventListener('pointercancel', () => finish());

  // ----------------------------------------------------------- the buttons

  function remove() {
    if (!selected || drag) return false;
    const gone = together(selected);
    selected = null;
    scene.beginErase();
    scene.erase(gone);
    changed();
    show();
    return true;
  }

  bar.addEventListener('click', (e) => {
    const { side, match, remove: toRemove } = e.target.closest('button')?.dataset ?? {};
    e.target.closest('button')?.blur();
    if (!selected) return;
    if (side) place(selected, beside(bounds(selected), boxesBut(selected), side, gap()));
    if (match) place(selected, matched(bounds(selected), main(), match));
    if (toRemove !== undefined) remove();
  });

  /** Bring the frame and the buttons up to date. */
  function show() {
    if (selected && !scene.objects.includes(selected)) selected = null;
    const on = active();
    if (!on || (selected && tool() === 'image' && !isImage(selected))) selected = null;
    bar.hidden = tool() !== 'image';
    for (const el of bar.querySelectorAll('.arrange')) el.hidden = !selected;
    $('image-hint').hidden = Boolean(selected);
    attach(selected && !isImage(selected) && !drag?.moved ? selected : null);
    frame.hidden = !selected || selected === typingIn();
    if (!selected) return;
    frame.classList.toggle('drawing', !isImage(selected)); // no corners
    frame.classList.toggle('through', tool() === 'move' && !drag); // to reach what is inside it
    const { zoom, topLeft } = view(), b = bounds(selected);
    Object.assign(frame.style, {
      left: `${(b.left - topLeft.x) * zoom}px`, top: `${(b.top - topLeft.y) * zoom}px`,
      width: `${(b.right - b.left) * zoom}px`, height: `${(b.bottom - b.top) * zoom}px`,
    });
  }

  return {
    show,
    copy,
    remove,
    /** Select a drawing or picture that is on the page. */
    select(o) { selected = o; },
    settle: () => finish(),
    dragging: () => Boolean(drag?.moved),
    /** Esc: give up the move, or let go of the picture. True if there was either. */
    cancel() {
      if (finish(false)) return true;
      if (!selected) return false;
      selected = null;
      show();
      return true;
    },
    images,
    all: () => around(boxesBut(null)),
  };
}
