// Records a part of the screen as an MP4: takes pictures at a steady pace, and has the system
// pack them and the sound. If that takes too long it skips pictures: the video is then less
// smooth, but plays at the right speed and stays in step with the sound.
import { AAC_FRAME, Mp4Writer } from '../shared/mp4.js';

const KEY_EVERY = 3;       // seconds; players can only jump to these pictures
const WAITING = 3;         // pictures that may wait to be packed
const LEAST = 32;          // pixels; the system cannot pack smaller pictures
const SOUND_BITS = 160_000;
const LOOSE = 0.04;        // seconds that the sound may be off before it is corrected
const NOTHING = 'The system did not return a picture of the screen.';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let stopping = false;
let arrived = null; // takes the picture that we asked for

// ----------------------------------------------------------------- pictures

/** Where pictures come from: next() gives { image, x, y, width, height }, or null if nothing has changed. */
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
  const span = (from, length, all) => {
    const start = Math.min(all - 1, Math.max(0, Math.round(from * all)));
    return [start, Math.min(all - start, Math.max(1, Math.round((from + length) * all) - start))];
  };
  const [x, width] = span(box.x, box.width, latest.displayWidth), [y, height] = span(box.y, box.height, latest.displayHeight);
  return {
    get ended() { return ended; },
    next() {
      if (!latest) return null;
      const image = latest;
      latest = null;
      return { image, x, y, width, height };
    },
    close() { latest?.close(); reader.cancel().catch(() => {}); },
  };
}

/** Of HDR monitors, the main process takes the pictures: see src/main/hdr.js. */
const fromMain = () => ({
  ended: false,
  async next() {
    const picture = await new Promise((resolve) => {
      arrived = resolve;
      self.postMessage({ next: true });
    });
    if (!picture) return null;
    const { data, width, height } = picture;
    const image = new VideoFrame(data, { format: 'RGBX', codedWidth: width, codedHeight: height, timestamp: 0 });
    return { image, x: 0, y: 0, width, height };
  },
  close() {},
});

/** H.264 levels: [number, most blocks of 16 x 16 in a picture, most per second]. */
const LEVELS = [[31, 3600, 108e3], [40, 8192, 245760], [42, 8704, 522240], [50, 22080, 589824], [51, 36864, 983040], [52, 36864, 2073600]];

/** The best the system can do for this size. Pictures that are too large for it are made smaller. */
async function pictureConfig(width, height, fps) {
  for (let scale = 1; scale > 0.2; scale *= 0.9) {
    const even = (n) => Math.max(LEAST, 2 * Math.round((n * scale) / 2)); // H.264 needs even sizes
    const size = { width: even(width), height: even(height) };
    const blocks = Math.ceil(size.width / 16) * Math.ceil(size.height / 16);
    const [level] = LEVELS.find(([, most, perSecond]) => blocks <= most && blocks * fps <= perSecond) ?? [];
    if (!level) continue;
    for (const profile of ['6400', '4d00', '42e0']) {
      const config = {
        codec: `avc1.${profile}${level.toString(16).padStart(2, '0')}`,
        ...size,
        framerate: fps,
        // Enough to keep small text sharp. A picture that hardly changes takes far less.
        bitrate: Math.round(Math.min(50e6, Math.max(2e6, size.width * size.height * fps * 0.12))),
        avc: { format: 'avc' },
      };
      if ((await VideoEncoder.isConfigSupported(config).catch(() => null))?.supported) return config;
    }
  }
  throw new Error('This computer cannot make a video of this area.');
}

// -------------------------------------------------------------------- sound

/**
 * Packs what the computer plays. The sound has a clock of its own, and may start late or have
 * holes, so each piece is put where it belongs, with silence in between.
 */
function createSound(readable, { add, failed }) {
  const reader = readable.getReader();
  let lag = Infinity;   // our clock minus that of the sound, ms
  let began = null, ended = false;
  let rate = 48_000, from = 48_000, written = 0; // samples
  let encoder = null, about = null;
  let last = [0, 0];    // the last sample of each side, to continue from

  function open(sampleRate) {
    from = sampleRate;
    rate = sampleRate === 44_100 ? 44_100 : 48_000; // AAC here only knows these
    encoder = new AudioEncoder({
      output(chunk, meta) {
        about = meta?.decoderConfig ?? about;
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        add(data);
      },
      error: failed,
    });
    encoder.configure({ codec: 'mp4a.40.2', sampleRate: rate, numberOfChannels: 2, bitrate: SOUND_BITS, aac: { format: 'aac' } });
  }

  function put(data, frames) {
    const sound = new AudioData({
      format: 'f32-planar', sampleRate: rate, numberOfFrames: frames, numberOfChannels: 2, timestamp: Math.round((written * 1e6) / rate), data,
    });
    encoder.encode(sound);
    sound.close();
    written += frames;
  }

  function silence(until) {
    while (written < until) {
      const frames = Math.min(rate, until - written);
      put(new Float32Array(frames * 2), frames);
    }
    last = [0, 0];
  }

  /** Both sides after each other, at our rate. */
  function sides(sound) {
    const n = sound.numberOfFrames, out = Math.max(1, Math.round((n * rate) / from)), data = new Float32Array(out * 2);
    for (let side = 0; side < 2; side++) {
      const given = new Float32Array(n);
      sound.copyTo(given, { planeIndex: Math.min(side, sound.numberOfChannels - 1), format: 'f32-planar' });
      if (from === rate) data.set(given, side * out);
      else {
        for (let i = 0; i < out; i++) {
          const at = ((i + 1) * n) / out - 1, k = Math.floor(at), a = k < 0 ? last[side] : given[k];
          data[side * out + i] = a + ((given[Math.min(n - 1, k + 1)]) - a) * (at - k);
        }
      }
      last[side] = given[n - 1];
    }
    return [data, out];
  }

  (async () => {
    for (;;) {
      const { value: sound, done } = await reader.read();
      if (done || ended) { sound?.close(); return; }
      const time = sound.timestamp / 1000;
      if (began === null || lag === Infinity) lag = Math.min(lag, performance.now() - time - (sound.numberOfFrames * 1000) / sound.sampleRate);
      if (began !== null) {
        if (!encoder) open(sound.sampleRate);
        const at = Math.round(((time + lag - began) * rate) / 1000), slack = LOOSE * rate;
        if (at > written + slack) silence(at);
        if (at >= written - slack && at >= 0) put(...sides(sound));
      }
      sound.close();
    }
  })().catch(failed);

  return {
    /** Sound from now on is part of the recording. */
    begin(now) { began = now; },
    /** Gives what the file has to say about it. */
    async finish(time) {
      ended = true;
      reader.cancel().catch(() => {});
      if (!encoder) open(48_000);
      silence(Math.ceil((time * rate) / 1000 / AAC_FRAME) * AAC_FRAME);
      await encoder.flush();
      encoder.close();
      return about;
    },
  };
}

// ---------------------------------------------------------------- recording

async function record({ readable, sound: heard, box, fps, limit }) {
  const source = readable ? await fromStream(readable, box) : fromMain();
  let picture = await source.next();
  if (!picture) throw new Error(NOTHING);
  const config = await pictureConfig(picture.width, picture.height, fps);
  const { width, height } = config;
  // Through a canvas, the colours in the file are the kind that every player expects.
  const canvas = new OffscreenCanvas(width, height), ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingQuality = 'high';

  const file = new Mp4Writer(width, height);
  let problem = null, about = null, frames = 0;
  const failed = (err) => { problem ??= err; };
  const encoder = new VideoEncoder({
    output(chunk, meta) {
      about = meta?.decoderConfig ?? about;
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      file.addPicture(data, chunk.timestamp, chunk.type === 'key');
    },
    error: failed,
  });
  encoder.configure(config);
  const sound = heard && createSound(heard, { add: (data) => file.addSound(data), failed });
  const save = (more = {}) => {
    const data = file.take().buffer;
    self.postMessage({ write: { data, ...more } }, [data]);
  };

  const began = performance.now(), elapsed = () => performance.now() - began;
  sound?.begin(began);
  let tick = 0, key = -Infinity, saved = 0;
  for (;;) {
    if (picture) {
      ctx.drawImage(picture.image, picture.x, picture.y, picture.width, picture.height, 0, 0, width, height);
      picture.image.close();
    }
    // Also if nothing has changed: a steady pace is easier on video editors, and costs next to nothing.
    if (encoder.encodeQueueSize < WAITING) {
      const frame = new VideoFrame(canvas, { timestamp: Math.round((tick * 1e6) / fps) });
      const keyFrame = tick - key >= KEY_EVERY * fps;
      if (keyFrame) key = tick;
      encoder.encode(frame, { keyFrame });
      frame.close();
      frames++;
    }
    self.postMessage({ progress: { time: elapsed(), size: file.size } });
    if (elapsed() - saved >= 1000) { save(); saved = elapsed(); }
    if (problem || stopping || source.ended || elapsed() >= limit) break;
    tick = Math.max(tick + 1, Math.floor((elapsed() * fps) / 1000));
    await sleep(Math.max(0, (tick * 1000) / fps - elapsed()));
    picture = await source.next();
  }
  const time = Math.max(elapsed(), ((tick + 1) * 1000) / fps);
  source.close();
  // If something went wrong on the way, keep what there is.
  const [soundAbout] = await Promise.all([sound?.finish(time).catch(failed), encoder.flush().catch(failed)]);
  if (encoder.state !== 'closed') encoder.close();
  if (!about) throw problem ?? new Error(NOTHING);
  const start = file.finish(time, about, soundAbout);
  save({ start });
  self.postMessage({ done: { width, height, time, frames, bytes: file.size, problem: problem?.message } });
}

self.onmessage = ({ data }) => {
  if (data === 'stop') stopping = true;
  else if ('picture' in data) arrived(data.picture);
  else record(data).catch((err) => self.postMessage({ error: err.message }));
};
