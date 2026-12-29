// Yovuz: a man in a waistcoat, calm, then cross, then beside himself. He is cut
// from the owner's three pictures (docs/dizayn/yovuz) by tools/draw_yovuz.py:
// a body, the redness that comes over it, and a sheet of heads, mouths and
// eyelids of one size that lie on each other. css/teachers-yovuz.css says which
// of them can be seen.

import { h } from "../../lib/dom.js";

/**
 * The cells of img/yovuz-looks.webp, row by row. What stands later lies on top:
 * the light moods and their mouths under the anger, so that when he calms down
 * it comes off step by step and the new face is there already.
 */
export const LOOKS = Object.freeze([
  "calm", "smirk", "smile", "laugh", "surprised", "caring",
  "lids-calm", "lips-calm-1", "lips-calm-2", "lips-calm-3", "vexed", "cross",
  "lids-cross", "lips-cross-1", "lips-cross-2", "lips-cross-3", "seething", "bursting",
  "furious", "lids-furious", "lips-furious-1", "lips-furious-2", "lips-furious-3",
]);
export const COLUMNS = 6;

const look = (name, at) => h("i", { class: `look ${name}`, style: `--column: ${at % COLUMNS}; --row: ${Math.floor(at / COLUMNS)}` });

/** @returns {HTMLElement} the figure; the neck turns it by feeling, the skull nods with the voice */
export function yovuz() {
  return h(
    "span",
    { class: "man" },
    h("i", { class: "torso" }),
    h("i", { class: "flush" }),
    h("span", { class: "neck" }, h("span", { class: "skull" }, LOOKS.map(look))),
  );
}
