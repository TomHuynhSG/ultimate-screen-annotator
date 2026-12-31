// The small bar shown while recording a GIF or a video. It also gets the live picture of the
// screen, what the computer plays and the microphone.
import { ICONS } from '../shared/icons.js';
import { mix } from '../video/mix.js';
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
let voiceless = false; // the same for the microphone
let voice = null;      // the track of the microphone

/** Say whether there is sound, as nobody wants to find out afterwards. */
function showSound(on, title) {
  $('sound').hidden = false;
  $('sound').innerHTML = on ? ICONS.sound : ICONS.muted;
  $('sound').title = title;
  $('sound').classList.toggle('problem', !on && job.sound);
}

/** The microphone has a button, to mute it for a while. Behind its picture, a level shows that it hears you. */
function showMicrophone(problem) {
  const button = $('microphone'), on = !problem && voice.enabled;
  button.hidden = false;
  button.disabled = Boolean(problem);
  button.innerHTML = on ? ICONS.microphone : ICONS.microphoneOff;
  button.title = problem || (on ? `Recording your voice with ${voice.label || 'your microphone'}. Click to mute.` : 'Your microphone is muted. Click to turn it on.');
  button.setAttribute('aria-label', button.title);
  button.classList.toggle('muted', !on);
  button.classList.toggle('problem', Boolean(problem));
  if (!on) button.style.setProperty('--level', 0);
}

$('microphone').addEventListener('click', () => {
  voice.enabled = !voice.enabled;
  showMicrophone();
});

/** If there is no microphone, or we may not use it, record without it and say so. */
async function openMicrophone() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    [voice] = stream.getAudioTracks();
    voice.addEventListener('ended', () => {
      voiceless = true;
      showMicrophone('The microphone has stopped');
    });
    showMicrophone();
  } catch (err) {
    console.warn('No microphone:', err.message);
    voiceless = true;
    showMicrophone(err.name === 'NotFoundError' ? 'No microphone found. Your voice is not recorded.'
      : 'The microphone cannot be used. Check that your privacy settings let apps use it. Your voice is not recorded.');
  }
}

/** The live picture of the screen, with what the computer plays if `sound`. */
const capture = (sound, size, maxFrameRate) => navigator.mediaDevices.getUserMedia({
  audio: sound && { mandatory: { chromeMediaSource: 'desktop' } },
  video: {
    mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: job.source, maxWidth: size, maxHeight: size, maxFrameRate },
  },
});

async function openScreen({ hdr, fps, sound }) {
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
  return { ...(hdr ? {} : { readable: new MediaStreamTrackProcessor({ track: picture }).readable }), ...(heard ? { heard } : {}) };
}

/** What the worker needs: the pictures, unless it asks for them, and the sound, if any. */
async function open(wanted) {
  if (wanted.microphone) await openMicrophone(); // first: the system may ask for permission
  const { readable, heard } = await openScreen(wanted);
  let track = heard;
  if (voice) {
    tracks.push(voice);
    const mixed = await mix(voice, heard);
    track = mixed.track;
    setInterval(() => {
      if (voice.enabled && voice.readyState === 'live') $('microphone').style.setProperty('--level', mixed.level().toFixed(2));
    }, 80);
  }
  return { ...(readable ? { readable } : {}), ...(track ? { sound: new MediaStreamTrackProcessor({ track }).readable } : {}) };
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
  if (done) gif.done({ ...done, soundless, voiceless }); else gif.failed(error);
};

try {
  const { box, fps, limit } = job;
  const live = await open(job);
  if (isVideo) {
    showSound(job.sound && !soundless, !job.sound ? 'Without the sound of the computer' : soundless ? 'This computer gives no sound to record' : 'Recording what the computer plays');
  }
  worker.postMessage({ ...live, box, fps, limit }, Object.values(live));
  $('stop').disabled = stopping;
} catch (err) {
  gif.failed(err.message);
}
