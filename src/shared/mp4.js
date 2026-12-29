// Writes an MP4 file of H.264 pictures and AAC sound. What is in it arrives piece by piece and
// can go to disk straight away, so a long recording needs no more memory than a short one.
// No DOM in here, so it can be unit-tested.
//
// The file is: what kind it is, all pictures and sound in the order they came, and at the end
// where each of them is. How long the middle part is, is only known by then: see finish().

const CLOCK = 90_000;  // time of pictures, per second: every usual frame rate fits exactly
const MOVIE = 1000;    // time of the whole
export const AAC_FRAME = 1024; // sound samples in one piece
const HEADER = 16;     // room for a length that needs 64 bits

const text = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const u8 = (...v) => Uint8Array.from(v);
const u16 = (...v) => Uint8Array.from(v.flatMap((n) => [n >>> 8, n]));
const u32 = (...v) => Uint8Array.from(v.flatMap((n) => [n >>> 24, n >>> 16, n >>> 8, n]));
const u64 = (n) => u32(Math.floor(n / 2 ** 32), n % 2 ** 32);

function join(parts) {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}

const box = (name, ...parts) => {
  const body = join(parts);
  return join([u32(body.length + 8), text(name), body]);
};
/** A box that starts with a version and flags. */
const full = (name, version, flags, ...parts) => box(name, u32(version * 2 ** 24 + flags), ...parts);
/** A list of numbers that starts with how many entries there are. */
const table = (name, list, width = 1) => {
  const bytes = new Uint8Array(list.length * 4), view = new DataView(bytes.buffer);
  list.forEach((n, i) => view.setUint32(i * 4, n));
  return full(name, 0, 0, u32(list.length / width), bytes);
};
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

/** [length, length, …] as [how many, length, how many, length, …]. */
function runs(lengths) {
  const out = [];
  for (const n of lengths) if (out.at(-1) === n) out[out.length - 2]++; else out.push(1, n);
  return out;
}

const COLOURS = {
  primaries: { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 },
  transfer: { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 },
  matrix: { bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 },
};

/** Where the samples of a track are. Those that follow each other in the file are one chunk. */
class Track {
  sizes = [];
  chunks = []; // { at, count }

  add(size, at) {
    const chunk = this.chunks.at(-1);
    if (chunk && chunk.end === at) { chunk.count++; chunk.end += size; } else this.chunks.push({ at, count: 1, end: at + size });
    this.sizes.push(size);
  }

  /** The boxes that say so. */
  get places() {
    const perChunk = []; // [first chunk with this many samples, how many, description]
    this.chunks.forEach(({ count }, i) => { if (perChunk.at(-2) !== count) perChunk.push(i + 1, count, 1); });
    const far = this.chunks.at(-1).at >= 2 ** 32;
    return [
      table('stsc', perChunk, 3),
      full('stsz', 0, 0, u32(0), table('stsz', this.sizes).subarray(12)),
      far ? full('co64', 0, 0, u32(this.chunks.length), join(this.chunks.map((c) => u64(c.at))))
        : table('stco', this.chunks.map((c) => c.at)),
    ];
  }
}

export class Mp4Writer {
  #parts = [];  // not taken yet
  #start;       // of the middle part
  #video = new Track();
  #sound = new Track();
  #times = [];  // of the pictures
  #keys = [];   // numbers of the pictures that do not need an earlier one
  #size = 0;

  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.#push(box('ftyp', text('isom'), u32(0x200), text('isomiso2avc1mp41')));
    this.#start = this.#size;
    this.#push(new Uint8Array(HEADER)); // see finish()
  }

  /** Bytes so far. */
  get size() { return this.#size; }

  #push(bytes) {
    this.#parts.push(bytes);
    this.#size += bytes.length;
  }

  /** `time` in microseconds. */
  addPicture(data, time, isKey) {
    this.#times.push(Math.round((time * CLOCK) / 1e6));
    if (isKey) this.#keys.push(this.#times.length);
    this.#video.add(data.length, this.#size);
    this.#push(data);
  }

  addSound(data) {
    this.#sound.add(data.length, this.#size);
    this.#push(data);
  }

  /** What was added since the last time, to write at the end of the file. */
  take() {
    const bytes = join(this.#parts);
    this.#parts = [];
    return bytes;
  }

  /**
   * The end of the file is then ready to take(). Also gives { at, data } to write over the
   * start of the file. `time` is how long it is, in ms. `picture` describes the pictures as
   * the encoder does: { description, colorSpace }, and `sound` the sound, if any:
   * { description, sampleRate, numberOfChannels }.
   */
  finish(time, picture, sound) {
    const middle = this.#size - this.#start, far = middle >= 2 ** 32;
    const lengths = this.#times.map((t, i) => (this.#times[i + 1] ?? Math.max(t + 1, Math.round((time * CLOCK) / 1000))) - t);
    const clock = lengths.reduce((a, b) => a + b, 0), long = Math.round((clock * MOVIE) / CLOCK);
    const tracks = [this.#track(1, long, {
      name: 'vide', clock: CLOCK, time: clock, media: full('vmhd', 0, 1, new Uint8Array(8)), times: runs(lengths), track: this.#video,
      kind: this.#pictureKind(picture), more: [table('stss', this.#keys)],
    })];
    if (sound && this.#sound.sizes.length) {
      const samples = this.#sound.sizes.length * AAC_FRAME;
      tracks.push(this.#track(2, Math.round((samples * MOVIE) / sound.sampleRate), {
        name: 'soun', clock: sound.sampleRate, time: samples, media: full('smhd', 0, 0, u32(0)), times: [this.#sound.sizes.length, AAC_FRAME],
        track: this.#sound, kind: soundKind(sound), more: [],
      }));
    }
    this.#push(box('moov',
      full('mvhd', 0, 0, u32(0, 0, MOVIE, long, 0x10000), u16(0x100, 0), u32(0, 0), MATRIX, new Uint8Array(24), u32(tracks.length + 1)),
      ...tracks));
    return {
      at: this.#start,
      data: far ? join([u32(1), text('mdat'), u64(middle)]) : join([u32(8), text('free'), u32(middle - 8), text('mdat')]),
    };
  }

  #track(id, long, { name, clock, time, media, times, track, kind, more }) {
    const isPicture = name === 'vide';
    return box('trak',
      full('tkhd', 0, 3, u32(0, 0, id, 0, long, 0, 0), u16(0, isPicture ? 0 : 1, isPicture ? 0 : 0x100, 0), MATRIX,
        u32(isPicture ? this.width * 0x10000 : 0, isPicture ? this.height * 0x10000 : 0)),
      box('mdia',
        full('mdhd', 0, 0, u32(0, 0, clock, time), u16(0x55c4, 0)), // no language
        full('hdlr', 0, 0, u32(0), text(name), u32(0, 0, 0), u8(0)),
        box('minf', media, box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
          box('stbl', full('stsd', 0, 0, u32(1), kind), table('stts', times, 2), ...more, ...track.places))));
  }

  #pictureKind({ description, colorSpace }) {
    const { primaries, transfer, matrix, fullRange } = colorSpace ?? {};
    const colours = [COLOURS.primaries[primaries], COLOURS.transfer[transfer], COLOURS.matrix[matrix]];
    return box('avc1', u32(0), u16(0, 1), new Uint8Array(16), u16(this.width, this.height), u32(0x480000, 0x480000, 0), u16(1),
      new Uint8Array(32), u16(24, 0xffff), box('avcC', bytesOf(description)),
      ...(colours.every(Boolean) ? [box('colr', text('nclx'), u16(...colours), u8(fullRange ? 0x80 : 0))] : []));
  }
}

const bytesOf = (data) => (ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data));

function soundKind({ description, sampleRate, numberOfChannels }) {
  const about = bytesOf(description);
  const part = (tag, ...parts) => { const body = join(parts); return join([u8(tag, body.length), body]); };
  return box('mp4a', u32(0), u16(0, 1), u32(0, 0), u16(numberOfChannels, 16, 0, 0), u32(sampleRate * 0x10000),
    full('esds', 0, 0, part(3, u16(0), u8(0),
      part(4, u8(0x40, 0x15, 0, 0, 0), u32(0, 0), part(5, about)), // AAC
      part(6, u8(2)))));
}
