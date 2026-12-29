// Turning pictures of an HDR screen into ordinary ones. No DOM in here, so it can be unit-tested.
// Windows hands them out as "scRGB": half-precision floats, linear light, where 1 is 80 nits.
// Ordinary white is brighter than that: as bright as the user has set it in Windows.

/** The number that 16 bits of half-precision float stand for. */
export function fromHalf(bits) {
  const sign = bits & 0x8000 ? -1 : 1, exponent = (bits >> 10) & 0x1f, fraction = bits & 0x3ff;
  if (exponent === 0x1f) return fraction ? NaN : sign * Infinity;
  return sign * (exponent ? 2 ** (exponent - 15) * (1 + fraction / 1024) : 2 ** -14 * (fraction / 1024));
}

/**
 * For every half-precision number, the ordinary 0-255 value. `white` is how many times
 * brighter than 1 ordinary white is. Whatever is brighter than white becomes white, so
 * that all ordinary colours come out exactly as they were.
 */
export function toneTable(white) {
  const table = new Uint8Array(1 << 16);
  for (let bits = 0; bits < table.length; bits++) {
    const v = fromHalf(bits) / white;
    if (!(v > 0)) continue; // also colours outside the ordinary range, and "not a number"
    table[bits] = v >= 1 ? 255 : Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  }
  return table;
}

/** Convert `pixels` (RGBA, 16 bits each; `stride` numbers per row) to opaque 8-bit RGBA, or BGRA. */
export function toOrdinary(pixels, stride, width, height, table, bgra = false) {
  const out = new Uint32Array(width * height);
  const [r, b] = bgra ? [16, 0] : [0, 16];
  for (let y = 0, o = 0; y < height; y++) {
    for (let i = y * stride, end = i + width * 4; i < end; i += 4) {
      out[o++] = (0xff000000 | (table[pixels[i]] << r) | (table[pixels[i + 1]] << 8) | (table[pixels[i + 2]] << b)) >>> 0;
    }
  }
  return new Uint8Array(out.buffer);
}
