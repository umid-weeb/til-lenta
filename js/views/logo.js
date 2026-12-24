// The logo and the app's name beside it.

import { APP_NAME } from "../config.js";
import { MARK } from "../core/brand.js";
import { h } from "../lib/dom.js";

const SVG = "http://www.w3.org/2000/svg";

function outline(path, className) {
  const node = document.createElementNS(SVG, "path");
  node.setAttribute("d", path);
  node.setAttribute("class", className);
  return node;
}

function mark() {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", `0 0 ${MARK.width} ${MARK.height}`);
  svg.setAttribute("class", "logo");
  svg.setAttribute("aria-hidden", "true");
  const threads = MARK.threads.map(({ dye, path }) => {
    const thread = outline(path, `thread ${dye}`);
    thread.setAttribute("stroke-width", String(MARK.threadWidth));
    // Lengths count from 0 to 1, so the stylesheet can run the thread in without measuring it.
    thread.setAttribute("pathLength", "1");
    return thread;
  });
  svg.append(outline(MARK.letter, "letter"), ...threads);
  return svg;
}

/**
 * @param {string} [variant]  extra classes: "big" on the sign-in screens, "fresh" runs the thread in once
 * @param {object} [props]    further attributes of the element
 */
export function brandName(variant = "", props = {}) {
  return h("span", { class: variant ? `brand ${variant}` : "brand", ...props }, mark(), h("span", null, APP_NAME));
}
