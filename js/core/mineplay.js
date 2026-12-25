// The order of what the home screen shows once something is finished: the miner
// digs what is waiting, and only at the very end the diamond is taken. A step
// counts as seen when it has run to its end with the learner looking on; what
// was cut short is still waiting the next time.

import { afterCollecting, afterDigging } from "./mine.js";

export const hasSomethingToShow = (mine) => mine.pendingDigTo !== null || (mine.shown === 1 && !mine.isCollected);

/**
 * @param {object} stage
 * @param {() => typeof import("./mine.js").NEW_MINE} stage.read  the tunnel as it stands now, with whatever was finished since
 * @param {(mine: object) => void} stage.save
 * @param {() => boolean} stage.isWatched  the home screen is still there, and nothing lies over it
 * @param {(from: number, to: number) => Promise<void>} stage.dig
 * @param {() => Promise<void>} stage.collect  the diamond flies up and is counted
 */
export async function playMine({ read, save, isWatched, dig, collect }) {
  let mine = read();
  while (mine.pendingDigTo !== null) {
    await dig(mine.pendingDigFrom, mine.pendingDigTo);
    if (!isWatched()) return;
    save(afterDigging(mine));
    mine = read();
  }
  if (!isWatched() || !hasSomethingToShow(mine)) return;
  await collect();
  if (isWatched()) save(afterCollecting(mine));
}
