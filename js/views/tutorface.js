// The three teachers: Mehribon, a woman, and Yovuz, a man, both living figures
// (mascots/mehribon.js, mascots/yovuz.js), and Hazilkash, a drawn doira.
//
// A drawing never changes; `data-face` and `data-phase` on it choose the
// expression and the state (idle, listening, thinking, reacting, speaking),
// and the teachers*.css sheets move the parts. A state moves the whole pose, a
// face the figure inside it, so that neither undoes the other. The pose is an
// element of the page and not of the drawing: moved, it need not be drawn anew.

import { h } from "../lib/dom.js";
import { reducedMotion } from "../lib/motion.js";
import { s } from "../lib/svg.js";
import { doira } from "./mascots/doira.js";
import { mehribon } from "./mascots/mehribon.js";
import { yovuz } from "./mascots/yovuz.js";

const SIZE = 240;
const DRAWINGS = Object.freeze({ joker: doira });
/** The living figures choose what they do by the talk itself, not by a style sheet: whoever paints the talk tells them of it. */
const FIGURES = Object.freeze({ kind: mehribon, strict: yovuz });
const living = new WeakMap();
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
  const teacher = (...parts) => h("span", { class: `teacher ${mode}`, "data-face": face, "data-phase": "idle", "aria-hidden": "true" }, parts);
  if (FIGURES[mode]) {
    const figure = FIGURES[mode]();
    const drawn = teacher(h("span", { class: "pose" }, figure.node));
    living.set(drawn, figure);
    return drawn;
  }
  const [ground, ...parts] = DRAWINGS[mode]();
  return teacher(sheet(ground), h("span", { class: "pose" }, sheet(...parts)));
}

/**
 * @param {HTMLElement} face  made by tutorFace
 * @returns {ReturnType<typeof mehribon> | null} the one to be told of the talk and the voice; null for a teacher that css moves
 */
export const livingOf = (face) => living.get(face) ?? null;

/** Blink from time to time, for as long as the drawing is on the page: between two blinks nothing is computed. */
export function blinking(face) {
  if (reducedMotion() || livingOf(face)) return; // a living figure blinks by itself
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
