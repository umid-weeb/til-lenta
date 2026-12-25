// The living phrases: which of them the AI teacher teaches next, and on which
// day each is asked for again. They are kept like words, one card each, in a
// document of their own. Pure functions; the phrases are in data/live.js.

import { gapAfter, graduate, isDue, isMastered, review } from "./srs.js";

export const LIVE_BUCKET = "live";
const PREFIX = "lv_";
const LIVE_CARD = /^lv_[a-z][1-9]\d{0,2}$/;
/** More in a day would not be kept: in a month this makes some two hundred and forty. */
export const FRESH_PER_DAY = 8;
/** So many of each kind are told to the teacher, who uses one at a time. */
const SENT = 3;
/** The new ones are drawn from the next few, so that two learners are not taught alike. */
const DRAWN_FROM = 6;

export const cardIdOf = (id) => `${PREFIX}${id}`;
export const isLiveCard = (cardId) => LIVE_CARD.test(cardId);

const isTaughtOn = (card, day) => card.s === 1 && card.l === 0 && card.d === day + gapAfter(1);

/**
 * What a turn of the talk means for the card of a phrase.
 * @param {{ s: number, d: number, l: number, u: number } | undefined} card
 * @param {string} result  taught, recalled, hinted (with help) or forgot
 * @param {number} day  the study day
 * @param {number} now  seconds
 * @returns {object | null} the new card; null when nothing changes
 */
export function cardAfter(card, result, day, now) {
  if (!card) return result === "taught" ? graduate(day, now) : null;
  if (result === "forgot") return review(card, false, day, now);
  if (!isDue(card, day)) return null; // said again ahead of its day: that proves little
  if (result === "recalled") return review(card, true, day, now);
  return result === "hinted" ? { ...card, d: day + gapAfter(card.s), u: now } : null;
}

const tellable = ({ id, ru, uz, plain, when, pic, tag }) => ({ id, ru, uz, plain, when, pic, tag });

/**
 * What the teacher may ask for and what may be taught now.
 * @param {object[]} entries  data/live.js, easy ones first
 * @param {Record<string, object>} cards  of the course
 * @param {{ today: number, isDueInTalk: (id: string) => boolean, shuffle: (list: object[]) => object[] }} now
 *   isDueInTalk: taught earlier in this very talk, long enough ago to be asked for once more
 * @returns {{ due: object[], fresh: object[] }}
 */
export function liveNow(entries, cards, { today, isDueInTalk, shuffle }) {
  const cardOf = ({ id }) => cards[cardIdOf(id)];
  const due = entries.filter((entry) => isDue(cardOf(entry), today)).sort((a, b) => cardOf(a).d - cardOf(b).d);
  const again = entries.filter((entry) => cardOf(entry) && !isDue(cardOf(entry), today) && isDueInTalk(entry.id));
  const unseen = entries.filter((entry) => !cardOf(entry));
  const taughtToday = entries.filter((entry) => cardOf(entry) && isTaughtOn(cardOf(entry), today)).length;
  const isFull = taughtToday >= FRESH_PER_DAY;
  return {
    due: [...due, ...again].slice(0, SENT).map(tellable),
    fresh: isFull ? [] : shuffle(unseen.slice(0, DRAWN_FROM)).slice(0, SENT).map(tellable),
  };
}

/** @returns {{ entry: object, inDays: number, isKept: boolean }[]}  what was learned, the last touched first; inDays: until it is asked for, 0 for now */
export function learnedLive(entries, cards, today) {
  return entries
    .filter(({ id }) => cards[cardIdOf(id)])
    .map((entry) => ({ entry, card: cards[cardIdOf(entry.id)] }))
    .sort((a, b) => b.card.u - a.card.u)
    .map(({ entry, card }) => ({ entry, inDays: Math.max(0, card.d - today), isKept: isMastered(card) }));
}

/** The learner's turns between teaching a phrase and asking for it in the same talk. */
const RECHECK_AFTER = 6;

/** Which phrases taught in this talk are to be asked for once more before it ends. */
export function createRecheck() {
  let turn = 0;
  let taughtAt = {};
  return {
    /** @param {{ id: string, result: string } | null | undefined} told  what the last answer did with a phrase */
    follow(told) {
      turn += 1;
      if (!told) return;
      const { [told.id]: _, ...others } = taughtAt;
      taughtAt = told.result === "taught" ? { ...others, [told.id]: turn } : others;
    },
    isDue: (id) => Object.hasOwn(taughtAt, id) && turn - taughtAt[id] >= RECHECK_AFTER,
  };
}
