// A line caught from the open microphone as a sound file for the teacher.

import { wavOf } from "../core/loudness.js";
import { base64Of } from "./base64.js";
import { createResampler } from "./resample.js";

/** The first is all that a listener uses of a voice; the others are for long lines, which would be too large for the server otherwise. */
const RATES = Object.freeze([16_000, 12_000, 8_000]);
/** The server takes a whole request of 600 000 letters (MAX_BODY in backend/tutor/server.js); the rest is for the talk so far. */
export const MAX_SENT = 520_000;
const LETTERS_A_SAMPLE = (2 * 4) / 3;
/** The converter keeps the last neighbours back for a sound that goes on; silence after it brings them out. */
const RUN_OUT_S = 0.01;

const isSmallEnough = (seconds, rate) => seconds * rate * LETTERS_A_SAMPLE < MAX_SENT;

function converted(samples, from, to) {
  if (from === to) return samples;
  const convert = createResampler(from, to);
  const [sound, rest] = [convert.push(samples), convert.push(new Float32Array(Math.ceil(from * RUN_OUT_S)))];
  const whole = new Float32Array(sound.length + rest.length);
  whole.set(sound);
  whole.set(rest, sound.length);
  return whole;
}

/**
 * @param {Float32Array} samples
 * @param {number} rate  samples in a second
 * @returns {{ type: string, data: string }} as the server takes it
 */
export function voiceLine(samples, rate) {
  const seconds = samples.length / rate;
  const wanted = RATES.find((one) => isSmallEnough(seconds, one)) ?? RATES.at(-1);
  const sent = Math.min(rate, wanted);
  return { type: "audio/wav", data: base64Of(wavOf(converted(samples, rate, sent), sent)) };
}
