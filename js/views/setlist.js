// The settings as a list: groups of low rows on one white sheet. A row says what
// it is and how it stands now; what can be changed opens under it, in its place.

import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { foldable } from "./forms.js";

/** @typedef {{ mark: string, title: string, value?: string | Node }} RowHead  mark: an icon's name; value: how it stands now */

const rowMark = (mark) => h("span", { class: "badge-ico" }, icon(mark));

/**
 * @param {{ title?: string, dye: "violet" | "orange" | "blue" | "red", note?: string }} look  dye: the colour of all its marks; note: a quiet line under the sheet
 * @param {(Node | null)[]} rows
 * @returns {HTMLElement}
 */
export function rowGroup({ title = "", dye, note = "" }, rows) {
  return h(
    "section",
    { class: "set-group" },
    title ? h("h2", { class: "set-title" }, title) : null,
    h("div", { class: `set-rows paper ${dye}` }, rows),
    note ? h("p", { class: "set-note" }, note) : null,
  );
}

/** A row that opens under itself, and stays open over a redraw. @param {string} key  unique per row @param {RowHead} head */
export const foldRow = (key, { mark, title, value = "" }, ...body) => foldable(key, title, h("div", { class: "stack" }, body), { className: "set-row", mark, value });

/** A row that leads somewhere else. @param {RowHead & { note?: string, isBusy?: boolean, onclick: () => void }} row */
export function linkRow({ mark, title, note = "", isBusy = false, onclick }) {
  return h(
    "button",
    { class: "set-row set-line", type: "button", disabled: isBusy, onclick },
    rowMark(mark),
    h("span", { class: "grow" }, title, note ? h("span", { class: "set-sub" }, note) : null),
    icon("chevronRight", { size: "sm" }),
  );
}

/** A row with a switch. @param {RowHead & { note?: string, isOn: boolean, onChange: (isOn: boolean) => void }} row */
export function switchRow({ mark, title, note = "", isOn, onChange }) {
  return h(
    "label",
    { class: "set-row toggle" },
    rowMark(mark),
    h("span", { class: "grow" }, title, note ? h("span", { class: "set-sub" }, note) : null),
    h("input", { type: "checkbox", role: "switch", checked: isOn, onchange: (event) => onChange(event.target.checked) }),
  );
}
