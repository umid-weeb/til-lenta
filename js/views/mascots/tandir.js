// Yovuz: a tandir, the clay oven every yard knows. The angrier, the higher its
// fire, and when it takes offence it shuts its lid.

import { path, s } from "../../lib/svg.js";
import { mouth, shadow } from "./parts.js";

const PUFFS = Object.freeze([[0, 0, 13], [-13, -17, 10], [4, -29, 8]]);
const DIAMONDS = Object.freeze([62, 91, 120, 149, 178]);

const eye = (cx, cy) => s("g", { class: "eye" }, s("ellipse", { cx, cy, rx: 15, ry: 14, class: "white" }), s("circle", { cx, cy: cy + 1, r: 6.5, class: "pupil" }));

function smoke(side, x, y) {
  return s("g", { class: `smoke ${side}` }, PUFFS.map(([dx, dy, r]) => s("circle", { cx: x + dx, cy: y + dy, r })));
}

export function tandir() {
  return [
    shadow(222, 82),
    s(
      "g",
      { class: "figure" },
      path("M50 214C39 214 32 205 33 192C36 150 48 116 58 94L182 94C192 116 204 150 207 192C208 205 201 214 190 214Z", "clay"),
      path("M57 116h30M99 122h34M150 114h32M44 158h16M182 164h16", "seam"),
      // The oven's mouth is a ring: its far edge stands behind the fire, its near edge before it.
      s("ellipse", { cx: 120, cy: 92, rx: 66, ry: 18, class: "rim" }),
      s("ellipse", { cx: 120, cy: 91, rx: 49, ry: 10, class: "hollow" }),
      s(
        "g",
        { class: "fire" },
        path("M72 94C58 72 74 62 70 42C84 50 89 60 91 68C92 48 106 40 102 14C120 28 124 44 125 58C131 50 134 42 138 30C151 44 149 60 151 70C158 62 161 56 162 46C178 62 180 78 168 94Z", "ember"),
        path("M88 94C82 80 94 74 93 60C103 67 106 75 108 82C110 68 119 62 117 46C131 57 131 72 133 82C137 76 141 72 142 63C153 74 155 84 151 94Z", "blaze"),
      ),
      path("M54 92a66 18 0 0 0 132 0h-17a49 10 0 0 1-98 0z", "rim"),
      s("g", { class: "weave" }, DIAMONDS.map((x) => path(`M${x} 190l11 9l-11 9l-11-9z`, "diamond"))),
      eye(90, 142),
      eye(150, 142),
      s("g", { class: "brow left" }, path("M70 122L108 122", "")),
      s("g", { class: "brow right" }, path("M132 122L170 122", "")),
      mouth("M100 174Q120 164 140 174", 120, 172, 20),
      s("g", { class: "lid" }, path("M56 92C58 58 182 58 184 92A64 15 0 0 1 56 92Z", "cover"), s("rect", { x: 107, y: 54, width: 26, height: 15, rx: 7.5, class: "knob" })),
    ),
    smoke("left", 46, 74),
    smoke("right", 194, 74),
  ];
}
