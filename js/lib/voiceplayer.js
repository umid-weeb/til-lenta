// Plays a voice while it is still arriving: pieces of raw 16-bit sound are
// queued one after another without a gap. Also says how loud the voice is at
// this moment, which moves the speaker's mouth.

const SAMPLE_RATE = 24_000;
const FULL_SCALE = 32_768;
/** Held back before the first piece, so that a slow network does not break the first word. */
const LEAD_S = 0.12;
const FFT_SIZE = 256;

/** Base64 of little-endian 16-bit samples as numbers from -1 to 1. */
export function decodeSamples(base64) {
  const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return Float32Array.from({ length: bytes.length >> 1 }, (_, at) => view.getInt16(at * 2, true) / FULL_SCALE);
}

/** @param {AudioContext} context  already woken by a tap */
export function createVoicePlayer(context) {
  const analyser = context.createAnalyser();
  analyser.fftSize = FFT_SIZE;
  analyser.connect(context.destination);
  const wave = new Uint8Array(analyser.fftSize);
  const playing = new Set();
  let nextAt = 0;

  return {
    /** Queue one piece of sound. */
    push(base64) {
      const samples = decodeSamples(base64);
      if (samples.length === 0) return;
      const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
      buffer.getChannelData(0).set(samples);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(analyser);
      const at = Math.max(nextAt, context.currentTime + (playing.size === 0 ? LEAD_S : 0));
      source.start(at);
      nextAt = at + buffer.duration;
      playing.add(source);
      source.addEventListener("ended", () => playing.delete(source));
    },
    /** Resolves when everything queued so far has been heard. */
    finished() {
      const left = Math.max(0, nextAt - context.currentTime);
      return new Promise((resolve) => { setTimeout(resolve, left * 1000); });
    },
    level() {
      if (playing.size === 0) return 0;
      analyser.getByteTimeDomainData(wave);
      return Math.sqrt(wave.reduce((sum, sample) => sum + ((sample - 128) / 128) ** 2, 0) / wave.length);
    },
    stop() {
      for (const source of playing) source.stop();
      playing.clear();
      nextAt = 0;
    },
    close() {
      this.stop();
      analyser.disconnect();
    },
  };
}
