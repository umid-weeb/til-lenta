// The three teachers, drawn: things every Uzbek home knows, each with a face.
//
// A drawing never changes; `data-face` and `data-phase` on it choose the
// expression and the state (idle, listening, thinking, reacting, speaking),
// and the teachers*.css sheets move the parts. A state moves the whole pose, a
// face the figure inside it, so that neither undoes the other.

import { s } from "../lib/svg.js";
import { choynak } from "./mascots/choynak.js";
import { doira } from "./mascots/doira.js";
import { hearing, pondering } from "./mascots/parts.js";
import { tandir } from "./mascots/tandir.js";

const SIZE = 240;
const DRAWINGS = Object.freeze({ strict: tandir, kind: choynak, joker: doira });

/**
 * @param {"kind" | "strict" | "joker"} mode
 * @param {string} face  one of FACE in backend/tutor/mood.js
 */
export function tutorFace(mode, face) {
  const [ground, ...parts] = DRAWINGS[mode]();
  return s(
    "svg",
    { viewBox: `0 0 ${SIZE} ${SIZE}`, class: `teacher ${mode}`, "data-face": face, "data-phase": "idle", "aria-hidden": "true" },
    ground, s("g", { class: "pose" }, parts), hearing(), pondering(),
  );
}
