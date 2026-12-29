import { toPng } from '../shared/png.js';

const { picker } = window.annotator;
const list = document.getElementById('list');
const note = document.getElementById('note');
const presenting = new URLSearchParams(location.search).get('for') === 'present';
const HELP = presenting
  ? 'Your audience will see this window with your drawings on it. Minimised windows are not listed.'
  : 'Minimised windows are not listed. Drawings on top of the window are not included.';
if (presenting) document.querySelector('h1').textContent = 'Which window do you want to present?';

/**
 * Grab one frame of the window at its real size. (Electron's own window
 * thumbnails are always resampled, which blurs text.)
 */
async function capture(id) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: id, maxWidth: 16384, maxHeight: 16384 },
    },
  });
  try {
    const reader = new MediaStreamTrackProcessor({ track: stream.getVideoTracks()[0] }).readable.getReader();
    const late = new Promise((_, reject) => setTimeout(() => reject(new Error('timed out')), 4000));
    const { value: frame } = await Promise.race([reader.read(), late]);
    if (!frame) throw new Error('no picture');
    const canvas = new OffscreenCanvas(frame.displayWidth, frame.displayHeight);
    canvas.getContext('2d').drawImage(frame, 0, 0);
    frame.close();
    return await toPng(canvas);
  } finally {
    for (const track of stream.getTracks()) track.stop();
  }
}

function image(src) {
  const img = new Image();
  img.src = src;
  img.alt = '';
  return img;
}

function card({ id, name, picture, icon }) {
  const button = document.createElement('button');
  button.title = name;
  const frame = document.createElement('div');
  frame.className = 'picture';
  if (picture) frame.append(image(picture));
  const label = document.createElement('div');
  label.className = 'name';
  if (icon) label.append(image(icon));
  const text = document.createElement('span');
  text.textContent = name;
  label.append(text);
  button.append(frame, label);
  button.addEventListener('click', async () => {
    if (presenting) { picker.present(id); return; }
    const buttons = list.querySelectorAll('button');
    for (const b of buttons) b.disabled = true;
    try {
      if (!await picker.hdrWindow(id)) picker.window(await capture(id));
    } catch (err) {
      console.error(err);
      note.textContent = `"${name}" could not be captured. It may have been closed. Choose another window.`;
      for (const b of buttons) b.disabled = b === button;
    }
  });
  return button;
}

window.addEventListener('keydown', (e) => { if (e.key === 'Escape') picker.cancel(); });

const windows = await picker.windows();
list.append(...windows.map(card));
note.textContent = windows.length ? HELP : 'No open windows found. Minimised windows are not listed, so open the one you want first.';
list.querySelector('button')?.focus();
