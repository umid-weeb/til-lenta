// What is asked before the first talk with the strict teacher, once for each
// account on a device: the learner's age. Where the voice goes is told to
// whoever adds a learner (addStudent in group.js), not to the children.

import { signedIn } from "../account.js";
import { h } from "../lib/dom.js";
import { openSheet } from "../lib/sheet.js";

const ADULT_KEY = "til-lenta:strict-ok:";

function hasAgreed() {
  try {
    return localStorage.getItem(ADULT_KEY + signedIn().id) === "yes";
  } catch {
    return false; // storage closed to the page: ask again
  }
}

function agree() {
  try {
    localStorage.setItem(ADULT_KEY + signedIn().id, "yes");
  } catch {
    // Not remembered: the question comes up again next time.
  }
}

/**
 * @param {"kind" | "strict" | "joker"} mode
 * @param {() => void} onReady  called inside the same tap when nothing is left to ask
 */
export function whenAgreed(mode, onReady) {
  if (mode !== "strict" || hasAgreed()) {
    onReady();
    return;
  }
  const accept = (close) => () => {
    close();
    agree();
    onReady();
  };
  openSheet("Yovuz rostdan haqorat qiladi", (close) => [
    h("p", null, "U \"tentak\", \"eshak\" deb urishadi, natijangni yuzingga soladi. Bu o'yin, lekin hammaga ham yoqmaydi. Faqat 18 yoshdan kattalar uchun."),
    h("button", { class: "btn block", type: "button", onclick: accept(close) }, "18 dan kattaman, boshla"),
    h("button", { class: "btn block line", type: "button", onclick: close }, "Kerak emas"),
  ]);
}
