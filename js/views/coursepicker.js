// Which language somebody learns: said by whoever adds them, changed later on
// their page, and by everybody for themselves, whenever they like.

import { chooseCourse, isCourseSure, signedIn } from "../account.js";
import { ApiError } from "../api.js";
import { courseNow, readCourse } from "../app.js";
import { COURSES, courseById } from "../core/courses.js";
import { isLiveCard } from "../core/live.js";
import { h, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { openSheet } from "../lib/sheet.js";
import { change } from "../staff.js";
import { space } from "../store.js";
import { askWhatTheyKnow } from "../teachers-know.js";
import { attempt, statusLine } from "./forms.js";
import { segments } from "./parts.js";
import { foldRow } from "./setlist.js";

const NAME = "O'rganadigan tili";
const OWN_NAME = "O'rganadigan tilim";
const CHOICES = Object.freeze(Object.values(COURSES).map(({ id, name }) => Object.freeze({ id, label: name })));
const KEPT = "Til almashsa, avvalgi tildagi natija o'chmaydi: qaytarilganda joyidan davom etadi.";
const OWN_KEPT = "Istagan payt almashtir. Har tilning so'zlari va ketma-ket kunlari alohida saqlanadi, olmoslar umumiy.";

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

let isSwitching = false;

/** The lessons come first: without a network nobody is left between two languages. @throws {ApiError} */
async function learn(id) {
  try {
    await readCourse(id);
  } catch {
    throw new ApiError("unavailable");
  }
  await chooseCourse(id);
  askWhatTheyKnow({ isForced: true }); // the teachers keep a card for each language
}

/** @param {string} id @param {HTMLElement} status  where a refusal is told @returns {Promise<boolean>} whether that language is learned now */
async function switchTo(id, status) {
  if (isSwitching) return false;
  // After an answer that was lost the server may have the other language: then the one that is shown is told to it again.
  if (id === courseById(signedIn().course).id && isCourseSure()) return true;
  isSwitching = true;
  try {
    const isDone = await attempt(status, () => learn(id));
    if (!isDone) return false;
    const active = document.activeElement;
    if (active?.matches("input, textarea")) active.blur(); // a page is not drawn anew under somebody who types, see render() in main.js
    toast(`Endi ${courseById(id).name.toLowerCase()}ni o'rganasan`);
    return true;
  } finally {
    isSwitching = false;
  }
}

/** The learner's own language as a row of the settings; the page is drawn anew once it has changed (js/main.js). @returns {HTMLElement | null} */
export function ownCourse() {
  if (!signedIn()) return null;
  const active = courseById(signedIn().course);
  const status = statusLine("own-course");
  return foldRow("own-course", { mark: "flag", title: OWN_NAME, value: active.name }, segments(OWN_NAME, CHOICES, active.id, (id) => switchTo(id, status)), status, h("p", { class: "muted small" }, OWN_KEPT));
}

function progressIn(id) {
  const words = Object.keys(space(id).cards).filter((cardId) => !isLiveCard(cardId)).length;
  return words > 0 ? `${words} so'z` : "Yangi";
}

function choice({ id, name, hello, lang }, status, close) {
  const isActive = id === courseById(signedIn().course).id;
  const pick = async () => { if (await switchTo(id, status)) close(); };
  return h(
    "button",
    { class: "row-button deck-row course-row", type: "button", "aria-pressed": String(isActive), onclick: pick },
    h("span", { class: "deck-tick" }, isActive ? icon("check") : null),
    h("span", { class: "grow" }, name, h("span", { class: "muted small", lang }, hello)),
    h("span", { class: "muted small" }, progressIn(id)),
  );
}

function openChoice() {
  const status = statusLine();
  openSheet("Qaysi tilni o'rganasan?", (close) => [
    h("div", { class: "deck-rows", role: "group", "aria-label": OWN_NAME }, Object.values(COURSES).map((course) => choice(course, status, close))),
    status,
    h("p", { class: "muted small" }, OWN_KEPT),
  ]);
}

/** The language on the home page; a press opens the choice. @returns {HTMLElement | null}  null where nobody is signed in */
export function courseChip() {
  if (!signedIn()) return null;
  const { name } = courseNow();
  return h("button", { class: "chip course-chip", type: "button", "aria-haspopup": "dialog", "aria-label": `${name}: tilni almashtirish`, onclick: openChoice }, name, icon("chevronRight"));
}
