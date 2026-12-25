// The learner's diamonds on this device. The server keeps the count: this
// module tells it which days were finished, remembers its last answer for the
// next start, and adds what it has not been told yet. Without accounts nothing
// is spent, so the finished days alone say how many there are.

import { api, localKey, signedIn, usesAccounts } from "./account.js";
import { claimableDays, diamondsEarned, doneAnywhere, runUpTo } from "./core/diamonds.js";
import { dayNumber } from "./core/srs.js";
import { EMPTY_WALLET, diamondsIn, readWallet, withDays } from "./core/wallet.js";
import { getState } from "./store.js";

const KEY_END = ":diamonds";
/** The server is asked again on coming back to the app, but not at every glance. */
const FRESH_MS = 60_000;
const SECONDS_PER_DIAMOND = 60;

const NOTHING_TOLD = Object.freeze({ days: "", at: 0, answered: [] });

let known = { accountId: "", wallet: EMPTY_WALLET };
/** days: as last sent, at that time; answered: those of them that the server has given its answer to */
let told = NOTHING_TOLD;
let isTelling = false;
const listeners = new Set();

/** @param {() => void} listener  called when the number of diamonds may have changed */
export function onWalletChange(listener) {
  listeners.add(listener);
}

function readSaved() {
  try {
    return readWallet(JSON.parse(localStorage.getItem(localKey() + KEY_END) ?? "null")) ?? EMPTY_WALLET;
  } catch {
    return EMPTY_WALLET; // nothing saved here that can be read: the server is asked in a moment
  }
}

function lastKnown() {
  const { id } = signedIn();
  if (known.accountId !== id) {
    known = { accountId: id, wallet: readSaved() };
    told = NOTHING_TOLD;
  }
  return known.wallet;
}

function earnedHere(today) {
  const days = doneAnywhere(getState().spaces, today);
  const last = days.at(-1) ?? null;
  return { seconds: diamondsEarned(days) * SECONDS_PER_DIAMOND, last, run: last === null ? 0 : runUpTo(days, last) };
}

/** What the learner has: seconds of talk, the last finished day and the run that ends there. */
export function walletNow(today = dayNumber()) {
  if (!usesAccounts() || !signedIn()) return earnedHere(today);
  return withDays(lastKnown(), claimableDays(getState().spaces, today), told.answered);
}

export const balance = () => diamondsIn(walletNow().seconds);

/** Take in a wallet the server sent, with this answer or with one of the talk's. */
export function followWallet(sent) {
  const wallet = readWallet(sent);
  if (!wallet || !signedIn()) return;
  known = { accountId: signedIn().id, wallet };
  try {
    localStorage.setItem(localKey() + KEY_END, JSON.stringify(wallet));
  } catch {
    // Not remembered: the next start asks the server before it can show the number.
  }
  for (const listener of listeners) listener();
}

/**
 * Tell the server which days are finished, when there is something new to tell
 * or its last answer has grown old. Called at every redraw, so most calls do nothing.
 */
export async function tellDays({ isForced = false } = {}) {
  if (!usesAccounts() || !signedIn() || isTelling) return;
  lastKnown();
  const days = claimableDays(getState().spaces, dayNumber());
  const isOld = Math.abs(Date.now() - told.at) > FRESH_MS;
  if (!isForced && !isOld && days.join() === told.days) return;
  isTelling = true;
  told = { ...told, days: days.join(), at: Date.now() };
  try {
    const wallet = await api("diamonds", { days });
    told = { ...told, answered: days };
    followWallet(wallet);
  } catch {
    // Offline, or a server without diamonds yet: told again in a minute, and until then the app adds them itself.
  } finally {
    isTelling = false;
  }
}
