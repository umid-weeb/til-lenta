// After sign-in a teacher or the superadmin chooses what to use the app as:
// the management panel, or a learner with their own progress.

import { MODE, ROLE, signedIn } from "../account.js";
import { h, mount } from "../lib/dom.js";
import { displayName } from "./forms.js";

const PANELS = Object.freeze({
  [ROLE.superadmin]: { title: "Superadmin", note: "Ustozlar, guruhlar va barcha o'quvchilar nazorati" },
  [ROLE.teacher]: { title: "Ustoz paneli", note: "Guruhlaring va o'quvchilaring: kim dars qildi, kim qilmadi" },
});

function choice(icon, title, note, onPick) {
  return h(
    "button",
    { class: "mission choice", onclick: onPick },
    h("span", { class: "ico", "aria-hidden": "true" }, icon),
    h("span", { class: "grow" }, h("span", { class: "name" }, title), h("span", { class: "muted small" }, note)),
  );
}

/** @param {(mode: string) => void} onPick */
export function renderModePick(view, onPick) {
  const account = signedIn();
  const panel = PANELS[account.role];
  mount(
    view,
    h(
      "section",
      { class: "stack" },
      h("p", { class: "eyebrow" }, `Salom, ${displayName(account)}`),
      h("h1", { class: "title" }, "Qaysi holatda kirasan?"),
      h(
        "div",
        { class: "missions" },
        choice("🛡️", panel.title, panel.note, () => onPick(MODE.staff)),
        choice("📚", "Talaba", "O'zim o'rganaman: o'z natijam va o'z darajam", () => onPick(MODE.learner)),
      ),
      h("p", { class: "muted small" }, "Keyin istagan payt almashtirsa bo'ladi: Akkaunt yoki Sozlama bo'limidan."),
    ),
  );
}
