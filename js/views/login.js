// The sign-in screen, and the first sign-in of an account that has no
// password yet (the superadmin's, set up from the database).

import { ROLE, signIn } from "../account.js";
import { h, mount } from "../lib/dom.js";
import { errorText, field, passwordRule, say, statusLine } from "./forms.js";
import { brandName } from "./logo.js";
import { waveform } from "./waveform.js";

const emptyDraft = () => ({ username: "", password: "", code: "", again: "", isFirst: false, message: "" });

/** What was typed so far; kept here so a redraw of the screen does not clear it. */
let draft = emptyDraft();
/** The screen is drawn more than once while the app starts; a draw this soon after the first still belongs to the opening. */
const OPENING_MS = 400;
let firstDrawAt = 0;

/** True while the app is opening: the logo's thread runs in then, not again at every redraw of the form. */
function isOpening() {
  firstDrawAt ||= performance.now();
  return performance.now() - firstDrawAt < OPENING_MS;
}

function firstSignInFields() {
  return [
    h("p", { class: "banner small" }, "Bu akkauntga hali parol qo'yilmagan. Bazadan olingan bir martalik kodni kirit va o'zingga parol o'yla."),
    field(draft, { label: "Bir martalik kod", key: "code", autocomplete: "one-time-code" }),
    field(draft, { label: "Yangi parol", key: "password", isSecret: true, autocomplete: "new-password", hint: passwordRule(ROLE.superadmin) }),
    field(draft, { label: "Parolni takrorla", key: "again", isSecret: true, autocomplete: "new-password" }),
  ];
}

/** @param {() => void} onSignedIn  called once somebody is signed in */
export function renderLogin(view, onSignedIn) {
  const status = statusLine();
  say(status, draft.message);
  const button = h("button", { class: "btn block", type: "submit" }, draft.isFirst ? "Parolni o'rnatish va kirish" : "Kirish");

  const submit = async (event) => {
    event.preventDefault();
    const username = draft.username.trim().toLowerCase();
    if (!username || !draft.password) {
      say(status, "Username va parolni kirit.");
      return;
    }
    if (draft.isFirst && draft.password !== draft.again) {
      say(status, "Ikki parol bir xil emas.");
      return;
    }
    button.disabled = true;
    say(status, "Tekshirilmoqda…", { isProgress: true });
    try {
      await signIn(username, draft.password, draft.isFirst ? draft.code.trim() : null);
      draft = emptyDraft();
      onSignedIn();
    } catch (error) {
      const isFirst = draft.isFirst || error?.code === "claim_needed";
      const message = error?.code === "claim_needed" ? "" : errorText(error?.code, ROLE.superadmin);
      draft = { ...draft, username, isFirst, message, password: isFirst && !draft.isFirst ? "" : draft.password };
      renderLogin(view, onSignedIn);
    }
  };

  mount(
    view,
    h(
      "form",
      { class: "gate", onsubmit: submit, novalidate: true },
      h("div", { class: "sky" }, brandName(isOpening() ? "big fresh" : "big"), waveform(), h("h1", { class: "display" }, draft.isFirst ? "Birinchi kirish" : "Kirish")),
      field(draft, { label: "Username", key: "username", autocomplete: "username", placeholder: "masalan: ali.valiyev" }),
      draft.isFirst ? firstSignInFields() : field(draft, { label: "Parol", key: "password", isSecret: true, autocomplete: "current-password" }),
      status,
      button,
      draft.isFirst ? null : h("p", { class: "muted small gate-note" }, "Username va parolni ustozingdan olasan."),
    ),
  );
}
