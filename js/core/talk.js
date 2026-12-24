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

export function newTalk(mode, face) {
  return { mode, face, phase: PHASE.thinking, heard: "", say: "", phrase: null, verdict: "none", own: "", level: 0, right: 0, left: null, error: "", history: [] };
}

const withLine = (history, who, text) => (text ? [...history, { who, text }].slice(-HISTORY) : history);

/** What a line from the server changes. */
export function onEvent(talk, event) {
  switch (event.type) {
    case "heard":
      return { ...talk, heard: event.text, say: "", verdict: "none", own: "", history: withLine(talk.history, "me", event.text) };
    case "reply":
      return {
        ...talk,
        phase: PHASE.reacting,
        say: event.say, phrase: event.phrase, verdict: event.verdict, own: event.own ?? "", face: event.face, level: event.level, left: event.left,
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

export const toPhase = (talk, phase) => ({ ...talk, phase, error: "", face: TEACHER_BUSY.includes(phase) ? talk.face : calmed(talk) });
export const withError = (talk, error) => ({ ...toPhase(talk, PHASE.idle), error });

/** Did the learner say the phrase they were asked for, or a Russian sentence of their own? Only such turns count as an answer of the day. */
export const isAttempt = ({ verdict, own }) => verdict === RIGHT || verdict === CLOSE || Boolean(own);
export const isRight = ({ verdict, own }) => verdict === RIGHT || own === RIGHT;
/** The phrase asked for was tried and missed: its word is one to come back to. */
export const isMissed = ({ verdict }) => verdict === CLOSE;
export const goalShare = ({ right }) => Math.min(1, right / GOAL);
export const isRunningOut = ({ left }) => left !== null && left <= FEW_LEFT;
