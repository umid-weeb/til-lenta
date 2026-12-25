// What a learner without diamonds is told: where the next ones come from.

import { rewardToday, rewardTomorrow } from "../core/wallet.js";
import { mineToday } from "../mining.js";
import { walletNow } from "../wallet.js";

/** @returns {string} */
export function spentText() {
  const { mine, tasks, share } = mineToday();
  const wallet = walletNow(mine.day);
  const isDayDone = share === 1 || tasks.length === 0;
  return isDayDone
    ? `Olmoslaring tugadi. Ertangi vazifalar yana ${rewardTomorrow(wallet, mine.day)} olmos olib keladi.`
    : `Olmoslaring tugadi. Bugungi vazifalarni tugat, ${rewardToday(wallet, mine.day)} olmos olasan.`;
}
