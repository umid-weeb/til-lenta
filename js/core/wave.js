// How a voice moves the threads beside the microphone. Pure: numbers in,
// numbers out, once for every frame that is drawn.

/** In decibels below full volume: a silent room, and somebody speaking up. */
const QUIET_DB = -50;
const LOUD_DB = -16;
/** The time in which most of the way is gone: quick enough for a syllable, slow enough not to flicker between two. */
const ATTACK_MS = 36;
const RELEASE_MS = 210;
/** What the eye takes for nothing. */
const STILL = 0.004;

/** The loudness of a sound as it is felt, 0 to 1. @param {number} rms */
export function loudness(rms) {
  if (rms <= 0) return 0;
  const decibels = 20 * Math.log10(rms);
  return Math.min(1, Math.max(0, (decibels - QUIET_DB) / (LOUD_DB - QUIET_DB)));
}

/** @returns {(target: number, ms: number) => number}  the smoothed value, `ms` after the last call */
export function createEnvelope() {
  let value = 0;
  return (target, ms) => {
    const pace = target > value ? ATTACK_MS : RELEASE_MS;
    value = target + (value - target) * Math.exp(-ms / pace);
    if (target === 0 && value < STILL) value = 0;
    return value;
  };
}

/**
 * A row of threads: the first moves with the sound, each next one a little later.
 * @param {number} count   threads
 * @param {number} stepMs  from one to the next
 * @returns {(value: number, ms: number) => Float32Array}  the same array every time, filled anew
 */
export function createRipple(count, stepMs) {
  const past = new Float32Array(count + 1); // one value a step, the latest first
  const heights = new Float32Array(count);
  let since = 0;
  return (value, ms) => {
    for (since += ms; since >= stepMs; since -= stepMs) {
      past.copyWithin(1, 0);
      past[0] = value;
    }
    const share = since / stepMs;
    heights[0] = value;
    for (let at = 1; at < count; at += 1) heights[at] = past[at - 1] * share + past[at] * (1 - share);
    return heights;
  };
}
