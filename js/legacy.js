// Progress collected on this device before accounts existed. It belongs to
// whoever used the device then, so a signed-in learner is asked whether it is
// theirs before it is added to their account.

import { signedIn } from "./account.js";
import { foldBackup } from "./backup.js";
import { buildBackup, countCards, readBackup } from "./core/backup.js";
import { DEVICE_KEY } from "./store.js";

const SKIP_KEY = "til-lenta:legacy-skip:";

/** The old progress as a checked backup; undefined until looked for, null when there is none. */
let found;

function read(now) {
  try {
    const raw = localStorage.getItem(DEVICE_KEY);
    if (!raw) return null;
    const result = readBackup(JSON.stringify(buildBackup(JSON.parse(raw), now)), now);
    return result.ok && countCards(result.backup) > 0 ? result.backup : null;
  } catch {
    return null; // unreadable or not in the expected shape: there is nothing to offer
  }
}

function isSkipped(accountId) {
  try {
    return localStorage.getItem(SKIP_KEY + accountId) !== null;
  } catch {
    return false;
  }
}

/** How many words of old progress wait on this device for the signed-in learner to claim; 0 for none. */
export function legacyCards(now = Date.now()) {
  const account = signedIn();
  if (!account || isSkipped(account.id)) return 0;
  if (found === undefined) found = read(now);
  return found ? countCards(found) : 0;
}

/**
 * Add the old progress to the signed-in account and remove the old copy.
 * @returns {Promise<number>} how many words changed
 * @throws when the lessons it belongs to cannot be read: the old copy stays
 */
export async function adoptLegacy() {
  if (!found) return 0;
  const { cards } = await foldBackup(found);
  found = null;
  try {
    localStorage.removeItem(DEVICE_KEY);
  } catch {
    // Left in place: the offer comes back, and folding it in again changes nothing.
  }
  return cards;
}

/** "Not mine": leave the old progress on the device for whoever it belongs to. */
export function skipLegacy() {
  const account = signedIn();
  if (!account) return;
  try {
    localStorage.setItem(SKIP_KEY + account.id, "1");
  } catch {
    // Not remembered: the offer is shown again next time.
  }
}
