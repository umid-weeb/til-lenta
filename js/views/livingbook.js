// The notebook of living phrases: what the teachers have taught in the talks,
// and on which day they will ask for it.

import { courseNow, livingPhrases } from "../app.js";
import { speak } from "../audio.js";
import { isLiveCard, learnedLive } from "../core/live.js";
import { dayNumber } from "../core/srs.js";
import { h, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { openSheet } from "../lib/sheet.js";
import { space } from "../store.js";
import { besideLine } from "./taskcard.js";

const cardsNow = () => space(courseNow().id).cards;
const countNow = () => Object.keys(cardsNow()).filter(isLiveCard).length;

function returnText({ inDays, isKept }) {
  const when = inDays === 0 ? "bugun so'raladi" : inDays === 1 ? "ertaga so'raladi" : `${inDays} kundan keyin so'raladi`;
  return isKept ? `yodingda · ${when}` : when;
}

const lineOf = (learned) => h(
  "li",
  { class: "living-line" },
  h("div", { class: "grow" }, h("p", { class: "ru", lang: courseNow().lang }, learned.entry.ru), h("p", { class: "small" }, learned.entry.uz), besideLine(learned.entry), h("p", { class: learned.isKept ? "small kept" : "small muted" }, returnText(learned))),
  h("button", { class: "speak", type: "button", "aria-label": `Tinglash: ${learned.entry.ru}`, onclick: () => speak(learned.entry.ru, { lang: courseNow().lang }) }, icon("speaker")),
);

async function open() {
  try {
    const learned = learnedLive(await livingPhrases(), cardsNow(), dayNumber());
    openSheet(`Jonli ${courseNow().adverb}`, () => (learned.length === 0
      ? [h("p", null, `Suhbatda ustoz senga ${courseNow().natives} rostdan aytadigan iboralarni o'rgatadi. Ular shu yerda to'planadi, keyingi kunlarda esa ustoz ularni so'raydi.`)]
      : [h("ul", { class: "living-list" }, learned.map(lineOf))]));
  } catch {
    toast("Daftar ochilmadi. Internetni tekshirib, yana urinib ko'r.");
  }
}

/** The way into the notebook, with the number of phrases in it. */
export function livingDoor() {
  const count = countNow();
  return h("button", { class: "living-door", type: "button", onclick: open }, icon("book", { size: "sm" }), h("span", null, count > 0 ? `Jonli ${courseNow().adverb}: ${count} ta ibora` : `Jonli ${courseNow().adverb} daftari`), icon("chevronRight", { size: "sm" }));
}
