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
const FREEZE_MAX = 2;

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

/**
 * Streak with freezes. Every 7th day in a row earns a freeze (2 at most); a
 * missed day spends one instead of resetting the streak. Today never breaks a
 * streak, since it is not over yet.
 */
export function computeStreak(days, today) {
  const active = Object.keys(days)
    .map(Number)
    .filter((day) => (days[day].st ?? DAY_NONE) >= DAY_MIN)
    .sort((a, b) => a - b);
  if (active.length === 0) return { streak: 0, freezes: 0, frozen: [], best: 0 };

  const activeSet = new Set(active);
  let streak = 0;
  let freezes = 0;
  let best = 0;
  let frozen = [];
  for (let day = active[0]; day <= today; day += 1) {
    if (activeSet.has(day)) {
      streak += 1;
      if (streak % FREEZE_EVERY === 0) freezes = Math.min(FREEZE_MAX, freezes + 1);
      best = Math.max(best, streak);
    } else if (day < today) {
      if (streak > 0 && freezes > 0) {
        freezes -= 1;
        frozen = [...frozen, day];
      } else {
        streak = 0;
        frozen = [];
      }
    }
  }
  return { streak, freezes, frozen, best };
}
