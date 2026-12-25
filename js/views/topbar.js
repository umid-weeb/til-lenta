// The row at the top of every page: the name, and what of the learner's own
// belongs to that page. The home page has the diamonds and the burning streak,
// the talk page only the minutes, the others the streak as a quiet pill.

import { ROLE, signedIn, usesAccounts } from "../account.js";
import { currentDay, currentDeck, isReady } from "../app.js";
import { isStandalone } from "../host.js";
import { h, mount } from "../lib/dom.js";
import { diamondsShown } from "../mining.js";
import { getState } from "../store.js";
import { balance } from "../wallet.js";
import { brandName } from "./logo.js";
import { purse } from "./purse.js";

const STAFF_CHIPS = Object.freeze({ [ROLE.superadmin]: "Superadmin", [ROLE.teacher]: "Ustoz" });
const SYNC_LABELS = Object.freeze({ synced: "Saqlangan", local: "Faqat shu qurilmada", loading: "Ulanmoqda" });
const HOME = "bugun";
const TALK = "suhbat";
const FLAME_DOTS = 3;

export const gemPicture = (className = "") => h("img", { class: `pic ${className}`.trim(), src: "img/gem.svg", alt: "" });
export const flamePicture = () => h("img", { class: "pic", src: "img/flame.svg", alt: "" });

/** The days in a row. @param {boolean} isHot  burning, as on the home page */
function streakBadge(streak, isHot) {
  const meaning = `Ketma-ket ${streak} kun`;
  return h(
    "span",
    { class: isHot ? "flame-badge hot" : "flame-badge", title: meaning },
    flamePicture(),
    isHot ? Array.from({ length: FLAME_DOTS }, () => h("i", { class: "flame-dot", "aria-hidden": "true" })) : null,
    h("span", { "aria-hidden": "true" }, `${streak} kun`),
    h("span", { class: "sr-only" }, meaning),
  );
}

function minutesBadge() {
  const minutes = balance();
  return h("span", { class: "minutes-badge", role: "status" }, gemPicture(), h("b", { class: "num" }, String(minutes)), h("span", null, "daqiqa"), h("span", { class: "sr-only" }, " suhbat qoldi"));
}

/** Whether answers reach the account; on its own the app has nowhere to send them. */
function syncDot({ status }) {
  if (isStandalone() && !usesAccounts()) return null;
  return h("span", { class: `sync ${status}`, role: "img", "aria-label": SYNC_LABELS[status], title: SYNC_LABELS[status] });
}

function learnerParts(state, route) {
  if (!isReady() || state.status === "loading") return [syncDot(state)];
  if (route === TALK && usesAccounts()) return [minutesBadge()];
  const day = currentDay();
  const isHome = route === HOME;
  if (isHome) purse.show(diamondsShown(day));
  const deck = currentDeck();
  return [
    isHome ? purse.node : null,
    // A list of the learner's own is named, so that nobody studies the wrong one; the home page says it below.
    !isHome && !deck.builtin ? h("span", { class: "chip" }, h("span", { class: "chip-text" }, deck.name)) : null,
    streakBadge(day.streak.streak, isHome),
    syncDot(state),
  ];
}

/** @param {{ isStaff: boolean, isLearner: boolean, route: string }} where  neither while signing in */
export function paintTopbar(node, { isStaff, isLearner, route }) {
  const parts = isStaff ? [h("span", { class: "chip" }, STAFF_CHIPS[signedIn().role])] : isLearner ? learnerParts(getState(), route) : [];
  node.dataset.route = isLearner ? route : "";
  mount(node, brandName(), h("span", { class: "spacer" }), parts);
}
