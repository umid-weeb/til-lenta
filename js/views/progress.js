// "Natija": what has been learned so far. It is there to make the learner
// proud: the words known stand first and large, what is still ahead stays small.

import { currentDay, currentDeck } from "../app.js";
import { redPath } from "../core/diamonds.js";
import { rewardTomorrow } from "../core/wallet.js";
import { h, mount } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { space } from "../store.js";
import { balance, walletNow } from "../wallet.js";
import { dayCalendar } from "./daycalendar.js";
import { flamePicture, gemPicture } from "./topbar.js";
import { wordJourney } from "./wordjourney.js";
import { wordSearch } from "./wordsearch.js";

/** The line under the number grows fast at first: the first words are the hardest. In percent of the page. */
const LINE_FROM = 34;
const LINE_GROWTH = 40;

/** A number with more digits than this is set smaller: three cards stand side by side on a phone. */
const SHORT_DIGITS = 2;

const picture = (name) => h("img", { class: "pic", src: `img/${name}.svg`, alt: "" });

function learned(day) {
  // New words, and words said to be known already: both joined the learned ones today.
  const addedToday = (day.entry.n ?? 0) + (day.entry.k ?? 0);
  const line = LINE_FROM + LINE_GROWTH * Math.sqrt(day.total > 0 ? day.learnedCount / day.total : 0);
  return [
    h("h1", { class: "display learned" }, h("em", null, String(day.learnedCount)), " so'z ", h("span", null, "o'rganildi")),
    h("p", { class: "learned-line" }, h("i", { style: `width: ${line}%` }), h("span", null, `${day.learnedCount} / ${day.total}`), addedToday > 0 ? h("span", { class: "learned-today" }, `bugun +${addedToday}`) : null),
  ];
}

function figure(image, value, unit, label) {
  return h("div", { class: "tally paper" }, h("span", { class: "tally-mark" }, image), h("b", { class: String(value).length > SHORT_DIGITS ? "num long" : "num" }, String(value), unit ? h("small", null, ` ${unit}`) : null), h("span", { class: "tally-label" }, label));
}

function figures(day, diamonds) {
  return h(
    "div",
    { class: "tallies" },
    figure(flamePicture(), day.streak.streak, "kun", "Ketma-ket kunlar"),
    figure(gemPicture(), diamonds, "", `Olmos = ${diamonds} daqiqa Suhbat`),
    figure(picture("spare"), day.streak.freezes, "", "Zaxira kunlar"),
  );
}

function records(day, days) {
  const { red } = redPath(days, day.today);
  return h(
    "div",
    { class: "records" },
    h("span", { class: "pill record" }, icon("cup"), `Eng uzun ketma-ketlik: ${day.streak.best}`),
    red > 0 ? h("span", { class: "pill record" }, picture("gem-red"), `Qizil olmos: ${red}`) : null,
  );
}

function tomorrow(day) {
  const reward = rewardTomorrow(walletNow(day.today), day.today);
  return h(
    "a",
    { class: "tomorrow", href: "#bugun" },
    h("span", { class: "tomorrow-gem" }, gemPicture()),
    h("span", { class: "grow" }, h("b", null, `Ertaga ${reward} olmos,`), h("span", null, "qoldirmay davom etsang")),
    h("span", { class: "tomorrow-go" }, "Davom etish", icon("arrowRight", { size: "sm" })),
  );
}

export function renderProgress(view) {
  const deck = currentDeck();
  const day = currentDay();
  const { cards, days } = space(deck.id);
  mount(
    view,
    h("section", { class: "sky results-sky" }, learned(day), figures(day, balance())),
    records(day, days),
    h("div", { class: "results" }, dayCalendar(day, days), wordJourney(deck, cards), tomorrow(day)),
    wordSearch(deck, cards),
  );
}
