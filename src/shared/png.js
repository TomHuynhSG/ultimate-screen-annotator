// Turning a canvas into PNG data. On a page, Chromium waits for an idle moment first:
// that takes up to a second, and now and then never ends. A worker starts at once.
let worker = null;
let nextId = 1;
const waiting = new Map(); // id -> { resolve, reject }

function start() {
  worker = new Worker(new URL('./png-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: { id, png, error } }) => {
    const { resolve, reject } = waiting.get(id);
    waiting.delete(id);
    if (error) reject(new Error(error)); else resolve(png);
  };
  worker.onerror = (e) => {
    for (const { reject } of waiting.values()) reject(new Error(e.message || 'The picture could not be encoded.'));
    waiting.clear();
    worker = null; // try a fresh one next time
  };
}

/** PNG data as an ArrayBuffer. Empties the canvas. */
export function toPng(canvas) {
  if (!worker) start();
  const bitmap = canvas.transferToImageBitmap();
  return new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject });
    worker.postMessage({ id, bitmap }, [bitmap]);
  });
}
