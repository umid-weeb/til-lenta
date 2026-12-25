// The learner's diamonds, in a drop of glass that hangs from the top edge of
// the home screen. One for the whole app: today's diamond flies into it, and
// the number counts up in front of the learner.

import { h } from "../lib/dom.js";
import { reducedMotion } from "../lib/motion.js";
import { s } from "../lib/svg.js";

const COUNT_MS = 900;
const PAINT = "purse-paint";
const EDGE = "purse-edge";
/** The drop's outline in a box of 160 by 62; above the box it runs on, for a phone whose screen goes up behind the clock. */
const SIDE = "M0 0C12 1 17 8 20 20C25 44 35 60 58 60H102C125 60 135 44 140 20C143 8 148 1 160 0";
const FILL = `${SIDE}V-90H0Z`;

const stop = (offset, colour, opacity = 1) => s("stop", { offset, "stop-color": colour, "stop-opacity": opacity });

function glass() {
  return s(
    "svg",
    { class: "purse-glass", viewBox: "0 0 160 62", "aria-hidden": "true" },
    s("linearGradient", { id: PAINT, gradientUnits: "userSpaceOnUse", x1: 0, y1: -10, x2: 0, y2: 60 }, stop(0, "#02044b"), stop(0.5, "#0b0c63"), stop(1, "#1d1a86")),
    s("linearGradient", { id: EDGE, x1: 0, y1: 0, x2: 1, y2: 0 }, stop(0, "#6a4cff", 0.1), stop(0.25, "#8a7bff"), stop(0.5, "#ffffff"), stop(0.75, "#8a7bff"), stop(1, "#6a4cff", 0.1)),
    s("path", { d: FILL, fill: `url(#${PAINT})` }),
    s("path", { class: "purse-edge", d: SIDE, fill: "none", stroke: `url(#${EDGE})`, "stroke-width": 1.4 }),
  );
}

const gem = h("img", { class: "pic purse-gem", src: "img/gem.svg", alt: "" });
const figure = h("b", { class: "num" }, "0");
const words = h("span", { class: "sr-only" });
const node = h("div", { class: "purse" }, glass(), h("span", { class: "purse-in", "aria-hidden": "true" }, gem, h("span", { class: "purse-count" }, figure, h("small", null, "olmos"))), words);

let shown = 0;
let isCounting = false;

function put(value) {
  shown = value;
  figure.textContent = String(value);
  words.textContent = `${value} olmos: ${value} daqiqa AI ustoz bilan suhbat`;
}

/** The number runs up to `value`; done when it stands there. */
function countUp(value) {
  if (reducedMotion() || value <= shown) {
    put(value);
    return Promise.resolve();
  }
  const [from, startedAt] = [shown, performance.now()];
  isCounting = true;
  gem.animate([{ transform: "none" }, { transform: "scale(1.35)" }, { transform: "none" }], { duration: COUNT_MS, easing: "ease-out" });
  return new Promise((resolve) => {
    const step = (now) => {
      const part = Math.min(1, (now - startedAt) / COUNT_MS);
      put(Math.round(from + (value - from) * part));
      if (part < 1 && node.isConnected) {
        requestAnimationFrame(step);
        return;
      }
      put(value);
      isCounting = false;
      resolve();
    };
    requestAnimationFrame(step);
  });
}

export const purse = Object.freeze({
  node,
  /** Where a diamond lands. */
  gem,
  countUp,
  /** @param {number} value  put in at once, unless the number is running up right now */
  show(value) {
    if (!isCounting) put(value);
  },
});
