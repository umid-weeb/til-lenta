// After sign-in a teacher or the superadmin chooses what to use the app as:
// the management panel, or a learner with their own progress.

import { MODE, ROLE, signedIn } from "../account.js";
import { APP_NAME } from "../config.js";
import { h, mount } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { sampleBand } from "./band.js";
import { displayName } from "./forms.js";

const PANELS = Object.freeze({
  [ROLE.superadmin]: { title: "Superadmin", note: "Ustozlar, guruhlar va barcha o'quvchilar nazorati" },
  [ROLE.teacher]: { title: "Ustoz paneli", note: "Guruhlaring va o'quvchilaring: kim dars qildi, kim qilmadi" },
});

function choice(mark, dye, title, note, onPick) {
  return h(
    "button",
    { class: "mission choice", onclick: onPick },
    h("span", { class: `ico ${dye}` }, icon(mark)),
    h("span", { class: "grow" }, h("span", { class: "name" }, title), h("span", { class: "muted small" }, note)),
    icon("chevronRight", { size: "sm" }),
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
      { class: "stack gate" },
      h("p", { class: "brand" }, APP_NAME),
      sampleBand(),
      h("h1", { class: "display" }, "Qaysi holatda kirasan?"),
      h("p", { class: "muted" }, `Salom, ${displayName(account)}. Keyin istagan payt almashtirsa bo'ladi: Akkaunt yoki Sozlama bo'limidan.`),
      h(
        "div",
        { class: "missions" },
        choice("shield", "indigo", panel.title, panel.note, () => onPick(MODE.staff)),
        choice("book", "ruby", "Talaba", "O'zim o'rganaman: o'z natijam va o'z darajam", () => onPick(MODE.learner)),
      ),
    ),
  );
}
