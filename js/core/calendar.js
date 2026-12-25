// The calendar of the results page. It opens with the learner's first week, so
// that nobody is shown weeks they had not begun in, and later follows the last five.

import { isDone } from "./diamonds.js";
import { STRIPE, ribbon } from "./ribbon.js";
import { dayToDate } from "./srs.js";

/** Written out: browsers do not all know the Uzbek names. */
export const MONTHS = Object.freeze(["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"]);
const WEEK = 7;
const MIN_WEEKS = 3;
const MAX_WEEKS = 5;

/** done: every task. part: studied, not everything. spare: missed, covered by a spare day. */
export const CELL = Object.freeze({ done: "done", part: "part", spare: "spare", plain: "plain" });
const STUDIED = Object.freeze([STRIPE.full, STRIPE.min, STRIPE.knot, STRIPE.started]);
const ACTIVE = Object.freeze([CELL.done, CELL.part]);

const mondayOf = (day) => day - ((dayToDate(day).getUTCDay() + WEEK - 1) % WEEK);

function firstWeek(days, today) {
  const studied = Object.keys(days).map(Number).filter((day) => day <= today && days[day]?.st > 0);
  const oldest = mondayOf(today) - (MAX_WEEKS - 1) * WEEK;
  return Math.max(oldest, mondayOf(Math.min(today, ...studied)));
}

function kindOf({ day, kind }, days, today) {
  if (isDone(day, days[day], today)) return CELL.done;
  if (STUDIED.includes(kind)) return CELL.part;
  return kind === STRIPE.frozen ? CELL.spare : CELL.plain;
}

/**
 * @param {{ days: object, today: number, todayStatus: number }} options  the word list's saved days
 * @returns {{ isTall: boolean, cells: { day: number, date: number, kind: string, isToday: boolean }[] }[]}
 */
export function calendar({ days, today, todayStatus }) {
  const start = firstWeek(days, today);
  const weeks = Math.max(MIN_WEEKS, (mondayOf(today) - start) / WEEK + 1);
  const cells = ribbon({ days, today, todayStatus, length: weeks * WEEK, start }).map((stripe) => ({
    day: stripe.day,
    date: dayToDate(stripe.day).getUTCDate(),
    kind: kindOf(stripe, days, today),
    isToday: stripe.isToday,
  }));
  return Array.from({ length: weeks }, (_, at) => {
    const week = cells.slice(at * WEEK, (at + 1) * WEEK);
    return { isTall: week.some(({ kind, isToday }) => kind !== CELL.plain || isToday), cells: week };
  });
}

/** The first and the last of the newest days studied in a row; null while there are none. */
export function activeSpan(weeks) {
  const cells = weeks.flatMap((week) => week.cells);
  const last = cells.findLastIndex(({ kind }) => ACTIVE.includes(kind));
  if (last < 0) return null;
  const before = cells.slice(0, last).findLastIndex(({ kind }) => !ACTIVE.includes(kind));
  return { from: cells[before + 1].day, to: cells[last].day };
}
