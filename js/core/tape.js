// What the open microphone has heard, for a talk without a button: only the
// last moments while nobody speaks, and a whole line from its very beginning
// once somebody does. A line may be gone on with after a pause, so it is kept
// until it has been answered.

/** Kept while nobody speaks. A line is noticed some 150 ms after it began, over the teacher's voice up to half a second later. */
const KEPT_MS = 1_200;

/** The last pieces that together are at least this many samples long. */
function lastOf(pieces, wanted) {
  let length = 0;
  let from = pieces.length;
  while (from > 0 && length < wanted) {
    from -= 1;
    length += pieces[from].length;
  }
  return pieces.slice(from);
}

const lengthOf = (pieces) => pieces.reduce((sum, piece) => sum + piece.length, 0);

/** @param {{ rate: number, keptMs?: number }} setup  rate: samples in a second */
export function createTape({ rate, keptMs = KEPT_MS }) {
  const samplesIn = (ms) => Math.round((ms / 1000) * rate);
  let pieces = [];
  let from = -1; // the first sample of the line in what is kept; none while nobody speaks

  const isOpen = () => from >= 0;
  const size = () => (isOpen() ? lengthOf(pieces) - from : 0);

  return {
    isOpen,
    /** @param {Float32Array} samples */
    push(samples) {
      pieces = [...pieces, samples];
      if (!isOpen()) pieces = lastOf(pieces, samplesIn(keptMs));
    },
    /** A line began this long ago. */
    begin(agoMs) {
      from = Math.max(0, lengthOf(pieces) - samplesIn(agoMs));
    },
    /** How long the line is by now, in milliseconds. */
    lineMs: () => (size() / rate) * 1000,
    /** The line as far as it goes. @param {number} [lessMs]  the silence at its end that is left out @returns {Float32Array} */
    line(lessMs = 0) {
      const whole = new Float32Array(lengthOf(pieces));
      pieces.reduce((at, piece) => {
        whole.set(piece, at);
        return at + piece.length;
      }, 0);
      return isOpen() ? whole.slice(from, Math.max(from, whole.length - samplesIn(lessMs))) : new Float32Array(0);
    },
    /** The line has been answered, or was none. */
    end() {
      from = -1;
      pieces = lastOf(pieces, samplesIn(keptMs));
    },
  };
}
