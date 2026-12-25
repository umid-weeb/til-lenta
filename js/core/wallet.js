// The learner's diamonds as the app shows them: what the server last said,
// with the days it has not heard of yet added by the same rule. A diamond is a
// minute of talk; the server counts in seconds, because talk is spent in them.

import { rewardOf } from "./diamonds.js";

const SECONDS_PER_DIAMOND = 60;

/** seconds: of talk in hand. last: the newest finished day; run: how many in a row ended there. */
export const EMPTY_WALLET = Object.freeze({ seconds: 0, last: null, run: 0 });

const isCount = (value) => Number.isInteger(value) && value >= 0;

/** A wallet as the server sends it (tl.wallet in backend/schema.sql); null for anything else. */
export function readWallet(sent) {
  if (!isCount(sent?.seconds) || !isCount(sent.run) || !(sent.last === null || isCount(sent.last))) return null;
  return { seconds: sent.seconds, last: sent.last, run: sent.run };
}

/** Diamonds in so many seconds: one that has been begun still shows. */
export const diamondsIn = (seconds) => Math.ceil(seconds / SECONDS_PER_DIAMOND);

/** Which day in a row `day` is, once it is finished. */
const runOn = ({ last, run }, day) => (last === day ? run : last === day - 1 ? run + 1 : 1);

/**
 * Add finished days the server has not been told of. It alone can put an older
 * day into a run, so those wait for its answer; one it was told of and left out
 * (`told`) is not worth anything.
 */
export function withDays(wallet, days, told = []) {
  return days.reduce((sum, day) => {
    if (told.includes(day) || (sum.last !== null && day <= sum.last)) return sum;
    const run = runOn(sum, day);
    return { seconds: sum.seconds + rewardOf(run) * SECONDS_PER_DIAMOND, last: day, run };
  }, wallet);
}

/** What finishing today is worth, or was. */
export const rewardToday = (wallet, today) => rewardOf(runOn(wallet, today));

/** What tomorrow brings to whoever finishes today and tomorrow. */
export const rewardTomorrow = (wallet, today) => rewardOf(runOn(wallet, today) + 1);
