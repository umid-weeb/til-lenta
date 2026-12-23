// "Natija": numbers, the calendar of days, where every word stands.

import { currentDay, currentDeck } from "../app.js";
import { stageCounts } from "../core/day.js";
import { ribbon, ribbonCounts } from "../core/ribbon.js";
import { normalizeRu } from "../core/session.js";
import { dayToDate } from "../core/srs.js";
import { h, mount } from "../lib/dom.js";
import { space } from "../store.js";
import { band } from "./band.js";
import { ledgerRow, stressed } from "./parts.js";

const WEEK = 7;
const CALENDAR_WEEKS = 5;
const WEEKDAYS = Object.freeze(["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"]);
const SEARCH_LIMIT = 30;
const MIN_QUERY = 2;
/** Where a word stands, from not seen yet to firmly known; each stage has its dye. */
const STAGES = Object.freeze([
  { label: "hali ko'rilmagan", dye: "dye-none" },
  { label: "1 kun", dye: "dye-s1" },
  { label: "3 kun", dye: "dye-s2" },
  { label: "7 kun", dye: "dye-s3" },
  { label: "14 kun", dye: "dye-s4" },
  { label: "mustahkam (30+ kun)", dye: "dye-s5" },
]);
const DAY_LEGEND = Object.freeze([
  ["dye-full", "to'liq kun"],
  ["dye-min", "kamida 10 javob"],
  ["dye-knot", "7-kun: zaxira kun qo'shildi"],
  ["dye-frozen", "zaxira kun sarflandi"],
  ["dye-none", "bo'sh kun"],
]);

/** What the learner typed in the search box; kept across re-renders. */
let query = "";

function legend(items) {
  return h("div", { class: "legend" }, items.map(([dye, label]) => h("span", null, h("b", { class: dye }), label)));
}

/** Monday of the week that is four weeks before today's: where the calendar starts. */
function calendarStart(today) {
  const weekday = (dayToDate(today).getUTCDay() + WEEK - 1) % WEEK;
  return today - weekday - (CALENDAR_WEEKS - 1) * WEEK;
}

/** One week of the calendar in words, for those who cannot see the stripes. */
function weekLabel(week) {
  const { woven, spare, bare } = ribbonCounts(week);
  const date = (stripe) => dayToDate(stripe.day).getUTCDate();
  return `${date(week[0])}–${date(week[week.length - 1])}: ${woven} kun o'qilgan, ${spare} zaxira kun ishlatilgan, ${bare} kun o'tkazib yuborilgan`;
}

/** The calendar of the last five weeks, a row of cloth per week. @param day result of buildDay  @param days the deck's saved days */
export function heat(day, days) {
  const stripes = ribbon({ days, today: day.today, todayStatus: day.status, length: CALENDAR_WEEKS * WEEK, start: calendarStart(day.today) });
  const weeks = Array.from({ length: CALENDAR_WEEKS }, (_, index) => stripes.slice(index * WEEK, (index + 1) * WEEK));
  return h(
    "section",
    { class: "card stack" },
    h("h2", { class: "display md" }, "Kunlar"),
    h(
      "div",
      { class: "heat" },
      h("div", { class: "dates", "aria-hidden": "true" }, WEEKDAYS.map((name) => h("span", null, name))),
      weeks.map((week) =>
        h(
          "div",
          null,
          band(week, { label: weekLabel(week) }),
          h("div", { class: "dates" }, week.map((stripe) => h("span", { class: stripe.isToday ? "today" : null }, String(dayToDate(stripe.day).getUTCDate())))),
        ),
      ),
    ),
    legend(DAY_LEGEND),
  );
}

/** How many words sit at each review stage. */
export function stages(deck, cards) {
  const counts = stageCounts(deck, cards, STAGES.length);
  return h(
    "section",
    { class: "card stack" },
    h("h2", { class: "display md" }, "So'zlar qayerda turibdi"),
    h("div", { class: "stagebar", role: "img", "aria-label": counts.map((amount, index) => `${STAGES[index].label}: ${amount}`).join(", ") },
      counts.map((amount, index) => (amount > 0 ? h("i", { class: STAGES[index].dye, style: `flex:${amount} 0 0` }) : null))),
    legend(counts.map((amount, index) => [STAGES[index].dye, `${STAGES[index].label}: ${amount}`])),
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
    mount(results, found.length > 0 ? found.map((word) => wordRow(word, cards[word.id], deck.lang)) : h("p", { class: "muted small" }, query.length >= MIN_QUERY ? "Bunday so'z topilmadi. Boshqacha yozib ko'r." : "Kamida ikki harf yoz: ruscha yoki o'zbekcha."));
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
  return h("section", { class: "card stack" }, h("h2", { class: "display md" }, "Lug'at"), input, results);
}

function corrections(deck) {
  const fixed = deck.words.filter((word) => word.fix);
  if (fixed.length === 0) return null;
  return h(
    "details",
    { class: "card" },
    h("summary", { class: "summary-line" }, `Ro'yxatdagi ${fixed.length} ta tuzatilgan so'z`),
    h("div", { class: "list" }, fixed.map((word) => h("div", { class: "item" }, h("span", { class: "ru", lang: deck.lang }, word.ru), h("span", { class: "grow small" }, `${word.uz} · ${word.fix}`)))),
  );
}

/** The opening of the screen: how far the learner has come, in one line and a short ledger. */
function standing(day, points) {
  return h(
    "section",
    { class: "stack" },
    h("h1", { class: "display" }, h("em", null, String(day.learnedCount)), " so'z o'rganildi"),
    h("p", { class: "muted" }, `${day.total} tadan. Shundan ${day.masteredCount} tasi mustahkam, ${day.total - day.learnedCount} tasi hali oldinda.`),
    h("dl", { class: "ledger" }, ledgerRow("Ketma-ket kunlar", day.streak.streak), ledgerRow("Eng uzun ketma-ketlik", day.streak.best), ledgerRow("Zaxira kunlar", day.streak.freezes), ledgerRow("Ball", points)),
  );
}

export function renderProgress(view) {
  const deck = currentDeck();
  const day = currentDay();
  const { cards, days } = space(deck.id);
  const points = Object.values(days).reduce((sum, saved) => sum + (saved.x ?? 0), 0);
  mount(view, standing(day, points), heat(day, days), stages(deck, cards), search(deck, cards), corrections(deck));
}
