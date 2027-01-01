// Three rounds of "1 daqiqa gapir": what each has left behind, what the page
// says of it, and what the button under it does. Pure functions.

import { capital } from "./courses.js";
import { ROUNDS } from "./minute.js";
import { RETRY, isSaidAgain, problemOf } from "./problems.js";
import { isHeardApart, isPutRight } from "./spoken.js";
import { IN_USE, PHASE } from "./talk.js";

/**
 * @typedef {{ said: string, ru: string, uz: string, hint: string }} Fix  ru: put right, as in every sentence to say
 * @typedef {{ words: number, text: string, say: string, isOff: boolean, fixes: Fix[] | null, isChecked: boolean }} Told
 *   text: what was heard; say: the teacher's words; isOff: somebody is in trouble, the exercise is over; fixes: null while they are looked for
 * @typedef {{ rounds: Told[] }} Run
 */

/** What comes next. */
export const NEXT = Object.freeze({ wait: "wait", fix: "fix", round: "round", again: "again", send: "send", end: "end", close: "close" });
/** What the screen of a round shows. */
export const STEP = Object.freeze({ ready: "ready", telling: "telling", thinking: "thinking", answered: "answered", failed: "failed" });

/** @returns {Run} */
export const newRun = () => ({ rounds: [] });

const withRound = ({ rounds }, round, change) => ({ rounds: [...rounds.slice(0, round - 1), { ...rounds[round - 1], ...change }] });

/** @param {Run} run @param {number} round  from 1 @param {{ words: number, text: string, say: string, isOff: boolean }} reply @returns {Run} */
export const withReply = (run, round, reply) => withRound(run, round, { ...reply, fixes: null, isChecked: false });

/** @param {Run} run @param {number} round @param {{ fixes: Fix[], isChecked: boolean }} found @returns {Run} */
export const withFixes = (run, round, found) => withRound(run, round, found);

const isText = (value) => typeof value === "string" && value !== "";

/** What the server found, as far as it is whole and can be heard. @returns {{ fixes: Fix[], isChecked: boolean }} */
export function fixesOf({ fixes, isChecked }) {
  const whole = (Array.isArray(fixes) ? fixes : []).filter((fix) => isText(fix?.said) && isText(fix.ru) && isText(fix.uz) && isHeardApart(fix));
  return { fixes: whole.map(({ said, ru, uz, hint }) => ({ said: capital(said), ru: capital(ru), uz: capital(uz), hint: hint ?? "" })), isChecked: isChecked === true };
}

/** What the teacher has said so far. @param {Run} run */
export const historyOf = ({ rounds }) => rounds.filter(({ say }) => say).map(({ say }) => ({ who: "tutor", text: say }));

/** What the button under an answered round does. @param {Run} run @param {number} round */
export function nextAfter({ rounds }, round) {
  const { words, isOff, fixes } = rounds[round - 1];
  if (isOff) return NEXT.close;
  if (words === 0) return NEXT.again;
  if (fixes === null) return NEXT.wait;
  if (round === ROUNDS) return NEXT.end;
  return fixes.length > 0 ? NEXT.fix : NEXT.round;
}

/** How a round stands beside the one before it; "" for the first. */
export function comparison({ rounds }, round) {
  if (round === 1) return "";
  const more = rounds[round - 1].words - rounds[round - 2].words;
  if (more === 0) return "So'zlar soni oldingi safargidek.";
  return more > 0 ? `Oldingi safardan ${more} ta so'z ko'p.` : `Oldingi safardan ${-more} ta so'z kam. Hechqisi yo'q, bu safar yordam ham kamroq edi.`;
}

/** What has become of the search for mistakes. */
export function fixesLine({ rounds }, round) {
  const { fixes, isChecked } = rounds[round - 1];
  if (fixes === null) return "Gaplaringni tekshiryapman…";
  if (!isChecked) return "Bu safar xatolarni tekshirib bo'lmadi.";
  if (fixes.length === 0) return "Bu safar xato topmadim.";
  return round === ROUNDS ? `${fixes.length} ta xato topdim. Oxirgi sahifada ko'rasan.` : `${fixes.length} ta xato topdim. Avval o'zing to'g'rilab ko'r.`;
}

/** Every mistake once, and whether a later round had it rightly. @param {Run} run @returns {(Fix & { isRight: boolean })[]} */
export function correctedOf({ rounds }) {
  const found = rounds.flatMap(({ fixes }, at) => (fixes ?? []).map((fix) => ({ ...fix, isRight: rounds.slice(at + 1).some(({ text }) => isPutRight(text, fix)) })));
  return found.filter(({ ru }, at) => found.findIndex((one) => one.ru === ru) === at);
}

/** @param {object} talk  as of core/talk.js @returns {string} one of STEP */
export function stepOf({ phase, say, problem }) {
  if (problem) return STEP.failed;
  if (IN_USE.includes(phase)) return STEP.telling;
  if (phase === PHASE.thinking) return STEP.thinking;
  return say ? STEP.answered : STEP.ready;
}

/** What is worded for the talk, where a button is held down and lost words go off by themselves. */
const WORDED_HERE = Object.freeze({
  quiet: "Eshitilmadi. Telefonni yaqinroq tutib, balandroq gapir.",
  bad_request: "Ovozing yuborilmadi. Yana bir marta gapirib ber.",
  too_large: "Ovoz yozuvi juda katta chiqdi. Bu safar sal qisqaroq gapir.",
  offline: "Internet uzildi. Gaping saqlangan: internet kelgach, qayta yubor.",
});

/** @param {string} code  from the server, the microphone or the network @returns {{ text: string, act: string }} act: one of NEXT */
export function faultFor(code) {
  const { text, retry } = problemOf(code);
  const act = isSaidAgain(code) ? NEXT.again : retry === RETRY.send ? NEXT.send : NEXT.close;
  return { text: WORDED_HERE[code] ?? text, act };
}
