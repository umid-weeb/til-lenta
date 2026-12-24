// Atlas threads on both sides of the microphone. A voice weaves them: each
// stands as high as the sound was a moment ago, so the cloth seems to run out
// of the button. At rest they are a row of stitches.

import { createRipple } from "../core/wave.js";
import { h } from "../lib/dom.js";

const STEP_MS = 42;
/** The dyes in the order of a striped atlas, from the microphone outwards. */
const DYES = Object.freeze(["ruby", "ruby", "saffron", "ruby", "emerald", "emerald", "saffron", "indigo", "indigo", "saffron", "ruby", "emerald"]);
/** The height of a stitch, and how much of the full height the farthest thread may reach. */
const STITCH = 0.08;
const FAR = 0.34;
/** A smaller change than this cannot be seen, and is not drawn. */
const VISIBLE = 0.012;

const reachOf = (at) => 1 - (1 - FAR) * (at / (DYES.length - 1));

export function silkWave() {
  const side = (name) => h("div", { class: `strands ${name}`, "aria-hidden": "true" }, DYES.map((dye) => h("i", { class: `strand ${dye}` })));
  const [left, right] = [side("left"), side("right")];
  const pairs = DYES.map((_, at) => [left.children[at], right.children[at]]);
  const drawn = new Float32Array(DYES.length).fill(-1);
  const ripple = createRipple(DYES.length, STEP_MS);

  return {
    left,
    right,
    /** @returns {boolean} whether anything still stands above a stitch */
    move(value, ms) {
      const heights = ripple(value, ms);
      let isMoving = false;
      for (let at = 0; at < heights.length; at += 1) {
        const height = STITCH + heights[at] * (reachOf(at) - STITCH);
        isMoving ||= heights[at] > 0;
        if (Math.abs(height - drawn[at]) < VISIBLE && heights[at] > 0) continue;
        drawn[at] = height;
        for (const thread of pairs[at]) thread.style.transform = `scaleY(${height.toFixed(3)})`;
      }
      return isMoving;
    },
  };
}
