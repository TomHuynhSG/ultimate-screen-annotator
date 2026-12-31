import { toPng } from '../shared/png.js';

/**
 * Grab one frame of the window at its real size. (Electron's own window
 * thumbnails are always resampled, which blurs text.)
 */
export async function capture(id) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: id, maxWidth: 16384, maxHeight: 16384 },
    },
  });
  try {
    const reader = new MediaStreamTrackProcessor({ track: stream.getVideoTracks()[0] }).readable.getReader();
    const late = new Promise((_, reject) => setTimeout(() => reject(new Error('timed out')), 4000));
    const { value: frame } = await Promise.race([reader.read(), late]);
    if (!frame) throw new Error('no picture');
    const canvas = new OffscreenCanvas(frame.displayWidth, frame.displayHeight);
    canvas.getContext('2d').drawImage(frame, 0, 0);
    frame.close();
    return await toPng(canvas);
  } finally {
    for (const track of stream.getTracks()) track.stop();
  }
}
