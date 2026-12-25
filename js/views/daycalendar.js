// The calendar of days: a finished day glows with its diamond, the others stay quiet.

import { CELL, MONTHS, activeSpan, calendar } from "../core/calendar.js";
import { dayToDate } from "../core/srs.js";
import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { openSheet } from "../lib/sheet.js";
import { gemPicture } from "./topbar.js";

const WEEKDAYS = Object.freeze(["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"]);
/** What a day is called where it cannot be seen. */
const IN_WORDS = Object.freeze({ [CELL.done]: "reja bajarilgan", [CELL.part]: "dars qilingan", [CELL.spare]: "zaxira kun ishlatilgan" });
const MEANINGS = Object.freeze([
  [CELL.done, "kunning hamma vazifasi bajarilgan, olmos olingan"],
  [CELL.part, "dars qilingan: ketma-ketlik saqlanadi"],
  [CELL.spare, "zaxira kun ishlatilgan: ketma-ketlik saqlanadi"],
]);

function openMeanings() {
  openSheet("Kunlar belgilari", () => [
    h("ul", { class: "meanings" }, MEANINGS.map(([kind, text]) => h("li", null, h("span", { class: `day-cell ${kind}`, "aria-hidden": "true" }, kind === CELL.done ? gemPicture() : null), text))),
    h("p", { class: "muted small" }, "Har yettinchi ketma-ket kun bitta zaxira kun qo'shadi (ko'pi bilan ikkita). Dars qilinmagan kun o'rniga o'sha zaxira ishlatiladi."),
  ]);
}

function cell({ date, kind, isToday }, isTall) {
  const words = [IN_WORDS[kind], isToday ? "bugun" : ""].filter(Boolean).join(", ");
  return h(
    "li",
    { class: `day-cell ${kind}${isTall ? "" : " low"}${isToday ? " today" : ""}` },
    kind === CELL.done ? gemPicture() : null,
    h("b", null, String(date)),
    words ? h("span", { class: "sr-only" }, `: ${words}`) : null,
  );
}

function spanPill(weeks) {
  const span = activeSpan(weeks);
  if (!span) return null;
  const [from, to] = [dayToDate(span.from), dayToDate(span.to)];
  const inMonth = (date) => `${date.getUTCDate()}-${MONTHS[date.getUTCMonth()]}`;
  const inOneMonth = span.from === span.to ? `${to.getUTCDate()}-kun faol` : `${from.getUTCDate()} — ${to.getUTCDate()} kunlar faol`;
  const text = from.getUTCMonth() === to.getUTCMonth() ? inOneMonth : `${inMonth(from)} — ${inMonth(to)}`;
  return h("span", { class: "pill calm" }, text, icon("check"));
}

/** @param day  result of buildDay  @param days  the word list's saved days */
export function dayCalendar(day, days) {
  const weeks = calendar({ days, today: day.today, todayStatus: day.status });
  return h(
    "section",
    { class: "card stack" },
    h(
      "div",
      { class: "row tight" },
      h("h2", { class: "display md" }, "Kunlar"),
      h("button", { class: "head-mark", type: "button", "aria-label": "Belgilar nimani bildiradi", onclick: openMeanings }, icon("calendar", { size: "sm" })),
      h("span", { class: "grow" }),
      spanPill(weeks),
    ),
    h("div", { class: "weekdays", "aria-hidden": "true" }, WEEKDAYS.map((name) => h("span", null, name))),
    h("ol", { class: "days" }, weeks.flatMap(({ isTall, cells }) => cells.map((one) => cell(one, isTall)))),
  );
}
