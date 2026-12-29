// Is somebody 18 or more? Said by the superadmin alone, when adding them or
// later on their page: the AI teacher jokes more freely with a grown-up.

import { ROLE, signedIn } from "../account.js";
import { h, toast } from "../lib/dom.js";
import { change } from "../staff.js";
import { attempt } from "./forms.js";
import { segments } from "./parts.js";

const NAME = "Yoshi";
const YOUNG = "young";
const ADULT = "adult";
const CHOICES = Object.freeze([Object.freeze({ id: YOUNG, label: "18 dan kichik" }), Object.freeze({ id: ADULT, label: "18+" })]);
const HINT = "18+ bo'lsa, AI ustoz u bilan dadil, flirtli hazil qiladi. Yoshini aniq bilmasang, \"18 dan kichik\" qoldir.";

const maySayAge = () => signedIn()?.role === ROLE.superadmin;
const block = (isAdult, onPick) => h("div", { class: "field" }, h("span", { class: "label", "aria-hidden": "true" }, NAME), segments(NAME, CHOICES, isAdult ? ADULT : YOUNG, (id) => onPick(id === ADULT)), h("p", { class: "muted small" }, HINT));

/**
 * The age of a new person, as a field of the form that adds them; nothing for a teacher.
 * @param {{ isAdult: boolean }} form  the form's own draft, which keeps the choice over a redraw
 * @param {() => void} redraw
 * @returns {HTMLElement | null}
 */
export const ageField = (form, redraw) => (maySayAge() ? block(form.isAdult, (isAdult) => { form.isAdult = isAdult; redraw(); }) : null);

/** What the server is told of it with a new account: from a teacher it takes no word on this. @param {{ isAdult: boolean }} form  @returns {{ adult?: boolean }} */
export const ageTold = ({ isAdult }) => (maySayAge() ? { adult: isAdult } : {});

/**
 * The age of somebody who is there already; nothing for a teacher.
 * @param {{ id: string, adult?: boolean }} account
 * @param {HTMLElement} status  where a refusal is told
 * @param {() => void} redraw
 * @returns {HTMLElement | null}
 */
export function agePicker(account, status, redraw) {
  if (!maySayAge()) return null;
  const active = account.adult === true;
  return block(active, async (isAdult) => {
    if (isAdult === active || !(await attempt(status, () => change("account_update", { id: account.id, adult: isAdult })))) return;
    toast(isAdult ? "18+ deb belgilandi" : "18 dan kichik deb belgilandi");
    redraw();
  });
}
