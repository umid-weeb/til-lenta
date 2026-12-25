// After sign-in a teacher or the superadmin chooses what to use the app as:
// the management panel, or a learner with their own progress.

import { MODE, ROLE, signedIn } from "../account.js";
import { h, mount } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { brandName } from "./logo.js";
import { ownLine } from "./ownrow.js";
import { waveform } from "./waveform.js";

const PANELS = Object.freeze({
  [ROLE.superadmin]: { title: "Superadmin", note: "Ustozlar, guruhlar va barcha o'quvchilar nazorati" },
  [ROLE.teacher]: { title: "Ustoz paneli", note: "Guruhlaring va o'quvchilaring: kim dars qildi, kim qilmadi" },
});

function role(mark, kind, title, note, onPick) {
  return h(
    "button",
    { class: `role ${kind}`, onclick: onPick },
    h("span", { class: "role-mark" }, icon(mark)),
    h("span", null, h("span", { class: "title" }, title), h("span", { class: "muted small" }, note)),
    h("span", { class: "role-go" }, icon("chevronRight")),
  );
}

/** @param {(mode: string) => void} onPick */
export function renderModePick(view, onPick) {
  const panel = PANELS[signedIn().role];
  mount(
    view,
    h(
      "section",
      { class: "roles" },
      brandName("big"),
      waveform(),
      h("h1", { class: "sr-only" }, "Qaysi holatda kirasan?"),
      role("shield", "staff-role", panel.title, panel.note, () => onPick(MODE.staff)),
      role("book", "learner-role", "Talaba", ownLine() || "O'zim o'rganaman: o'z natijam va o'z darajam", () => onPick(MODE.learner)),
    ),
  );
}
