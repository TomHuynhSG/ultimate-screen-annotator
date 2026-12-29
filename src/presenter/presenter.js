// Shows the chosen window as live video and repeats the drawings on top.
import { drawLaser, drawObject } from '../overlay/draw.js';
import { paint as paintPets } from '../pets/paint.js';

const { present, pets: petsApi } = window.annotator;
const $ = (id) => document.getElementById(id);
const page = $('page'), live = $('live'), pets = $('pets');
const BOARDS = { white: '#ffffff', black: '#1d2421' }; // as in overlay.css

let frame = null;          // { width, height, displays: [{ id, x, y, scale }] }
const inks = new Map();    // display id -> what its overlay last sent
let petPicture = null;     // { display, picture }, or null when there are none
let pageDirty = true, due = false;

function redraw(all) {
  pageDirty ||= all;
  if (due) return;
  due = true;
  requestAnimationFrame(render);
}

function layers(canvas, paint) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const { id, x, y, scale } of frame.displays) {
    const ink = inks.get(id);
    if (!ink) continue;
    ctx.setTransform(scale, 0, 0, scale, x, y);
    paint(ctx, ink);
  }
}

function render() {
  due = false;
  if (!frame) return;
  for (const canvas of [page, live, pets]) {
    if (canvas.width === frame.width && canvas.height === frame.height) continue;
    canvas.width = frame.width;
    canvas.height = frame.height;
    pageDirty = true;
  }
  if (pageDirty) {
    pageDirty = false;
    layers(page, (ctx, ink) => {
      if (BOARDS[ink.board]) { ctx.fillStyle = BOARDS[ink.board]; ctx.fillRect(0, 0, ink.width, ink.height); }
      ink.objects.forEach((o, i) => drawObject(ctx, o, ink.opacities[i]));
    });
  }
  layers(live, (ctx, { current, typing, laser }) => {
    if (current) drawObject(ctx, current);
    if (typing) drawObject(ctx, typing);
    if (laser) drawLaser(ctx, laser.trail, laser.head, laser.color, laser.width, 0);
  });
  renderPets();
}

function renderPets() {
  const ctx = pets.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pets.width, pets.height);
  const at = frame?.displays.find((d) => d.id === petPicture?.display);
  if (!at) return;
  ctx.setTransform(at.scale, 0, 0, at.scale, at.x, at.y);
  paintPets(ctx, petPicture.picture);
}

present.onFrame((next) => { frame = next; redraw(true); });
petsApi.onMirror((next) => { petPicture = next; renderPets(); });
present.onInk(({ display, ...ink }) => {
  const before = inks.get(display);
  // Finished drawings are only sent when they changed.
  inks.set(display, { ...ink, objects: ink.objects ?? before?.objects ?? [] });
  redraw(Boolean(ink.objects) || ink.board !== before?.board || String(ink.opacities) !== String(before?.opacities));
});

try {
  const { id, fps } = await present.source();
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      mandatory: {
        chromeMediaSource: 'desktop', chromeMediaSourceId: id, maxWidth: 16384, maxHeight: 16384, maxFrameRate: 60,
      },
    },
  });
  const setFps = (max) => stream.getVideoTracks()[0].applyConstraints({ frameRate: { max } }).catch((err) => console.error(err));
  await setFps(fps);
  present.onFps(setFps);
  const picture = $('picture');
  picture.srcObject = stream;
  await picture.play();
  present.playing();
} catch (err) {
  present.failed(err.message);
}
