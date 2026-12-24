// The three teachers, drawn: things every Uzbek home knows, each with a face.
//
// A drawing never changes; `data-face` and `data-phase` on it choose the
// expression and the state (idle, listening, thinking, reacting, speaking),
// and the teachers*.css sheets move the parts. A state moves the whole pose, a
// face the figure inside it, so that neither undoes the other. The pose is an
// element of the page and not of the drawing: moved, it need not be drawn anew.

import { h } from "../lib/dom.js";
import { reducedMotion } from "../lib/motion.js";
import { s } from "../lib/svg.js";
import { choynak } from "./mascots/choynak.js";
import { doira } from "./mascots/doira.js";
import { tandir } from "./mascots/tandir.js";

const SIZE = 240;
const DRAWINGS = Object.freeze({ strict: tandir, kind: choynak, joker: doira });
/** Eyes close for a moment, never in a steady rhythm. */
const BLINK_MS = 130;
const OPEN_MS = Object.freeze({ least: 2_400, more: 3_200 });

const sheet = (...parts) => s("svg", { viewBox: `0 0 ${SIZE} ${SIZE}` }, parts);

/**
 * @param {"kind" | "strict" | "joker"} mode
 * @param {string} face  one of FACE in backend/tutor/mood.js
 * @returns {HTMLElement}
 */
export function tutorFace(mode, face) {
  const [ground, ...parts] = DRAWINGS[mode]();
  return h("span", { class: `teacher ${mode}`, "data-face": face, "data-phase": "idle", "aria-hidden": "true" }, sheet(ground), h("span", { class: "pose" }, sheet(...parts)));
}

/** Blink from time to time, for as long as the drawing is on the page: between two blinks nothing is computed. */
export function blinking(face) {
  if (reducedMotion()) return;
  const wait = () => setTimeout(blink, OPEN_MS.least + Math.random() * OPEN_MS.more);
  const blink = () => {
    if (!face.isConnected) return;
    face.classList.add("blinks");
    setTimeout(() => {
      face.classList.remove("blinks");
      wait();
    }, BLINK_MS);
  };
  wait();
}
