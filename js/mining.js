// Today's tunnel, kept on this device: one for each word list of each account.

import { localKey, signedIn, usesAccounts } from "./account.js";
import { currentDay, currentDeck, todayTasks } from "./app.js";
import { dayShare } from "./core/dayplan.js";
import { isDone } from "./core/diamonds.js";
import { NEW_MINE, afterCollecting, followDay, readMine, shownBalance } from "./core/mine.js";
import { diamondsIn, rewardToday, rewardTomorrow } from "./core/wallet.js";
import { DEVICE_KEY, getState } from "./store.js";
import { walletNow } from "./wallet.js";

/** For a device that keeps nothing: the tunnel then lasts as long as the page. */
let held = { key: "", mine: NEW_MINE };

const keyOf = (deckId) => `${usesAccounts() && signedIn() ? localKey() : DEVICE_KEY}:mine:${deckId}`;

export function saveMine(deckId, mine) {
  const key = keyOf(deckId);
  held = { key, mine };
  try {
    localStorage.setItem(key, JSON.stringify(mine));
  } catch {
    // Kept in memory only.
  }
}

function savedMine(key) {
  if (held.key === key) return held.mine;
  try {
    return readMine(localStorage.getItem(key));
  } catch {
    return NEW_MINE; // storage closed to the page
  }
}

/**
 * A day brings its diamonds once: with another word list finished today, or this
 * one wiped after the server had counted the day, the tunnel has none left.
 */
function isTakenAlready(deckId, today, share) {
  if (share < 1 && walletNow(today).last === today) return true;
  return Object.entries(getState().spaces).some(([id, { days }]) => id !== deckId && isDone(today, days?.[today], today));
}

/** The tunnel as it is once the day stands at `share`; a stretch still to be dug is kept from here on. */
function mineNow(deckId, today, share) {
  const saved = savedMine(keyOf(deckId));
  const followed = followDay(saved, today, share);
  const mine = !followed.isCollected && isTakenAlready(deckId, today, share) ? afterCollecting(followed) : followed;
  if (mine !== saved) saveMine(deckId, mine);
  return mine;
}

/**
 * Today as the home screen shows it.
 * @param day  result of currentDay
 * @returns {{ deckId: string, tasks: { id: string, isDone: boolean }[], share: number, mine: typeof NEW_MINE, reward: number, tomorrow: number }}
 *   reward, tomorrow: how many diamonds lie in the ground today, and will the day after
 */
export function mineToday(day = currentDay()) {
  const deckId = currentDeck().id;
  const tasks = todayTasks(day);
  const share = dayShare(tasks, day.entry);
  const wallet = walletNow(day.today);
  return { deckId, tasks, share, mine: mineNow(deckId, day.today, share), reward: rewardToday(wallet, day.today), tomorrow: rewardTomorrow(wallet, day.today) };
}

/** The balance over the tunnel: without today's reward while that still lies in the ground. */
export function diamondsShown(day = currentDay()) {
  const { mine, share, reward } = mineToday(day);
  return shownBalance(mine, share, diamondsIn(walletNow(day.today).seconds), reward);
}
