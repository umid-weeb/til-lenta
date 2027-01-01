// Everything that changes saved progress goes through here.

import { currentDay, currentDeck, todayTasks } from "./app.js";
import { isDayComplete } from "./core/dayplan.js";
import { bucketOf } from "./core/decks.js";
import { LIVE_BUCKET, cardAfter, cardIdOf, isLiveCard } from "./core/live.js";
import { MISS_TRACK } from "./core/merge.js";
import { RESULT } from "./core/session.js";
import { SAY_BUCKET, cardAfterSaid, sayCardId } from "./core/say.js";
import { graduate, markKnown, review } from "./core/srs.js";
import { patchDay, saveCard, saveTrack, space } from "./store.js";

const XP_PER_ANSWER = 10;
const XP_COMBO_BONUS = 5;
const COMBO_FOR_BONUS = 3;
const XP_PER_ACTIVITY = 30;

const nowSeconds = () => Math.floor(Date.now() / 1000);

function bump(patch, deck = currentDeck()) {
  const day = currentDay(new Date(), deck);
  const increased = Object.fromEntries(
    Object.entries(patch).map(([key, amount]) => [key, (day.entry[key] ?? 0) + amount]),
  );
  patchDay(deck.id, day.today, increased);
}

/** Store the day's status once it rises (none -> minimal -> full), and "dn" once every task of the day is done. */
export function refreshStatus() {
  const deck = currentDeck();
  const day = currentDay();
  const isNewlyDone = !day.entry.dn && isDayComplete(todayTasks(day));
  if (day.status <= (day.entry.st ?? 0) && !isNewlyDone) return;
  patchDay(deck.id, day.today, { st: day.status, ...(isNewlyDone ? { dn: 1 } : {}) });
}

/** Fix today's quota the first time the learner starts studying. */
export function startDay() {
  const deck = currentDeck();
  const day = currentDay();
  if (day.entry.q === undefined) patchDay(deck.id, day.today, { q: day.plannedQuota });
  refreshStatus();
}

/** @param deck  the list the answer belongs to, when it is not the one being studied */
export function countAnswer(correct, combo, deck = currentDeck()) {
  const bonus = correct && combo >= COMBO_FOR_BONUS ? XP_COMBO_BONUS : 0;
  bump({ a: 1, x: correct ? XP_PER_ANSWER + bonus : 0 }, deck);
}

/** Remember that a word was answered wrong today: the AI teacher brings it up in the talk. The teacher knows the course only, so a list of the learner's own is not noted. */
export function noteMiss(id, deck = currentDeck()) {
  if (!deck.builtin) return;
  const { today } = currentDay(new Date(), deck);
  if (space(deck.id).tracks[MISS_TRACK]?.[id] !== today) saveTrack(deck.id, MISS_TRACK, id, today);
}

/** Save what a finished queue item means for its card. */
export function applyResult({ id, result }) {
  const deck = currentDeck();
  const item = deck.byId.get(id);
  if (!item) return;
  const day = currentDay();
  const card = space(deck.id).cards[id];
  const now = nowSeconds();
  const save = (next) => saveCard(deck.id, bucketOf(item), id, next);

  if (result === RESULT.graduated) {
    save(graduate(day.today, now));
    bump({ n: 1 });
  } else if (result === RESULT.known) {
    save(markKnown(day.today, now));
    bump({ k: 1 });
  } else if (card) {
    save(review(card, result === RESULT.reviewedOk, day.today, now));
    bump({ r: 1 });
  }
  refreshStatus();
}

/** Put dialogue phrases into the review cycle, as if learned today. */
export function addPhrases(ids) {
  const deck = currentDeck();
  const { today } = currentDay();
  const cards = space(deck.id).cards;
  for (const id of ids) {
    const item = deck.byId.get(id);
    if (item && !cards[id]) saveCard(deck.id, bucketOf(item), id, graduate(today, nowSeconds()));
  }
}

/**
 * Mark a lesson, dialogue, song or night replay as done today.
 * @param track    "g" | "d" | "m" | "nt" | "gd" | "sb" (the sentence drill) | "sy" (the sentences said aloud) | "mg" (a topic told for a minute)
 * @param key      item number within the track
 * @param dayField counter of the day entry to set
 * @param deck     the course it belongs to, when another one may have been chosen meanwhile
 */
export function finishActivity(track, key, dayField, deck = currentDeck()) {
  const day = currentDay(new Date(), deck);
  if (space(deck.id).tracks[track]?.[key] === undefined) saveTrack(deck.id, track, String(key), day.today);
  if (!day.entry[dayField]) patchDay(deck.id, day.today, { [dayField]: 1, x: (day.entry.x ?? 0) + XP_PER_ACTIVITY });
  refreshStatus();
}

/** A lesson was said aloud, every sentence of it once: its card says when it comes back. @param {{ n: number, passed: boolean }} said */
export function noteSaid({ n, passed }, deck = currentDeck()) {
  const cardId = sayCardId(n);
  const next = cardAfterSaid(space(deck.id).cards[cardId], passed, currentDay(new Date(), deck).today, nowSeconds());
  if (next) saveCard(deck.id, SAY_BUCKET, cardId, next);
  refreshStatus();
}

/**
 * What became of a living phrase in the talk: taught, recalled, or forgotten. Its card says when it is asked for again.
 * @param {{ id: string, result: string } | null | undefined} told  by the server
 */
export function noteLiving(told, deck) {
  const cardId = cardIdOf(told?.id);
  if (!isLiveCard(cardId)) return;
  const { today } = currentDay(new Date(), deck);
  const next = cardAfter(space(deck.id).cards[cardId], told.result, today, nowSeconds());
  if (next) saveCard(deck.id, LIVE_BUCKET, cardId, next);
}

/** How many words the first minute about the first topic had: by them the same topic is compared with itself later. One measure a day. @param {number} words */
export function noteMinute(words, deck) {
  const { today, entry } = currentDay(new Date(), deck);
  if (words > 0 && !entry.mm) patchDay(deck.id, today, { mm: words });
}

/** The learner said something to the AI teacher today: extra work, which the red diamond asks for. */
export function noteTalk(deck) {
  const { today, entry } = currentDay(new Date(), deck);
  if (!entry.tk) patchDay(deck.id, today, { tk: 1 });
}
