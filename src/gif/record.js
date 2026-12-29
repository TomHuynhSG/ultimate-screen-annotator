// The small bar shown while recording. It also gets the live picture of the screen.
import { sizeText } from './size.js';

const { gif } = window.annotator;
const $ = (id) => document.getElementById(id);
const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
let track = null;

$('stop').addEventListener('click', () => gif.stop());
$('discard').addEventListener('click', () => gif.discard());
gif.onStop(() => {
  $('stop').disabled = true;
  worker.postMessage('stop');
});

worker.onerror = (e) => gif.failed(e.message || 'The GIF could not be made.');
worker.onmessage = async ({ data: { progress, done, error, next } }) => {
  if (next) {
    try {
      const picture = await gif.picture();
      worker.postMessage({ picture }, picture ? [picture.data.buffer] : []);
    } catch (err) {
      gif.failed(err.message);
    }
    return;
  }
  if (progress) {
    const seconds = Math.floor(progress.time / 1000);
    $('time').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    $('size').textContent = sizeText(progress.size);
  }
  if (!done && !error) return;
  track?.stop();
  if (done) gif.done(done); else gif.failed(error);
};

try {
  const { source, box, fps, limit, hdr } = await gif.job();
  if (hdr) worker.postMessage({ box, fps, limit }); // it asks for each picture instead
  else {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        mandatory: {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: source,
          maxWidth: 16384,
          maxHeight: 16384,
          maxFrameRate: Math.min(60, fps * 2), // so that there is a fresh picture each time one is needed
        },
      },
    });
    [track] = stream.getVideoTracks();
    const { readable } = new MediaStreamTrackProcessor({ track });
    worker.postMessage({ readable, box, fps, limit }, [readable]);
  }
  $('stop').disabled = false;
} catch (err) {
  gif.failed(err.message);
}
