// The short report a learner's app leaves for their teacher, and how the
// teacher's screens read it. Pure functions only.
//
// A report holds facts with the study day they belong to and never the word
// "today": it may be read days after it was written.

import { DAY_FULL, DAY_MIN, DAY_NONE, FREEZE_MAX, computeStreak } from "./plan.js";
import { isMastered } from "./srs.js";

export const SUMMARY_VERSION = 1;
/** How many days back a report describes; enough for the teacher's calendar. */
export const SUMMARY_DAYS = 35;
export const WEEK_DAYS = 7;
const MAX_TEXT = 60;
/** No word list or counter comes near this; a larger number in a report is made up. */
const MAX_COUNT = 100_000;
const SECONDS_PER_DAY = 86_400;

/** How today looks for one learner, worst first: this is also the order of the teacher's list. */
export const TODAY = Object.freeze({ never: "never", none: "none", started: "started", min: "min", full: "full" });
const TODAY_ORDER = Object.freeze([TODAY.never, TODAY.none, TODAY.started, TODAY.min, TODAY.full]);

const size = (entries) => Object.keys(entries ?? {}).length;

/**
 * @param deck   deck object from core/decks.js
 * @param saved  { cards, days, tracks } of that deck
 */
export function buildSummary(deck, saved) {
  const { cards, days, tracks } = saved;
  const learned = deck.words.filter((word) => cards[word.id]);
  const active = Object.keys(days)
    .map(Number)
    .filter((day) => (days[day].a ?? 0) > 0 || (days[day].st ?? DAY_NONE) >= DAY_MIN);
  const last = active.length > 0 ? Math.max(...active) : null;
  // The last day that counts for a streak: a day of a few answers does not. The spare days in hand are those of that day.
  const counted = active.filter((day) => (days[day].st ?? DAY_NONE) >= DAY_MIN);
  const at = counted.length > 0 ? Math.max(...counted) : null;
  const spare = at === null ? 0 : computeStreak(days, at).freezes;
  const streak = last === null ? { streak: 0, best: 0 } : computeStreak(days, last);
  const recent = active.filter((day) => day > last - SUMMARY_DAYS);
  return {
    v: SUMMARY_VERSION,
    deck: deck.name,
    total: deck.words.length,
    learned: learned.length,
    mastered: learned.filter((word) => isMastered(cards[word.id])).length,
    last,
    at,
    streak: streak.streak,
    spare,
    best: streak.best,
    days: Object.fromEntries(recent.map((day) => [day, [days[day].st ?? DAY_NONE, days[day].n ?? 0, days[day].a ?? 0]])),
    lessons: size(tracks.g),
    dialogs: size(tracks.d),
  };
}

/** Below this a share is given with one decimal: five words of a thousand are half a percent, not nothing. */
const FINE_SHARE = 10;
const SMALLEST_SHARE = 0.1;

function roundShare(percent) {
  if (percent <= 0) return 0;
  return percent < FINE_SHARE ? Math.max(SMALLEST_SHARE, Math.round(percent * 10) / 10) : Math.round(percent);
}

/** A share as it is written in Uzbek: "0,5%". @param {number} percent @returns {string} */
export function percentText(percent) {
  return `${String(percent).replace(".", ",")}%`;
}

const whole = (value) => (Number.isInteger(value) && value >= 0 ? Math.min(value, MAX_COUNT) : 0);

/**
 * The latest study day a report can honestly speak of when the backend
 * received it at `writtenAt` (its own clock, in seconds): the day after, to
 * allow for the learner's time zone. Unknown time: no limit.
 */
function lastHonestDay(writtenAt) {
  return Number.isInteger(writtenAt) && writtenAt > 0 ? Math.floor(writtenAt / SECONDS_PER_DAY) + 1 : Infinity;
}

function dayState(entry) {
  const [status, , answers] = Array.isArray(entry) ? entry.map(whole) : [];
  if (status >= DAY_FULL) return TODAY.full;
  if (status >= DAY_MIN) return TODAY.min;
  return answers > 0 ? TODAY.started : TODAY.none;
}

const NEVER = Object.freeze({
  state: TODAY.never, deck: "", total: 0, learned: 0, mastered: 0, percent: 0, streak: 0, best: 0,
  daysAgo: null, newToday: 0, answersToday: 0, lessons: 0, dialogs: 0,
});

/**
 * The days in a row on study day `today`: a day without study ends them unless
 * a spare day covers it, and today is not over yet.
 */
function streakOn(summary, last, today, limit) {
  // A report from before the spare days were told: only yesterday's streak is still alive.
  const isOld = !Number.isInteger(summary.at);
  const missed = today - (isOld ? last : Math.min(summary.at, limit)) - 1;
  const spare = isOld ? 0 : Math.min(whole(summary.spare), FREEZE_MAX);
  return missed <= spare ? whole(summary.streak) : 0;
}

/**
 * A learner's report as it reads on study day `today`. Reports are written by
 * learners' devices: every number is checked before it is shown, and a day
 * that had not come yet when the backend received the report is not believed.
 * @param {number | null} writtenAt  when the backend received it, in seconds
 */
export function readSummary(summary, today, writtenAt = null) {
  const limit = lastHonestDay(writtenAt);
  const claimed = summary?.days !== null && typeof summary?.days === "object" ? summary.days : {};
  const dayEntry = (day) => (day <= limit ? claimed[day] : undefined);
  const week = Array.from({ length: WEEK_DAYS }, (_, index) => dayState(dayEntry(today - (WEEK_DAYS - 1) + index)));
  if (!summary || typeof summary !== "object" || !Number.isInteger(summary.last)) return { ...NEVER, week };
  const last = Math.min(summary.last, limit);
  const entry = Array.isArray(dayEntry(today)) ? dayEntry(today).map(whole) : [];
  const total = whole(summary.total);
  const learned = Math.min(whole(summary.learned), total);
  return {
    state: dayState(dayEntry(today)),
    deck: typeof summary.deck === "string" ? summary.deck.slice(0, MAX_TEXT) : "",
    total,
    learned,
    mastered: Math.min(whole(summary.mastered), learned),
    percent: total > 0 ? roundShare((100 * learned) / total) : 0,
    streak: streakOn(summary, last, today, limit),
    best: whole(summary.best),
    daysAgo: Math.max(0, today - last),
    newToday: entry[1] ?? 0,
    answersToday: entry[2] ?? 0,
    lessons: whole(summary.lessons),
    dialogs: whole(summary.dialogs),
    week,
  };
}

const later = (one, other) => (TODAY_ORDER.indexOf(one) >= TODAY_ORDER.indexOf(other) ? one : other);

/** Two reports of one person, each of a language: the day is the better one, the words stay those of the first. */
const joined = (report, other) => ({
  ...report,
  state: later(report.state, other.state),
  week: report.week.map((state, at) => later(state, other.week[at])),
  streak: Math.max(report.streak, other.streak),
  best: Math.max(report.best, other.best),
  daysAgo: report.daysAgo === null ? other.daysAgo : Math.min(report.daysAgo, other.daysAgo),
  newToday: report.newToday + other.newToday,
  answersToday: report.answersToday + other.answersToday,
});

/**
 * How a student stands today, with what was done in a language they learned before.
 * @param {{ summary: object | null, summaryAt?: number | null, others?: { summary: object | null, summaryAt?: number | null }[] }} student
 * @param {number} today
 */
export function readStudent({ summary, summaryAt, others }, today) {
  const elsewhere = (Array.isArray(others) ? others : []).map((other) => readSummary(other?.summary, today, other?.summaryAt)).filter(({ state }) => state !== TODAY.never);
  return elsewhere.reduce(joined, readSummary(summary, today, summaryAt));
}

/** Students with their reports read, those who still owe today's work first, then by name. */
export function readRoster(students, today) {
  return students
    .map((student) => ({ ...student, report: readStudent(student, today) }))
    .sort(
      (a, b) =>
        TODAY_ORDER.indexOf(a.report.state) - TODAY_ORDER.indexOf(b.report.state) ||
        (a.name || a.username).localeCompare(b.name || b.username),
    );
}

/** The numbers on a group's card. @param roster result of readRoster */
export function groupTotals(roster) {
  const done = roster.filter(({ report }) => report.state === TODAY.full || report.state === TODAY.min).length;
  const started = roster.filter(({ report }) => report.state === TODAY.started).length;
  const percent = roster.length > 0 ? roundShare(roster.reduce((sum, { report }) => sum + report.percent, 0) / roster.length) : 0;
  return { count: roster.length, done, started, missing: roster.length - done - started, percent };
}
