// The small bar shown while recording a GIF or a video. It also gets the live picture of the
// screen, and what the computer plays.
import { ICONS } from '../shared/icons.js';
import { sizeText } from './size.js';

const { gif } = window.annotator;
const $ = (id) => document.getElementById(id);
let worker = null, stopping = false;

$('stop').addEventListener('click', () => gif.stop());
$('discard').addEventListener('click', () => gif.discard());
gif.onStop(() => {
  $('stop').disabled = true;
  stopping = true;
  worker?.postMessage('stop');
});

const job = await gif.job();
const isVideo = job.kind === 'video';
worker = new Worker(new URL(isVideo ? '../video/worker.js' : './worker.js', import.meta.url), { type: 'module' });
if (stopping) worker.postMessage('stop'); // already
let tracks = [];
let soundless = false; // sound was wanted, but there is none

/** Say whether there is sound, as nobody wants to find out afterwards. */
function showSound(on, title) {
  $('sound').hidden = false;
  $('sound').innerHTML = on ? ICONS.sound : ICONS.muted;
  $('sound').title = title;
  $('sound').classList.toggle('problem', !on && job.sound);
}

/** The live picture of the screen, with what the computer plays if `sound`. */
const capture = (sound, size, maxFrameRate) => navigator.mediaDevices.getUserMedia({
  audio: sound && { mandatory: { chromeMediaSource: 'desktop' } },
  video: {
    mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: job.source, maxWidth: size, maxHeight: size, maxFrameRate },
  },
});

async function open({ hdr, fps, sound }) {
  // On HDR monitors the worker asks for each picture instead, but sound only comes with a picture.
  const size = hdr ? 16 : 16384, rate = hdr ? 1 : Math.min(60, fps * 2); // so that there is a fresh picture each time one is needed
  if (hdr && !sound) return {};
  let stream;
  try {
    stream = await capture(sound, size, rate);
  } catch (err) {
    if (!sound) throw err;
    console.warn('No sound:', err.message); // such as a computer without speakers
    soundless = true;
    if (hdr) return {};
    stream = await capture(false, size, rate);
  }
  tracks = stream.getTracks();
  const [picture] = stream.getVideoTracks(), [heard] = stream.getAudioTracks();
  if (hdr) picture.stop();
  if (sound && !heard) soundless = true;
  heard?.addEventListener('ended', () => {
    soundless = true;
    showSound(false, 'The sound has stopped');
  });
  const live = (track) => new MediaStreamTrackProcessor({ track }).readable;
  return { ...(hdr ? {} : { readable: live(picture) }), ...(heard ? { sound: live(heard) } : {}) };
}

worker.onerror = (e) => gif.failed(e.message || 'The file could not be made.');
worker.onmessage = async ({ data: { progress, done, error, next, write } }) => {
  if (next) {
    try {
      const picture = await gif.picture();
      worker.postMessage({ picture }, picture ? [picture.data.buffer] : []);
    } catch (err) {
      gif.failed(err.message);
    }
    return;
  }
  if (write) gif.write(write);
  if (progress) {
    const seconds = Math.floor(progress.time / 1000);
    $('time').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    $('size').textContent = sizeText(progress.size);
  }
  if (!done && !error) return;
  for (const track of tracks) track.stop();
  if (done) gif.done({ ...done, soundless }); else gif.failed(error);
};

try {
  const { box, fps, limit } = job;
  const live = await open(job);
  if (isVideo) {
    showSound(job.sound && !soundless, !job.sound ? 'Without sound' : soundless ? 'This computer gives no sound to record' : 'Recording what the computer plays');
  }
  worker.postMessage({ ...live, box, fps, limit }, Object.values(live));
  $('stop').disabled = stopping;
} catch (err) {
  gif.failed(err.message);
}
