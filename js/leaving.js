// Before the learner's screens are left, for the panel or for good, the last
// answers are sent: on the next device they must already be there.

import { chooseMode } from "./account.js";
import { flushNow, pendingCount } from "./store.js";

/** How long leaving waits for the last answers to be sent. */
const LEAVE_FLUSH_MS = 6_000;
/** Changing the mode keeps the account on this device: what is late is sent from there. */
const SWITCH_FLUSH_MS = 2_500;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let isSwitchingNow = false;

async function sendAll() {
  // The send under way is waited for; what is left after it is tried once more at once.
  await flushNow();
  if (pendingCount() > 0) await flushNow({ isForced: true });
}

/**
 * Send what is waiting. What cannot be sent in time stays in this device's copy.
 * @param {number} [patience]  milliseconds
 * @returns {Promise<boolean>} whether everything has reached the account
 */
export async function sendLastAnswers(patience = LEAVE_FLUSH_MS) {
  if (pendingCount() === 0) return true;
  // A send that fails leaves its answers waiting: the count tells.
  await Promise.race([sendAll().catch(() => {}), pause(patience)]);
  return pendingCount() === 0;
}

/** @returns {boolean} true from the press until the app starts again in the other mode */
export function isSwitching() {
  return isSwitchingNow;
}

/**
 * Start the app again in the other mode: each mode has its own pages.
 * @param {string} mode  one of MODE
 * @returns {Promise<void>}
 */
export async function switchMode(mode) {
  if (isSwitchingNow) return;
  isSwitchingNow = true;
  await sendLastAnswers(SWITCH_FLUSH_MS);
  chooseMode(mode);
  location.hash = "";
  location.reload();
}
