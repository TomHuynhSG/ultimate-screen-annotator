// Takes pictures of a part of the screen at a steady pace, and packs each one straight away.
// If that takes too long, for a large area full of movement, it skips some: the GIF is then
// less smooth, but plays at the right speed.
import { GifWriter } from '../shared/gif.js';

let stopping = false;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function record({ readable, box, fps, limit }) {
  const reader = readable.getReader();
  let latest = null, ended = false;
  const arrived = new Promise((resolve) => {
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
  await Promise.race([arrived, sleep(5000)]);
  if (!latest) throw new Error('The system did not return a picture of the screen.');

  const { displayWidth, displayHeight } = latest;
  const span = (from, length, all) => {
    const start = Math.min(all - 1, Math.max(0, Math.round(from * all)));
    return [start, Math.min(all - start, Math.max(1, Math.round((from + length) * all) - start))];
  };
  const [x, width] = span(box.x, box.width, displayWidth), [y, height] = span(box.y, box.height, displayHeight);
  const ctx = new OffscreenCanvas(width, height).getContext('2d', { alpha: false, willReadFrequently: true });
  const gif = new GifWriter(width, height);

  const began = performance.now(), elapsed = () => performance.now() - began;
  let tick = 0;
  for (;;) {
    if (latest) {
      const frame = latest;
      latest = null;
      ctx.drawImage(frame, x, y, width, height, 0, 0, width, height);
      frame.close();
      gif.add(ctx.getImageData(0, 0, width, height).data, (tick * 1000) / fps);
    }
    self.postMessage({ progress: { time: elapsed(), size: gif.size } });
    if (stopping || ended || elapsed() >= limit) break;
    tick = Math.max(tick + 1, Math.floor((elapsed() * fps) / 1000));
    await sleep(Math.max(0, (tick * 1000) / fps - elapsed()));
  }
  const time = Math.max(elapsed(), ((tick + 1) * 1000) / fps);
  latest?.close();
  const data = gif.finish(time).buffer;
  self.postMessage({ done: { data, width, height, time, frames: gif.frames } }, [data]);
}

self.onmessage = ({ data }) => {
  if (data === 'stop') stopping = true;
  else record(data).catch((err) => self.postMessage({ error: err.message }));
};
