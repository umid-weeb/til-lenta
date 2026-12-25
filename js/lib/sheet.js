// A panel that comes up from the foot of the screen for one question or one
// list. The browser's own dialog keeps the focus inside, and Escape closes it.

import { h } from "./dom.js";
import { icon } from "./icons.js";

/** Told to the document when a panel is gone, for whatever it was lying over. */
export const SHEET_CLOSED_EVENT = "sheet:closed";

export const isSheetOpen = () => document.querySelector("dialog.sheet[open]") !== null;

/**
 * @param {string} title
 * @param {(close: () => void) => (Node | null)[]} fill  what stands under the title
 * @param {{ onClose?: () => void }} [options]  onClose: called whichever way the panel goes
 * @returns {() => void} closes it
 */
export function openSheet(title, fill, { onClose = () => {} } = {}) {
  const close = () => sheet.close();
  const sheet = h(
    "dialog",
    {
      class: "sheet",
      "aria-label": title,
      onclose: () => {
        sheet.remove();
        onClose();
        document.dispatchEvent(new CustomEvent(SHEET_CLOSED_EVENT));
      },
      onclick: (event) => { if (event.target === sheet) close(); }, // beside the panel
    },
    h("div", { class: "sheet-in stack" }, h("div", { class: "row" }, h("h2", { class: "title grow" }, title), h("button", { class: "x", type: "button", "aria-label": "Yopish", onclick: close }, icon("close"))), fill(close)),
  );
  document.body.append(sheet);
  sheet.showModal();
  return close;
}
