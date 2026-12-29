// The superadmin's list of teachers: add one, see their groups, manage the account.

import { ROLE } from "../account.js";
import { h, mount } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { change, findTeacher, staffState } from "../staff.js";
import { ageField, agePicker, ageTold } from "./agechoice.js";
import { START_DIAMONDS, diamondGift, startDiamonds } from "./diamondgift.js";
import { cardHead } from "./cardhead.js";
import { attempt, avatar, backLink, displayName, errorText, field, givenPasswordField, makePassword, statusLine } from "./forms.js";
import { handoverCard, showCredentials } from "./handover.js";
import { manageAccount } from "./manage.js";
import { pageHead } from "./pagehead.js";
import { listSkeleton } from "./panel.js";
import { talkLimitFor } from "./talklimit.js";
import { talkLog } from "./talklog.js";

const emptyDraft = () => ({ isOpen: false, name: "", username: "", password: "", diamonds: START_DIAMONDS, isAdult: false });

/** The "new teacher" form: whether it is open and what was typed. */
let draft = emptyDraft();

function teacherRow(teacher) {
  return h(
    "button",
    { class: `person${teacher.disabled ? " off" : ""}`, onclick: () => { location.hash = `ustozlar/t/${teacher.id}`; } },
    avatar(teacher),
    h(
      "span",
      { class: "grow" },
      h("span", { class: "name" }, displayName(teacher), teacher.disabled ? h("span", { class: "tag" }, "bloklangan") : null),
      h("span", { class: "muted small" }, `@${teacher.username} · ${teacher.groups} guruh · ${teacher.students} o'quvchi`),
    ),
    icon("chevronRight", { size: "sm" }),
  );
}

/** @param {boolean} isFirst  no teacher exists yet: adding one is the thing to do on this screen */
function newTeacher(isFirst, redraw) {
  if (!draft.isOpen) {
    return h("button", { class: isFirst ? "btn block" : "btn block line", onclick: () => { draft = { ...draft, isOpen: true, password: makePassword(ROLE.teacher) }; redraw(); } }, icon("plus"), "Ustoz qo'shish");
  }
  const status = statusLine();
  const submit = async (event) => {
    event.preventDefault();
    const account = { role: ROLE.teacher, name: draft.name.trim(), username: draft.username.trim().toLowerCase(), password: draft.password };
    if (!(await attempt(status, () => change("account_create", { ...account, diamonds: draft.diamonds, ...ageTold(draft) }), ROLE.teacher))) return;
    showCredentials(account);
    draft = emptyDraft();
    redraw();
  };
  return h(
    "form",
    { class: "card stack", onsubmit: submit, novalidate: true },
    cardHead({ mark: "cap", dye: "violet", title: "Yangi ustoz" }),
    field(draft, { label: "Ismi", key: "name", placeholder: "Dilnoza Karimova" }),
    field(draft, { label: "Username", key: "username", placeholder: "dilnoza", hint: "Shu bilan kiradi: lotin harflari, raqam, nuqta." }),
    givenPasswordField(draft, "password", ROLE.teacher, redraw),
    ageField(draft, redraw),
    startDiamonds(draft),
    status,
    h(
      "div",
      { class: "row" },
      h("button", { class: "btn grow", type: "submit" }, "Qo'shish"),
      h("button", { class: "btn grow ghost", type: "button", onclick: () => { draft = { ...draft, isOpen: false, isAdult: false }; redraw(); } }, "Bekor"),
    ),
  );
}

function renderList(view) {
  const redraw = () => renderList(view);
  const { overview, error } = staffState();
  const heading = (...children) => pageHead({ title: "Ustozlar", note: "Ustoz o'z guruhlarini ochadi, o'quvchi qo'shadi va ularning natijasini ko'radi." }, children);
  if (!overview) {
    mount(view, heading(error ? h("div", { class: "banner bad paper", role: "alert" }, errorText(error)) : listSkeleton()));
    return;
  }
  mount(
    view,
    heading(
      handoverCard(redraw),
      overview.teachers.length > 0
        ? h("section", { class: "people", "aria-label": "Ustozlar" }, overview.teachers.map(teacherRow))
        : h("div", { class: "empty paper" }, h("p", { class: "title sm" }, "Hali ustoz yo'q"), h("p", { class: "muted" }, "Ustoz qo'sh: unga username va parol beriladi, u o'z guruhlarini o'zi ochadi.")),
    ),
    newTeacher(overview.teachers.length === 0, redraw),
  );
}

function renderTeacher(view, teacherId) {
  const redraw = () => renderTeacher(view, teacherId);
  const teacher = findTeacher(teacherId);
  if (!teacher) {
    const text = staffState().overview ? "Bu ustoz topilmadi." : "Yuklanmoqda…";
    mount(view, pageHead({ title: "Ustozlar", back: backLink("Ustozlar", "ustozlar"), note: text }));
    return;
  }
  const groups = staffState().overview.groups.filter((group) => group.teacher.id === teacherId);
  const groupRow = (group) =>
    h(
      "button",
      { class: "person", onclick: () => { location.hash = `guruhlar/g/${group.id}`; } },
      h("span", { class: "grow" }, h("span", { class: "name" }, group.name), h("span", { class: "muted small" }, `${group.students.length} o'quvchi`)),
      icon("chevronRight", { size: "sm" }),
    );
  mount(
    view,
    pageHead(
      { title: displayName(teacher), isName: true, back: backLink("Ustozlar", "ustozlar"), note: `@${teacher.username}${teacher.disabled ? " · bloklangan" : ""}` },
      handoverCard(redraw),
      groups.length > 0
        ? h("section", { class: "people", "aria-label": "Guruhlari" }, groups.map(groupRow))
        : h("div", { class: "empty paper" }, h("p", { class: "muted" }, "Bu ustozda hali guruh yo'q.")),
    ),
    talkLog(teacher),
    diamondGift(teacher, redraw),
    talkLimitFor(teacher, redraw),
    manageAccount(teacher, {
      redraw,
      afterDelete: "ustozlar",
      extra: (status) => agePicker(teacher, status, redraw),
      deleteNote: "Ustozning guruhlari ham o'chadi. O'quvchilar va natijalari qoladi: ular guruhsiz bo'lib, senga ko'rinadi.",
    }),
  );
}

/** @param {string[]} path  what follows "ustozlar/" in the address: [] or ["t", teacherId] */
export function renderTeachers(view, path) {
  const [kind, id] = path;
  if (kind === "t" && id) renderTeacher(view, id);
  else renderList(view);
}
