// The rows about the account itself: switch between the panel and studying,
// change the password, sign out. In the learner's settings and on the panel's own tab.

import { MODE, ROLE, changePassword, currentMode, isStaff, signOut, signedIn } from "../account.js";
import { isSwitching, sendLastAnswers, switchMode } from "../leaving.js";
import { h, mount, toast } from "../lib/dom.js";
import { pendingCount } from "../store.js";
import { diamondGift } from "./diamondgift.js";
import { attempt, field, passwordRule, say, statusLine } from "./forms.js";
import { ownCourse } from "./coursepicker.js";
import { keysRow } from "./keyscard.js";
import { ownLine } from "./ownrow.js";
import { pageHead } from "./pagehead.js";
import { profileCard } from "./profilecard.js";
import { foldRow, linkRow, rowGroup } from "./setlist.js";
import { talkLimitForAll } from "./talklimit.js";
import { talkLog } from "./talklog.js";

const emptyDraft = () => ({ old: "", next: "", again: "" });

/** What is being typed into the password form. */
let draft = emptyDraft();
/** True once "Chiqish" was pressed while answers were still waiting to be sent. */
let isLeaveWarned = false;
/** True while the last answers are being sent before signing out. */
let isLeaving = false;

/** Sign out; answers that could not be sent first are pointed out before a second press does it anyway. */
async function leave(redraw) {
  if (isLeaving) return;
  isLeaving = true;
  redraw();
  const isAllSent = await sendLastAnswers();
  if (!isAllSent && !isLeaveWarned) {
    isLeaveWarned = true;
    isLeaving = false;
    redraw();
    return;
  }
  signOut();
  location.hash = "";
  location.reload();
}

/** Under its row and not on it: a finger that slips in a list must not end the session. */
function leaveRow(redraw) {
  const isHeldBack = isLeaveWarned && pendingCount() > 0;
  return foldRow(
    "leave",
    { mark: "logout", title: "Akkauntdan chiqish" },
    isHeldBack
      ? h("div", { class: "banner" }, "Oxirgi javoblaring hali akkauntga yetib bormadi (internet yo'q shekilli). Hozir chiqsang, ular shu qurilmada qoladi va shu qurilmada qayta kirganingda yuboriladi.")
      : h("p", { class: "small" }, "Natijalaring akkauntingda qoladi. Qayta kirish uchun username va parol kerak bo'ladi."),
    h("button", { class: "btn block deep", type: "button", disabled: isLeaving, onclick: () => leave(redraw) }, isLeaving ? "Chiqilmoqda…" : isHeldBack ? "Baribir chiqish" : "Chiqish"),
  );
}

function passwordRow(account, redraw) {
  const status = statusLine("own-password");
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
  return foldRow(
    "own-password",
    { mark: "lock", title: "Parolni o'zgartirish" },
    h(
      "form",
      { class: "stack", onsubmit: submit, novalidate: true },
      field(draft, { label: "Hozirgi parol", key: "old", isSecret: true, autocomplete: "current-password" }),
      field(draft, { label: "Yangi parol", key: "next", isSecret: true, autocomplete: "new-password", hint: passwordRule(account.role) }),
      field(draft, { label: "Yangi parolni takrorla", key: "again", isSecret: true, autocomplete: "new-password" }),
      status,
      h("button", { class: "btn block deep", type: "submit" }, "Parolni saqlash"),
    ),
  );
}

/** Between the panel and one's own study; nothing for a student. */
function modeRow(redraw) {
  if (!isStaff()) return null;
  const isPanel = currentMode() === MODE.staff;
  const go = () => {
    switchMode(isPanel ? MODE.learner : MODE.staff);
    redraw();
  };
  const to = isPanel ? { mark: "book", title: "Talaba holatiga o'tish", note: ownLine() } : { mark: "shield", title: "Boshqaruv paneliga o'tish" };
  return linkRow({ ...to, isBusy: isSwitching(), onclick: go });
}

/**
 * @param {() => void} redraw  redraws the screen the rows are on
 * @param {{ title?: string, course?: Node | null }} [look]  course: the row that says which language is learned, where it can be chosen
 * @returns {HTMLElement | null}  null in an app without accounts
 */
export function accountGroup(redraw, { title = "", course = null } = {}) {
  const account = signedIn();
  if (!account) return null;
  return rowGroup({ title, dye: "blue" }, [modeRow(redraw), course, passwordRow(account, redraw), leaveRow(redraw)]);
}

/** The superadmin's own: how the AI teacher does, and how much of it there is. */
function tutorGroup(redraw) {
  if (signedIn().role !== ROLE.superadmin) return null;
  return rowGroup({ title: "AI ustoz", dye: "orange" }, [keysRow(), talkLimitForAll(redraw), talkLog(signedIn()), diamondGift(signedIn(), redraw)]);
}

/** The panel's "Akkaunt" tab. */
export function renderAccount(view) {
  const redraw = () => renderAccount(view);
  mount(view, pageHead({ title: "Akkaunt" }, profileCard({ isLearner: false }), accountGroup(redraw, { course: ownCourse(redraw) })), tutorGroup(redraw));
}
