// What the AI teacher is told about the learner before a talk: progress as a
// handful of numbers, and the phrases of the course worth practising now.
// Pure functions; nothing here leaves the device by itself.

import { nextInTrack } from "./day.js";
import { isDayComplete } from "./dayplan.js";
import { MISS_TRACK } from "./merge.js";
import { DAY_MIN, DAY_NONE } from "./plan.js";
import { isMastered } from "./srs.js";

export const MAX_PHRASES = 6;
/** Longer sentences are hard to say in one breath, and hard to hear. */
const MAX_LENGTH = 48;
const WEAK_PHRASES = 2;
const HARD_WORDS = 5;
/** Words missed in the last two days: how many are named, and how many of them get a phrase in one talk. */
const SLIPPED_WORDS = 5;
const SLIPPED_PHRASES = 2;
/** Examples of the day's grammar topic in one talk. */
const TOPIC_PHRASES = 3;
const PHRASE_ID = /^ph(\d+)x\d+$/;

const wasActive = (entry) => (entry?.a ?? 0) > 0 || (entry?.st ?? DAY_NONE) >= DAY_MIN;

/** Whole days without study between the last active day and today; 0 for somebody who has not started. */
function missedDays(days, today) {
  const active = Object.keys(days).map(Number).filter((day) => day < today && wasActive(days[day]));
  return active.length === 0 ? 0 : today - Math.max(...active) - 1;
}

/** The words that keep slipping, the worst first. Slips are never taken off a card, so a word learned for good since then is left out. */
function hardWords(deck, cards) {
  return deck.words
    .filter((word) => (cards[word.id]?.l ?? 0) > 0 && !isMastered(cards[word.id]))
    .sort((a, b) => cards[b.id].l - cards[a.id].l || cards[a.id].s - cards[b.id].s)
    .slice(0, HARD_WORDS);
}

/** The words and phrases last answered wrong on `day`, the most often forgotten first. */
export function slippedOn(deck, saved, day) {
  const misses = saved.tracks[MISS_TRACK] ?? {};
  const lapses = ({ id }) => saved.cards[id]?.l ?? 0;
  return [...deck.words, ...deck.extras].filter(({ id }) => misses[id] === day).sort((a, b) => lapses(b) - lapses(a)).slice(0, SLIPPED_WORDS);
}

/** The word or phrase of the course that a sentence of the talk came from; null for the learner's own sentence. */
export function itemSaid(deck, ru) {
  return deck.words.find((word) => word.ex === ru) ?? deck.extras.find((item) => item.ru === ru) ?? null;
}

/**
 * @param day    result of buildDay
 * @param deck   deck object from core/decks.js
 * @param saved  { cards, days, tracks } of that deck
 * @param {{ id: string, isDone: boolean }[]} tasks  the whole day's work, from dayTasks: words are only a part of it
 */
export function progressFor(day, deck, saved, tasks = []) {
  const yesterday = saved.days[day.today - 1] ?? {};
  const isAllDone = Boolean(day.entry.dn) || isDayComplete(tasks);
  const slipped = (on) => slippedOn(deck, saved, on).map((item) => item.ru);
  return {
    total: day.total,
    learned: day.learnedCount,
    streak: day.streak.streak,
    missed: missedDays(saved.days, day.today),
    due: day.due.length,
    isDone: day.isFull,
    isAllDone,
    left: isAllDone ? [] : tasks.filter((task) => !task.isDone).map(({ id }) => id),
    today: { plan: day.quota, learned: day.newDone, answers: day.entry.a ?? 0 },
    yesterday: { plan: yesterday.q ?? 0, learned: yesterday.n ?? 0, answers: yesterday.a ?? 0 },
    hard: hardWords(deck, saved.cards).map((word) => word.ru),
    slipped: { today: slipped(day.today), yesterday: slipped(day.today - 1) },
  };
}

const dialogOf = (item) => Number(PHRASE_ID.exec(item.id)?.[1] ?? 0);
/** Not one with a gap to fill in ("Меня зовут …"), nor with a Latin word ("Wi-Fi"), which the server refuses. */
const canBeSaid = ({ ru, uz }) => Boolean(ru) && Boolean(uz) && ru.length <= MAX_LENGTH && !/…|\.\.\.|[a-z]/i.test(ru);

/** What is said to practise a word: its example sentence; a phrase of a dialogue is said as it is. */
const sentenceOf = (item) => (item.ex ? { ru: item.ex, uz: item.exu ?? "" } : { ru: item.ru, uz: item.uz });

function unique(phrases) {
  return phrases.filter((phrase, at) => phrases.findIndex((other) => other.ru === phrase.ru) === at);
}

/** The day's lesson. After the last one the old ones come round again, another every day: they have all been read. */
function lessonOf(day, grammar) {
  const { item, done, exhausted } = nextInTrack(grammar, day.tracks.g, day.today);
  return exhausted ? { item: grammar[day.today % grammar.length], done: true } : { item, done };
}

/**
 * The day's grammar lesson, which the teacher explains in talk; null for a course without lessons.
 * @param {{ today: number, tracks: object }} day  result of buildDay
 * @param {{ title: string, hook: string, explain: string[], table: string[][] }[]} grammar
 */
export function topicFor(day, grammar) {
  if (grammar.length === 0) return null;
  const { item, done } = lessonOf(day, grammar);
  return { title: item.title, hook: item.hook, pieces: item.explain, rows: item.table, isRead: done };
}

/** Sentences that show the topic at work. */
export const topicExamples = (day, grammar) => (grammar.length === 0 ? [] : lessonOf(day, grammar).item.examples);

/**
 * Phrases to practise: examples of the day's topic, sentences with the words
 * missed today and yesterday, a few phrases the learner has met and is weakest
 * in, sentences with the words that keep slipping, then new ones from the next dialogues.
 * @param {(list: object[]) => object[]} shuffle  so that two talks on one day differ
 * @param {number} today  the study day
 * @param {{ ru: string, uz: string }[]} examples  see topicExamples
 * @returns {{ ru: string, uz: string, word?: string, topic?: true }[]} `word` is the missed one the sentence is for
 */
export function phrasesFor(deck, saved, shuffle, today, examples = []) {
  const { cards, tracks } = saved;
  const known = deck.extras.filter((item) => cards[item.id]).sort((a, b) => cards[a.id].s - cards[b.id].s);
  const slipped = [today, today - 1].flatMap((day) => slippedOn(deck, saved, day)).map((item) => ({ ...sentenceOf(item), word: item.ru }));
  const hard = hardWords(deck, cards).map(sentenceOf);
  const unseen = deck.extras.filter((item) => !cards[item.id] && tracks.d?.[dialogOf(item)] === undefined);
  const next = unseen.slice(0, MAX_PHRASES * 2);
  const ofTopic = shuffle(examples).filter(canBeSaid).slice(0, TOPIC_PHRASES).map(({ ru, uz }) => ({ ru, uz, topic: true }));
  const picked = [...ofTopic, ...slipped.filter(canBeSaid).slice(0, SLIPPED_PHRASES), ...known.slice(0, WEAK_PHRASES * 2).filter(canBeSaid).slice(0, WEAK_PHRASES), ...hard.filter(canBeSaid).slice(0, WEAK_PHRASES), ...shuffle(next).filter(canBeSaid), ...shuffle(known).filter(canBeSaid)];
  return unique(picked.map(({ ru, uz, word, topic }) => ({ ru, uz, ...(word ? { word } : {}), ...(topic ? { topic } : {}) }))).slice(0, MAX_PHRASES);
}

/** The list without a phrase that was answered, or tried often enough: it is not asked for again in this talk. */
export const withoutPassed = (phrases, passed) => (passed ? phrases.filter(({ ru }) => ru !== passed) : phrases);
