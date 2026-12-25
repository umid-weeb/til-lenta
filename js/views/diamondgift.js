// The superadmin's gift of diamonds: minutes of talk on top of what the daily
// tasks earn. The backend refuses it to anyone else, whatever a page shows.

import { ROLE, signedIn } from "../account.js";
import { h, toast } from "../lib/dom.js";
import { change } from "../staff.js";
import { attempt, foldable, statusLine } from "./forms.js";

/** How many can be given at once; the bounds are those of tl.diamonds_give. */
const GIFTS = Object.freeze([5, 10, 15, 30, 60, 120]);
const DEFAULT_GIFT = 10;

/** What is being chosen, and for whom. */
let draft = { id: "", diamonds: DEFAULT_GIFT };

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
  const pick = (event) => { draft = { ...draft, diamonds: Number(event.target.value) }; };
  return foldable(
    `diamonds:${account.id}`,
    account.id === me.id ? "O'zimga olmos berish" : `Suhbat olmoslari: ${account.diamonds ?? 0}`,
    h(
      "form",
      { class: "stack spaced", onsubmit: give, novalidate: true },
      h("p", { class: "muted small" }, "1 olmos = 1 daqiqa AI ustoz bilan suhbat. Berilgan olmos kunlik vazifalardan yig'ilganining ustiga qo'shiladi."),
      h(
        "div",
        { class: "field" },
        h("label", { for: "gift" }, "Nechta olmos"),
        h("select", { id: "gift", class: "input", onchange: pick }, GIFTS.map((count) => h("option", { value: String(count), selected: count === draft.diamonds }, `${count} olmos`))),
      ),
      status,
      h("button", { class: "btn block line", type: "submit" }, "Olmos berish"),
    ),
  );
}
