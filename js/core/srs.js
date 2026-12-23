// Spaced repetition: a word is checked 1, 3, 7, 14 and 30 days after the day
// it was learned, then every 30, 60 and 120 days. Pure functions only.

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

/** A study day ends at 04:00, so a session after midnight still counts for the evening. */
export const ROLLOVER_HOUR = 4;

/** Days to wait after reaching stage 1, 2, 3 ... (cumulative: 1, 3, 7, 14, 30). */
export const GAPS = Object.freeze([1, 2, 4, 7, 16, 30, 60, 120]);

/** From this stage on (the day-14 check passed) a word counts as long-term. */
export const MASTERED_STAGE = 5;

/** A word the learner already knew starts here and is verified four days later. */
export const KNOWN_STAGE = 3;

const LAPSE_PENALTY = 2;

export function dayNumber(date = new Date()) {
  const shifted = new Date(date.getTime() - ROLLOVER_HOUR * HOUR_MS);
  return Math.floor(Date.UTC(shifted.getFullYear(), shifted.getMonth(), shifted.getDate()) / DAY_MS);
}

export function dayToDate(day) {
  return new Date(day * DAY_MS);
}

export function gapAfter(stage) {
  return GAPS[Math.min(stage, GAPS.length) - 1];
}

/** State of a word right after it was learned today. */
export function graduate(day, now) {
  return { s: 1, d: day + gapAfter(1), l: 0, u: now };
}

/** State of a word the learner proved they already know. */
export function markKnown(day, now) {
  return { s: KNOWN_STAGE, d: day + gapAfter(KNOWN_STAGE), l: 0, u: now };
}

/** Next state after a review. A miss drops the word two stages and brings it back tomorrow. */
export function review(card, correct, day, now) {
  if (correct) {
    const stage = card.s + 1;
    return { s: stage, d: day + gapAfter(stage), l: card.l, u: now };
  }
  return { s: Math.max(1, card.s - LAPSE_PENALTY), d: day + 1, l: card.l + 1, u: now };
}

export function isDue(card, day) {
  return Boolean(card) && card.s >= 1 && card.d <= day;
}

export function isMastered(card) {
  return Boolean(card) && card.s >= MASTERED_STAGE;
}

/**
 * How a word is tested at each review, easiest first:
 * r = read Russian, pick the meaning (day 1); t = build the word from letters
 * (day 3); l = listen only (day 7); g = build its example sentence (day 14 on).
 */
export function stepForStage(stage) {
  if (stage <= 1) return "r";
  if (stage === 2) return "t";
  if (stage === 3) return "l";
  return "g";
}
