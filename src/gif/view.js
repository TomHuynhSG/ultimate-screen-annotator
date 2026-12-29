// The finished recording. It is already saved; here it can be copied, dragged out or deleted.
import { sizeText } from './size.js';

const { gif, isMac } = window.annotator;
const $ = (id) => document.getElementById(id);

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
  const { error } = await gif.remove();
  if (error) say(`Could not delete it. ${error}`, true);
});
$('picture').addEventListener('dragstart', (e) => { e.preventDefault(); gif.drag(); });
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') gif.close();
  if (e.key.toLowerCase() === 'c' && (isMac ? e.metaKey : e.ctrlKey)) { e.preventDefault(); copy(); }
});

const { data, width, height, time, frames, bytes, unit, file, copied } = await gif.get();
const picture = $('picture');
picture.style.width = `${width / unit}px`; // as large as it was on the screen, if there is room
picture.src = URL.createObjectURL(new Blob([data], { type: 'image/gif' }));
$('info').textContent = `${width} × ${height}  ·  ${(time / 1000).toFixed(1)} s  ·  ${sizeText(bytes)}`;
$('info').title = `${frames} different pictures`;
say(copied ? 'Saved and copied' : 'Saved');
$('status').title = file;
