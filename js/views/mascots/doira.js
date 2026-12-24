// Hazilkash: a doira, the frame drum no wedding does without, in a doppi worn
// at an angle and a curled moustache. Its rings jingle at every joke, the cap
// jumps when it laughs and sits straight when it turns serious.

import { path, s } from "../../lib/svg.js";
import { mouth, shadow } from "./parts.js";

const CENTRE = Object.freeze({ x: 120, y: 136 });
const RIM = 82;
const SKIN = 65;
const BEADS = 18;
const RING_ANGLES = Object.freeze([8, 38, 68, 112, 142, 172]);
const HEM = Object.freeze([0.1, 0.26, 0.42, 0.58, 0.74, 0.9]);
const SPARKS = Object.freeze([[30, 70, "ruby"], [58, 34, "indigo"], [96, 10, "ruby"], [150, 8, "indigo"], [188, 36, "ruby"], [212, 74, "indigo"]]);

/** A point on a circle around the drum's centre; 0 is to the right, 90 straight down. */
function around(radius, degrees) {
  const turn = (degrees * Math.PI) / 180;
  return { cx: (CENTRE.x + radius * Math.cos(turn)).toFixed(1), cy: (CENTRE.y + radius * Math.sin(turn)).toFixed(1) };
}

const ring = (degrees) => s("g", { class: "ring" }, s("circle", { ...around(RIM + 3, degrees), r: 8, class: "metal" }));
const bead = (_, at) => s("circle", { ...around((RIM + SKIN) / 2, (360 / BEADS) * at + 10), r: 4, class: at % 2 ? "indigo" : "ruby" });
const spark = ([x, y, dye]) => s("g", { class: "spark" }, path(`M${x} ${y - 9}l7 9l-7 9l-7-9z`, dye));

function look(x, side) {
  return s(
    "g",
    { class: `look ${side}` },
    s("g", { class: "eye" }, s("ellipse", { cx: x, cy: 124, rx: 8.5, ry: 11, class: "pupil" }), s("circle", { cx: x + 3, cy: 119, r: 3, class: "white" })),
    path(`M${x - 11} 128Q${x} 114 ${x + 11} 128`, "glad"),
  );
}

/** The cap's hem is a shallow arch, and its pattern of small diamonds runs along it. */
function hemStitch(t) {
  const x = 66 * (1 - t) ** 2 + 240 * t * (1 - t) + 174 * t ** 2;
  const y = 80 * ((1 - t) ** 2 + t ** 2) + 112 * t * (1 - t);
  return path(`M${x.toFixed(1)} ${(y - 4).toFixed(1)}l4 4l-4 4l-4-4z`, "white");
}

function cap() {
  return s(
    "g",
    { class: "cap" },
    path("M70 78C70 42 94 25 120 17C146 25 170 42 170 78Q120 54 70 78Z", "indigo"),
    path("M104 53C94 47 95 33 104 26C105 33 113 36 112 45C111 51 108 54 104 53ZM136 53C146 47 145 33 136 26C135 33 127 36 128 45C129 51 132 54 136 53Z", "white"),
    path("M65 72Q120 48 175 72L173 88Q120 64 67 88Z", "hem"),
    HEM.map(hemStitch),
  );
}

export function doira() {
  return [
    shadow(225, 62),
    s(
      "g",
      { class: "figure" },
      RING_ANGLES.map(ring),
      s("circle", { cx: CENTRE.x, cy: CENTRE.y, r: RIM, class: "frame" }),
      Array.from({ length: BEADS }, bead),
      s("circle", { cx: CENTRE.x, cy: CENTRE.y, r: SKIN, class: "white" }),
      s("ellipse", { cx: 78, cy: 148, rx: 9, ry: 6, class: "cheek" }),
      s("ellipse", { cx: 162, cy: 148, rx: 9, ry: 6, class: "cheek" }),
      s("g", { class: "brow left" }, path("M80 104Q94 94 108 103", "")),
      s("g", { class: "brow right" }, path("M132 103Q146 94 160 104", "")),
      look(96, "left"),
      look(144, "right"),
      mouth("M101 171Q120 188 139 171", 120, 176, 14),
      s(
        "g",
        { class: "moustache" },
        path("M120 150C111 141 97 144 91 154C88 159 82 158 81 151C76 162 85 169 95 166C107 163 114 158 120 158C126 158 133 163 145 166C155 169 164 162 159 151C158 158 152 159 149 154C143 144 129 141 120 150Z", ""),
      ),
      cap(),
    ),
    s("g", { class: "sparks" }, SPARKS.map(spark)),
  ];
}
