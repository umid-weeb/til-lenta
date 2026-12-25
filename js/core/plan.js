// The daily plan: how many new words today, when a day counts, and the streak.
// The quota follows the number of fully completed days, not the calendar, so a
// missed day never makes the next one heavier.

export const RAMPS = Object.freeze({
  light: Object.freeze([5, 6, 8, 10, 12, 14, 16, 18, 20]),
  plan: Object.freeze([5, 8, 10, 12, 15, 18, 20, 24, 27, 30, 32, 34, 36, 38, 40, 42, 44, 45, 46, 47, 48]),
  turbo: Object.freeze([8, 12, 16, 20, 25, 30, 35, 40, 45, 50, 55, 60]),
});

/** Answers needed for a "minimal" day, which keeps the streak alive. */
export const MIN_DAY_ANSWERS = 10;

export const DAY_NONE = 0;
export const DAY_MIN = 1;
export const DAY_FULL = 2;

/** Reviews waiting at the start of a day above which new words are halved (soft) or cut to five (hard). */
export const BACKLOG = Object.freeze({
  light: Object.freeze({ soft: 80, hard: 140 }),
  plan: Object.freeze({ soft: 200, hard: 300 }),
  turbo: Object.freeze({ soft: 260, hard: 400 }),
});
const BACKLOG_HARD_QUOTA = 5;
const FREEZE_EVERY = 7;
/** The most spare days one can hold. */
export const FREEZE_MAX = 2;

export function quotaForLevel(level, mode = "plan") {
  const ramp = RAMPS[mode] ?? RAMPS.plan;
  return ramp[Math.min(Math.max(level, 0), ramp.length - 1)];
}

/** New words are held back while many reviews are waiting. */
export function throttledQuota(quota, dueCount, mode = "plan") {
  const limits = BACKLOG[mode] ?? BACKLOG.plan;
  if (dueCount > limits.hard) return Math.min(quota, BACKLOG_HARD_QUOTA);
  if (dueCount > limits.soft) return Math.ceil(quota / 2);
  return quota;
}

/** Full days still needed to introduce `remaining` words from this level on. */
export function forecastDays(remaining, level, mode = "plan") {
  let left = remaining;
  let days = 0;
  while (left > 0) {
    left -= quotaForLevel(level + days, mode);
    days += 1;
  }
  return days;
}

export function dayStatus({ newDone, quota, reviewsLeft, answers }) {
  if (newDone >= quota && reviewsLeft === 0 && answers > 0) return DAY_FULL;
  if (answers >= MIN_DAY_ANSWERS) return DAY_MIN;
  return DAY_NONE;
}

/** Number of fully completed days: the position on the ramp. */
export function levelOf(days) {
  return Object.values(days).filter((entry) => (entry.st ?? DAY_NONE) >= DAY_FULL).length;
}

/** How the streak counts one day: studied, missed but covered by a spare day, missed, or today not yet studied. */
export const DAY_MARK = Object.freeze({ active: "active", frozen: "frozen", missed: "missed", open: "open" });

function activeDays(days) {
  return Object.keys(days)
    .map(Number)
    .filter((day) => (days[day].st ?? DAY_NONE) >= DAY_MIN)
    .sort((a, b) => a - b);
}

/** One more day of the walk below: the run and the spare days after it, and the day's own record. */
function stepOver({ run, freezes }, day, isActive, isToday) {
  const record = (mark, runAfter, earned = false) => ({ day, mark, run: runAfter, earned });
  if (isActive) {
    // A seventh day in a row earns a spare day only while there is room for one.
    const earned = (run + 1) % FREEZE_EVERY === 0 && freezes < FREEZE_MAX;
    return { run: run + 1, freezes: earned ? freezes + 1 : freezes, step: record(DAY_MARK.active, run + 1, earned) };
  }
  if (isToday) return { run, freezes, step: record(DAY_MARK.open, run) };
  if (run > 0 && freezes > 0) return { run, freezes: freezes - 1, step: record(DAY_MARK.frozen, run) };
  return { run: 0, freezes, step: record(DAY_MARK.missed, 0) };
}

/**
 * Every day from the first studied one up to today, as the streak counts it.
 * Each step is { day, mark, run, earned }: `run` is the streak after that day,
 * `earned` says the day was a seventh in a row and added a spare day (never past the most one can hold).
 * @returns {{ steps: object[], freezes: number }} freezes: spare days in hand today
 */
export function streakSteps(days, today) {
  const active = activeDays(days);
  const first = active[0] ?? today + 1;
  const activeSet = new Set(active);
  // One pass: an old backup can hold thousands of days, and this runs on every redraw.
  const steps = [];
  let state = { run: 0, freezes: 0 };
  for (let day = first; day <= today; day += 1) {
    const { step, ...after } = stepOver(state, day, activeSet.has(day), day === today);
    steps.push(step);
    state = after;
  }
  return { steps, freezes: state.freezes };
}

/**
 * Streak with freezes. Every 7th day in a row earns a freeze (2 at most); a
 * missed day spends one instead of resetting the streak. Today never breaks a
 * streak, since it is not over yet.
 */
export function computeStreak(days, today) {
  const { steps, freezes } = streakSteps(days, today);
  if (steps.length === 0) return { streak: 0, freezes: 0, frozen: [], best: 0 };
  const lastBreak = steps.map((step) => step.mark).lastIndexOf(DAY_MARK.missed);
  return {
    streak: steps[steps.length - 1].run,
    freezes,
    // The spare days spent in the run that is still alive.
    frozen: steps.slice(lastBreak + 1).filter((step) => step.mark === DAY_MARK.frozen).map((step) => step.day),
    best: Math.max(...steps.map((step) => step.run)),
  };
}
