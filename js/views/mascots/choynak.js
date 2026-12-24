// Mehribon: a choynak, the teapot with the cotton flower. It lifts its lid
// when glad, and petals rise with the steam.

import { path, s } from "../../lib/svg.js";
import { brows, mouth, shadow } from "./parts.js";

const PETALS = Object.freeze([[40, 86, "ruby"], [72, 58, "saffron"], [108, 34, "ruby"], [156, 44, "saffron"], [192, 76, "ruby"]]);

export function choynak() {
  const petal = ([x, y, dye]) => s("g", { class: "petal" }, path(`M${x} ${y}c-7-5-7-13 0-17c7 4 7 12 0 17z`, dye));
  const lashes = (x, turn) => path(`M${x} 143l${turn * 6}-6M${x + turn * 5} 148l${turn * 7}-3`, "lash");
  const look = (x, turn) => s(
    "g",
    { class: "look" },
    s("g", { class: "eye" }, s("ellipse", { cx: x, cy: 154, rx: 7.5, ry: 9.5, class: "pupil" }), s("circle", { cx: x + 2.5, cy: 150, r: 2.6, class: "white" })),
    path(`M${x - 9} 157Q${x} 145 ${x + 9} 157`, "glad"),
    lashes(x + turn * 5, turn),
  );
  return [
    shadow(224, 66),
    s("g", { class: "steam" }, path("M27 98C16 86 38 78 27 62", ""), path("M41 92C32 82 50 74 41 60", "")),
    s(
      "g",
      { class: "figure" },
      path("M178 124C222 108 228 176 176 184", "handle"),
      path("M70 178C38 170 42 128 18 116L40 104C62 114 60 134 84 138Z", "china"),
      path("M120 102C178 102 196 134 194 162C192 196 162 216 120 216C78 216 48 196 46 162C44 134 62 102 120 102Z", "china"),
      path("M88 214h64a4 4 0 0 1 0 9h-64a4 4 0 0 1 0-9z", "gold"),
      path("M60 158c-8-3-9-12-3-18c8 3 10 12 3 18zM59 166c-9 0-14 7-11 15c9 1 14-7 11-15zM180 158c8-3 9-12 3-18c-8 3-10 12-3 18zM181 166c9 0 14 7 11 15c-9 1-14-7-11-15z", "cotton"),
      s("ellipse", { cx: 120, cy: 161, rx: 53, ry: 41, class: "medallion" }),
      s("ellipse", { cx: 84, cy: 171, rx: 9, ry: 6, class: "cheek" }),
      s("ellipse", { cx: 156, cy: 171, rx: 9, ry: 6, class: "cheek" }),
      brows([101, 139], 131, 8),
      look(101, -1),
      look(139, 1),
      mouth("M108 174Q120 185 132 174", 120, 178, 11),
      s(
        "g",
        { class: "lid" },
        path("M76 106C80 82 160 82 164 106Z", "china"),
        path("M74 103h92a3.500 3.500 0 0 1 0 7h-92a3.500 3.500 0 0 1 0-7z", "gold"),
        path("M120 88C103 84 100 66 105 54C110 61 115 61 120 48C125 61 130 61 135 54C140 66 137 84 120 88Z", "ruby"),
        path("M120 88C113 80 113 68 120 58C127 68 127 80 120 88Z", "heart"),
      ),
    ),
    s("g", { class: "petals" }, PETALS.map(petal)),
  ];
}
