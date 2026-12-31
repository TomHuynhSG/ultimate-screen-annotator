// Puts the microphone and what the computer plays together into one sound for the recording.

/** `voice` and `heard` are tracks; `heard` may be missing. Gives { track, level() }, with a level from 0 to 1. */
export async function mix(voice, heard) {
  // Nothing is played, so this also works on a computer without speakers.
  const audio = new AudioContext({ sampleRate: 48_000, sinkId: { type: 'none' } });
  const out = audio.createMediaStreamDestination();
  // Both can be loud at the same time: hold back the peaks instead of letting them crackle.
  const limiter = new DynamicsCompressorNode(audio, { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.1 });
  limiter.connect(out);
  const from = (track) => audio.createMediaStreamSource(new MediaStream([track]));
  const speaking = from(voice), meter = new AnalyserNode(audio, { fftSize: 2048 });
  speaking.connect(limiter);
  speaking.connect(meter);
  if (heard) from(heard).connect(limiter);
  await audio.resume();
  const wave = new Float32Array(meter.fftSize);
  return {
    track: out.stream.getAudioTracks()[0],
    level() {
      meter.getFloatTimeDomainData(wave);
      const loud = Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
      return Math.max(0, Math.min(1, 1 + (20 * Math.log10(loud + 1e-6)) / 55)); // from -55 dB up, as we hear it
    },
  };
}
