// What finished days are worth. A white diamond is a minute of talk with the AI
// teacher; the red one waits at the end of thirty days. The server counts the
// white ones by the same rule (tl.diamonds_earned in backend/schema.sql).

import { DAY_FULL } from "./plan.js";

/** For the first finished day; each further one in a row brings one more. */
export const FIRST_REWARD = 5;
/** 25 December 2026, the last study day before the diamonds: up to it a day that is over counts by the old plan (new words and reviews). */
export const LEGACY_UNTIL = 20_812;
/** The server takes no older ones (tl.diamonds in backend/schema.sql). */
const CLAIM_DAYS = 7;
export const DAYS_IN_PATH = 30;
/** On how many of the thirty days something extra has to be done for the red diamond. */
export const EXTRAS_IN_PATH = 10;

/** @param {number} run  how many finished days in a row this one is, from 1 */
export const rewardOf = (run) => FIRST_REWARD + run - 1;

/** Was every task of that day done? "dn" is set on the day itself (js/actions.js). */
export const isDone = (day, entry, today) => Boolean(entry?.dn) || (day < today && day <= LEGACY_UNTIL && (entry?.st ?? 0) >= DAY_FULL);

/** The finished days of a word list, oldest first. */
export const doneDays = (days, today) => Object.keys(days ?? {}).map(Number).filter((day) => isDone(day, days[day], today)).sort((a, b) => a - b);

/** How many finished days in a row end on `day`. */
export function runUpTo(done, day) {
  const set = new Set(done);
  let run = 0;
  while (set.has(day - run)) run += 1;
  return run;
}

export const diamondsEarned = (done) => done.reduce((sum, day) => sum + rewardOf(runUpTo(done, day)), 0);

/** The finished days of all word lists together: a day is worth its diamonds once. */
export const doneAnywhere = (spaces, today) => [...new Set(Object.values(spaces).flatMap((space) => doneDays(space.days, today)))].sort((a, b) => a - b);

/** Those of them that the server still takes. */
export const claimableDays = (spaces, today) => doneAnywhere(spaces, today).filter((day) => day >= today - CLAIM_DAYS && day <= today);

/** Anything over the day's tasks: the night replay, a song, the gender drill, a talk, or more words than planned. */
export const hasExtra = (entry) => Boolean(entry?.nt || entry?.m || entry?.gd || entry?.tk) || (entry?.q !== undefined && (entry.n ?? 0) > entry.q);

/**
 * The way to the red diamond. Every finished day is a step, in a row or not.
 * @returns {{ steps: number, extras: number, red: number }}  red: diamonds already won; the rest is the present path
 */
export function redPath(days, today) {
  const walk = doneDays(days, today).reduce((path, day) => {
    const next = { ...path, steps: path.steps + 1, extras: path.extras + (hasExtra(days[day]) ? 1 : 0) };
    const isWon = next.steps >= DAYS_IN_PATH && next.extras >= EXTRAS_IN_PATH;
    return isWon ? { steps: 0, extras: 0, red: path.red + 1 } : next;
  }, { steps: 0, extras: 0, red: 0 });
  return { ...walk, steps: Math.min(walk.steps, DAYS_IN_PATH) };
}
