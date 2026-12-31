// Everything the screens need to know about "today", derived from the saved
// progress. Pure: the same input always gives the same picture.

import { dayNumber, isDue, isMastered } from "./srs.js";
import {
  DAY_FULL, DAY_MIN, DAY_NONE, computeStreak, dayStatus, forecastDays, levelOf, quotaForLevel, throttledQuota,
} from "./plan.js";

export const ROUND_REVIEWS = 20;
export const ROUND_NEW = 5;

function dueItems(deck, cards, today) {
  return Object.keys(cards)
    .filter((id) => deck.byId.has(id) && isDue(cards[id], today))
    .sort((a, b) => cards[a].d - cards[b].d || cards[a].s - cards[b].s);
}

/**
 * @param deck   deck object from core/decks.js
 * @param saved  { cards, days, tracks } of that deck
 * @param pace   "light" | "plan" | "turbo"
 */
export function buildDay(deck, saved, pace, now = new Date()) {
  const today = dayNumber(now);
  const { cards, days, tracks } = saved;
  const entry = days[today] ?? {};
  const due = dueItems(deck, cards, today);
  const unseen = deck.words.filter((word) => !cards[word.id]);
  const earlier = Object.fromEntries(Object.entries(days).filter(([day]) => Number(day) !== today));
  const level = levelOf(earlier);

  const plannedQuota = entry.q ?? throttledQuota(quotaForLevel(level, pace), due.length, pace);
  const newDone = entry.n ?? 0;
  const quota = Math.min(plannedQuota, newDone + unseen.length);
  const answers = entry.a ?? 0;
  const nothingToDo = quota === 0 && due.length === 0 && answers === 0;
  const computed = nothingToDo ? DAY_MIN : dayStatus({ newDone, quota, reviewsLeft: due.length, answers });
  const status = Math.max(entry.st ?? DAY_NONE, computed);

  const learned = deck.words.filter((word) => cards[word.id]);
  const streak = computeStreak({ ...days, [today]: { ...entry, st: status } }, today);
  return {
    today,
    entry,
    due,
    unseen,
    level,
    plannedQuota,
    quota,
    newDone,
    newLeft: Math.max(0, quota - newDone),
    throttled: plannedQuota < quotaForLevel(level, pace),
    status,
    isFull: status >= DAY_FULL,
    nothingToDo,
    streak,
    total: deck.words.length,
    learnedCount: learned.length,
    masteredCount: learned.filter((word) => isMastered(cards[word.id])).length,
    daysLeft: forecastDays(Math.max(0, unseen.length - Math.max(0, quota - newDone)), level + 1, pace),
    tracks,
    cards,
  };
}

/**
 * The first item of a track that is not finished yet, or the one finished today. The list is in the order it is taught in; `n` is only a name.
 * What was finished today counts for the day even when this version of the course no longer has it.
 */
export function nextInTrack(items, finished = {}, today) {
  const doneToday = items.find((item) => finished[item.n] === today);
  if (doneToday) return { item: doneToday, done: true };
  const next = items.find((item) => finished[item.n] === undefined);
  return { item: next ?? items[items.length - 1], done: Object.values(finished).includes(today), exhausted: !next };
}

/** Which lesson of the course it is, counted from 1. @param {{ n: number }[]} items @param {number} n @returns {number} */
export const placeOf = (items, n) => items.findIndex((item) => item.n === n) + 1;

/** How many cards sit at each review stage (index 0 = not seen yet). */
export function stageCounts(deck, cards, stages = 6) {
  const counts = Array.from({ length: stages }, () => 0);
  for (const word of deck.words) {
    const card = cards[word.id];
    const slot = card ? Math.min(card.s, stages - 1) : 0;
    counts[slot] += 1;
  }
  return counts;
}

const NIGHT_WORDS = 30;
const SECONDS_TO_MS = 1000;

/**
 * The words of the night replay: those touched today, the freshest first. Where
 * the replay is the day's only task there are none, and the latest ones are played.
 * @returns {object[]}  words of the list
 */
export function nightWords(deck, cards, today, isOnlyTask) {
  const known = Object.keys(cards).filter((id) => deck.byId.has(id));
  const touched = known.filter((id) => dayNumber(new Date(cards[id].u * SECONDS_TO_MS)) === today).sort((a, b) => cards[a].s - cards[b].s);
  const latest = () => [...known].sort((a, b) => cards[b].u - cards[a].u);
  return (touched.length === 0 && isOnlyTask ? latest() : touched).slice(0, NIGHT_WORDS).map((id) => deck.byId.get(id));
}
