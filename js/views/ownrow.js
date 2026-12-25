// The signed-in teacher's or superadmin's own study, on the mode chooser and in
// the panel. Without it somebody who signs in on another device lands among
// other people's numbers and takes their own results for lost.

import { MODE } from "../account.js";
import { currentDay, currentDeck, deckById, isReady } from "../app.js";
import { BUILTIN_DECK_ID } from "../core/decks.js";
import { isSwitching, switchMode } from "../leaving.js";
import { h, mount } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

/**
 * How far they are, by the same count as their results page; the course speaks
 * for a word list in which nothing has been learned yet.
 * @returns {string} "26 so'z o'rganilgan, 3 kun ketma-ket"; empty for somebody who has not studied
 */
export function ownLine() {
  if (!isReady()) return "";
  const studied = [currentDeck(), deckById(BUILTIN_DECK_ID)].map((deck) => currentDay(new Date(), deck)).find((day) => day.learnedCount > 0);
  if (!studied) return "";
  const { learnedCount, streak } = studied;
  return `${learnedCount} so'z o'rganilgan${streak.streak > 0 ? `, ${streak.streak} kun ketma-ket` : ""}`;
}

function row(redraw) {
  const line = ownLine();
  if (!line) return null;
  return h(
    "button",
    { class: "row-button paper own-row", type: "button", disabled: isSwitching(), onclick: () => { switchMode(MODE.learner); redraw(); } },
    icon("book"),
    h("span", { class: "grow" }, "Mening natijam", h("span", { class: "muted small" }, line)),
    icon("chevronRight", { size: "sm" }),
  );
}

/** The row on the page now, and how to draw it anew where it stands. */
let shown = null;

/**
 * The row above the groups; nothing for somebody who does not study.
 * @param {() => void} redraw  redraws the page the row is on
 * @returns {HTMLElement}
 */
export function ownRow(redraw) {
  const place = h("div", { class: "own-place" });
  const paint = () => mount(place, row(redraw));
  paint();
  shown = { place, paint };
  return place;
}

/**
 * Bring the row up to date by itself: a redraw of the page would wipe the message under a form.
 * @returns {boolean} false when the page on screen has no such row
 */
export function refreshOwnRow() {
  if (!shown?.place.isConnected) return false;
  shown.paint();
  return true;
}
