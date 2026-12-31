// The finished recording. It is already saved; here it can be copied, dragged out or deleted.
import { sizeText } from './size.js';

const { gif, isMac } = window.annotator;
const $ = (id) => document.getElementById(id);
const picture = $('picture'), video = $('video');

function say(message, problem = false) {
  $('status').textContent = $('status').title = message;
  $('status').classList.toggle('problem', problem);
}

async function copy() {
  const { error } = await gif.copy();
  say(error === undefined ? 'Copied' : `Could not copy it. ${error}`, error !== undefined);
}

$('copy').addEventListener('click', copy);
$('reveal').addEventListener('click', () => gif.showFile());
$('save-as').addEventListener('click', async () => {
  const { file, error } = await gif.saveAs();
  if (file) say(`Saved to ${file}`);
  if (error) say(`Could not save it. ${error}`, true);
});
$('delete').addEventListener('click', async () => {
  // Windows cannot delete a file that is being played.
  const { src } = video;
  if (src) { video.removeAttribute('src'); video.load(); }
  const { error } = await gif.remove();
  if (error && src) video.src = src;
  if (error) say(`Could not delete it. ${error}`, true);
});
for (const el of [picture, $('info')]) el.addEventListener('dragstart', (e) => { e.preventDefault(); gif.drag(); });
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !document.fullscreenElement) gif.close();
  if (e.key.toLowerCase() === 'c' && (isMac ? e.metaKey : e.ctrlKey)) { e.preventDefault(); copy(); }
});

/** Show it, without holding on to a second copy of the file. */
async function show() {
  const { data, url, ...about } = await gif.get(), shown = url ? video : picture;
  shown.style.width = `${about.width / about.unit}px`; // as large as it was on the screen, if there is room
  if (url) {
    picture.hidden = true;
    video.hidden = false;
    video.src = url;
    video.focus(); // so that Space plays it
    $('info').draggable = true; // the video has its own use for dragging
    $('info').title = 'Drag it into another app';
  } else {
    picture.src = URL.createObjectURL(new Blob([data], { type: 'image/gif' }));
    $('info').title = `${about.frames} different pictures`;
  }
  return about;
}
const { width, height, time, bytes, file, copied, soundless, voiceless, problem } = await show();
const seconds = Math.round(time / 1000);
const length = seconds < 60 ? `${(time / 1000).toFixed(1)} s` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} min`;
$('info').textContent = `${width} × ${height}  ·  ${length}  ·  ${sizeText(bytes)}`;
const saved = copied ? 'Saved and copied' : 'Saved';
if (problem) say(`${saved}, but the recording stopped early. ${problem}`, true);
else if (soundless && voiceless) say(`${saved}, but without all of the sound and your microphone`, true);
else if (voiceless) say(`${saved}, but without all of your voice: the microphone was not available`, true);
else if (soundless) say(`${saved}, but without all of the sound: the computer stopped giving it, or has none`, true);
else say(saved);
$('status').title = `${$('status').textContent}
${file}`;
