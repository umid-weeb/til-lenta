// The state of one talk with the AI teacher, and how each thing that happens
// changes it. Pure: the screen only draws what is here.

import { FIRST_FACES } from "./cast.js";

export const PHASE = Object.freeze({
  opening: "opening", // the microphone is being opened
  listening: "listening",
  thinking: "thinking",
  reacting: "reacting", // the answer is known, the voice is on its way
  speaking: "speaking",
  idle: "idle", // the learner's turn
});
/** Phrases said right that fill the bar at the top. */
export const GOAL = 5;
const HISTORY = 6;
const FEW_LEFT = 10;
const RIGHT = "right";
const CLOSE = "close";
const WRONG = "wrong";

export function newTalk(mode, face) {
  return { mode, face, phase: PHASE.thinking, heard: "", say: "", phrase: null, verdict: "none", own: "", fix: null, level: 0, right: 0, left: null, problem: "", history: [] };
}

const withLine = (history, who, text) => (text ? [...history, { who, text }].slice(-HISTORY) : history);

/** The right sentence for a wrong one. A server older than the app names it in other places, and gives no reason. */
function fixOf({ fix, verdict, own, judged, phrase }) {
  if (fix) return { ru: fix.ru, uz: fix.uz ?? "", why: fix.why ?? "" };
  const right = verdict === CLOSE ? judged : own === WRONG ? phrase?.ru : "";
  return right ? { ru: right, uz: phrase?.ru === right ? phrase.uz : "", why: "" } : null;
}

/** What a line from the server changes. */
export function onEvent(talk, event) {
  switch (event.type) {
    case "heard":
      return { ...talk, heard: event.text, say: "", verdict: "none", own: "", fix: null, history: withLine(talk.history, "me", event.text) };
    case "reply":
      return {
        ...talk,
        phase: PHASE.reacting,
        say: event.say, phrase: event.phrase, verdict: event.verdict, own: event.own ?? "", fix: fixOf(event), face: event.face, level: event.level, left: event.left,
        right: talk.right + (isRight(event) ? 1 : 0),
        history: withLine(talk.history, "tutor", event.say),
      };
    case "audio":
      return { ...talk, phase: PHASE.speaking };
    default:
      return talk;
  }
}

/** A laugh or a start is over with the words it came with; anger, or a worry for the learner, stays. */
const PASSING = Object.freeze(["laugh", "surprised"]);
const TEACHER_BUSY = Object.freeze([PHASE.thinking, PHASE.reacting, PHASE.speaking]);
const calmed = ({ mode, face }) => (PASSING.includes(face) ? FIRST_FACES[mode] : face);

export const toPhase = (talk, phase) => ({ ...talk, phase, problem: "", face: TEACHER_BUSY.includes(phase) ? talk.face : calmed(talk) });
/** @param {string} problem  a code of core/problems.js */
export const withProblem = (talk, problem) => ({ ...toPhase(talk, PHASE.idle), problem });

/** Did the learner say the phrase they were asked for, or a Russian sentence of their own? Only such turns count as an answer of the day. */
export const isAttempt = ({ verdict, own }) => verdict === RIGHT || verdict === CLOSE || Boolean(own);
export const isRight = ({ verdict, own }) => verdict === RIGHT || own === RIGHT;
/** The phrase asked for was tried and missed: its word is one to come back to. */
export const isMissed = ({ verdict }) => verdict === CLOSE;
/** What was wrong in the last words of the learner, and what is right; null when nothing was. */
export const correctionOf = ({ heard, fix }) => (fix && heard ? { said: heard, ...fix } : null);
export const goalShare = ({ right }) => Math.min(1, right / GOAL);
export const isRunningOut = ({ left }) => left !== null && left <= FEW_LEFT;
