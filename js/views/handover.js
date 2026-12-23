// A username and password that were just made or changed, shown once so the
// teacher can pass them on. The password is not kept anywhere after the card
// is closed or the teacher goes to another screen.

import { ROLE } from "../account.js";
import { APP_NAME } from "../config.js";
import { h, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

const ROLE_NAMES = Object.freeze({ [ROLE.student]: "O'quvchi", [ROLE.teacher]: "Ustoz" });

/** The account whose password is on show: {name, username, password, role}; null for none. */
let shown = null;
/** True until the card has been brought into view once. */
let isNew = false;
let isScrollQueued = false;

const CARD_MARK = "data-handover";

/**
 * Scroll to the card that is on the page once this frame's drawing is over:
 * the screen is often drawn twice in a row after a change, and the card made
 * by the first draw is already gone by then.
 */
function bringIntoView() {
  if (isScrollQueued) return;
  isScrollQueued = true;
  requestAnimationFrame(() => {
    isScrollQueued = false;
    const card = document.querySelector(`[${CARD_MARK}]`);
    if (!card) return;
    isNew = false;
    card.scrollIntoView({ block: "start" });
  });
}

/** Show this account's sign-in details on the next draw of a panel screen. */
export function showCredentials(account) {
  shown = account;
  isNew = true;
}

/** Leaving the screen where the password was made takes it off the screen for good. */
export function forgetCredentials() {
  shown = null;
}

/** The card with the sign-in details, or null when there is nothing to hand over. */
export function handoverCard(redraw) {
  if (!shown) return null;
  const address = `${location.origin}${location.pathname}`;
  const text = `${APP_NAME}: ${address}\nUsername: ${shown.username}\nParol: ${shown.password}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast("Nusxalandi");
    } catch {
      toast("Nusxalab bo'lmadi: matnni belgilab, qo'lda nusxala");
    }
  };
  const close = () => {
    shown = null;
    redraw();
  };
  if (isNew) bringIntoView();
  return h(
    "section",
    { class: "stack banner good handover", [CARD_MARK]: "" },
    h("h2", { class: "title sm" }, `${ROLE_NAMES[shown.role] ?? "Akkaunt"}: ${shown.name || shown.username}`),
    h("p", { class: "small" }, "Parol faqat hozir ko'rinadi. Egasiga yubor, keyin yop."),
    h("pre", { class: "code" }, text),
    h("div", { class: "row" }, h("button", { class: "btn grow", onclick: copy }, icon("copy"), "Nusxalash"), h("button", { class: "btn grow ghost", onclick: close }, "Yopish")),
  );
}
