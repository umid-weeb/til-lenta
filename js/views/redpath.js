// Thirty days as a line of dots under the top row, with the red diamond at the
// end. Every finished day lights the next dot. A tap says what is still missing.

import { DAYS_IN_PATH, EXTRAS_IN_PATH, redPath } from "../core/diamonds.js";
import { PATH_BOX, dots, lineThrough, pointAt } from "../core/pathshape.js";
import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { openSheet } from "../lib/sheet.js";
import { path, s } from "../lib/svg.js";
import { ledgerRow } from "./parts.js";

const POINTS = dots(DAYS_IN_PATH);
/** After this day a small crown says that the stone is near. */
const CROWN_AT = 26;
const CROWN = "M-5 3-6-3-2.600-.6 0-4.600 2.600-.6 6-3 5 3z";

function dot({ x, y }, day, steps) {
  const kind = day < steps ? "path-dot lit" : day === steps ? "path-dot next" : "path-dot";
  return s("circle", { class: kind, cx: x.toFixed(1), cy: y.toFixed(1), r: day < steps ? 2.7 : day === steps ? 2.6 : 1.8 });
}

function drawing(steps) {
  const crown = pointAt(CROWN_AT / DAYS_IN_PATH);
  return s(
    "svg",
    { class: "path-line", viewBox: `0 0 ${PATH_BOX.width} ${PATH_BOX.height}`, "aria-hidden": "true" },
    path(lineThrough([...POINTS, pointAt(1)]), "path-ahead"),
    path(lineThrough(POINTS.slice(0, steps)), "path-walked"),
    ...POINTS.map((point, day) => dot(point, day, steps)),
    s("path", { class: "path-crown", d: CROWN, transform: `translate(${crown.x.toFixed(1)} ${(crown.y - 9).toFixed(1)})` }),
  );
}

function explain({ steps, extras, red }) {
  openSheet("Qizil olmos", (close) => [
    h("div", { class: "row" }, h("img", { class: "pic", src: "img/gem-red.svg", width: 56, alt: "" }), h("p", { class: "grow" }, "30 kunlik yo'lning mukofoti. Har kuni barcha vazifalarni bajarsang, bitta qadam yurasan. O'tkazib yuborilgan kun yo'lni buzmaydi.")),
    h(
      "dl",
      { class: "ledger" },
      ledgerRow("Bajarilgan kunlar", `${steps} / ${DAYS_IN_PATH}`),
      ledgerRow("Qo'shimcha ishlangan kunlar", `${Math.min(extras, EXTRAS_IN_PATH)} / ${EXTRAS_IN_PATH}`),
      red > 0 ? ledgerRow("Olingan qizil olmoslar", red) : null,
    ),
    h("p", { class: "muted small" }, "Qo'shimcha ish: tungi takror, qo'shiq, jins mashqi, ustoz bilan suhbat yoki rejadan ortiq yangi so'z."),
    h("button", { class: "btn block deep", onclick: close }, "Tushunarli"),
  ]);
}

/** @param days  the word list's saved days  @param {number} today */
export function redPathLine(days, today) {
  const way = redPath(days, today);
  return h(
    "button",
    { class: "red-path", type: "button", onclick: () => explain(way), "aria-label": `Qizil olmos yo'li: ${DAYS_IN_PATH} kundan ${way.steps} tasi bajarildi. Batafsil` },
    drawing(way.steps),
    h("span", { class: "red-goal", "aria-hidden": "true" }, h("img", { class: "pic", src: "img/gem-red.svg", alt: "" }), h("span", null, "qizil olmos"), h("small", null, "30 kun mukofoti")),
  );
}
