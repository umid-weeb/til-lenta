// "Who am I signed in as": change the password, switch between the panel and
// studying, sign out. Shown in the learner's settings and as the panel's own tab.

import { MODE, ROLE, changePassword, chooseMode, currentMode, groupName, isStaff, signOut, signedIn } from "../account.js";
import { h, mount, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { flushNow, pendingCount } from "../store.js";
import { diamondGift } from "./diamondgift.js";
import { attempt, displayName, field, foldable, passwordRule, say, statusLine } from "./forms.js";
import { cardHead } from "./cardhead.js";
import { pageHead } from "./pagehead.js";
import { talkLimitForAll } from "./talklimit.js";

const ROLE_TEXT = Object.freeze({ [ROLE.superadmin]: "Superadmin", [ROLE.teacher]: "Ustoz", [ROLE.student]: "O'quvchi" });
const ROLE_MARKS = Object.freeze({ [ROLE.superadmin]: "shield", [ROLE.teacher]: "cap", [ROLE.student]: "user" });
const emptyDraft = () => ({ old: "", next: "", again: "" });

/** What is being typed into the password form. */
let draft = emptyDraft();
/** True once "Chiqish" was pressed while answers were still waiting to be sent. */
let isLeaveWarned = false;
/** True while the last answers are being sent before signing out. */
let isLeaving = false;
/** How long signing out waits for the last answers to be sent. */
const LEAVE_FLUSH_MS = 6_000;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Start the app again in the other mode: each mode loads its own data. */
function switchMode(mode) {
  chooseMode(mode);
  location.hash = "";
  location.reload();
}

/** Sign out; answers that could not be sent first are pointed out before a second press does it anyway. */
async function leave(redraw) {
  if (isLeaving) return;
  isLeaving = true;
  redraw();
  // A send that fails leaves its answers waiting; the count below tells the person.
  await Promise.race([flushNow().catch(() => {}), pause(LEAVE_FLUSH_MS)]);
  if (pendingCount() > 0 && !isLeaveWarned) {
    isLeaveWarned = true;
    isLeaving = false;
    redraw();
    return;
  }
  signOut();
  location.hash = "";
  location.reload();
}

function leaveBlock(redraw) {
  const isHeldBack = isLeaveWarned && pendingCount() > 0;
  return [
    isHeldBack
      ? h("div", { class: "banner" }, "Oxirgi javoblaring hali akkauntga yetib bormadi (internet yo'q shekilli). Hozir chiqsang, ular shu qurilmada qoladi va shu qurilmada qayta kirganingda yuboriladi.")
      : null,
    h("button", { class: "btn block deep", type: "button", disabled: isLeaving, onclick: () => leave(redraw) }, icon("logout"), isLeaving ? "Chiqilmoqda…" : isHeldBack ? "Baribir chiqish" : "Chiqish"),
    isHeldBack ? null : h("p", { class: "muted small" }, "Chiqsang ham natijalaring akkauntingda qoladi: qayta kirganingda joyida bo'ladi."),
  ];
}

function passwordForm(account, redraw) {
  const status = statusLine();
  const submit = async (event) => {
    event.preventDefault();
    if (draft.next !== draft.again) {
      say(status, "Ikki yangi parol bir xil emas.");
      return;
    }
    if (!(await attempt(status, () => changePassword(draft.old, draft.next), account.role))) return;
    draft = emptyDraft();
    toast("Parol o'zgardi. Boshqa qurilmalarda qayta kirish kerak bo'ladi.");
    redraw();
  };
  return foldable(
    "own-password",
    "Parolni o'zgartirish",
    h(
      "form",
      { class: "stack spaced", onsubmit: submit, novalidate: true },
      field(draft, { label: "Hozirgi parol", key: "old", isSecret: true, autocomplete: "current-password" }),
      field(draft, { label: "Yangi parol", key: "next", isSecret: true, autocomplete: "new-password", hint: passwordRule(account.role) }),
      field(draft, { label: "Yangi parolni takrorla", key: "again", isSecret: true, autocomplete: "new-password" }),
      status,
      h("button", { class: "btn block line", type: "submit" }, "Parolni saqlash"),
    ),
    "inset",
  );
}

/** @param {() => void} redraw  redraws the screen the card is on */
export function accountCard(redraw) {
  const account = signedIn();
  if (!account) return null;
  const group = groupName();
  const isPanel = currentMode() === MODE.staff;
  return h(
    "section",
    { class: "card stack paper account" },
    cardHead({
      mark: ROLE_MARKS[account.role],
      dye: "blue",
      title: "Akkaunt",
      note: [h("b", { class: "account-name" }, displayName(account)), `@${account.username} · ${ROLE_TEXT[account.role]}${group ? ` · ${group}` : ""}`],
      badge: account.role === ROLE.student ? null : h("span", { class: "pill role-pill" }, icon("crown"), ROLE_TEXT[account.role]),
    }),
    isStaff()
      ? h("button", { class: "row-button", type: "button", onclick: () => switchMode(isPanel ? MODE.learner : MODE.staff) }, icon(isPanel ? "book" : "shield"), h("span", { class: "grow" }, isPanel ? "Talaba holatiga o'tish" : "Boshqaruv paneliga o'tish"), icon("chevronRight", { size: "sm" }))
      : null,
    passwordForm(account, redraw),
    leaveBlock(redraw),
  );
}

/** The panel's "Akkaunt" tab. */
export function renderAccount(view) {
  const redraw = () => renderAccount(view);
  mount(view, pageHead({ title: "Akkaunt" }, accountCard(redraw)), talkLimitForAll(redraw), diamondGift(signedIn(), redraw));
}
