// Shows the chosen window as live video and repeats the drawings on top.
import { drawLaser, drawObject } from '../overlay/draw.js';
import { decodePicture } from '../overlay/decode.js';

const { present, pets: petsApi } = window.annotator;
const $ = (id) => document.getElementById(id);
const page = $('page'), live = $('live'), pets = $('pets');
const BOARDS = { white: '#ffffff', black: '#1d2421' }; // as in overlay.css

let frame = null;          // { width, height, displays: [{ id, x, y, scale }] }
const inks = new Map();    // display id -> what its overlay last sent
const added = new Map();   // `display:key` -> an added picture, sent once and before or after the drawings
let petPicture = null;     // { display, picture }, or null when there are none
let paintPets = null;      // from pets/paint.js, once there are any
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
      ink.objects.forEach((o, i) => {
        const image = o.type === 'image' && added.get(`${ink.display}:${o.key}`);
        if (o.type !== 'image') drawObject(ctx, o, ink.opacities[i]);
        else if (image) drawObject(ctx, { ...o, image }, ink.opacities[i]);
      });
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
  if (!paintPets) return;
  const ctx = pets.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pets.width, pets.height);
  const at = frame?.displays.find((d) => d.id === petPicture?.display);
  if (!at) return;
  ctx.setTransform(at.scale, 0, 0, at.scale, at.x, at.y);
  paintPets(ctx, petPicture.picture);
}

present.onFrame((next) => { frame = next; redraw(true); });
petsApi.onMirror(async (next) => {
  petPicture = next;
  if (next && !paintPets) paintPets = (await import('../pets/paint.js')).paint;
  renderPets();
});
present.onInk(async ({ display, picture, ...ink }) => {
  if (picture) {
    added.set(`${display}:${picture.key}`, await decodePicture(new Blob([picture.bytes])));
    redraw(true);
    return;
  }
  const before = inks.get(display);
  // Finished drawings are only sent when they changed.
  inks.set(display, { ...ink, display, objects: ink.objects ?? before?.objects ?? [] });
  redraw(Boolean(ink.objects) || ink.board !== before?.board || String(ink.opacities) !== String(before?.opacities));
});

// ------------------------------------------------------ the window itself

const video = $('video'), picture = $('picture');
let showing = null; // { setFps(max), stop() }
let starting = Promise.resolve();

/** The ordinary way: a live video of the window. */
async function showVideo(id, fps) {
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
  video.srcObject = stream;
  await video.play();
  return {
    setFps,
    stop() {
      for (const track of stream.getTracks()) track.stop();
      video.srcObject = null;
    },
  };
}

/** On an HDR monitor: pictures with the right colours, from src/main/hdr.js. */
async function showPictures(fps) {
  const ctx = picture.getContext('2d', { alpha: false });
  let stopped = false;
  const next = async () => {
    const latest = await present.picture();
    if (!latest || stopped) return; // nothing has changed
    const { data, width, height } = latest;
    if (picture.width !== width || picture.height !== height) Object.assign(picture, { width, height });
    ctx.putImageData(new ImageData(new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength), width, height), 0, 0);
  };
  await next();
  (async () => {
    let due = performance.now();
    while (!stopped) {
      due = Math.max(due + 1000 / fps, performance.now()); // when it cannot keep up, do not try to catch up
      await new Promise((resolve) => setTimeout(resolve, due - performance.now()));
      if (!stopped) await next();
    }
  })().catch((err) => {
    console.warn(err);
    if (!stopped) restart(); // which says so if it fails again
  });
  return { setFps(max) { fps = max; }, stop() { stopped = true; } };
}

/** Start, or start again in the way that is now right for the monitor that the window is on. */
async function start() {
  const before = showing;
  showing = null;
  if (!picture.hidden) before?.stop(); // or it would take the first of the new pictures; the last one stays
  const { id, fps, hdr } = await present.source() ?? {};
  if (!id) return; // presenting has ended
  before?.stop();
  showing = hdr ? await showPictures(fps) : await showVideo(id, fps);
  picture.hidden = !hdr;
  video.hidden = hdr;
  document.body.dataset.source = hdr ? 'pictures' : 'video';
  document.body.dataset.fps = fps;
  present.playing();
}
const restart = () => {
  starting = starting.then(start).catch((err) => present.failed(err.message));
};

present.onFps((fps) => {
  document.body.dataset.fps = fps;
  showing?.setFps(fps);
});
present.onRestart(restart);
restart();
