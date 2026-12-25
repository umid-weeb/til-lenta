// Where the miner stands in today's tunnel, and what is still to be dug before
// the learner's eyes. Kept on the device: a stretch waits there until the home
// screen has shown it, however often the page is drawn or loaded in between.

/**
 * day: the study day it is about. shown: how far the tunnel has been dug on the screen, 0 to 1.
 * pendingDigFrom, pendingDigTo: the stretch waiting to be dug; null when there is none.
 * isCollected: today's diamond has flown up into the balance.
 */
export const NEW_MINE = Object.freeze({ day: 0, shown: 0, pendingDigFrom: null, pendingDigTo: null, isCollected: false });

const isShare = (value) => typeof value === "number" && value >= 0 && value <= 1;
const isShareOrNull = (value) => value === null || isShare(value);

/** The saved state, or a new one for anything that is not one. */
export function readMine(text) {
  try {
    const { day, shown, pendingDigFrom, pendingDigTo, isCollected } = { ...NEW_MINE, ...JSON.parse(text ?? "null") };
    const isWhole = Number.isInteger(day) && isShare(shown) && isShareOrNull(pendingDigFrom) && isShareOrNull(pendingDigTo);
    return isWhole ? { day, shown, pendingDigFrom, pendingDigTo, isCollected: isCollected === true } : NEW_MINE;
  } catch {
    return NEW_MINE; // not JSON
  }
}

const isSame = (one, other) => Object.keys(NEW_MINE).every((name) => one[name] === other[name]);

/** What waits to be dug once the day stands at `share`. */
function stretchTo({ shown, isCollected }, share) {
  // Progress was wiped: there is less of a tunnel than was shown.
  if (share < shown) return { shown: share, pendingDigFrom: null, pendingDigTo: null, isCollected: false };
  if (share === shown) return { pendingDigFrom: null, pendingDigTo: null, isCollected };
  return { pendingDigFrom: shown, pendingDigTo: share };
}

/** Take in how the day stands. The same object comes back when nothing is new. */
export function followDay(mine, day, share) {
  const today = mine.day === day ? mine : { ...NEW_MINE, day };
  const next = { ...today, ...stretchTo(today, share) };
  return isSame(next, mine) ? mine : next;
}

/** The stretch has been dug on the screen. */
export const afterDigging = (mine) => ({ ...mine, shown: mine.pendingDigTo ?? mine.shown, pendingDigFrom: null, pendingDigTo: null });

export const afterCollecting = (mine) => ({ ...mine, isCollected: true });

/** The balance to show: today's reward is not in it while the diamond is still in the ground. */
export const shownBalance = (mine, share, balance, reward) => (share === 1 && !mine.isCollected ? Math.max(0, balance - reward) : balance);
