// How a card of the settings opens: a coloured mark, its name, a line under
// it and a badge at the right; and the folds inside such cards.

import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

/**
 * @param {{ mark: string, dye: string, title: string, note?: string | Node, badge?: Node | null }} head  mark: an icon's name; dye: a colour of .badge-ico
 * @returns {HTMLElement}
 */
export function cardHead({ mark, dye, title, note = "", badge = null }) {
  return h(
    "header",
    { class: note ? "card-head named" : "card-head" },
    h("span", { class: `badge-ico ${dye}` }, icon(mark)),
    h("h2", { class: "card-title grow" }, title),
    badge,
    note ? h("p", { class: "muted small" }, note) : null,
  );
}

/** Folds that were opened or closed by hand, so that a redraw leaves them as they are. */
const folds = new Map();

/** For a <details> that has to stay as the learner left it. @param {string} key  unique per fold */
export const keptOpen = (key, isOpen = false) => ({ open: folds.get(key) ?? isOpen, ontoggle: (event) => folds.set(key, event.target.open) });

/**
 * @param {string} key  unique per fold
 * @param {{ mark: string, title: string, note?: string, isOpen?: boolean }} head  isOpen: how it stands until it is touched
 * @param {...(Node | string | null)} children
 * @returns {HTMLElement}
 */
export function fold(key, { mark, title, note = "", isOpen = false }, ...children) {
  return h(
    "details",
    { class: "fold", ...keptOpen(key, isOpen) },
    h("summary", null, h("span", { class: "fold-mark" }, icon(mark)), h("span", { class: "grow" }, h("b", null, title), note ? h("span", { class: "muted small" }, note) : null)),
    h("div", { class: "fold-body stack" }, children),
  );
}
