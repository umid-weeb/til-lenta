// What a voice asks of a mouth: how open, how round ("o", "u") and how wide
// ("i", "e") the lips are for every hundredth of a second of its sound. Pure:
// lib/voiceplayer.js asks while the voice is still arriving, so that the lips
// can be a moment ahead of the sound, as they are with people.

export const HOP_S = 0.01;
/** The voice without its hum: a sound behind closed lips (m, b, p) has nothing up here, and the mouth is shut. */
const VOICE_HZ = Object.freeze([380, 3_600]);
const DARK_HZ = Object.freeze([200, 900]);
const BRIGHT_HZ = Object.freeze([900, 2_800]);
/** From the loudest moments down to a shut mouth, in decibels. */
const SPAN_DB = 21;
/** The loudest a voice is taken to be until it has been heard, and how soon a loud word is forgotten. */
const LOUDEST_DB = -21;
const FORGOTTEN_DB = 0.02;
/** How bright the voice is on the whole: a guess that gives way within a few syllables; later on only slowly. */
const COLOUR = Object.freeze({ mean: -9, spread: 6, least: 2.5, trust: 15, memory: 300 });
const HEARD = 0.1;
/** So many milliseconds the lips need to open and to shut, to become round or wide and to let go. */
const LIPS_MS = Object.freeze({ open: [26, 38], round: [55, 65], wide: [55, 65] });
const ALMOST_NOTHING = 1e-10;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const decibels = (power) => 10 * Math.log10(power + ALMOST_NOTHING);

/** A filter of the second order (after R. Bristow-Johnson) that lets one side of `hz` pass. */
function passing(kind, hz, rate) {
  const turn = (2 * Math.PI * hz) / rate;
  const [cos, alpha] = [Math.cos(turn), Math.sin(turn) / Math.SQRT2];
  const edge = kind === "high" ? (1 + cos) / 2 : (1 - cos) / 2;
  const middle = kind === "high" ? -(1 + cos) : 1 - cos;
  const [b0, b1, a1, a2] = [edge, middle, -2 * cos, 1 - alpha].map((value) => value / (1 + alpha));
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return (x) => {
    const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    return y;
  };
}

/** The power of one band of the sound. */
function band([low, high], rate) {
  const [above, below] = [passing("high", low, rate), passing("low", high, rate)];
  let sum = 0;
  return {
    hear(sample) {
      sum += below(above(sample)) ** 2;
    },
    /** The mean power since the last time. */
    taken(count) {
      const mean = sum / count;
      sum = 0;
      return mean;
    },
  };
}

/** Quick to one side, slower back. */
function follower([rise, fall]) {
  let value = 0;
  return (goal) => {
    value = goal + (value - goal) * Math.exp((-HOP_S * 1000) / (goal > value ? rise : fall));
    return value;
  };
}

/** Power per hop in, shape of the mouth out; it learns how loud and how bright this voice is. */
function createReader() {
  const lips = { open: follower(LIPS_MS.open), round: follower(LIPS_MS.round), wide: follower(LIPS_MS.wide) };
  let loudest = LOUDEST_DB;
  let mean = COLOUR.mean;
  let spread = COLOUR.spread;
  let heard = COLOUR.trust;
  return ({ voice, dark, bright }) => {
    const loud = decibels(voice);
    loudest = Math.max(loud, loudest - FORGOTTEN_DB);
    const level = clamp((loud - loudest + SPAN_DB) / SPAN_DB, 0, 1) ** 1.5;
    const colour = decibels(bright) - decibels(dark);
    const isHeard = level > HEARD;
    if (isHeard) {
      heard = Math.min(COLOUR.memory, heard + 1);
      mean += (colour - mean) / heard;
      spread += (Math.abs(colour - mean) * 1.25 - spread) / heard;
    }
    const tone = isHeard ? (colour - mean) / Math.max(COLOUR.least, spread) : 0;
    return { open: lips.open(level), round: lips.round(clamp(-tone - 0.15, 0, 1.2)), wide: lips.wide(clamp(tone - 0.2, 0, 1.2)) };
  };
}

/**
 * @param {number} rate  samples in a second
 * @returns {{ push: (samples: Float32Array) => { open: number, round: number, wide: number }[] }}  one shape for every whole HOP_S so far
 */
export function createMouthShapes(rate) {
  const hop = Math.round(rate * HOP_S);
  const bands = { voice: band(VOICE_HZ, rate), dark: band(DARK_HZ, rate), bright: band(BRIGHT_HZ, rate) };
  const read = createReader();
  let count = 0;
  return {
    push(samples) {
      const shapes = [];
      for (const sample of samples) {
        for (const one of Object.values(bands)) one.hear(sample);
        count += 1;
        if (count < hop) continue;
        count = 0;
        shapes.push(read({ voice: bands.voice.taken(hop), dark: bands.dark.taken(hop), bright: bands.bright.taken(hop) }));
      }
      return shapes;
    },
  };
}

export const SHUT = Object.freeze({ open: 0, round: 0, wide: 0 });

/** The shape between the two nearest hops. @param {{ open: number, round: number, wide: number }[]} shapes @param {number} seconds  since the first of them */
export function shapeAt(shapes, seconds) {
  const place = seconds / HOP_S;
  if (place < 0 || place > shapes.length - 1) return SHUT;
  const low = Math.min(shapes.length - 1, Math.floor(place));
  const high = Math.min(shapes.length - 1, low + 1);
  const between = (part) => shapes[low][part] + (shapes[high][part] - shapes[low][part]) * (place - low);
  return { open: between("open"), round: between("round"), wide: between("wide") };
}
