// Takes pictures of a part of the screen at a steady pace, and packs each one straight away.
// If that takes too long, for a large area full of movement, it skips some: the GIF is then
// less smooth, but plays at the right speed.
import { GifWriter } from '../shared/gif.js';

let stopping = false;
let arrived = null; // takes the picture that we asked for
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const NOTHING = 'The system did not return a picture of the screen.';

/**
 * Where pictures come from: next() gives { data, width, height } of the recorded part, or null
 * if nothing has changed. The first one is never null.
 */
async function fromStream(readable, box) {
  const reader = readable.getReader();
  let latest = null, ended = false;
  const first = new Promise((resolve) => {
    (async () => {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) { ended = true; resolve(); return; }
        latest?.close();
        latest = value;
        resolve();
      }
    })();
  });
  await Promise.race([first, sleep(5000)]);
  if (!latest) throw new Error(NOTHING);

  const { displayWidth, displayHeight } = latest;
  const span = (from, length, all) => {
    const start = Math.min(all - 1, Math.max(0, Math.round(from * all)));
    return [start, Math.min(all - start, Math.max(1, Math.round((from + length) * all) - start))];
  };
  const [x, width] = span(box.x, box.width, displayWidth), [y, height] = span(box.y, box.height, displayHeight);
  const ctx = new OffscreenCanvas(width, height).getContext('2d', { alpha: false, willReadFrequently: true });
  return {
    get ended() { return ended; },
    next() {
      if (!latest) return null;
      const frame = latest;
      latest = null;
      ctx.drawImage(frame, x, y, width, height, 0, 0, width, height);
      frame.close();
      return { data: ctx.getImageData(0, 0, width, height).data, width, height };
    },
    close() { latest?.close(); },
  };
}

/** Of HDR monitors, the main process takes the pictures: see src/main/hdr.js. */
const fromMain = () => ({
  ended: false,
  next: () => new Promise((resolve) => {
    arrived = resolve;
    self.postMessage({ next: true });
  }),
  close() {},
});

async function record({ readable, box, fps, limit }) {
  const source = readable ? await fromStream(readable, box) : fromMain();
  let picture = await source.next();
  if (!picture) throw new Error(NOTHING);
  const { width, height } = picture;
  const gif = new GifWriter(width, height);

  const began = performance.now(), elapsed = () => performance.now() - began;
  let tick = 0;
  for (;;) {
    if (picture) gif.add(picture.data, (tick * 1000) / fps);
    self.postMessage({ progress: { time: elapsed(), size: gif.size } });
    if (stopping || source.ended || elapsed() >= limit) break;
    tick = Math.max(tick + 1, Math.floor((elapsed() * fps) / 1000));
    await sleep(Math.max(0, (tick * 1000) / fps - elapsed()));
    picture = await source.next();
  }
  const time = Math.max(elapsed(), ((tick + 1) * 1000) / fps);
  source.close();
  const data = gif.finish(time).buffer;
  self.postMessage({ done: { data, width, height, time, frames: gif.frames } }, [data]);
}

self.onmessage = ({ data }) => {
  if (data === 'stop') stopping = true;
  else if ('picture' in data) arrived(data.picture);
  else record(data).catch((err) => self.postMessage({ error: err.message }));
};
