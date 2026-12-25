// The miner, drawn in parts: the arms swing the pickaxe, the head and body
// follow, and the lamp lights the ground ahead. Moved by css/mine.css.

import { s } from "../lib/svg.js";

const shape = (d, fill, more = {}) => s("path", { d, fill, ...more });
const line = (d, stroke, width) => s("path", { d, fill: "none", stroke, "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round" });
const stops = (...pairs) => pairs.map(([offset, colour]) => s("stop", { offset, "stop-color": colour }));
const fade = (id, x2, y2, ...pairs) => s("linearGradient", { id, x1: 0, y1: 0, x2, y2 }, ...stops(...pairs));

/** One miner on a page, so the names of its colours cannot clash. */
const paints = () =>
  s(
    "defs",
    {},
    fade("miner-helmet", 0.4, 1, [0, "#ffe35a"], [0.55, "#ffbf1f"], [1, "#e08a06"]),
    fade("miner-skin", 0.3, 1, [0, "#ffdcb8"], [1, "#f0a676"]),
    fade("miner-cloth", 0.4, 1, [0, "#6a7ba4"], [1, "#35405f"]),
    fade("miner-shirt", 0.4, 1, [0, "#c0703a"], [1, "#7c3c17"]),
    fade("miner-steel", 1, 0.6, [0, "#f2f5ff"], [0.5, "#b9c2dc"], [1, "#7a86a8"]),
    s("radialGradient", { id: "miner-beam", cx: 0, cy: 0.5, r: 1 }, ...stops([0, "#fff3c4"], [1, "#ffd36a"]).map((stop, at) => { stop.setAttribute("stop-opacity", at === 0 ? 0.75 : 0); return stop; })),
  );

const legs = () =>
  s(
    "g",
    { class: "miner-legs" },
    shape("M27 55c-1 5-5 9-9 12l6 4c5-3 9-8 11-14z", "#2d3754"),
    shape("M14.500 66.500c2-1.500 5-1 7 .7l3.500 3c1 .9.500 2.800-1 2.800H14c-1.400 0-2.200-1.200-1.800-2.500z", "#4a2a16"),
    shape("M31 54c3 5 6 8 7 13l8-1c0-6-3-11-8-15z", "url(#miner-cloth)"),
    shape("M37.500 66.500 46 65.500c1 1.500 2.500 2.200 5 2.800 1.600.4 2.400 1.700 2.200 3.200 0 .9-.7 1.500-1.600 1.500H39c-1 0-1.700-.7-1.700-1.700z", "#5b3519"),
  );

const body = () =>
  s(
    "g",
    {},
    shape("M20 40c1-4 5-6 10-6s10 3 10.500 8L41 57c-6 3-15 3-20 0z", "url(#miner-shirt)"),
    shape("M23 43h14l3.500 2 .5 12c-6 3-15 3-20 0l.5-12z", "url(#miner-cloth)"),
    line("M24.500 35.500 25 44M35.500 35.500 35 44", "#4a5779", 2.6),
    s("circle", { cx: 25.500, cy: 45, r: 1.2, fill: "#ffc62e" }),
    s("circle", { cx: 34.500, cy: 45, r: 1.2, fill: "#ffc62e" }),
    line("M21.200 54.500c6 2.200 13.500 2.200 19.600 0", "#2a1a10", 2.6),
  );

const head = () =>
  s(
    "g",
    { class: "miner-head" },
    s("circle", { cx: 30, cy: 24.500, r: 11.500, fill: "url(#miner-skin)" }),
    s("circle", { cx: 19.500, cy: 26, r: 2.7, fill: "#f0a676" }),
    s("ellipse", { cx: 28.500, cy: 25, rx: 2.5, ry: 3.1, fill: "#fff" }),
    s("ellipse", { cx: 36.500, cy: 25, rx: 2.2, ry: 3, fill: "#fff" }),
    s("circle", { cx: 29.400, cy: 25.400, r: 1.6, fill: "#2a160c" }),
    s("circle", { cx: 37.200, cy: 25.400, r: 1.5, fill: "#2a160c" }),
    s("circle", { cx: 30, cy: 24.700, r: 0.55, fill: "#fff" }),
    s("circle", { cx: 37.800, cy: 24.700, r: 0.5, fill: "#fff" }),
    line("M29.500 31.200c1.800 1.800 4.800 1.900 6.700.1", "#8a3d1c", 1.4),
    s("ellipse", { cx: 25, cy: 30, rx: 2.1, ry: 1.3, fill: "#f58a68", opacity: 0.6 }),
    shape("M16.500 20.500C16.500 11 22.500 6 30 6s13.500 5 13.500 14.500z", "url(#miner-helmet)"),
    shape("M27.500 6.200h5.500l1 14.300h-7.500z", "#fff2a8", { opacity: 0.55 }),
    shape("M14.500 19.500h30.500c1.400 0 2 .8 2 1.700s-.7 1.700-2 1.700h-30.500c-1.200 0-2-.8-2-1.700s.8-1.700 2-1.700z", "#e89a10"),
    s("circle", { cx: 40, cy: 14.500, r: 4.6, fill: "#7a5a1c" }),
    s("circle", { cx: 40.600, cy: 14.500, r: 3.3, fill: "#fffbe2" }),
  );

const arms = () =>
  s(
    "g",
    { class: "miner-arms" },
    line("M30 45 56 27.500", "#6e3d1c", 3.4),
    line("M31 44 55 28", "#a8683a", 1.2),
    shape("M44.500 11.500c9.500 1 17 5.500 20.300 12 2.600 5.300 2.800 11.500.7 18-1-6.300-3.300-10.700-6.800-14.200l-3.500 2.400-4.500-6.600 3.400-2.400c-2.300-3.600-5.500-6.700-9.600-9.200z", "url(#miner-steel)"),
    line("M47.500 13c7.500 1.500 13 5.300 15.500 11", "#ffffff", 0.9),
    line("M27 40.500c2 4 6 5.500 10 3.500", "url(#miner-shirt)", 6),
    line("M34 38.500c3 2 6 2.500 9.500.6", "url(#miner-shirt)", 5.5),
    s("circle", { cx: 38, cy: 41.500, r: 3.2, fill: "url(#miner-skin)" }),
    s("circle", { cx: 45, cy: 36.500, r: 3.2, fill: "url(#miner-skin)" }),
  );

/** @returns {SVGElement} */
export function miner() {
  return s(
    "svg",
    { class: "miner", viewBox: "0 0 76 74", "aria-hidden": "true" },
    paints(),
    s("path", { class: "miner-beam", d: "M42 14.500 76 2v40z", fill: "url(#miner-beam)" }),
    legs(),
    s("g", { class: "miner-upper" }, body(), head(), arms()),
  );
}
