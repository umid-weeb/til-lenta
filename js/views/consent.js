// What is said before a talk, once for each account on a device: that the
// strict teacher is for grown-ups, and that the talks are kept for a while for
// the owner of the app to find the teachers' mistakes in. A tester is asked
// whether their voice may be kept as well.

import { signedIn } from "../account.js";
import { TOLD, isNews, keepsAfter, readTold, toldAfter } from "../core/keeps.js";
import { TEXT_DAYS, VOICE_DAYS } from "../core/talklog.js";
import { h, toast } from "../lib/dom.js";
import { openSheet } from "../lib/sheet.js";
import { forgetVoices, teachersKnow } from "../teachers-know.js";

const ADULT_KEY = "til-lenta:strict-ok:";
const TOLD_KEY = "til-lenta:talks-told:";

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

function toldNow() {
  const saved = readTold(recall(TOLD_KEY));
  const told = toldAfter(saved, teachersKnow().keepsVoice);
  if (told !== saved) remember(TOLD_KEY, told);
  return told;
}

/** What the server may keep of this learner's talk now. @returns {"" | "text" | "voice"} */
export const keepsNow = () => keepsAfter(toldNow(), teachersKnow().keepsVoice);

const WORDS = `Suhbating matni ${TEXT_DAYS} kun saqlanadi. Uni faqat ilova egasi o'qiydi: ustozning xatosini topib, tuzatish uchun.`;
const SECRETS = "Parol, karta raqami kabi sirlarni aytma.";

/** What is kept, in words, with the buttons that answer it. */
function keptSheet(onAnswer) {
  const { keepsVoice } = teachersKnow();
  const answer = (close, told) => () => {
    close();
    remember(TOLD_KEY, told);
    onAnswer();
  };
  if (!keepsVoice) return openSheet("Ustoz xato qilsa, tuzatamiz", (close) => [h("p", null, WORDS), h("p", { class: "muted small" }, SECRETS), button("Tushundim", answer(close, TOLD.text))]);
  return openSheet("Sen sinovchisan", (close) => [
    h("p", null, `Ustoz seni aniqroq eshitishi uchun ovozing ham, uning ovozi ham ${VOICE_DAYS} kun saqlansa, maylimi? Ularni faqat ilova egasi eshitadi.`),
    h("p", { class: "muted small" }, `${WORDS} ${SECRETS}`),
    button("Mayli, ovozim ham yozilsin", answer(close, TOLD.voice)),
    button("Yo'q, faqat matn", answer(close, TOLD.words), "btn block line"),
  ]);
}

/** @param {() => void} onReady  called inside the same tap when there is nothing new to say */
export function whenTold(onReady) {
  if (isNews(toldNow(), teachersKnow().keepsVoice)) keptSheet(onReady);
  else onReady();
}

/** A no to the voice also holds for what has been kept of it. */
async function withdrawVoice() {
  try {
    await forgetVoices();
    toast("Ovozing endi yozilmaydi, borlari o'chirildi");
  } catch {
    toast("Ovozing endi yozilmaydi. Borlarini o'chirib bo'lmadi: internetni tekshirib, shu javobni yana bir marta tanla.");
  }
}

/** The same once more from the settings, where a tester can change their mind. */
export const showKept = () => keptSheet(() => {
  if (toldNow() === TOLD.words) withdrawVoice();
  else toast("Saqlandi");
});
