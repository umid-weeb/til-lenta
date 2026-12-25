// What is asked before the first talk, once for each account on a device:
// where the voice goes, and for the strict teacher the learner's age.

import { signedIn } from "../account.js";
import { h } from "../lib/dom.js";
import { openSheet } from "../lib/sheet.js";

const ADULT_KEY = "til-lenta:strict-ok:";
const VOICE_KEY = "til-lenta:voice-ok:";

function hasAgreed(key) {
  try {
    return localStorage.getItem(key + signedIn().id) === "yes";
  } catch {
    return false; // storage closed to the page: ask again
  }
}

function agree(key) {
  try {
    localStorage.setItem(key + signedIn().id, "yes");
  } catch {
    // Not remembered: the question comes up again next time.
  }
}

/** Where the voice goes, in words; shown in the settings as well. */
export const voiceNote = () => [
  h("p", null, "Javob tayyorlash uchun ovozing, natijalaring va ustoz eslab qolgan narsalar Google'ning Gemini xizmatiga yuboriladi. Google ulardan xizmatini yaxshilashda foydalanishi mumkin."),
  h("p", null, "Ilovaning o'zi ovozingni saqlamaydi."),
  h("p", null, h("b", null, "Parol, telefon raqam va sirlaringni aytma.")),
];

function question(key, title, texts, yes, onYes) {
  if (hasAgreed(key)) {
    onYes();
    return;
  }
  const accept = (close) => () => {
    close();
    agree(key);
    onYes();
  };
  openSheet(title, (close) => [
    ...texts,
    h("button", { class: "btn block", type: "button", onclick: accept(close) }, yes),
    h("button", { class: "btn block line", type: "button", onclick: close }, "Kerak emas"),
  ]);
}

/**
 * @param {"kind" | "strict" | "joker"} mode
 * @param {() => void} onReady  called inside the same tap when nothing is left to ask
 */
export function whenAgreed(mode, onReady) {
  const askAge = () => question(
    ADULT_KEY,
    "Yovuz rostdan haqorat qiladi",
    [h("p", null, "U \"tentak\", \"eshak\" deb urishadi, natijangni yuzingga soladi. Bu o'yin, lekin hammaga ham yoqmaydi. Faqat 18 yoshdan kattalar uchun.")],
    "18 dan kattaman, boshla",
    onReady,
  );
  question(VOICE_KEY, "Ovozing qayerga boradi", voiceNote(), "Tushunarli, boshla", mode === "strict" ? askAge : onReady);
}
