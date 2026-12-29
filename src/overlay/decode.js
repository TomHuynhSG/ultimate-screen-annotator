const MOST = 4096; // pixels along the longest side: more could hardly be seen, and takes a lot of memory

/** A picture file as something to draw. Fails if it is not a picture. */
export async function decodePicture(blob) {
  const full = await createImageBitmap(blob);
  const k = MOST / Math.max(full.width, full.height);
  if (k >= 1) return full;
  try {
    return await createImageBitmap(full, {
      resizeWidth: Math.max(1, Math.round(full.width * k)), resizeHeight: Math.max(1, Math.round(full.height * k)), resizeQuality: 'high',
    });
  } finally { full.close(); }
}
