// "Tez ayt": the sentences of the grammar lessons, said aloud from Uzbek
// before the time is up. A lesson is said on the day it is learned and comes
// back 1, 3, 7, 14 and 30 days after, every time with sentences that have not
// been asked before. It is kept like a word, one card for a lesson, in a
// document of its own. Pure functions; the sentences are in data/en/say.js.

import { graduate, isDue, review } from "./srs.js";

export const SAY_BUCKET = "say";
const PREFIX = "gs_";
const SAY_CARD = /^gs_[1-9]\d?$/;
/** So many sentences at the head of a lesson's list are for the day it is learned. */
export const FIRST_SENTENCES = 6;
const PER_REVIEW = 2;
/** One round stays about three minutes long, whatever has piled up: so many lessons of either kind, fewer where both wait. */
const LESSONS_ALONE = Object.freeze({ fresh: 2, due: 6 });
const LESSONS_TOGETHER = Object.freeze({ fresh: 1, due: 4 });
/** Thinking, saying it and seeing what is right. */
const SECONDS_PER_SENTENCE = 12;
const SECONDS_PER_MINUTE = 60;
const PRACTICE_SIZE = 8;
/** A lesson that slipped moves on by so many pairs, which keeps its next sentences new ones (see pairAt). */
const PAIRS_PER_LAPSE = 3;

const SECONDS_ON_FIRST_DAY = 8;
const SECONDS_LATER = 5;
const SHORT_SENTENCE = 4;
const SECONDS_PER_EXTRA_WORD = 0.6;

export const sayCardId = (n) => `${PREFIX}${n}`;
export const isSayCard = (cardId) => SAY_CARD.test(cardId);

/**
 * @typedef {{ ru: string, uz: string, also?: string[], hint?: string }} Sentence
 * @typedef {{ n: number, say: Sentence[] }} SayLesson
 * @typedef {Sentence & { id: string, n: number, isReview: boolean }} SayItem
 * @typedef {{ say: SayLesson[], finished?: Record<string, number>, cards: object, today: number }} SayState
 *   say: in the order the lessons are taught; finished: the days they were finished on (tracks.g)
 */

/**
 * The lessons to be said today.
 * @param {SayState} state
 * @returns {{ due: number[], fresh: number[] }}  due: the longest overdue first; fresh: finished but never said, the latest first
 */
export function saySchedule({ say, finished = {}, cards, today }) {
  const read = say.map(({ n }) => n).filter((n) => finished[n] !== undefined);
  const cardOf = (n) => cards[sayCardId(n)];
  return {
    due: read.filter((n) => isDue(cardOf(n), today)).sort((a, b) => cardOf(a).d - cardOf(b).d || cardOf(a).s - cardOf(b).s),
    fresh: read.filter((n) => !cardOf(n)).reverse().sort((a, b) => finished[b] - finished[a]),
  };
}

/** Which pair of the review sentences a card has come to: it goes up with every review, passed or not. */
const pairAt = ({ s, l }) => s - 1 + l * PAIRS_PER_LAPSE;

function itemsOf({ n, say }, card) {
  const item = (at) => ({ ...say[at], id: `${n}.${at}`, n, isReview: Boolean(card) });
  if (!card) return say.slice(0, FIRST_SENTENCES).map((_, at) => item(at));
  const pairs = Math.floor((say.length - FIRST_SENTENCES) / PER_REVIEW);
  const from = FIRST_SENTENCES + (pairAt(card) % pairs) * PER_REVIEW;
  return Array.from({ length: PER_REVIEW }, (_, at) => item(from + at));
}

/**
 * One round: the new lesson in its own order, easy sentences first, then the old ones mixed with one another.
 * @param {SayState} state
 * @param {(items: SayItem[]) => SayItem[]} mix
 * @returns {SayItem[]}  empty when there is nothing to say today
 */
export function sayRound(state, mix) {
  const { due, fresh } = saySchedule(state);
  const lesson = (n) => itemsOf(state.say.find((entry) => entry.n === n), state.cards[sayCardId(n)]);
  const most = fresh.length > 0 && due.length > 0 ? LESSONS_TOGETHER : LESSONS_ALONE;
  return [...fresh.slice(0, most.fresh).flatMap(lesson), ...mix(due.slice(0, most.due).flatMap(lesson))];
}

/** How long a round takes. @param {SayItem[]} items @returns {number} minutes */
export const roundMinutes = (items) => Math.max(1, Math.round((items.length * SECONDS_PER_SENTENCE) / SECONDS_PER_MINUTE));

/** Sentences of finished lessons for whoever wants more; they change no card. @returns {SayItem[]} */
export function practiceRound({ say, finished = {} }, mix) {
  const all = say.filter(({ n }) => finished[n] !== undefined).flatMap((lesson) => lesson.say.map((one, at) => ({ ...one, id: `${lesson.n}.${at}`, n: lesson.n, isReview: true })));
  return mix(all).slice(0, PRACTICE_SIZE);
}

/**
 * Take in an answer. Only the first one to a sentence says something about the lesson.
 * @param {SayItem[]} items  the whole round
 * @param {Record<string, boolean>} answers  the first answers so far, by sentence
 * @returns {{ answers: Record<string, boolean>, settled: { n: number, passed: boolean } | null }}
 *   settled: the lesson whose last sentence this was
 */
export function firstAnswer(items, answers, { id, n }, passed) {
  if (answers[id] !== undefined) return { answers, settled: null };
  const next = { ...answers, [id]: passed };
  const own = items.filter((item) => item.n === n).map((item) => next[item.id]);
  return { answers: next, settled: own.includes(undefined) ? null : { n, passed: own.every(Boolean) } };
}

/** The card of a lesson after it was said; null when nothing changes, as before its day. */
export function cardAfterSaid(card, passed, day, now) {
  if (!card) return graduate(day, now);
  return isDue(card, day) ? review(card, passed, day, now) : null;
}

/** How long there is to think. @param {{ ru: string, isReview: boolean }} item @returns {number} whole seconds */
export function secondsFor({ ru, isReview }) {
  const extra = Math.max(0, ru.split(" ").length - SHORT_SENTENCE);
  return Math.round((isReview ? SECONDS_LATER : SECONDS_ON_FIRST_DAY) + extra * SECONDS_PER_EXTRA_WORD);
}
