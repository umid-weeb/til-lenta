// The teacher's panel, inside one group: who studied today, and adding students.

import { ROLE, signedIn } from "../account.js";
import { DEFAULT_COURSE, courseById } from "../core/courses.js";
import { groupTotals, percentText, readRoster } from "../core/summary.js";
import { dayNumber } from "../core/srs.js";
import { TEXT_DAYS } from "../core/talklog.js";
import { h, mount, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { change, findGroup, staffState } from "../staff.js";
import { ageField, ageTold } from "./agechoice.js";
import { START_DIAMONDS, startDiamonds } from "./diamondgift.js";
import { cardHead } from "./cardhead.js";
import { courseField } from "./coursepicker.js";
import { attempt, backLink, dangerButton, displayName, field, foldable, givenPasswordField, makePassword, statusLine } from "./forms.js";
import { handoverCard, showCredentials } from "./handover.js";
import { pageHead } from "./pagehead.js";
import { dayBar, studentRows } from "./roster.js";

const LOOSE = "loose";
const emptyDraft = (place = "", course = DEFAULT_COURSE.id) => ({ place, isAdding: false, name: "", username: "", password: "", diamonds: START_DIAMONDS, course, isAdult: false });

/** The "add a student" form: for which group it is, whether it is open, what was typed. */
let draft = emptyDraft();
/** The group name being edited, and for which group. */
let renaming = { id: "", name: "" };

function draftFor(place, course) {
  if (draft.place !== place) draft = emptyDraft(place, course);
  return draft;
}

function renamingOf(group) {
  if (renaming.id !== group.id) renaming = { id: group.id, name: group.name };
  return renaming;
}

/**
 * The "add a student" block: a button, then a form. Also used for students in no group.
 * @param {string | null} groupId
 * @param {object[]} classmates  who is there already: a new one most likely learns the language of the last
 */
export function addStudent(groupId, classmates, redraw) {
  const place = groupId ?? LOOSE;
  const usual = courseById(classmates.at(-1)?.course).id;
  const current = draftFor(place, usual);
  if (!current.isAdding) {
    return h("button", { class: "btn block ghost", onclick: () => { draft = { ...current, isAdding: true, password: makePassword(ROLE.student), course: usual }; redraw(); } }, icon("plus"), "O'quvchi qo'shish");
  }
  const status = statusLine();
  const submit = async (event) => {
    event.preventDefault();
    const account = { role: ROLE.student, name: current.name.trim(), username: current.username.trim().toLowerCase(), password: current.password };
    const isDone = await attempt(status, () => change("account_create", { ...account, diamonds: current.diamonds, course: current.course, group_id: groupId, ...ageTold(current) }));
    if (!isDone) return;
    showCredentials(account);
    draft = emptyDraft(place, current.course);
    redraw();
  };
  return h(
    "form",
    { class: "card stack", onsubmit: submit, novalidate: true },
    cardHead({ mark: "user", dye: "green", title: "Yangi o'quvchi" }),
    field(current, { label: "Ismi", key: "name", placeholder: "Ali Valiyev" }),
    field(current, { label: "Username", key: "username", placeholder: "ali.valiyev", hint: "Shu bilan kiradi: lotin harflari, raqam, nuqta." }),
    givenPasswordField(current, "password", ROLE.student, redraw),
    courseField(current, redraw),
    ageField(current, redraw),
    startDiamonds(current),
    h("p", { class: "muted small" }, `Suhbatda o'quvchining ovozi gapirayotgan paytidayoq telefonidan to'g'ridan-to'g'ri Google Gemini xizmatiga boradi. Suhbat matni ${TEXT_DAYS} kun saqlanadi, uni ilova egasi o'qiydi. Yosh o'quvchining ota-onasiga aytib qo'y.`),
    status,
    h(
      "div",
      { class: "row" },
      h("button", { class: "btn grow", type: "submit" }, "Qo'shish"),
      h("button", { class: "btn grow ghost", type: "button", onclick: () => { Object.assign(current, { isAdding: false, isAdult: false }); redraw(); } }, "Bekor"),
    ),
  );
}

function settings(group, redraw) {
  const current = renamingOf(group);
  const status = statusLine();
  const rename = async (event) => {
    event.preventDefault();
    if (!(await attempt(status, () => change("group_update", { id: group.id, name: current.name.trim() })))) return;
    toast("Nomi o'zgardi");
    redraw();
  };
  const remove = async () => {
    if (await attempt(status, () => change("group_update", { id: group.id, delete: true }))) location.hash = "guruhlar";
  };
  return foldable(
    `group:${group.id}`,
    "Guruh sozlamalari",
    h(
      "form",
      { class: "stack spaced", onsubmit: rename, novalidate: true },
      field(current, { label: "Guruh nomi", key: "name" }),
      h("button", { class: "btn block ghost", type: "submit" }, "Nomini saqlash"),
      status,
      dangerButton(`group:${group.id}`, "Guruhni o'chirish", "Ha, o'chirilsin", remove, redraw),
      h("p", { class: "muted small" }, "O'quvchilar va ularning natijalari o'chmaydi: ular guruhsiz bo'lib qoladi."),
    ),
    { mark: "sliders", dye: "violet" },
  );
}

/** Today in the group, in one line to read first and one thread to glance at. */
function today(totals) {
  return h(
    "section",
    { class: "card stack tight brief" },
    h("p", { class: "brief-line" }, h("b", { class: "display" }, String(totals.done)), ` / ${totals.count} bugun qildi`),
    dayBar(totals),
    h("p", { class: "muted small" }, `${totals.started} boshladi · ${totals.missing} qilmadi · o'rtacha o'zlashtirish ${percentText(totals.percent)}`),
  );
}

export function renderGroup(view, groupId) {
  const redraw = () => renderGroup(view, groupId);
  const group = findGroup(groupId);
  if (!group) {
    const text = staffState().overview ? "Bu guruh topilmadi." : "Yuklanmoqda…";
    mount(view, pageHead({ title: "Guruhlar", back: backLink("Guruhlar", "guruhlar"), note: text }));
    return;
  }
  const roster = readRoster(group.students, dayNumber());
  const totals = groupTotals(roster);
  const isAdmin = signedIn()?.role === ROLE.superadmin;
  mount(
    view,
    pageHead(
      { title: group.name, isName: true, back: backLink("Guruhlar", "guruhlar"), note: isAdmin ? `Ustoz: ${displayName(group.teacher)}` : "" },
      handoverCard(redraw),
      totals.count > 0 ? today(totals) : null,
    ),
    roster.length > 0
      ? h("section", { class: "people", "aria-label": "O'quvchilar" }, studentRows(roster))
      : h("div", { class: "empty" }, h("p", { class: "title sm" }, "Bu guruhda hali o'quvchi yo'q"), h("p", { class: "muted" }, "Pastdagi tugma bilan qo'sh: har biriga username va parol beriladi.")),
    addStudent(group.id, group.students, redraw),
    settings(group, redraw),
  );
}
