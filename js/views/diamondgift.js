// Diamonds that are given, not earned: minutes of talk on top of what the daily
// tasks bring. Whoever adds a person says how many they start with; later on
// only the superadmin can give more, whatever a page shows.

import { ROLE, signedIn } from "../account.js";
import { h, toast } from "../lib/dom.js";
import { change } from "../staff.js";
import { attempt, foldable, statusLine } from "./forms.js";

/** How many can be given at once; the bounds are those of tl.diamonds_give. */
const GIFTS = Object.freeze([5, 10, 15, 30, 60, 120]);
const DEFAULT_GIFT = 10;
/** What a new account can start with; the bounds and the usual number are those of tl.account_create. */
const STARTS = Object.freeze([0, 5, 10, 15]);
export const START_DIAMONDS = 5;

/** What is being chosen, and for whom. */
let draft = { id: "", diamonds: DEFAULT_GIFT };

function picker({ id, label, choices, chosen, onPick, hint = "" }) {
  return h(
    "div",
    { class: "field" },
    h("label", { for: id }, label),
    h("select", { id, class: "input", onchange: (event) => onPick(Number(event.target.value)) }, choices.map((count) => h("option", { value: String(count), selected: count === chosen }, `${count} olmos`))),
    hint ? h("p", { class: "muted small" }, hint) : null,
  );
}

/**
 * The diamonds a new person starts with, as a field of the form that adds them.
 * @param {{ diamonds: number }} form  the form's own draft, which keeps the choice over a redraw
 */
export const startDiamonds = (form) => picker({
  id: "start-diamonds",
  label: "Boshlang'ich olmos",
  choices: STARTS,
  chosen: form.diamonds,
  onPick: (diamonds) => { form.diamonds = diamonds; },
  hint: "1 olmos = 1 daqiqa AI ustoz bilan suhbat.",
});

/**
 * @param {{ id: string, diamonds?: number }} account  a person from the lists, or the superadmin themself
 * @param {() => void} redraw
 * @returns {HTMLElement | null}  null for whoever may not give
 */
export function diamondGift(account, redraw) {
  const me = signedIn();
  if (me?.role !== ROLE.superadmin) return null;
  if (draft.id !== account.id) draft = { id: account.id, diamonds: DEFAULT_GIFT };
  const status = statusLine();
  const give = async (event) => {
    event.preventDefault();
    const { diamonds } = draft;
    if (!(await attempt(status, () => change("diamonds_give", { id: account.id, diamonds })))) return;
    toast(`${diamonds} olmos berildi`);
    redraw();
  };
  const pick = (diamonds) => { draft = { ...draft, diamonds }; };
  return foldable(
    `diamonds:${account.id}`,
    account.id === me.id ? "O'zimga olmos berish" : `Suhbat olmoslari: ${account.diamonds ?? 0}`,
    h(
      "form",
      { class: "stack spaced", onsubmit: give, novalidate: true },
      h("p", { class: "muted small" }, "1 olmos = 1 daqiqa AI ustoz bilan suhbat. Berilgan olmos kunlik vazifalardan yig'ilganining ustiga qo'shiladi."),
      picker({ id: "gift", label: "Nechta olmos", choices: GIFTS, chosen: draft.diamonds, onPick: pick }),
      status,
      h("button", { class: "btn block line", type: "submit" }, "Olmos berish"),
    ),
    { mark: "plus", dye: "blue" },
  );
}
