// The clock of "Tez ayt": a ring that runs out, with the seconds in it. The
// figures go on where motion is switched off.

import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { s } from "../lib/svg.js";

const MS_PER_SECOND = 1000;
const TICK_MS = 200;
const SIZE = 120;
const RADIUS = 53;

/** One turn of the ring counts as 1, so that the style sheet need not know its length. */
const ring = (name) => s("circle", { class: name, cx: SIZE / 2, cy: SIZE / 2, r: RADIUS, pathLength: 1 });

/**
 * @param {number} seconds
 * @returns {{ node: HTMLElement, start: () => void, stop: () => void, markSpeaking: () => void }}
 *   markSpeaking: the learner has begun, so the clock no longer matters
 */
export function sayDial(seconds) {
  const digits = h("span", { class: "say-digits" }, String(seconds));
  const node = h("div", { class: "say-dial", role: "timer", "aria-label": `${seconds} soniya`, style: `--seconds: ${seconds}s` }, s("svg", { viewBox: `0 0 ${SIZE} ${SIZE}`, "aria-hidden": "true" }, ring("say-track"), ring("say-run")), digits);
  let ticking = 0;
  const stop = () => {
    clearInterval(ticking);
    node.classList.remove("runs");
  };
  return {
    node,
    stop,
    start() {
      const endsAt = Date.now() + seconds * MS_PER_SECOND;
      node.classList.add("runs");
      ticking = setInterval(() => {
        const left = Math.max(0, Math.ceil((endsAt - Date.now()) / MS_PER_SECOND));
        digits.textContent = String(left);
        if (left === 0 || !node.isConnected) clearInterval(ticking);
      }, TICK_MS);
    },
    markSpeaking() {
      if (node.classList.contains("speaking")) return;
      stop();
      node.classList.add("speaking");
      digits.replaceChildren(icon("mic", { size: "lg" }));
    },
  };
}
