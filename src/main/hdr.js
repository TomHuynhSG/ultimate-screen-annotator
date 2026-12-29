// Pictures of HDR monitors, on Windows. As soon as a web page has anything HDR on it, the
// browser draws its whole window in HDR. Every ordinary way of capturing then returns that
// window several times too bright, with all light colours turned white, and nothing can bring
// those back. So take the picture in 16 bits per colour, and convert it ourselves.
import { nativeImage, screen } from 'electron';
import { createRequire } from 'node:module';
import { Worker } from 'node:worker_threads';

const ACTIVE_PATHS = 2, PATH_SIZE = 72, MODE_SIZE = 64;
const [SOURCE_NAME, COLOR_INFO, WHITE_LEVEL] = [1, 9, 11];
const [HDR_ON, ONLY_WIDE_COLOR] = [0x2, 0x4];
const MONITOR_NEAREST = 2;
const PATIENCE = 6000; // ms; the thread itself gives up well before

/** An object, so that tests can turn it off and check the ordinary way on an HDR monitor. */
export const hdrCapture = { on: process.platform === 'win32' };

let calls = null;

function windows() {
  if (calls) return calls;
  const koffi = createRequire(import.meta.url)('koffi');
  const user32 = koffi.load('user32.dll');
  calls = {
    monitorAt: user32.func('__stdcall', 'MonitorFromPoint', 'intptr', ['int64', 'uint']), // a point: two ints in one
    monitorOf: user32.func('__stdcall', 'MonitorFromWindow', 'intptr', ['intptr', 'uint']),
    monitorInfo: user32.func('__stdcall', 'GetMonitorInfoW', 'bool', ['intptr', 'void *']),
    sizes: user32.func('__stdcall', 'GetDisplayConfigBufferSizes', 'long', ['uint', 'void *', 'void *']),
    paths: user32.func('__stdcall', 'QueryDisplayConfig', 'long', ['uint', 'void *', 'void *', 'void *', 'void *', 'intptr']),
    about: user32.func('__stdcall', 'DisplayConfigGetDeviceInfo', 'long', ['void *']),
  };
  return calls;
}

const text = (buffer, from, length) => buffer.toString('utf16le', from, from + length).split('\0')[0];

/** How many times brighter than 80 nits ordinary white is on an HDR monitor; null if HDR is off. */
function whiteOf(monitor) {
  const w = windows();
  const info = Buffer.alloc(104);
  info.writeUInt32LE(info.length, 0);
  if (!w.monitorInfo(monitor, info)) return null;
  const name = text(info, 40, 64);

  const pathCount = Buffer.alloc(4), modeCount = Buffer.alloc(4);
  if (w.sizes(ACTIVE_PATHS, pathCount, modeCount) !== 0) return null;
  const paths = Buffer.alloc(pathCount.readUInt32LE() * PATH_SIZE), modes = Buffer.alloc(modeCount.readUInt32LE() * MODE_SIZE);
  if (w.paths(ACTIVE_PATHS, pathCount, paths, modeCount, modes, 0) !== 0) return null;

  /** Ask about one end of a path: where its adapter and number are, and how long the answer is. */
  const ask = (type, size, path, adapter, id) => {
    const packet = Buffer.alloc(size);
    packet.writeUInt32LE(type, 0);
    packet.writeUInt32LE(size, 4);
    path.copy(packet, 8, adapter, adapter + 8);
    path.copy(packet, 16, id, id + 4);
    return w.about(packet) === 0 ? packet : null;
  };
  for (let i = 0; i < pathCount.readUInt32LE(); i++) {
    const path = paths.subarray(i * PATH_SIZE, (i + 1) * PATH_SIZE);
    const source = ask(SOURCE_NAME, 84, path, 0, 8);
    if (!source || text(source, 20, 64) !== name) continue;
    const flags = ask(COLOR_INFO, 32, path, 20, 28)?.readUInt32LE(20) ?? 0;
    if (!(flags & HDR_ON) || (flags & ONLY_WIDE_COLOR)) return null;
    const level = ask(WHITE_LEVEL, 24, path, 20, 28)?.readUInt32LE(20);
    return level ? level / 1000 : null;
  }
  return null;
}

/** What to capture if it is on an HDR monitor, or null: then the ordinary way is right, and simpler. */
function target(find) {
  if (!hdrCapture.on) return null;
  try {
    const { monitor, ...rest } = find(windows());
    const white = monitor && whiteOf(monitor);
    return white ? { monitor, white, ...rest } : null;
  } catch (err) {
    console.error('Could not tell whether the monitor is in HDR:', err);
    return null;
  }
}
const displayTarget = (display) => target(({ monitorAt }) => {
  const { x, y, width, height } = screen.dipToScreenRect(null, display.bounds);
  const point = Buffer.alloc(8);
  point.writeInt32LE(Math.round(x + width / 2), 0);
  point.writeInt32LE(Math.round(y + height / 2), 4);
  return { monitor: monitorAt(point.readBigInt64LE(), MONITOR_NEAREST) };
});
const windowTarget = (window) => target(({ monitorOf }) => ({ monitor: monitorOf(window, MONITOR_NEAREST), window }));

// -------------------------------------------------------------- the thread

let thread = null; // { worker, waiting: call number -> { resolve, reject, timer } }
let count = 0;
let followers = 0; // who keeps taking pictures
let idle = 0;      // timer
const IDLE = 10_000;

/** With nobody using it the thread ends, as it holds on to hundreds of megabytes. The next picture starts a new one. */
function rest() {
  clearTimeout(idle);
  idle = setTimeout(() => {
    if (!thread || followers || thread.waiting.size) return;
    thread.worker.postMessage({ job: 'finish' }); // it has things to give back first
    thread = null;
  }, IDLE);
}

function start() {
  const worker = new Worker(new URL('./hdr-worker.js', import.meta.url));
  const mine = { worker, waiting: new Map() };
  const settle = (number, use) => {
    const call = mine.waiting.get(number);
    if (!call) return;
    mine.waiting.delete(number);
    clearTimeout(call.timer);
    use(call);
    rest();
  };
  const stopped = (err) => {
    if (thread === mine) thread = null; // the next picture starts a new one
    for (const number of [...mine.waiting.keys()]) settle(number, ({ reject }) => reject(err));
  };
  worker.on('message', ({ call, result, error }) => settle(call, ({ resolve, reject }) => (error ? reject(new Error(error)) : resolve(result))));
  worker.on('error', stopped);
  worker.on('exit', () => stopped(new Error('Capturing stopped unexpectedly.')));
  worker.unref();
  return mine;
}

function run(job, about) {
  thread ??= start();
  const { worker, waiting } = thread, call = ++count;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => worker.terminate(), PATIENCE); // which rejects this
    waiting.set(call, { resolve, reject, timer });
    worker.postMessage({ job, call, ...about });
  });
}

async function picture(from) {
  if (!from) return null;
  try {
    const { data, width, height } = await run('once', { target: { ...from, cursor: false }, options: { bgra: true } });
    return nativeImage.createFromBitmap(Buffer.from(data.buffer), { width, height });
  } catch (err) {
    console.error('HDR capture failed; using the ordinary one:', err);
    return null;
  }
}

/** A picture of a display or a window at its real size; null if the ordinary way should be used. */
export const captureHdrDisplay = (display) => picture(displayTarget(display));
export const captureHdrWindow = (window) => picture(windowTarget(window));

/** Keep taking pictures: see below. */
async function follow(from, options) {
  if (!from) return null;
  const id = ++count;
  let counted = false;
  const close = () => {
    if (counted) followers--;
    counted = false;
    run('close', { id }).catch(() => {});
  };
  try {
    await run('open', { id, target: { ...from, cursor: true } });
    followers++;
    counted = true;
    let first = true;
    return {
      next() {
        const wait = first;
        first = false;
        return run('next', { id, options: { ...options, wait } });
      },
      close,
    };
  } catch (err) {
    console.error('Live HDR capture failed; using the ordinary one:', err);
    close();
    return null;
  }
}

/**
 * Keep taking pictures of a part of a display (`box`, in fractions) or of a window, mouse
 * pointer included: { next(), close() }, or null if the ordinary way should be used. next()
 * gives { data (RGBA), width, height }, or null if nothing has changed; the first is never null.
 */
export const recordHdr = (display, box) => follow(displayTarget(display), { box });
export const followHdrWindow = (window) => follow(windowTarget(window));

/** Changes when a window needs another way of capturing: on another monitor, or when HDR is turned on or off. */
export function hdrStateOf(window) {
  const from = windowTarget(window);
  return from ? `${from.monitor} ${from.white}` : 'ordinary';
}

/** For the tests: the capturing thread is there. */
export const hdrThreadRuns = () => Boolean(thread);
