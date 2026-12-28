// The teacher's panel, top level: every group with today's picture.

import { ROLE, signedIn } from "../account.js";
import { MONTHS } from "../core/calendar.js";
import { groupTotals, percentText, readRoster } from "../core/summary.js";
import { dayNumber, dayToDate } from "../core/srs.js";
import { h, mount } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { change, loadOverview, staffState } from "../staff.js";
import { cardHead } from "./cardhead.js";
import { attempt, displayName, errorText, field, statusLine } from "./forms.js";
import { addStudent, renderGroup } from "./group.js";
import { handoverCard } from "./handover.js";
import { ownRow } from "./ownrow.js";
import { pageHead } from "./pagehead.js";
import { dayBar, studentRows } from "./roster.js";
import { renderStudent } from "./student.js";

const OWN = "";
// Written out here: browsers do not all know Uzbek weekday names.
const WEEKDAYS = Object.freeze(["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"]);

/** The study day as the lists count it: "22-dekabr, seshanba". */
function dateText(day) {
  const date = dayToDate(day);
  return `${date.getUTCDate()}-${MONTHS[date.getUTCMonth()]}, ${WEEKDAYS[date.getUTCDay()]}`;
}

/** The "new group" form: whether it is open and what was typed. */
let draft = { isOpen: false, name: "", teacherId: OWN };

function groupCard(group, today, isAdmin) {
  const totals = groupTotals(readRoster(group.students, today));
  const line = totals.count === 0
    ? "Hali o'quvchi yo'q"
    : `Bugun: ${totals.done} qildi · ${totals.started} boshladi · ${totals.missing} qilmadi`;
  const about = [`${totals.count} o'quvchi`, isAdmin ? `Ustoz: ${displayName(group.teacher)}` : ""].filter(Boolean).join(" · ");
  return h(
    "button",
    { class: "group", onclick: () => { location.hash = `guruhlar/g/${group.id}`; } },
    h("span", { class: "g-name" }, h("span", { class: "name" }, group.name), h("span", { class: "muted small" }, about)),
    h("span", { class: "g-pct" }, h("span", { class: "num" }, percentText(totals.percent)), h("span", { class: "muted small" }, "o'zlashtirish")),
    h("span", { class: "g-today" }, dayBar(totals), h("span", { class: "small" }, line)),
    icon("chevronRight", { size: "sm" }),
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

/** @param {boolean} isFirst  no group exists yet: making one is the thing to do on this screen */
function newGroup(teachers, isAdmin, isFirst, redraw) {
  if (!draft.isOpen) {
    return h("button", { class: isFirst ? "btn block" : "btn block line", onclick: () => { draft.isOpen = true; redraw(); } }, icon("plus"), "Yangi guruh");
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
    cardHead({ mark: "users", dye: "blue", title: "Yangi guruh" }),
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
    h("h2", { class: "card-title" }, "Guruhsiz o'quvchilar"),
    students.length > 0
      ? h("div", { class: "people" }, studentRows(readRoster(students, today)))
      : h("p", { class: "muted small" }, "Guruhga qo'shilmagan o'quvchi yo'q."),
    addStudent(null, students, redraw),
  );
}

/** The shape of a list while it is on its way. */
export function listSkeleton() {
  return h("div", { class: "skeleton", role: "status", "aria-label": "Yuklanmoqda" }, h("i", { class: "sk row" }), h("i", { class: "sk row" }), h("i", { class: "sk row" }));
}

function renderGroups(view) {
  const redraw = () => renderGroups(view);
  const { overview, error, isLoading } = staffState();
  const refresh = h("button", { class: "btn sm on-night", disabled: isLoading, onclick: loadOverview }, icon("refresh", { size: "sm" }), isLoading ? "Yangilanmoqda" : "Yangilash");
  const heading = (...children) => pageHead({ title: "Guruhlar", note: `Bugun: ${dateText(dayNumber())}`, aside: refresh }, children);
  if (!overview) {
    mount(view, heading(error ? h("div", { class: "banner bad paper", role: "alert" }, errorText(error)) : listSkeleton()));
    return;
  }
  const today = dayNumber();
  const isAdmin = signedIn()?.role === ROLE.superadmin;
  mount(
    view,
    heading(
      error ? h("div", { class: "banner bad paper", role: "alert" }, `Yangilab bo'lmadi: ${errorText(error)}`) : null,
      handoverCard(redraw),
      ownRow(redraw),
      overview.groups.length > 0
        ? h("section", { class: "groups", "aria-label": "Guruhlar" }, overview.groups.map((group) => groupCard(group, today, isAdmin)))
        : h("div", { class: "empty paper" }, h("p", { class: "title sm" }, "Hali guruh yo'q"), h("p", { class: "muted" }, "Birinchisini yarat, keyin unga o'quvchi qo'shasan. Har bir o'quvchining kunlari shu yerda ko'rinadi.")),
    ),
    newGroup(overview.teachers, isAdmin, overview.groups.length === 0, redraw),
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
