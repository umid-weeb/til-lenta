// The head of a page on the night sky: its title and a line under it. The first
// card of the page is given along, so that it hangs over the edge of the night.

import { h } from "../lib/dom.js";

/**
 * @param {{ title: string, note?: string | Node, isName?: boolean, back?: Node | null, aside?: Node | null }} head
 *   isName: the title is somebody's own words (a person, a group), set in the text face, which has every letter
 * @param {...(Node | Node[] | null)} children
 * @returns {HTMLElement}
 */
export function pageHead({ title, note = "", isName = false, back = null, aside = null }, ...children) {
  return h(
    "section",
    { class: "sky page-sky" },
    back,
    h("header", { class: "row page-head" }, h("div", { class: "grow" }, h("h1", { class: isName ? "title lg" : "serif page-title" }, title), note ? h("p", { class: "muted" }, note) : null), aside),
    children,
  );
}
