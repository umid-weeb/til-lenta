// The woven ribbon of days: which stripe each day gets. It is drawn on the
// learner's home screen, as the calendar, and from a short report in the
// teacher's lists.

import { DAY_FULL, DAY_MARK, DAY_NONE, streakSteps } from "./plan.js";

export const STRIPE = Object.freeze({
  full: "full", // the whole plan was done
  min: "min", // enough answers to keep the streak
  knot: "knot", // a seventh day in a row: a spare day was earned
  frozen: "frozen", // missed, covered by a spare day
  miss: "miss", // missed
  started: "started", // some answers, not enough (known from a teacher's report only)
  open: "open", // today, nothing counted yet
  ahead: "ahead", // not woven: still to come, or before the first study day
});

/**
 * How a day's state in a teacher's report (see core/summary.js) is drawn.
 * "never" stands for a day of somebody who has not begun: bare warp, not a missed day.
 */
const REPORT_STRIPES = Object.freeze({ full: STRIPE.full, min: STRIPE.min, started: STRIPE.started, never: STRIPE.ahead });
const WOVEN = Object.freeze([STRIPE.full, STRIPE.min, STRIPE.knot]);

function stripeOf(step, status) {
  if (step.mark === DAY_MARK.frozen) return STRIPE.frozen;
  if (step.mark === DAY_MARK.missed) return STRIPE.miss;
  if (step.mark === DAY_MARK.open) return STRIPE.open;
  if (step.earned) return STRIPE.knot;
  return status >= DAY_FULL ? STRIPE.full : STRIPE.min;
}

/**
 * The stripes of a ribbon, oldest first.
 * @param {object} options
 * @param {object} options.days         a deck's saved days: { [dayNumber]: { st } }
 * @param {number} options.today        today's day number
 * @param {number} options.todayStatus  today's status as the day's plan worked it out
 * @param {number} options.length       how many stripes
 * @param {number} [options.start]      first day shown; by default the ribbon starts at the
 *                                      first study day and slides once it is longer than `length`
 * @returns {{ day: number, kind: string, isToday: boolean }[]}
 */
export function ribbon({ days, today, todayStatus, length, start }) {
  const counted = { ...days, [today]: { ...days[today], st: todayStatus } };
  const { steps } = streakSteps(counted, today);
  const byDay = new Map(steps.map((step) => [step.day, step]));
  const firstStudied = steps.length > 0 ? steps[0].day : today;
  const first = start ?? Math.max(firstStudied, today - length + 1);
  return Array.from({ length }, (_, index) => {
    const day = first + index;
    const step = byDay.get(day);
    const isToday = day === today;
    if (day > today || (!step && !isToday)) return { day, kind: STRIPE.ahead, isToday };
    return { day, kind: step ? stripeOf(step, counted[day]?.st ?? DAY_NONE) : STRIPE.open, isToday };
  });
}

/** Which day of studying today is: 1 on the first day, counted from the first day studied. */
export function studyDayNumber(days, today) {
  const { steps } = streakSteps(days, today);
  return steps.length > 0 ? today - steps[0].day + 1 : 1;
}

/** What the line under a ribbon says: days woven, spare days spent, days left bare. */
export function ribbonCounts(stripes) {
  const count = (kinds) => stripes.filter((stripe) => kinds.includes(stripe.kind)).length;
  return { woven: count(WOVEN), spare: count([STRIPE.frozen]), bare: count([STRIPE.miss]) };
}

/**
 * The last days of a student as a teacher's report gives them, today last.
 * The report comes from the student's device, so an unknown state is a bare stripe.
 * @param {string[]} week
 */
export function weekRibbon(week) {
  return week.map((state, index) => ({
    day: index,
    kind: Object.prototype.hasOwnProperty.call(REPORT_STRIPES, state) ? REPORT_STRIPES[state] : STRIPE.miss,
    isToday: index === week.length - 1,
  }));
}
