// Recording a video. Records only our own whiteboard, and plays a very soft tone.
import { BrowserWindow, screen, session } from 'electron';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { copiedFiles, drag, it, js, key, profile, run, shot, sleep, step, until } from './harness.js';

const folder = path.join(profile, 'shots');
const files = () => (fs.existsSync(folder) ? fs.readdirSync(folder) : []);
const newest = () => path.join(folder, files().sort().at(-1));
const rec = () => it.screenshots.recorder;
const viewer = () => rec().viewers()[0];
const near = (a, b, tolerance = 14) => a.every((v, i) => Math.abs(v - b[i]) <= tolerance);
const WHITE = [255, 255, 255], RED = [229, 50, 45];
const AREA = { x: 300, y: 250, width: 401, height: 201 };
const windows = process.platform === 'win32';

/** Stand-in for the microphone, so tests never listen to the real one: a tone of 440 Hz, or no microphone at all. */
let standIn = null;
function microphoneIs(there) {
  const file = path.join(profile, `microphone-${there}.cjs`);
  fs.writeFileSync(file, `require('electron').contextBridge.executeInMainWorld({ args: [${there}], func: (there) => {
    const { mediaDevices } = navigator, real = mediaDevices.getUserMedia.bind(mediaDevices);
    mediaDevices.getUserMedia = async (wanted) => {
      if (wanted.video || !wanted.audio) return real(wanted);
      if (!there) throw new DOMException('Requested device not found', 'NotFoundError');
      const audio = new AudioContext({ sinkId: { type: 'none' } }), out = audio.createMediaStreamDestination();
      const tone = new OscillatorNode(audio, { frequency: 440 }), soft = new GainNode(audio, { gain: 0.1 });
      tone.connect(soft).connect(out);
      tone.start();
      await audio.resume();
      return out.stream;
    };
  } });`);
  if (standIn) session.defaultSession.unregisterPreloadScript(standIn);
  standIn = session.defaultSession.registerPreloadScript({ type: 'frame', filePath: file });
}
let player = null, kept = 0;
/** What Chromium makes of the file: size, length, pixels at some moments [[seconds, x, y]], how loud each 10 ms is, and the tones of the computer and the microphone in it. */
async function played(file, points = []) {
  if (process.env.SHOTS) fs.copyFileSync(file, path.join(process.env.SHOTS, `video-${++kept}.mp4`)); // to look at
  if (!player) {
    player = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } });
    const page = path.join(profile, 'player.html');
    fs.writeFileSync(page, '<!doctype html><title>player</title>');
    await player.loadFile(page);
  }
  const data = fs.readFileSync(file).toString('base64');
  return js(player, `(async () => {
    const bytes = await (await fetch('data:video/mp4;base64,${data}')).arrayBuffer();
    const video = document.createElement('video');
    video.muted = true;
    video.src = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
    await new Promise((ok, bad) => { video.onloadeddata = ok; video.onerror = () => bad(new Error(video.error.message)); });
    const { videoWidth: width, videoHeight: height, duration } = video;
    const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
    const seek = (t) => new Promise((ok) => { video.onseeked = ok; video.currentTime = t; });
    const pixels = [];
    for (const [t, x, y] of ${JSON.stringify(points)}) {
      await seek(t);
      ctx.clearRect(0, 0, width, height);
      // Right after seeking there may not be a picture yet.
      for (ctx.drawImage(video, 0, 0); !ctx.getImageData(0, 0, 1, 1).data[3]; ctx.drawImage(video, 0, 0)) await new Promise((ok) => setTimeout(ok, 20));
      pixels.push([...ctx.getImageData(Math.round(x * width), Math.round(y * height), 1, 1).data].slice(0, 3));
    }
    let loud = null, tone = null, voice = null; // how loud each hundredth of a second is, and the tones of 880 and 440 Hz around it
    try {
      const sound = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(bytes.slice(0)), one = sound.getChannelData(0);
      loud = Array.from({ length: Math.floor(one.length / 480) }, (_, i) => Math.max(...one.subarray(i * 480, i * 480 + 480).map(Math.abs)));
      const strength = (pitch) => loud.map((_, i) => {
        const part = one.subarray(Math.max(0, i * 480 - 960), i * 480 + 1440); // 50 ms: other notes hardly count
        let re = 0, im = 0;
        part.forEach((v, j) => { const w = 2 * Math.PI * pitch * j / 48000; re += v * Math.cos(w); im += v * Math.sin(w); });
        return Math.hypot(re, im) * 2 / part.length;
      });
      tone = strength(880);
      voice = strength(440);
    } catch { /* no sound in it */ }
    return { width, height, duration, pixels, loud, tone, voice };
  })()`);
}

let display, overlay;
async function begin({ x, y, width, height } = AREA, { fps = 30, sound = false, microphone = false, first = false } = {}) {
  for (const w of rec().viewers()) w.destroy(); // of a step that failed
  it.runAction('videoArea');
  const pick = await until(() => it.screenshots.picker?.windows.find((w) => w.isVisible()), 'the area picker');
  await sleep(200);
  const press = async (selector) => drag(pick, await js(pick, `(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; })()`));
  if (first) await shot(pick, 'video-picker');
  if (it.store.data.video.fps !== fps) await press(`[data-fps="${fps}"]`);
  if (windows && it.store.data.video.sound !== sound) await press('#sound');
  if (it.store.data.video.microphone !== microphone) await press('#microphone');
  await until(() => it.store.data.video.fps === fps && (!windows || it.store.data.video.sound === sound) && it.store.data.video.microphone === microphone, 'the choices');
  assert.ok(it.screenshots.picker, 'choosing does not select an area');
  await drag(pick, [x, y], [x + 50, y + 50], [x + width, y + height]).catch(() => {});
  await until(() => rec().bar?.isVisible(), 'the recording bar');
  await until(() => js(rec().bar, `document.querySelector('#size').textContent !== ''`), 'the first picture');
}
const finished = async () => {
  const win = await until(viewer, 'the result');
  await until(() => win.isVisible() && js(win, `document.querySelector('#video').readyState >= 2 && document.querySelector('#status').textContent !== ''`), 'the video');
  return win;
};
const say = (win) => js(win, `document.querySelector('#status').textContent`);
const close = async (win) => { win.close(); await until(() => !viewer(), 'the result to close'); };

step('records what is drawn as an MP4, and saves and copies it', async () => {
  it.settingsWindow?.close();
  it.store.update({ screenshot: { folder }, last: { size: 3 } }); // thick: videos blur colours a little along edges
  display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  overlay = it.overlays.get(display.id);
  it.runAction('whiteboard');
  it.runAction('line');
  await sleep(300);
  await begin(AREA, { first: true });
  assert.equal(it.session.drawing, true, 'drawing goes on');
  assert.ok(files().every((f) => f.endsWith('.mp4.part')), 'not complete yet');
  const began = Date.now();
  await sleep(500);
  await drag(overlay, ...Array.from({ length: 41 }, (_, i) => [AREA.x + 50 + i * 7, AREA.y + 100]));
  await shot(rec().bar, 'video-bar');
  await shot(it.toolbar, 'video-toolbar');
  await sleep(700);
  it.runAction('videoArea');
  const took = Date.now() - began;
  const win = await finished(), s = display.scaleFactor;
  assert.equal(rec().active, false);
  assert.equal(it.session.drawing, false, 'mouse is back');
  assert.match(files().join(), /^Recording \d{4}-\d\d-\d\d \d\d\.\d\d\.\d\d\.mp4$/);
  const { width, height, duration, pixels, loud } = await played(newest(), [[0.1, 0.5, 0.5], [took / 1000 - 0.2, 0.5, 0.5], [took / 1000 - 0.2, 0.5, 0.2]]);
  console.log(`   ${width}x${height}, ${duration.toFixed(2)} s for ${took} ms, ${fs.statSync(newest()).size} bytes`);
  assert.ok(width % 2 === 0 && height % 2 === 0 && Math.abs(width - AREA.width * s) <= 2 && Math.abs(height - AREA.height * s) <= 2, `${width}x${height}`);
  assert.ok(duration * 1000 >= took - 100 && duration * 1000 < took + 1500, 'the right speed');
  assert.ok(near(pixels[0], WHITE) && near(pixels[1], RED) && near(pixels[2], WHITE), JSON.stringify(pixels));
  assert.equal(loud, null, 'no sound track');
  assert.deepEqual(copiedFiles, [newest()]);
  assert.match(await say(win), /^Saved and copied$/);
  await shot(win, 'video-result');
  await js(win, `document.querySelector('#video').play()`);
  await js(win, `document.querySelector('#delete').click()`);
  await until(() => !viewer(), 'the result to close');
  assert.deepEqual(files(), [], 'deleted, also while it plays');
});

step('sound is recorded, in step with the picture', { skip: !windows }, async () => {
  it.store.update({ screenshot: { autoCopy: false } });
  it.runAction('whiteboard');
  await sleep(200);
  await begin(AREA, { sound: true });
  const problem = await js(rec().bar, `document.querySelector('#sound').classList.contains('problem')`);
  await sleep(1000);
  // Something red and a soft tone at the same time.
  await overlay.webContents.executeJavaScript(`(async () => {
    const audio = new AudioContext(), tone = audio.createOscillator(), soft = audio.createGain();
    await audio.resume();
    soft.gain.value = 0.02; tone.frequency.value = 880; tone.connect(soft).connect(audio.destination);
    const red = Object.assign(document.createElement('div'), { id: 'red', style: 'position:fixed;inset:0;z-index:99;background:rgb(229,50,45)' });
    document.body.append(red); tone.start();
    setTimeout(() => { tone.stop(); red.remove(); audio.close(); }, 600);
  })()`, true);
  await sleep(1400);
  it.runAction('gifArea'); // either shortcut stops
  const win = await finished();
  if (problem) { console.log('   this computer gives no sound'); assert.match(await say(win), /without/); await close(win); return; }
  const at = Array.from({ length: 80 }, (_, i) => [i / 30 + 0.01, 0.5, 0.2]);
  const { duration, pixels, loud, tone } = await played(newest(), at);
  const seen = pixels.findIndex((p) => near(p, RED, 30)) / 30;
  // Whoever uses the computer may be playing something too, so listen for the tone itself. It is half as
  // strong where it starts, and its strength depends on the volume of the computer.
  const strongest = Math.max(...tone);
  const start = tone.findIndex((v, i) => v > strongest / 2 && tone.slice(i, i + 30).every((w) => w > strongest / 3)), heard = start / 100;
  console.log(`   the tone: ${strongest.toFixed(4)}; before it: ${Math.max(...tone.slice(0, Math.max(1, start - 10))).toFixed(4)}, everything there ${Math.max(...loud.slice(0, Math.max(1, start - 10))).toFixed(4)}`);
  console.log(`   seen at ${seen.toFixed(2)} s, heard at ${heard.toFixed(2)} s; ${duration.toFixed(2)} s, sound ${(loud.length / 100).toFixed(2)} s`);
  assert.ok(seen > 0 && heard > 0 && strongest > 0.004, 'both are there');
  assert.ok(Math.abs(seen - heard) < 0.15, 'in step');
  assert.ok(Math.abs(loud.length / 100 - duration) < 0.1, 'as long as the pictures');
  assert.equal(await say(win), 'Saved');
  await close(win);
});

for (const sound of windows ? [false, true] : [false]) {
  step(`the microphone is recorded ${sound ? 'together with' : 'without'} the sound of the computer, and can be muted`, async () => {
    it.runAction('whiteboard');
    await sleep(200);
    microphoneIs(true);
    await begin(AREA, { sound, microphone: true });
    const began = Date.now(), bar = rec().bar;
    const button = (what) => js(bar, `document.querySelector('#microphone').${what}`);
    const silent = sound && await js(bar, `document.querySelector('#sound').classList.contains('problem')`);
    assert.equal(await button('hidden'), false);
    assert.equal(await button(`classList.contains('problem')`), false, await button('title'));
    await until(() => button(`style.getPropertyValue('--level') > 0.1`), 'the level');
    await shot(bar, `video-bar-microphone${sound ? '-sound' : ''}`);
    assert.ok(await js(bar, `document.querySelector('#bar').getBoundingClientRect().width <= innerWidth`), 'the bar fits');
    // The computer plays a soft tone all the time, also when that is not recorded.
    await overlay.webContents.executeJavaScript(`(async () => {
      const audio = new AudioContext(), tone = new OscillatorNode(audio, { frequency: 880 }), soft = new GainNode(audio, { gain: 0.02 });
      await audio.resume();
      tone.connect(soft).connect(audio.destination);
      tone.start();
      setTimeout(() => audio.close(), 4000);
    })()`, true);
    await sleep(1500);
    await button('click()');
    assert.match(await button('title'), /muted/);
    const muted = (Date.now() - began) / 1000;
    await sleep(1500);
    it.runAction('videoArea');
    const win = await finished(), { duration, loud, tone, voice } = await played(newest());
    assert.ok(loud, 'there is a sound track');
    const middle = (list, from, to) => list.slice(Math.round(from * 100), Math.round(to * 100)).sort((a, b) => a - b)[Math.round((to - from) * 50)];
    const [on, off, computer] = [middle(voice, muted - 1, muted - 0.2), middle(voice, duration - 1, duration - 0.2), middle(tone, duration - 1, duration - 0.2)];
    console.log(`   microphone ${on.toFixed(4)}, muted ${off.toFixed(4)}; computer ${computer.toFixed(4)}; ${duration.toFixed(2)} s, sound ${(loud.length / 100).toFixed(2)} s`);
    assert.ok(on > 0.05, 'the microphone is heard');
    assert.ok(off < on / 20, 'but not while muted');
    if (sound && !silent) assert.ok(computer > 0.004, 'the computer is still heard'); else assert.ok(computer < 0.001, 'the computer is not heard');
    assert.ok(Math.abs(loud.length / 100 - duration) < 0.1, 'as long as the pictures');
    await close(win);
  });
}

step('without a microphone the recording goes on, and says so', async () => {
  microphoneIs(false);
  try {
    it.runAction('whiteboard');
    await sleep(200);
    await begin(AREA, { microphone: true });
    assert.equal(await js(rec().bar, `document.querySelector('#microphone').classList.contains('problem')`), true);
    assert.match(await js(rec().bar, `document.querySelector('#microphone').title`), /No microphone found/);
    await shot(rec().bar, 'video-bar-no-microphone');
    await sleep(300);
    it.runAction('videoArea');
    const win = await finished();
    assert.match(await say(win), /without all of your voice/);
    assert.ok((await played(newest())).duration > 0.3);
    await close(win);
  } finally {
    session.defaultSession.unregisterPreloadScript(standIn);
    standIn = null;
  }
});

step('discarding leaves nothing, and a tiny area works', async () => {
  const before = files().length;
  it.runAction('whiteboard');
  await sleep(200);
  await begin();
  await js(rec().bar, `document.querySelector('#discard').click()`).catch(() => {});
  await until(() => !rec().active, 'the end');
  assert.equal(files().length, before);
  await begin({ x: 300, y: 250, width: 6, height: 6 });
  await sleep(300);
  it.runAction('videoArea');
  const win = await finished();
  const { width, height } = await played(newest());
  assert.deepEqual([width, height], [32, 32]);
  await key(win, 'Escape');
  await until(() => !viewer(), 'the result to close');
});

for (const [name, fps, size] of [['a large area at 60 per second', 60, { width: 1280, height: 720 }], ['the whole screen', 30, null]]) {
  step(`${name}, full of movement, plays at the right speed`, async () => {
    it.runAction('whiteboard');
    await sleep(200);
    await js(overlay, `(() => { const c = document.createElement('canvas'); c.id = 'noise'; c.width = innerWidth; c.height = innerHeight;
      c.style = 'position:fixed;inset:0;z-index:99'; document.body.append(c); const x = c.getContext('2d'); let t = 0;
      (function draw() { if (!c.isConnected) return; t += 9; const g = x.createLinearGradient(t % 900, 0, 900 + t % 900, 700);
        ['#e33', '#3e7', '#33e', '#ee3', '#e3e'].forEach((k, i) => g.addColorStop(i / 4, k)); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); requestAnimationFrame(draw); })(); })()`);
    const { width: w, height: h } = display.bounds;
    await begin(size ? { x: 100, y: 100, width: Math.min(size.width, w - 200), height: Math.min(size.height, h - 200) } : { x: 0, y: 0, width: w - 1, height: h - 1 }, { fps });
    const began = Date.now();
    await sleep(3000);
    it.runAction('videoArea');
    const took = Date.now() - began;
    const win = await finished();
    await js(overlay, `document.querySelector('#noise').remove()`);
    const { duration, width, height } = await played(newest());
    const frames = await js(win, `annotator.gif.get().then((g) => g.frames)`);
    console.log(`   ${width}x${height}: ${(frames / duration).toFixed(1)} of ${fps} per second, ${(fs.statSync(newest()).size * 8 / duration / 1e6).toFixed(1)} Mbit/s`);
    assert.ok(duration * 1000 >= took - 100 && duration * 1000 < took + 1500, `${duration} s for ${took} ms`);
    assert.ok(frames / duration > 5, 'it moves');
    await close(win);
  });
}

run();
