self.onmessage = async ({ data: { id, bitmap } }) => {
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    bitmap.close();
    const png = await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer();
    self.postMessage({ id, png }, [png]);
  } catch (err) {
    self.postMessage({ id, error: err.message });
  }
};
