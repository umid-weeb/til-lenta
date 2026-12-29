// Plays a voice while it is still arriving: pieces of raw 16-bit sound are
// brought to the device's own rate and queued one after another, each on the
// very sample where the last one ends. Also says how loud the voice is at this
// moment, which moves the speaker's mouth.

import { createResampler } from "./resample.js";

const SAMPLE_RATE = 24_000;
const FULL_SCALE = 32_768;
/** Held back before the first piece, so that a slow network does not break the first word. */
const LEAD_S = 0.12;
/** The voice arrives almost at full volume; its peaks between two samples would be cut off. */
const HEADROOM = 0.8;
/** Cut short, a voice fades this quickly: stopped at once, it would click. */
const FADE_S = 0.006;
const FADED_S = 0.04;
const FFT_SIZE = 256;
/** How loud a teacher goes on who may be about to be interrupted, and how quickly they get there. */
const DUCKED = 0.22;
const DUCK_S = 0.03;

/** Base64 of little-endian 16-bit samples as numbers from -1 to 1. */
export function decodeSamples(base64) {
  const letters = atob(base64);
  const samples = new Float32Array(letters.length >> 1);
  for (let at = 0; at < samples.length; at += 1) {
    const unsigned = letters.charCodeAt(at * 2) | (letters.charCodeAt(at * 2 + 1) << 8);
    samples[at] = ((unsigned << 16) >> 16) / FULL_SCALE;
  }
  return samples;
}

/** One answer on its way out: its own volume, so that it can fade while the next one begins. */
function openLine(context, output) {
  const volume = context.createGain();
  volume.gain.value = HEADROOM;
  volume.connect(output);
  return { volume, resampler: createResampler(SAMPLE_RATE, context.sampleRate), playing: new Set(), nextFrame: 0 };
}

/** @param {AudioContext} context  already woken by a tap */
export function createVoicePlayer(context) {
  const analyser = context.createAnalyser();
  analyser.fftSize = FFT_SIZE;
  // Measured before it is turned down: what comes back from the loudspeaker is compared with the full voice (core/voicesense.js).
  const turn = context.createGain();
  analyser.connect(turn);
  turn.connect(context.destination);
  const wave = new Uint8Array(analyser.fftSize);
  let line = openLine(context, analyser);

  function queue(samples) {
    const { volume, playing } = line;
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.getChannelData(0).set(samples);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(volume);
    const soonest = Math.ceil((context.currentTime + (playing.size === 0 ? LEAD_S : 0)) * context.sampleRate);
    const frame = Math.max(line.nextFrame, soonest);
    source.start(frame / context.sampleRate);
    line = { ...line, nextFrame: frame + samples.length };
    playing.add(source);
    source.addEventListener("ended", () => playing.delete(source));
  }

  return {
    /** Queue one piece of sound. */
    push(base64) {
      const samples = line.resampler.push(decodeSamples(base64));
      if (samples.length > 0) queue(samples);
    },
    /** Resolves when everything queued so far has been heard. */
    finished() {
      const left = Math.max(0, line.nextFrame / context.sampleRate - context.currentTime);
      return new Promise((resolve) => { setTimeout(resolve, left * 1000); });
    },
    level() {
      if (line.playing.size === 0) return 0;
      analyser.getByteTimeDomainData(wave);
      return Math.sqrt(wave.reduce((sum, sample) => sum + ((sample - 128) / 128) ** 2, 0) / wave.length);
    },
    /** Turn the voice down for a moment, or up again. @param {boolean} isOn */
    duck(isOn) {
      turn.gain.setTargetAtTime(isOn ? DUCKED : 1, context.currentTime, DUCK_S);
    },
    stop() {
      const { volume, playing } = line;
      volume.gain.setTargetAtTime(0, context.currentTime, FADE_S);
      for (const source of playing) source.stop(context.currentTime + FADED_S);
      line = openLine(context, analyser);
    },
    close() {
      this.stop();
      analyser.disconnect();
      turn.disconnect();
    },
  };
}
