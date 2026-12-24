// What the teachers' drawings share: a mouth that opens with the voice, and
// the two signs beside the drawing that say it is listening or thinking.

import { path, s } from "../../lib/svg.js";

/** At rest a line, flat when serious; while speaking an opening whose height follows the voice; laughing, a half moon with teeth. */
export function mouth(restPath, cx, cy, rx) {
  const wide = rx * 1.35;
  const top = cy - 8;
  const laugh = s(
    "g",
    { class: "laugh" },
    path(`M${cx - wide} ${top}Q${cx} ${top + 7} ${cx + wide} ${top}C${cx + wide} ${top + 34} ${cx - wide} ${top + 34} ${cx - wide} ${top}Z`, "inside"),
    path(`M${cx - wide * 0.86} ${top + 2}Q${cx} ${top + 8} ${cx + wide * 0.86} ${top + 2}Q${cx + wide * 0.8} ${top + 9} ${cx + wide * 0.62} ${top + 11}Q${cx} ${top + 15} ${cx - wide * 0.62} ${top + 11}Q${cx - wide * 0.8} ${top + 9} ${cx - wide * 0.86} ${top + 2}Z`, "teeth"),
  );
  return s("g", { class: "mouth" }, path(restPath, "rest"), path(`M${cx - rx * 0.75} ${cy}h${rx * 1.5}`, "flat"), s("ellipse", { cx, cy, rx, ry: 13, class: "open" }), laugh);
}

/** Two thin brows for a face that has none of its own. */
export function brows([left, right], cy, half) {
  const brow = (cx, side) => s("g", { class: `brow ${side}` }, path(`M${cx - half} ${cy + 2}Q${cx} ${cy - 3} ${cx + half} ${cy + 2}`, ""));
  return [brow(left, "left"), brow(right, "right")];
}

export const shadow = (cy, rx) => s("ellipse", { cx: 120, cy, rx, ry: 7, class: "ground-shadow" });

const EAR = Object.freeze({ x: 42, y: 176 });
const WAVES = Object.freeze([15, 26, 37]);
const THOUGHTS = Object.freeze([[196, 60, 5], [211, 43, 7], [230, 22, 9.5]]);

/** Sound coming in, on the side of the microphone. */
export function hearing() {
  const wave = (r) => path(`M${EAR.x - r * 0.72} ${EAR.y - r * 0.7}A${r} ${r} 0 0 0 ${EAR.x - r * 0.72} ${EAR.y + r * 0.7}`, "wave");
  return s("g", { class: "hears" }, WAVES.map(wave));
}

/** A thought on its way up. */
export function pondering() {
  return s("g", { class: "ponders" }, THOUGHTS.map(([cx, cy, r]) => s("circle", { cx, cy, r, class: "dot" })));
}
