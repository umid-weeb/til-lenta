// The way of a word, from not seen yet to firmly known, with how many stand at each stop.

import { stageCounts } from "../core/day.js";
import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { path, s } from "../lib/svg.js";

/** The stops, and the two shades each is painted in. */
const STAGES = Object.freeze([
  { label: "hali ko'rilmagan", dye: ["#8a93c9", "#5563a4"] },
  { label: "1 kun", dye: ["#ffd84a", "#f0a010"] },
  { label: "3 kun", dye: ["#ffa155", "#f06a18"] },
  { label: "7 kun", dye: ["#ff85a6", "#ea3b6e"] },
  { label: "14 kun", dye: ["#8f80ff", "#5a42e0"] },
  { label: "mustahkam", dye: ["#3fce8c", "#0c9a5e"] },
]);
const FIRM = STAGES.length - 1;
/** The drawing: a stop every STEP, all on one line, the way dipping between them. */
const STEP = 58;
const WIDTH = STEP * STAGES.length;
const HEIGHT = 54;
const LEVEL = 26;
const RADIUS = 14;
const SHIELD = "M0 -17l14.500 5v9.500c0 9-6 15.500-14.500 19c-8.500-3.500-14.500-10-14.500-19v-9.500z";
const STAR = "M0 -7l2.100 4.500l4.900.600l-3.600 3.400l.900 4.900l-4.300-2.400l-4.300 2.400l.900-4.900l-3.600-3.400l4.900-.600z";
const SPARKLE = "M0 -7c.700 4.600 2.400 6.300 7 7c-4.600.700-6.300 2.400-7 7c-.700-4.600-2.400-6.300-7-7c4.600-.700 6.300-2.400 7-7z";

/** Where a word stands, in words. */
export const stageLabel = (card) => STAGES[card ? Math.min(card.s, FIRM) : 0].label;

const centreOf = (at) => STEP * (at + 0.5);
const wayBetween = (at) => `C${centreOf(at) + 18} ${LEVEL - 9} ${centreOf(at) + 30} ${LEVEL + 21} ${centreOf(at + 1)} ${LEVEL}`;
const WAY = `M${centreOf(0)} ${LEVEL}${STAGES.slice(1).map((_, at) => wayBetween(at)).join("")}`;

function gradient(id, attributes, colours) {
  return s("linearGradient", { id, ...attributes }, colours.map((colour, at) => s("stop", { offset: at / (colours.length - 1), "stop-color": colour })));
}

function stop({ dye }, at) {
  const place = s("g", { transform: `translate(${centreOf(at)} ${LEVEL})` });
  const fill = `url(#stop-${at})`;
  if (at === FIRM) place.append(s("path", { d: SHIELD, fill, stroke: "#fff", "stroke-width": 2.5 }), s("path", { d: STAR, fill: "#fff" }));
  else place.append(s("circle", { r: RADIUS, fill, stroke: "#fff", "stroke-width": 2.500 }), s("circle", { r: RADIUS - 4, fill: "none", stroke: dye[1], "stroke-opacity": 0.5 }));
  if (at === 1) place.append(s("path", { d: SPARKLE, fill: "#fff" }));
  return place;
}

function drawing() {
  const dyes = STAGES.map(({ dye }, at) => gradient(`stop-${at}`, { x1: 0, y1: 0, x2: 0.6, y2: 1 }, dye));
  const wayDye = gradient("way-dye", { gradientUnits: "userSpaceOnUse", x1: 0, x2: WIDTH, y1: 0, y2: 0 }, STAGES.map(({ dye }) => dye[0]));
  return s("svg", { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, "aria-hidden": "true" }, s("defs", {}, dyes, wayDye), path(WAY, "journey-way"), path(WAY, "journey-walkers"), STAGES.map(stop));
}

/** How many words sit at each stop. */
export function wordJourney(deck, cards) {
  const counts = stageCounts(deck, cards, STAGES.length);
  return h(
    "section",
    { class: "card stack journey" },
    h("div", { class: "row" }, h("h2", { class: "display md grow" }, "So'zlar qayerda turibdi"), icon("flag", { size: "sm" })),
    h("div", null, drawing(), h("ol", { class: "journey-stops" }, counts.map((amount, at) => h("li", null, STAGES[at].label, h("b", null, String(amount)))))),
  );
}
