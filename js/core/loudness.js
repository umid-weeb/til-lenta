// A learner speaks at arm's length from a phone that filters what it hears, so
// their voice is kept much quieter than the teacher's, and beside it sounds
// like nothing at all. It is brought up only to be listened to; what is kept
// stays as it was recorded.

/** How loud a voice is meant to be: about as loud as the teacher's. */
const WANTED = 0.2;
const MOST_GAIN = 20;
/** Quieter than this at its loudest, there is no voice to bring up. */
const HISS = 0.0015;
const WINDOW_SECONDS = 0.05;
/** The voice is as loud as its fifth loudest moment: a knock on the table is shorter, and silence around it does not count. */
const LOUD_MOMENT = 4;
/** From here on a sample is bent, not cut, on its way to the edge. */
const KNEE = 0.8;
/** No more of the sound than this may be bent: a knock on the table, never a vowel. */
const BENT_SECONDS = 0.01;
const HEADER = 44;
const LOUDEST_16 = 32_767;

function loudnessOf(samples, rate) {
  const size = Math.max(1, Math.round(rate * WINDOW_SECONDS));
  const moments = Array.from({ length: Math.ceil(samples.length / size) }, (_, at) => {
    const part = samples.subarray(at * size, (at + 1) * size);
    return Math.sqrt(part.reduce((sum, one) => sum + one * one, 0) / part.length);
  }).sort((one, other) => other - one);
  return moments[Math.min(LOUD_MOMENT, moments.length - 1)] ?? 0;
}

/** How loud the sound is at its loudest, knocks aside. */
function topOf(samples, rate) {
  const sizes = samples.map(Math.abs).sort();
  return sizes[Math.max(0, sizes.length - 1 - Math.round(rate * BENT_SECONDS))] ?? 0;
}

function bent(sample) {
  const size = Math.abs(sample);
  return size <= KNEE ? sample : Math.sign(sample) * (KNEE + (1 - KNEE) * Math.tanh((size - KNEE) / (1 - KNEE)));
}

/** @param {Float32Array} samples @param {number} rate  samples in a second @returns {Float32Array} */
export function louder(samples, rate) {
  const loudness = loudnessOf(samples, rate);
  if (loudness < HISS || loudness >= WANTED) return samples;
  const gain = Math.min(MOST_GAIN, WANTED / loudness, KNEE / topOf(samples, rate));
  if (gain <= 1) return samples;
  return samples.map((sample) => bent(sample * gain));
}

/** One channel of sound as a WAV file, which every browser plays. @param {Float32Array} samples @param {number} rate @returns {Uint8Array} */
export function wavOf(samples, rate) {
  const view = new DataView(new ArrayBuffer(HEADER + samples.length * 2));
  const word = (at, text) => [...text].forEach((letter, step) => view.setUint8(at + step, letter.charCodeAt(0)));
  word(0, "RIFF");
  view.setUint32(4, HEADER - 8 + samples.length * 2, true);
  word(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // plain samples
  view.setUint16(22, 1, true); // one channel
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  word(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, at) => view.setInt16(HEADER + at * 2, Math.round(Math.max(-1, Math.min(1, sample)) * LOUDEST_16), true));
  return new Uint8Array(view.buffer);
}
