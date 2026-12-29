// Takes pictures with Windows.Graphics.Capture in 16 bits per colour. Runs in its own
// thread, because fetching a large picture from the graphics card takes a while.
import { createRequire } from 'node:module';
import { parentPort } from 'node:worker_threads';
import { toOrdinary, toneTable } from '../shared/hdr.js';

const koffi = createRequire(import.meta.url)('koffi');
const d3d11 = koffi.load('d3d11.dll'), combase = koffi.load('combase.dll'), kernel32 = koffi.load('kernel32.dll');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const FLOAT16 = 10;          // the same number in DXGI and in Windows.Graphics
const [HARDWARE, WARP] = [1, 5];
const BGRA_SUPPORT = 0x20, SDK_VERSION = 7, STAGING = 3, CPU_READ = 0x20000, MAP_READ = 1;
const FIRST_PICTURE = 2000;  // ms to wait for one

const createDevice = d3d11.func('__stdcall', 'D3D11CreateDevice', 'long',
  ['intptr', 'uint', 'intptr', 'uint', 'intptr', 'uint', 'uint', koffi.out('intptr *'), 'intptr', koffi.out('intptr *')]);
const wrapDevice = d3d11.func('__stdcall', 'CreateDirect3D11DeviceFromDXGIDevice', 'long', ['intptr', koffi.out('intptr *')]);
const roInitialize = combase.func('__stdcall', 'RoInitialize', 'long', ['int']);
const getFactory = combase.func('__stdcall', 'RoGetActivationFactory', 'long', ['intptr', 'void *', koffi.out('intptr *')]);
const createString = combase.func('__stdcall', 'WindowsCreateString', 'long', ['str16', 'uint', koffi.out('intptr *')]);
const deleteString = combase.func('__stdcall', 'WindowsDeleteString', 'long', ['intptr']);
const copyMemory = kernel32.func('__stdcall', 'RtlMoveMemory', 'void', ['void *', 'intptr', 'size_t']);

// ------------------------------------------------------------------- COM

/** An interface's id, as it is in memory. */
function iid(text) {
  const [a, b, c, d, e] = text.split('-'), id = Buffer.alloc(16);
  id.writeUInt32LE(parseInt(a, 16), 0);
  id.writeUInt16LE(parseInt(b, 16), 4);
  id.writeUInt16LE(parseInt(c, 16), 6);
  id.write(d + e, 8, 'hex');
  return id;
}
const IID = {
  dxgiDevice: iid('54ec77fa-1377-44e6-8c32-88fd5f44c84c'),
  texture: iid('6f15aaf2-d208-4e89-9ab4-489535d34f9c'),
  dxgiAccess: iid('a9b3d012-3df2-4ee3-b8d1-8695f457d3c1'),
  itemInterop: iid('3628e81b-3cac-4c60-b7f4-23ce0e0c3356'),
  item: iid('79c3f95b-31f7-4ec2-a464-632ef5d30760'),
  poolStatics: iid('589b103f-6bbc-5df5-a991-02e28b3b66d5'),
  cursorOption: iid('2c39ae40-7d2e-5044-804e-8b6799d4cf9e'),
  borderOption: iid('f2cdd966-22ae-5ea1-9596-3a289344c3be'),
  closable: iid('30d5a829-7fa4-4026-83bb-d75bae4ea99e'),
};

const OUT = koffi.out('intptr *');
/** A method: its place in the interface, and the types of what it takes. */
const method = (place, types, result = 'long') =>
  ({ place, type: koffi.proto('__stdcall', result, ['intptr', ...types]), checked: result === 'long' });
const queryInterface = method(0, ['void *', OUT]);
const release = method(2, [], 'uint');
const close = method(6, []);
const device = { createTexture: method(5, ['void *', 'intptr', OUT]) };
const context = {
  map: method(14, ['intptr', 'uint', 'uint', 'uint', 'void *']),
  unmap: method(15, ['intptr', 'uint'], 'void'),
  copyRegion: method(46, ['intptr', 'uint', 'uint', 'uint', 'uint', 'intptr', 'uint', 'void *'], 'void'),
  clear: method(110, [], 'void'),
  flush: method(111, [], 'void'),
};
const itemInterop = { forWindow: method(3, ['intptr', 'void *', OUT]), forMonitor: method(4, ['intptr', 'void *', OUT]) };
const item = { size: method(7, ['void *']) };
const poolStatics = { create: method(6, ['intptr', 'int', 'int', 'int64', OUT]) }; // the size: two ints in one
const pool = { resize: method(6, ['intptr', 'int', 'int', 'int64']), next: method(7, [OUT]), session: method(10, ['intptr', OUT]) };
const session = { start: method(6, []), setOption: method(7, ['uint8']) };
const frame = { surface: method(6, [OUT]), size: method(8, ['void *']) };
const access = { get: method(3, ['void *', OUT]) };

function check(result, what) {
  if (result < 0) throw new Error(`${what} failed (0x${(result >>> 0).toString(16)})`);
}

function call(object, { place, type, checked }, ...args) {
  const table = koffi.decode(object, 'intptr');
  const result = koffi.call(koffi.decode(table, place * 8, 'intptr'), type, object, ...args);
  if (checked) check(result, `Capture step ${place}`);
  return result;
}

/** Call a method whose last argument receives an object. */
function get(object, what, ...args) {
  const out = [0];
  call(object, what, ...args, out);
  return out[0];
}
const drop = (object) => { if (object) call(object, release); };
/** Use an object and let go of it. */
function using(object, use) {
  try { return use(object); } finally { drop(object); }
}
/** Another interface of an object. Null if this version of Windows does not have it. */
function as(object, id) {
  try { return get(object, queryInterface, id); } catch { return null; }
}
function shut(object) {
  if (!object) return;
  const closable = as(object, IID.closable);
  if (closable) using(closable, (c) => { try { call(c, close); } catch { /* gone already */ } });
  drop(object);
}
function factory(name, id) {
  const text = [0], out = [0];
  check(createString(name, name.length, text), 'Naming a class');
  try { check(getFactory(text[0], id, out), name); } finally { deleteString(text[0]); }
  return out[0];
}

// --------------------------------------------------------------- capturing

let gpu = null; // { device, context, wrapped }

function graphics() {
  if (gpu) return gpu;
  const made = [0], ctx = [0], wrapped = [0];
  const make = (driver) => createDevice(0, driver, 0, BGRA_SUPPORT, 0, 0, SDK_VERSION, made, 0, ctx);
  if (make(HARDWARE) < 0) check(make(WARP), 'Starting Direct3D');
  using(get(made[0], queryInterface, IID.dxgiDevice), (dxgi) => check(wrapDevice(dxgi, wrapped), 'Sharing Direct3D'));
  gpu = { device: made[0], context: ctx[0], wrapped: wrapped[0] };
  return gpu;
}

/** Pictures of one monitor or window, for as long as it is open. */
class Capture {
  #item; #pool; #session; #staging = null; #table; #size; #window;

  constructor({ monitor, window, white, cursor }) {
    this.#table = toneTable(white);
    this.#window = Boolean(window);
    try {
      this.#item = using(factory('Windows.Graphics.Capture.GraphicsCaptureItem', IID.itemInterop), (f) => (window
        ? get(f, itemInterop.forWindow, window, IID.item) : get(f, itemInterop.forMonitor, monitor, IID.item)));
      const size = Buffer.alloc(8);
      call(this.#item, item.size, size);
      this.#size = { width: size.readInt32LE(0), height: size.readInt32LE(4) };
      this.#pool = using(factory('Windows.Graphics.Capture.Direct3D11CaptureFramePool', IID.poolStatics), (f) =>
        get(f, poolStatics.create, graphics().wrapped, FLOAT16, 2, size.readBigInt64LE(0)));
      this.#session = get(this.#pool, pool.session, this.#item);
      // Older versions of Windows cannot leave these out.
      for (const [id, on] of [[IID.cursorOption, cursor], [IID.borderOption, false]]) {
        const options = as(this.#session, id);
        if (options) using(options, (o) => { try { call(o, session.setOption, Number(on)); } catch { /* not allowed */ } });
      }
      call(this.#session, session.start);
    } catch (err) {
      this.close();
      throw err;
    }
  }

  /** The newest picture, or null if nothing has changed since the last one. */
  #newest() {
    let newest = 0;
    for (;;) {
      const next = get(this.#pool, pool.next);
      if (!next) return newest;
      shut(newest);
      newest = next;
    }
  }

  /**
   * The newest picture as { data, width, height }; `box` picks a part, in fractions.
   * Waits for the first one. Later null means that nothing has changed.
   */
  async take({ box = { x: 0, y: 0, width: 1, height: 1 }, bgra = false, wait = false } = {}) {
    let newest = this.#newest();
    for (const end = Date.now() + FIRST_PICTURE; !newest && wait && Date.now() < end; newest = this.#newest()) await sleep(4);
    if (!newest) {
      if (wait) throw new Error('The system did not return a picture of the screen.');
      return null;
    }
    if (this.#window && this.#outgrown(newest)) {
      shut(newest);
      const { width, height } = this.#size, both = Buffer.from(new Int32Array([width, height]).buffer).readBigInt64LE(0);
      call(this.#pool, pool.resize, graphics().wrapped, FLOAT16, 2, both);
      newest = 0; // it was cut off, or partly empty; the next one follows by itself
      for (const end = Date.now() + 200; !newest && Date.now() < end; newest = this.#newest()) await sleep(4);
      if (!newest) return null;
    }
    try { return this.#read(newest, box, bgra); } finally { shut(newest); }
  }

  /** Whether the window has changed size; keeps the new one. */
  #outgrown(from) {
    const size = Buffer.alloc(8);
    call(from, frame.size, size);
    const width = size.readInt32LE(0), height = size.readInt32LE(4);
    if (width < 1 || height < 1 || (width === this.#size.width && height === this.#size.height)) return false;
    this.#size = { width, height };
    return true;
  }

  #read(from, box, bgra) {
    const size = Buffer.alloc(8);
    call(from, frame.size, size);
    // A window may have changed size since: no more than there was room for.
    const all = {
      width: Math.min(size.readInt32LE(0), this.#size.width), height: Math.min(size.readInt32LE(4), this.#size.height),
    };
    const span = (at, length, total) => {
      const start = Math.min(total - 1, Math.max(0, Math.round(at * total)));
      return [start, Math.min(total - start, Math.max(1, Math.round((at + length) * total) - start))];
    };
    const [x, width] = span(box.x, box.width, all.width), [y, height] = span(box.y, box.height, all.height);
    const target = this.#room(width, height), ctx = graphics().context;
    using(get(from, frame.surface), (surface) => using(get(surface, queryInterface, IID.dxgiAccess), (a) =>
      using(get(a, access.get, IID.texture), (texture) => {
        const region = Buffer.from(new Uint32Array([x, y, 0, x + width, y + height, 1]).buffer);
        call(ctx, context.copyRegion, target, 0, 0, 0, 0, texture, 0, region);
      })));
    const mapped = Buffer.alloc(16);
    call(ctx, context.map, target, 0, MAP_READ, 0, mapped);
    let pixels;
    const pitch = mapped.readUInt32LE(8);
    try {
      pixels = new Uint16Array((pitch * (height - 1)) / 2 + width * 4);
      copyMemory(pixels, mapped.readBigInt64LE(0), pixels.byteLength);
    } finally {
      call(ctx, context.unmap, target, 0);
    }
    return { data: toOrdinary(pixels, pitch / 2, width, height, this.#table, bgra), width, height };
  }

  /** A texture that we can read, of this size. */
  #room(width, height) {
    if (this.#staging?.width === width && this.#staging.height === height) return this.#staging.texture;
    drop(this.#staging?.texture);
    this.#staging = null;
    const about = Buffer.from(new Uint32Array([width, height, 1, 1, FLOAT16, 1, 0, STAGING, 0, CPU_READ, 0]).buffer);
    this.#staging = { width, height, texture: get(graphics().device, device.createTexture, about, 0) };
    return this.#staging.texture;
  }

  close() {
    shut(this.#session);
    shut(this.#pool);
    drop(this.#item);
    drop(this.#staging?.texture);
    this.#session = this.#pool = this.#item = this.#staging = null;
  }
}

// ---------------------------------------------------------------- messages

const open = new Map(); // id -> Capture, for recordings

const jobs = {
  async once({ target, options }) {
    const capture = new Capture(target);
    try { return await capture.take({ ...options, wait: true }); } finally { capture.close(); }
  },
  open({ id, target }) { open.set(id, new Capture(target)); },
  next: ({ id, options }) => open.get(id)?.take(options) ?? null,
  close({ id }) {
    open.get(id)?.close();
    open.delete(id);
  },
  /** Give everything back; without anything to listen to, the thread then ends. */
  finish() {
    for (const capture of open.values()) capture.close();
    open.clear();
    if (gpu) {
      call(gpu.context, context.clear);
      call(gpu.context, context.flush); // Direct3D puts off letting go of things until then
      for (const object of [gpu.wrapped, gpu.context, gpu.device]) drop(object);
      gpu = null;
    }
    parentPort.close();
  },
};

const MULTITHREADED = 1;
roInitialize(MULTITHREADED);

parentPort.on('message', async ({ job, call: number, ...about }) => {
  try {
    const result = await jobs[job](about);
    if (job === 'finish') return;
    parentPort.postMessage({ call: number, result }, result?.data ? [result.data.buffer] : []);
  } catch (err) {
    parentPort.postMessage({ call: number, error: err.message });
  }
});
