// "Natija": numbers, the calendar of days, where every word stands.

import { currentDay, currentDeck } from "../app.js";
import { stageCounts } from "../core/day.js";
import { DAY_FULL, DAY_MIN } from "../core/plan.js";
import { normalizeRu } from "../core/session.js";
import { dayToDate } from "../core/srs.js";
import { h, mount } from "../lib/dom.js";
import { space } from "../store.js";
import { stressed } from "./parts.js";

const HEAT_DAYS = 35;
const SEARCH_LIMIT = 30;
const MIN_QUERY = 2;
const STAGES = Object.freeze([
  { label: "hali ko'rilmagan", color: "var(--soft)" },
  { label: "1 kun", color: "var(--hot)" },
  { label: "3 kun", color: "color-mix(in srgb, var(--hot) 55%, var(--accent))" },
  { label: "7 kun", color: "color-mix(in srgb, var(--accent) 60%, var(--soft))" },
  { label: "14 kun", color: "var(--accent)" },
  { label: "mustahkam (30+ kun)", color: "var(--good)" },
]);

/** What the learner typed in the search box; kept across re-renders. */
let query = "";

function stat(value, label) {
  return h("div", { class: "stat" }, h("span", { class: "num" }, String(value)), h("span", null, label));
}

/** The calendar of the last five weeks. @param day result of buildDay  @param days the deck's saved days */
export function heat(day, days) {
  const cells = Array.from({ length: HEAT_DAYS }, (_, index) => {
    const number = day.today - (HEAT_DAYS - 1) + index;
    const status = number === day.today ? day.status : days[number]?.st ?? 0;
    const kind = status >= DAY_FULL ? "full" : status >= DAY_MIN ? "min" : day.streak.frozen.includes(number) ? "frozen" : "";
    return h("i", { class: `${kind}${number === day.today ? " today" : ""}`.trim() }, String(dayToDate(number).getUTCDate()));
  });
  return h(
    "section",
    { class: "card stack" },
    h("h2", { class: "title" }, "Kunlar"),
    h("div", { class: "heat" }, cells),
    h(
      "div",
      { class: "legend" },
      h("span", null, h("b", { style: "background:var(--hot)" }), "to'liq kun"),
      h("span", null, h("b", { style: "background:color-mix(in srgb, var(--hot) 45%, var(--soft))" }), "kamida 10 javob"),
      h("span", null, h("b", { style: "background:color-mix(in srgb, var(--accent) 35%, var(--soft))" }), "zaxira kun"),
    ),
  );
}

/** How many words sit at each review stage. */
export function stages(deck, cards) {
  const counts = stageCounts(deck, cards, STAGES.length);
  const total = Math.max(1, deck.words.length);
  return h(
    "section",
    { class: "card stack" },
    h("h2", { class: "title" }, "So'zlar qayerda turibdi"),
    h("div", { class: "stagebar" }, counts.map((amount, index) => h("i", { style: `width:${(100 * amount) / total}%;background:${STAGES[index].color}` }))),
    h("div", { class: "legend" }, counts.map((amount, index) => h("span", null, h("b", { style: `background:${STAGES[index].color}` }), `${STAGES[index].label}: ${amount}`))),
  );
}

function matches(deck, text) {
  const needle = normalizeRu(text);
  if (needle.length < MIN_QUERY) return [];
  return deck.words.filter((word) => normalizeRu(word.ru).includes(needle) || word.uz.toLowerCase().includes(needle)).slice(0, SEARCH_LIMIT);
}

function wordRow(word, card, lang) {
  const where = card ? STAGES[Math.min(card.s, STAGES.length - 1)].label : STAGES[0].label;
  return h("div", { class: "item" }, h("span", { class: "ru", lang }, stressed(word.st ?? word.ru)), h("span", { class: "grow" }, word.uz), h("span", { class: "muted small" }, where));
}

function search(deck, cards) {
  const results = h("div", { class: "list" });
  const fill = () => {
    const found = matches(deck, query);
    mount(results, found.length > 0 ? found.map((word) => wordRow(word, cards[word.id], deck.lang)) : query.length >= MIN_QUERY ? h("p", { class: "muted small" }, "Topilmadi") : null);
  };
  const input = h("input", {
    class: "input",
    type: "search",
    placeholder: "So'z qidirish: ruscha yoki o'zbekcha",
    "aria-label": "So'z qidirish",
    value: query,
    oninput: (event) => {
      query = event.target.value;
      fill();
    },
  });
  fill();
  return h("section", { class: "card stack" }, h("h2", { class: "title" }, "Lug'at"), input, results);
}

function corrections(deck) {
  const fixed = deck.words.filter((word) => word.fix);
  if (fixed.length === 0) return null;
  return h(
    "details",
    { class: "card" },
    h("summary", { style: "font-weight:700;cursor:pointer" }, `Ro'yxatdagi ${fixed.length} ta tuzatilgan so'z`),
    h("div", { class: "list", style: "margin-top:8px" }, fixed.map((word) => h("div", { class: "item" }, h("span", { class: "ru", lang: deck.lang }, word.ru), h("span", { class: "grow small" }, `${word.uz} · ${word.fix}`)))),
  );
}

export function renderProgress(view) {
  const deck = currentDeck();
  const day = currentDay();
  const { cards, days } = space(deck.id);
  const xp = Object.values(days).reduce((sum, entry) => sum + (entry.x ?? 0), 0);
  mount(
    view,
    h(
      "div",
      { class: "stats" },
      stat(day.learnedCount, "o'rganilgan"),
      stat(day.masteredCount, "mustahkam"),
      stat(day.total - day.learnedCount, "qolgan"),
      stat(day.streak.streak, "kun ketma-ket"),
      stat(day.streak.best, "eng uzun"),
      stat(xp, "ball"),
    ),
    heat(day, days),
    stages(deck, cards),
    search(deck, cards),
    corrections(deck),
  );
}
