// The ribbon, drawn: one stripe a day, each stripe four threads whose ends are
// cut at slightly different lengths, the way ikat silk feathers at a colour change.

import { STRIPE } from "../core/ribbon.js";
import { h } from "../lib/dom.js";

const SVG = "http://www.w3.org/2000/svg";
const STRIPE_WIDTH = 13;
const HEIGHT = 124;
const THREADS = 4;
const THREAD_OVERLAP = 0.06;
/** Where each of a stripe's four threads starts and ends, before the day's own unevenness. */
const THREAD_ENDS = Object.freeze([[12, 108], [3, 121], [16, 110], [7, 115]]);
const UNEVEN = 5;
/** A day not woven yet is bare warp: the same four threads, thin, with air between them. */
const WARP_INSET = 10;
const WARP_WIDTH = 0.34;
/** The sign-in screen's piece of cloth: a pattern, not anybody's days. */
const SAMPLE = Object.freeze(["full", "full", "min", "full", "knot", "frozen", "full", "min", "full", "full", "knot", "full"]);

/** The same day always frays the same way: a number from 0 to 1 out of the day and the thread. */
function fray(day, thread) {
  const mixed = Math.imul(day + 1, 73856093) ^ Math.imul(thread + 1, 19349663);
  return ((mixed >>> 0) % 1000) / 1000;
}

function threadRect(index, thread, day, isWoven) {
  const [top, bottom] = THREAD_ENDS[thread];
  const inset = isWoven ? 0 : WARP_INSET;
  const y = top + inset + fray(day, thread) * UNEVEN;
  const end = bottom - inset - fray(day, thread + THREADS) * UNEVEN;
  const slot = STRIPE_WIDTH / THREADS;
  const width = isWoven ? slot + THREAD_OVERLAP : slot * WARP_WIDTH;
  const rect = document.createElementNS(SVG, "rect");
  rect.setAttribute("x", (index * STRIPE_WIDTH + thread * slot + (isWoven ? 0 : (slot - width) / 2)).toFixed(2));
  rect.setAttribute("y", y.toFixed(1));
  rect.setAttribute("width", width.toFixed(2));
  rect.setAttribute("height", (end - y).toFixed(1));
  return rect;
}

function stripeGroup(stripe, index) {
  const isWoven = stripe.kind !== STRIPE.ahead;
  const group = document.createElementNS(SVG, "g");
  group.setAttribute("class", stripe.isToday ? `${stripe.kind} today` : stripe.kind);
  for (let thread = 0; thread < THREADS; thread += 1) group.append(threadRect(index, thread, stripe.day, isWoven));
  return group;
}

/**
 * @param {{ day: number, kind: string, isToday: boolean }[]} stripes
 * @param {object} [options]
 * @param {string} [options.label]    what a screen reader says instead of the picture
 * @param {string} [options.variant]  extra class: "wide" bleeds to the screen's edges, "fresh" weaves today's stripe in
 * @param {boolean} [options.marksToday]  a tick under today's stripe
 */
export function band(stripes, { label = "", variant = "", marksToday = false } = {}) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", `0 0 ${stripes.length * STRIPE_WIDTH} ${HEIGHT}`);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  svg.append(...stripes.map(stripeGroup));
  const todayAt = stripes.findIndex((stripe) => stripe.isToday);
  const tick = marksToday && todayAt >= 0
    ? h("i", { class: "now", style: `left: ${(((todayAt + 0.5) / stripes.length) * 100).toFixed(2)}%`, "aria-hidden": "true" })
    : null;
  // A span, so that a ribbon can sit inside a button.
  return h("span", { class: variant ? `band ${variant}` : "band", role: label ? "img" : null, "aria-label": label || null }, svg, tick);
}

/** A short piece of the cloth for screens that have no days to show. */
export function sampleBand() {
  return band(SAMPLE.map((kind, index) => ({ day: index + 7, kind, isToday: false })));
}
