// The voice under the logo on the sign-in screens: thin bars that swell and
// calm down, and one bright line running through them.

import { path, s } from "../lib/svg.js";

const WIDTH = 400;
const HEIGHT = 64;
const MIDDLE = HEIGHT / 2;
const STEP = 3.4;
const PAINT = "waveform-paint";
/** The colours of the voice from left to right. */
const COLOURS = Object.freeze([[0, "#ff3f9a"], [0.16, "#ff4f9e"], [0.24, "#ff9a4a"], [0.36, "#7a4cff"], [0.5, "#5a48ff"], [0.6, "#ff9a3c"], [0.72, "#ffb84a"], [0.86, "#b05cff"], [1, "#7a4cff"]]);

/** How loud the voice is at a point from 0 to 1: a word, a breath, a shorter word. */
function loudness(at) {
  const swell = (centre, width, height) => height * Math.exp(-(((at - centre) / width) ** 2));
  return swell(0.37, 0.12, 1) + swell(0.2, 0.07, 0.3) + swell(0.58, 0.05, 0.42) + swell(0.8, 0.07, 0.5);
}
/** Where the line runs: down after the first word, up to the second. */
const sway = (at) => 7 * Math.sin((at - 0.42) * Math.PI * 2.6) * Math.min(1, at * 3) * Math.min(1, (1 - at) * 5);

function bars() {
  const count = Math.floor(WIDTH / STEP);
  return Array.from({ length: count }, (_, bar) => {
    const at = bar / count;
    const half = 0.4 + 27 * loudness(at) * (0.72 + 0.28 * Math.sin(bar * 2.4));
    return `M${(bar * STEP).toFixed(1)} ${(MIDDLE + sway(at) - half).toFixed(1)}v${(2 * half).toFixed(1)}`;
  }).join("");
}

function thread() {
  const points = Array.from({ length: 81 }, (_, step) => `${step * (WIDTH / 80)} ${(MIDDLE + sway(step / 80)).toFixed(1)}`);
  return `M${points.join("L")}`;
}

export function waveform() {
  const paint = s("linearGradient", { id: PAINT, gradientUnits: "userSpaceOnUse", x1: 0, y1: 0, x2: WIDTH, y2: 0 }, ...COLOURS.map(([offset, colour]) => s("stop", { offset, "stop-color": colour })));
  const lines = [path(bars(), "waveform-bars"), path(thread(), "waveform-thread")];
  for (const line of lines) line.setAttribute("stroke", `url(#${PAINT})`);
  return s("svg", { class: "waveform", viewBox: `0 0 ${WIDTH} ${HEIGHT}`, preserveAspectRatio: "none", "aria-hidden": "true" }, paint, ...lines);
}
