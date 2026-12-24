// Bringing a voice that arrives in pieces from its own sample rate to the
// device's. A browser converts every piece by itself and only roughly: a click
// where two pieces meet, and sharp sounds heard again above the voice, as a
// hiss. Here each sample is worked out from its neighbours on both sides, and
// the neighbours are kept from one piece to the next.

/** Neighbours on each side of a sample. */
const HALF = 32;
/** How much of the lower rate's range is kept; the rest is room for the filter to fall to silence. */
const KEPT = 0.92;

const sinc = (x) => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
/** Fades the neighbours out towards the edges (Blackman). */
const fade = (x) => 0.42 + 0.5 * Math.cos(Math.PI * x) + 0.08 * Math.cos(2 * Math.PI * x);

/** The weight of each neighbour for a sample that lies `offset` (0 to 1) after the middle one. */
function weightsAt(offset, cutoff) {
  return Float64Array.from({ length: HALF * 2 }, (_, at) => {
    const distance = at - HALF + 1 - offset;
    return cutoff * sinc(cutoff * distance) * fade(distance / HALF);
  });
}

function concat(first, second) {
  const both = new Float32Array(first.length + second.length);
  both.set(first);
  both.set(second, first.length);
  return both;
}

/**
 * @param {number} from  samples a second in what is pushed
 * @param {number} to    samples a second in what comes out
 * @returns {{ push: (samples: Float32Array) => Float32Array }}
 */
export function createResampler(from, to) {
  const cutoff = Math.min(1, to / from) * KEPT;
  const weights = new Map(); // by the offset, of which there are few
  let held = new Float32Array(HALF - 1); // silence before the first sample
  let heldFrom = 1 - HALF; // the place of held[0] in the whole voice
  let made = 0;

  function weightsFor(sample) {
    const offset = (sample * from) % to;
    const known = weights.get(offset);
    if (known) return known;
    const fresh = weightsAt(offset / to, cutoff);
    weights.set(offset, fresh);
    return fresh;
  }

  /** Three million of these multiplications go into a second of voice, so this is a plain loop. */
  function sampleAt(sample) {
    const start = Math.floor((sample * from) / to) - HALF + 1 - heldFrom;
    const near = weightsFor(sample);
    let sum = 0;
    for (let at = 0; at < near.length; at += 1) sum += near[at] * held[start + at];
    return sum;
  }

  return {
    /** The part of the voice that is certain by now; the last neighbours wait for the next piece. */
    push(samples) {
      held = concat(held, samples);
      const known = heldFrom + held.length - HALF;
      const until = Math.max(made, Math.ceil((known * to) / from));
      const out = new Float32Array(until - made);
      for (let at = 0; at < out.length; at += 1) out[at] = sampleAt(made + at);
      made = until;
      const needed = Math.floor((made * from) / to) - HALF + 1;
      held = held.slice(needed - heldFrom);
      heldFrom = needed;
      return out;
    },
  };
}
