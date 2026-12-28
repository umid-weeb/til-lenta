// Which language somebody learns: chosen by whoever adds them, changed later on
// their page, and by a teacher or the superadmin for themselves.

import { chooseCourse, isStaff, signedIn } from "../account.js";
import { COURSES, courseById } from "../core/courses.js";
import { h, toast } from "../lib/dom.js";
import { change } from "../staff.js";
import { cardHead } from "./cardhead.js";
import { attempt, statusLine } from "./forms.js";
import { segments } from "./parts.js";

const NAME = "O'rganadigan tili";
const CHOICES = Object.freeze(Object.values(COURSES).map(({ id, name }) => Object.freeze({ id, label: name })));
const KEPT = "Til almashsa, avvalgi tildagi natija o'chmaydi: qaytarilganda joyidan davom etadi.";

const block = (active, onPick, hint) => h("div", { class: "field" }, h("span", { class: "label", "aria-hidden": "true" }, NAME), segments(NAME, CHOICES, active, onPick), h("p", { class: "muted small" }, hint));

/**
 * The language of a new person, as a field of the form that adds them.
 * @param {{ course: string }} form  the form's own draft, which keeps the choice over a redraw
 * @param {() => void} redraw
 */
export const courseField = (form, redraw) => block(form.course, (id) => { form.course = id; redraw(); }, `Ilova o'quvchiga shu tilda ochiladi: so'zlar, darslar va AI ustoz ${courseById(form.course).name.toLowerCase()} bo'yicha.`);

/**
 * The language of somebody who is there already.
 * @param {{ id: string, course?: string }} account
 * @param {HTMLElement} status  where a refusal is told
 * @param {() => void} redraw
 */
export function coursePicker(account, status, redraw) {
  const active = courseById(account.course).id;
  const pick = async (id) => {
    if (id === active || !(await attempt(status, () => change("account_update", { id: account.id, course: id })))) return;
    toast(`Endi ${courseById(id).name.toLowerCase()}ni o'rganadi`);
    redraw();
  };
  return block(active, pick, KEPT);
}

/** A teacher or the superadmin studies too, and nobody is above them to choose. @returns {HTMLElement | null} */
export function ownCourse(redraw) {
  if (!isStaff()) return null;
  const active = courseById(signedIn().course).id;
  const status = statusLine();
  const pick = async (id) => {
    if (id === active || !(await attempt(status, () => chooseCourse(id)))) return;
    toast(`Endi ${courseById(id).name.toLowerCase()}ni o'rganasan`);
    redraw();
  };
  return h("section", { class: "card stack" }, cardHead({ mark: "book", dye: "violet", title: "Mening tilim", note: "Talaba holatida o'zing qaysi tilni o'rganasan" }), segments(NAME, CHOICES, active, pick), status, h("p", { class: "muted small" }, KEPT));
}
