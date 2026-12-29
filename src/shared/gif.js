// Writes animated GIFs, a picture at a time. No DOM in here, so it can be unit-tested.
// Every picture has its own 255 colours, and only holds what changed since the one before.

const CELLS = 1 << 15;       // colours that share their first five bits per channel
const SLOTS = 1 << 16;       // for finding the most common colours
const MOST = 255;            // one of the 256 is kept for "unchanged"
const EXACT = 96;            // common colours that are kept exactly as they are
const cellOf = (c) => ((c & 0xf8) << 7) | ((c >> 6) & 0x3e0) | ((c >> 19) & 0x1f);
const slotOf = (c) => Math.imul(c, 0x9e3779b1) >>> 16;

/**
 * Chooses the colours of one picture. Screens mostly have a few flat colours, which must
 * not shift: the most common ones are kept, and the rest is divided into similar groups.
 */
class Palette {
  #key = new Uint32Array(SLOTS);
  #votes = new Uint32Array(SLOTS);
  #exact = new Int16Array(SLOTS);     // slot -> place in the palette, or -1
  #cell = new Uint8Array(CELLS);      // cell -> place in the palette
  #count = new Uint32Array(CELLS);
  #sum = [new Float64Array(CELLS), new Float64Array(CELLS), new Float64Array(CELLS)];

  /** From pixels (0xBBGGRR); returns the colours as such numbers. */
  choose(pixels, n) {
    return this.#few(pixels, n) ?? this.#many(pixels, n);
  }

  /** All colours, or null if there are too many. */
  #few(pixels, n) {
    const key = this.#key, exact = this.#exact.fill(-1), colors = [];
    let last = -1;
    for (let i = 0; i < n; i++) {
      const c = pixels[i];
      if (c === last) continue;
      last = c;
      const slot = slotOf(c);
      if (exact[slot] < 0) {
        if (colors.length === MOST) return null;
        key[slot] = c;
        exact[slot] = colors.push(c) - 1;
      } else if (key[slot] !== c) return null; // two in one slot: rare, and the other way copes
    }
    return colors;
  }

  #many(pixels, n) {
    const key = this.#key, votes = this.#votes.fill(0), exact = this.#exact.fill(-1);
    for (let i = 0; i < n; i++) { // a common colour outvotes the others in its slot
      const c = pixels[i], slot = slotOf(c);
      if (key[slot] === c) votes[slot]++;
      else if (votes[slot] === 0) { key[slot] = c; votes[slot] = 1; } else votes[slot]--;
    }
    const common = [];
    for (let slot = 0; slot < SLOTS; slot++) if (votes[slot] > n / 1000) common.push(slot);
    common.sort((a, b) => votes[b] - votes[a]);
    const colors = common.slice(0, EXACT).map((slot, i) => { exact[slot] = i; return key[slot]; });

    const count = this.#count.fill(0), [r, g, b] = this.#sum.map((s) => s.fill(0));
    for (let i = 0; i < n; i++) {
      const c = pixels[i], slot = slotOf(c);
      if (exact[slot] >= 0 && key[slot] === c) continue;
      const cell = cellOf(c);
      count[cell]++;
      r[cell] += c & 255;
      g[cell] += (c >> 8) & 255;
      b[cell] += (c >> 16) & 255;
    }
    const cells = [];
    for (let cell = 0; cell < CELLS; cell++) {
      if (!count[cell]) continue;
      for (const s of [r, g, b]) s[cell] /= count[cell]; // from here on the average
      cells.push(cell);
    }
    if (cells.length) {
      for (const box of this.#divide(cells, MOST - colors.length)) {
        for (const cell of box.cells) this.#cell[cell] = colors.length;
        const [red, green, blue] = box.mean.map(Math.round);
        colors.push(red | (green << 8) | (blue << 16));
      }
    }
    return colors;
  }

  /** Split where colours differ most, until there are enough groups. */
  #divide(cells, most) {
    const boxes = [this.#box(cells)];
    while (boxes.length < most) {
      let worst = 0;
      for (let i = 1; i < boxes.length; i++) if (boxes[i].spread > boxes[worst].spread) worst = i;
      const { spread, axis, mean, cells: all } = boxes[worst];
      if (spread < 1e-6) break;
      const value = this.#sum[axis], low = [], high = [];
      for (const cell of all) (value[cell] <= mean[axis] ? low : high).push(cell);
      if (!low.length || !high.length) { boxes[worst].spread = 0; continue; }
      boxes[worst] = this.#box(low);
      boxes.push(this.#box(high));
    }
    return boxes;
  }

  #box(cells) {
    const count = this.#count, mean = [0, 0, 0];
    let total = 0, spread = -1, axis = 0;
    for (const cell of cells) total += count[cell];
    this.#sum.forEach((value, a) => {
      let sum = 0, squares = 0;
      for (const cell of cells) sum += value[cell] * count[cell];
      mean[a] = sum / total;
      for (const cell of cells) squares += (value[cell] - mean[a]) ** 2 * count[cell];
      if (squares > spread) { spread = squares; axis = a; }
    });
    return { cells, mean, spread, axis };
  }

  /** Place in the palette of a colour that was among the pixels. */
  indexOf(c) {
    const slot = slotOf(c), i = this.#exact[slot];
    return i >= 0 && this.#key[slot] === c ? i : this.#cell[cellOf(c)];
  }
}

/** The compression GIF uses. Returns how many bytes it wrote to `out`. */
class Lzw {
  #keys = new Int32Array(1 << 13);
  #codes = new Uint16Array(1 << 13);

  pack(input, n, bits, out) {
    const keys = this.#keys.fill(-1), codes = this.#codes;
    const clear = 1 << bits, end = clear + 1;
    let next = end + 1, width = bits + 1;
    let held = clear, have = width, at = 0; // begins with "clear"
    const put = (code) => {
      held |= code << have;
      have += width;
      while (have >= 8) { out[at++] = held & 255; held >>>= 8; have -= 8; }
    };
    let prefix = input[0];
    for (let i = 1; i < n; i++) {
      const c = input[i], key = (prefix << 8) | c;
      let h = Math.imul(key, 0x9e3779b1) >>> 19;
      while (keys[h] !== key && keys[h] !== -1) h = (h + 1) & 8191;
      if (keys[h] === key) { prefix = codes[h]; continue; }
      put(prefix);
      if (next === 4096) {
        put(clear);
        keys.fill(-1);
        next = end + 1;
        width = bits + 1;
      } else {
        if (next >= 1 << width) width++;
        keys[h] = key;
        codes[h] = next++;
      }
      prefix = c;
    }
    put(prefix);
    put(end);
    if (have > 0) out[at++] = held & 255;
    return at;
  }
}

const low = (n) => n & 255, high = (n) => (n >> 8) & 255;
const ascii = (text) => [...text].map((c) => c.charCodeAt(0));

export class GifWriter {
  #parts = [];
  #before = null;       // the previous picture
  #waiting = null;      // { control, at }: how long it shows is known when the next one comes
  #palette = new Palette();
  #lzw = new Lzw();

  constructor(width, height) {
    Object.assign(this, { width, height, size: 0, frames: 0 });
    this.pixels = new Uint32Array(width * height);
    this.indexes = new Uint8Array(width * height);
    this.packed = new Uint8Array(Math.ceil(width * height * 1.51) + 64);
    this.#write([...ascii('GIF89a'), low(width), high(width), low(height), high(height), 0x70, 0, 0]);
    this.#write([0x21, 0xff, 11, ...ascii('NETSCAPE2.0'), 3, 1, 0, 0, 0]); // repeat for ever
  }

  #write(bytes) {
    const part = Uint8Array.from(bytes);
    this.#parts.push(part);
    this.size += part.length;
    return part;
  }

  /** The part that differs from the previous picture, or null. */
  #changed(now) {
    const { width, height } = this, before = this.#before;
    if (!before) return { x: 0, y: 0, width, height };
    let first = 0, last = width * height - 1;
    while (first <= last && now[first] === before[first]) first++;
    if (first > last) return null;
    while (now[last] === before[last]) last--;
    const top = Math.floor(first / width), bottom = Math.floor(last / width);
    let left = width - 1, right = 0;
    for (let y = top; y <= bottom; y++) {
      const row = y * width;
      for (let x = 0; x < left; x++) if (now[row + x] !== before[row + x]) left = x;
      for (let x = width - 1; x > right; x--) if (now[row + x] !== before[row + x]) right = x;
    }
    return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
  }

  /** Add a picture (RGBA bytes) shown from `at` milliseconds. False if nothing changed. */
  add(rgba, at) {
    const { width, pixels, indexes, packed } = this;
    const now = new Uint32Array(rgba.buffer, rgba.byteOffset, width * this.height);
    const before = this.#before, box = this.#changed(now);
    if (!box) return false;
    this.#show(at);

    let n = 0;
    for (let y = box.y; y < box.y + box.height; y++) {
      for (let i = y * width + box.x, end = i + box.width; i < end; i++) {
        if (!before || now[i] !== before[i]) pixels[n++] = now[i] & 0xffffff;
      }
    }
    const colors = this.#palette.choose(pixels, n), unchanged = before ? colors.length : -1;
    const bits = Math.max(1, Math.ceil(Math.log2(colors.length + (before ? 1 : 0))));
    let to = 0, from = 0, color = -1, index = 0;
    for (let y = box.y; y < box.y + box.height; y++) {
      for (let i = y * width + box.x, end = i + box.width; i < end; i++) {
        if (before && now[i] === before[i]) { indexes[to++] = unchanged; continue; }
        const c = pixels[from++];
        if (c !== color) { color = c; index = this.#palette.indexOf(c); }
        indexes[to++] = index;
      }
    }

    const control = this.#write([0x21, 0xf9, 4, before ? 5 : 4, 0, 0, before ? unchanged : 0, 0]);
    this.#waiting = { control, at };
    const table = new Uint8Array(3 << bits);
    colors.forEach((c, i) => { table[i * 3] = c; table[i * 3 + 1] = c >> 8; table[i * 3 + 2] = c >> 16; });
    this.#write([0x2c, low(box.x), high(box.x), low(box.y), high(box.y), low(box.width), high(box.width), low(box.height), high(box.height), 0x80 | (bits - 1)]);
    this.#write(table);

    const depth = Math.max(2, bits);
    const length = this.#lzw.pack(indexes, to, depth, packed);
    const data = new Uint8Array(length + Math.ceil(length / 255) + 2);
    data[0] = depth;
    for (let i = 0, d = 1; i < length; i += 255) {
      const block = Math.min(255, length - i);
      data[d] = block;
      data.set(packed.subarray(i, i + block), d + 1);
      d += block + 1;
    }
    this.#parts.push(data);
    this.size += data.length;
    this.#before ??= new Uint32Array(now.length);
    this.#before.set(now);
    this.frames++;
    return true;
  }

  /** The waiting picture is shown until `at`. Rounded so that errors do not add up. */
  #show(at) {
    if (!this.#waiting) return;
    const { control, at: since } = this.#waiting;
    const time = Math.min(65535, Math.max(2, Math.round(at / 10) - Math.round(since / 10)));
    control[4] = low(time);
    control[5] = high(time);
  }

  /** The whole file; the last picture is shown until `at`. */
  finish(at) {
    this.#show(at);
    this.#write([0x3b]);
    const file = new Uint8Array(this.size);
    let to = 0;
    for (const part of this.#parts) { file.set(part, to); to += part.length; }
    return file;
  }
}
