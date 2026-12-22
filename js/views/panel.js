// The teacher's panel, top level: every group with today's picture.

import { ROLE, signedIn } from "../account.js";
import { groupTotals, readRoster } from "../core/summary.js";
import { dayNumber, dayToDate } from "../core/srs.js";
import { h, mount } from "../lib/dom.js";
import { change, loadOverview, staffState } from "../staff.js";
import { attempt, displayName, errorText, field, statusLine } from "./forms.js";
import { addStudent, renderGroup } from "./group.js";
import { handoverCard } from "./handover.js";
import { studentRow } from "./roster.js";
import { renderStudent } from "./student.js";

const OWN = "";
// Written out here: browsers do not all know Uzbek month and weekday names.
const MONTHS = Object.freeze(["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"]);
const WEEKDAYS = Object.freeze(["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"]);

/** The study day as the lists count it: "22-dekabr, seshanba". */
function dateText(day) {
  const date = dayToDate(day);
  return `${date.getUTCDate()}-${MONTHS[date.getUTCMonth()]}, ${WEEKDAYS[date.getUTCDay()]}`;
}

/** The "new group" form: whether it is open and what was typed. */
let draft = { isOpen: false, name: "", teacherId: OWN };

function share(part, whole) {
  return whole > 0 ? `${(100 * part) / whole}%` : "0%";
}

function groupCard(group, today, isAdmin) {
  const totals = groupTotals(readRoster(group.students, today));
  const line = totals.count === 0
    ? "Hali o'quvchi yo'q"
    : `Bugun: ${totals.done} qildi · ${totals.started} boshladi · ${totals.missing} qilmadi`;
  return h(
    "button",
    { class: "group", onclick: () => { location.hash = `guruhlar/g/${group.id}`; } },
    h("span", { class: "row" }, h("span", { class: "name grow" }, group.name), h("span", { class: "muted small" }, `${totals.count} o'quvchi`)),
    isAdmin ? h("span", { class: "muted small" }, `Ustoz: ${displayName(group.teacher)}`) : null,
    h(
      "span",
      { class: "daybar", "aria-hidden": "true" },
      h("i", { class: "done", style: `width:${share(totals.done, totals.count)}` }),
      h("i", { class: "started", style: `width:${share(totals.started, totals.count)}` }),
    ),
    h("span", { class: "small" }, line),
    h("span", { class: "muted small" }, `O'rtacha o'zlashtirish: ${totals.percent}%`),
  );
}

function teacherPicker(teachers) {
  return h(
    "div",
    { class: "field" },
    h("label", { for: "group-teacher" }, "Kimning guruhi"),
    h(
      "select",
      { id: "group-teacher", class: "input", onchange: (event) => { draft.teacherId = event.target.value; } },
      h("option", { value: OWN, selected: draft.teacherId === OWN }, "O'zimniki"),
      teachers.map((teacher) => h("option", { value: teacher.id, selected: draft.teacherId === teacher.id }, displayName(teacher))),
    ),
  );
}

function newGroup(teachers, isAdmin, redraw) {
  if (!draft.isOpen) {
    return h("button", { class: "btn block", onclick: () => { draft.isOpen = true; redraw(); } }, "+ Yangi guruh");
  }
  const status = statusLine();
  const submit = async (event) => {
    event.preventDefault();
    const params = { name: draft.name.trim(), ...(isAdmin && draft.teacherId !== OWN ? { teacher_id: draft.teacherId } : {}) };
    if (!(await attempt(status, () => change("group_create", params)))) return;
    draft = { isOpen: false, name: "", teacherId: OWN };
    redraw();
  };
  return h(
    "form",
    { class: "card stack", onsubmit: submit, novalidate: true },
    h("h2", { class: "title sm" }, "Yangi guruh"),
    field(draft, { label: "Guruh nomi", key: "name", placeholder: "masalan: 9-B yoki Dushanba 18:00" }),
    isAdmin && teachers.length > 0 ? teacherPicker(teachers) : null,
    status,
    h(
      "div",
      { class: "row" },
      h("button", { class: "btn grow", type: "submit" }, "Yaratish"),
      h("button", { class: "btn grow ghost", type: "button", onclick: () => { draft.isOpen = false; redraw(); } }, "Bekor"),
    ),
  );
}

function looseStudents(students, today, redraw) {
  return h(
    "section",
    { class: "stack" },
    h("h2", { class: "title sm" }, "Guruhsiz o'quvchilar"),
    students.length > 0
      ? h("div", { class: "people" }, readRoster(students, today).map(studentRow))
      : h("p", { class: "muted small" }, "Guruhga qo'shilmagan o'quvchi yo'q."),
    addStudent(null, redraw),
  );
}

function renderGroups(view) {
  const redraw = () => renderGroups(view);
  const { overview, error, isLoading } = staffState();
  const refresh = h("button", { class: "btn sm ghost", disabled: isLoading, onclick: loadOverview }, isLoading ? "…" : "↻ Yangilash");
  const heading = h(
    "header",
    { class: "row" },
    h("div", { class: "grow" }, h("h1", { class: "title" }, "Guruhlar"), h("p", { class: "muted small" }, `Bugun: ${dateText(dayNumber())}`)),
    refresh,
  );
  if (!overview) {
    mount(view, heading, error ? h("div", { class: "banner" }, errorText(error)) : h("p", { class: "muted" }, "Yuklanmoqda…"));
    return;
  }
  const today = dayNumber();
  const isAdmin = signedIn()?.role === ROLE.superadmin;
  mount(
    view,
    heading,
    error ? h("div", { class: "banner" }, `Yangilab bo'lmadi: ${errorText(error)}`) : null,
    handoverCard(redraw),
    overview.groups.length > 0
      ? h("section", { class: "groups" }, overview.groups.map((group) => groupCard(group, today, isAdmin)))
      : h("p", { class: "muted" }, "Hali guruh yo'q. Birinchisini yarat, keyin unga o'quvchi qo'shasan."),
    newGroup(overview.teachers, isAdmin, redraw),
    looseStudents(overview.loose, today, redraw),
  );
}

/** @param {string[]} path  what follows "guruhlar/" in the address: [], ["g", groupId] or ["s", studentId] */
export function renderPanel(view, path) {
  const [kind, id] = path;
  if (kind === "g" && id) renderGroup(view, id);
  else if (kind === "s" && id) renderStudent(view, id);
  else renderGroups(view);
}
