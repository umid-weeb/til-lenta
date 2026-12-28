// Whose app this is: the name, how far they have come, and whether it is saved.
// The same numbers stand here on every device the account is signed in on.

import { ROLE, groupName, signedIn, usesAccounts } from "../account.js";
import { currentDay, currentDays } from "../app.js";
import { SAVE_TONE, saveStateOf } from "../core/savestate.js";
import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { getState, getSyncError, pendingCount } from "../store.js";
import { avatar, displayName } from "./forms.js";

const ROLE_TEXT = Object.freeze({ [ROLE.superadmin]: "Superadmin", [ROLE.teacher]: "Ustoz", [ROLE.student]: "O'quvchi" });
const TONE_MARKS = Object.freeze({ [SAVE_TONE.good]: "check", [SAVE_TONE.busy]: "refresh", [SAVE_TONE.warn]: "alert" });

/** How the results of this device stand. */
export const saveStateNow = () => saveStateOf({ status: getState().status, waiting: pendingCount(), error: getSyncError(), hasAccount: usesAccounts() });

function figures() {
  const { learnedCount, streak } = currentDay();
  const studied = Object.values(currentDays()).filter((day) => (day.a ?? 0) > 0).length;
  const figure = (count, text) => h("li", null, h("b", { class: "num" }, String(count)), h("span", null, text));
  return h("ul", { class: "profile-figures" }, figure(learnedCount, "so'z o'rganilgan"), figure(studied, "kun dars"), figure(streak.streak, "kun ketma-ket"));
}

/**
 * @param {{ isLearner: boolean }} look  isLearner: with the learner's own numbers, not in the panel
 * @returns {HTMLElement | null}  null in an app without accounts
 */
export function profileCard({ isLearner }) {
  const account = signedIn();
  if (!account) return null;
  const { tone, text, note } = saveStateNow();
  const who = [`@${account.username}`, groupName() || ROLE_TEXT[account.role]].join(" · ");
  return h(
    "section",
    { class: "card profile", "aria-label": "Profil" },
    h(
      "div",
      { class: "profile-who" },
      avatar(account),
      h("div", { class: "grow" }, h("h2", { class: "profile-name" }, displayName(account)), h("p", { class: "profile-sub" }, who)),
      isLearner ? h("span", { class: `pill save-state ${tone}`, role: "status" }, icon(TONE_MARKS[tone]), text) : null,
    ),
    isLearner ? figures() : null,
    isLearner && note ? h("p", { class: "profile-note" }, note) : null,
  );
}
