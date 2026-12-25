// The day's tasks: what has to be done for the white diamond. The miner's way,
// the calendar and the reward all read this one list.
//
// The list must not change while the day is being done, or the miner would walk
// back. So each task is asked about as it was in the morning: words learned
// today do not count as known, and a task that is finished stays on the list.

import { nextInTrack } from "./day.js";

export const TASK = Object.freeze({ review: "review", learn: "learn", grammar: "grammar", dialog: "dialog", build: "build", night: "night" });

export const TASK_NAMES = Object.freeze({
  [TASK.review]: "Takrorlash",
  [TASK.learn]: "Yangi so'zlar",
  [TASK.grammar]: "Grammatika",
  [TASK.dialog]: "Dialog",
  [TASK.build]: "Gap yig'ish",
  [TASK.night]: "Tungi takror",
});

/** The sentence drill joins the day's tasks once there are words to build from. */
export const BUILD_FROM_WORDS = 5;

const task = (id, isDone) => ({ id, isDone });

function courseTasks(day, { grammar, dialogs }) {
  const { tracks, entry, today } = day;
  const lesson = grammar.length > 0 ? nextInTrack(grammar, tracks.g, today) : { exhausted: true };
  const dialog = dialogs.length > 0 ? nextInTrack(dialogs, tracks.d, today) : { exhausted: true };
  const knownInTheMorning = day.learnedCount - (entry.n ?? 0) - (entry.k ?? 0);
  return [
    lesson.exhausted ? null : task(TASK.grammar, lesson.done),
    dialog.exhausted ? null : task(TASK.dialog, dialog.done),
    knownInTheMorning >= BUILD_FROM_WORDS ? task(TASK.build, Boolean(entry.sb)) : null,
  ];
}

/**
 * @param day     result of buildDay
 * @param {{ grammar: { n: number }[], dialogs: { n: number }[] } | null} course  null for a word list without lessons
 * @returns {{ id: string, isDone: boolean }[]}  in the order they are offered
 */
export function dayTasks(day, course) {
  const toReview = day.due.length;
  const tasks = [
    toReview + (day.entry.r ?? 0) > 0 ? task(TASK.review, toReview === 0) : null,
    day.quota > 0 ? task(TASK.learn, day.newLeft === 0) : null,
    ...(course ? courseTasks(day, course) : []),
  ].filter(Boolean);
  // Every word learned and none due: whoever has missed nothing must not lose their run over it.
  const isIdle = tasks.length === 0 && day.learnedCount > 0;
  return isIdle ? [task(TASK.night, Boolean(day.entry.nt))] : tasks;
}

/** How much of the day is done, 0 to 1: every task is the same share of the way. */
export const taskShare = (tasks) => (tasks.length === 0 ? 0 : tasks.filter(({ isDone }) => isDone).length / tasks.length);

/** The same for a day with its saved entry: one that was finished stays finished, even if more turns up to be done. */
export const dayShare = (tasks, entry) => (entry.dn ? 1 : taskShare(tasks));

/** A day without a single task (an empty word list) has nothing to be rewarded for. */
export const isDayComplete = (tasks) => tasks.length > 0 && tasks.every(({ isDone }) => isDone);
