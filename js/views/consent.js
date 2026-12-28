// The one question before a talk, put once for each account on a device: of
// whoever picks the strict teacher, whether they are a grown-up. Nothing else
// stands before a talk. What is kept of it is told in the settings (core/keeps.js).

import { signedIn } from "../account.js";
import { h } from "../lib/dom.js";
import { openSheet } from "../lib/sheet.js";

const ADULT_KEY = "til-lenta:strict-ok:";

/** For a browser whose storage is closed to the page: asked again only at the next visit. */
const remembered = new Map();

function recall(key) {
  const whole = key + signedIn().id;
  try {
    return localStorage.getItem(whole) ?? remembered.get(whole) ?? null;
  } catch {
    return remembered.get(whole) ?? null;
  }
}

function remember(key, value) {
  const whole = key + signedIn().id;
  remembered.set(whole, value);
  try {
    localStorage.setItem(whole, value);
  } catch {
    // Kept in memory above: the question comes up again next time.
  }
}

const button = (text, onclick, className = "btn block") => h("button", { class: className, type: "button", onclick }, text);

/**
 * @param {"kind" | "strict" | "joker"} mode
 * @param {() => void} onReady  called inside the same tap when nothing is left to ask
 */
export function whenAgreed(mode, onReady) {
  if (mode !== "strict" || recall(ADULT_KEY) === "yes") {
    onReady();
    return;
  }
  const accept = (close) => () => {
    close();
    remember(ADULT_KEY, "yes");
    onReady();
  };
  openSheet("Yovuz rostdan haqorat qiladi", (close) => [
    h("p", null, "U \"tentak\", \"eshak\" deb urishadi, natijangni yuzingga soladi. Bu o'yin, lekin hammaga ham yoqmaydi. Faqat 18 yoshdan kattalar uchun."),
    button("18 dan kattaman, boshla", accept(close)),
    button("Kerak emas", close, "btn block line"),
  ]);
}
