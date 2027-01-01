// The state of one talk with the AI teacher, and how each thing that happens
// changes it. Pure: the screen only draws what is here.

import { FIRST_FACES } from "./cast.js";
import { isUp, readTime } from "./talktime.js";
import { readWallet } from "./wallet.js";

export const PHASE = Object.freeze({
  opening: "opening", // the microphone is being opened
  listening: "listening",
  thinking: "thinking",
  reacting: "reacting", // the answer is known, the voice is on its way
  speaking: "speaking",
  idle: "idle", // the learner's turn
});
/** The microphone is being opened or listened to: hands off. */
export const IN_USE = Object.freeze([PHASE.opening, PHASE.listening]);
/** Phrases said right that fill the bar at the top. */
export const GOAL = 5;
const HISTORY = 24;
/** The kinds of the last turns are told to the server, which lets no kind follow itself again and again. */
const MOVES = 12;
const FEW_LEFT = 10;
const RIGHT = "right";
const CLOSE = "close";
const WRONG = "wrong";

export function newTalk(mode, face) {
  return { mode, face, phase: PHASE.thinking, heard: "", words: "", say: "", phrase: null, verdict: "none", own: "", fix: null, level: 0, right: 0, topic: null, left: null, time: null, wallet: null, isOver: false, problem: "", history: [], moves: [], quiz: null, card: null };
}

const withLine = (history, who, text) => (text ? [...history, { who, text }].slice(-HISTORY) : history);

/** The right sentence for a wrong one. A server older than the app names it in other places, and gives no reason. */
function fixOf({ fix, verdict, own, judged, phrase }) {
  if (fix) return { ru: fix.ru, uz: fix.uz ?? "", why: fix.why ?? "" };
  const right = verdict === CLOSE ? judged : own === WRONG ? phrase?.ru : "";
  return right ? { ru: right, uz: phrase?.ru === right ? phrase.uz : "", why: "" } : null;
}

/** The diamonds after this answer, and when they were counted; null from a server that has none. */
function walletOf(event) {
  const wallet = readWallet(event.wallet);
  return wallet && { ...wallet, at: event.at };
}

/** The day's topic and how many of its pieces have been explained; null from a server that teaches none, or while there are more pressing things to talk about. */
function topicOf({ topic }) {
  const isWhole = typeof topic?.title === "string" && topic.title !== "" && Number.isInteger(topic.at) && Number.isInteger(topic.of) && topic.of > 0;
  return isWhole ? { title: topic.title, at: Math.min(topic.at, topic.of), of: topic.of } : null;
}

const TASK_KINDS = Object.freeze(["recall", "number", "clock"]);
const WAYS = Object.freeze(["say", "tell"]);
const isText = (value) => typeof value === "string" && value !== "";
/** What stands large while something is asked or taught; null from a server that sends none. */
function cardOf({ card }) {
  if (card?.kind === "live") return isText(card.ru) ? card : null;
  return TASK_KINDS.includes(card?.kind) && WAYS.includes(card.way) && isText(card.text) ? card : null;
}

/** The turn's kind and the question it leaves open. An answer without a kind only asks to say it again: what was open stays open. */
function taskAfter({ moves, quiz, card }, event) {
  if (!event.move) return { moves, quiz, card };
  return { moves: [...moves, event.move].slice(-MOVES), quiz: event.quiz ?? null, card: cardOf(event) };
}

/** The same talk, with what the server says is left of the time and the diamonds. */
export const withUse = (talk, event) => ({ ...talk, left: event.left, time: readTime(event.time, event.at), wallet: walletOf(event) });

/** What the learner is saying, or has just said, while nobody is sure of it yet. @param {string} words */
export const withWords = (talk, words) => ({ ...talk, words });

/** What a line from the server changes. */
export function onEvent(talk, event) {
  switch (event.type) {
    case "hearing": // words that were written while they were being said stay: a second guess would only flicker
      return talk.words === "" ? withWords(talk, event.text) : talk;
    case "heard":
      return { ...talk, heard: event.text, words: "", say: "", verdict: "none", own: "", fix: null, history: withLine(talk.history, "me", event.text) };
    case "reply":
      return {
        ...withUse(talk, event),
        phase: PHASE.reacting,
        say: event.say, phrase: event.phrase, verdict: event.verdict, own: event.own ?? "", fix: fixOf(event), topic: topicOf(event), face: event.face, level: event.level,
        ...taskAfter(talk, event),
        right: talk.right + (isRight(event) ? 1 : 0),
        history: withLine(talk.history, "tutor", event.say),
      };
    case "audio":
      return { ...talk, phase: PHASE.speaking };
    default:
      return talk;
  }
}

/** A laugh, a start or a tease is over with the words it came with; anger, sulking, or a worry for the learner, stays. */
const PASSING = Object.freeze(["laugh", "surprised", "coy"]);
const TEACHER_BUSY = Object.freeze([PHASE.thinking, PHASE.reacting, PHASE.speaking]);
const calmed = ({ mode, face }) => (PASSING.includes(face) ? FIRST_FACES[mode] : face);

/** While somebody speaks, and until the teacher has heard them. */
const WORDS_COME = Object.freeze([PHASE.listening, PHASE.thinking]);

export const toPhase = (talk, phase) => ({ ...talk, phase, problem: "", words: WORDS_COME.includes(phase) ? talk.words : "", face: TEACHER_BUSY.includes(phase) ? talk.face : calmed(talk) });
/** The time for one sitting is used up: this talk is over, whatever is pressed. */
export const TIME_UP = "talk_over";
/** So it is when the last diamond has been spent. */
export const SPENT = "no_diamonds";
const ENDINGS = Object.freeze([TIME_UP, SPENT]);

/** Why the talk cannot go on after this answer; "" when it can. */
export const endOf = ({ wallet, time }) => (wallet?.seconds === 0 ? SPENT : isUp(time) ? TIME_UP : "");
/** @param {string} problem  a code of core/problems.js */
export const withProblem = (talk, problem) => ({ ...toPhase(talk, PHASE.idle), problem, isOver: talk.isOver || ENDINGS.includes(problem) });

/** The teacher's words are over, heard out or cut short: the learner's turn, unless nothing is left to talk with. */
export const settled = (talk) => (endOf(talk) ? withProblem(talk, endOf(talk)) : toPhase(talk, PHASE.idle));

/** Did the learner say the phrase they were asked for, or a Russian sentence of their own? Only such turns count as an answer of the day. */
export const isAttempt = ({ verdict, own }) => verdict === RIGHT || verdict === CLOSE || Boolean(own);
export const isRight = ({ verdict, own }) => verdict === RIGHT || own === RIGHT;
/** The phrase asked for was tried and missed: its word is one to come back to. */
export const isMissed = ({ verdict }) => verdict === CLOSE;
/** What was wrong in the last words of the learner, and what is right; null when nothing was. */
export const correctionOf = ({ heard, fix }) => (fix && heard ? { said: heard, ...fix } : null);
export const goalShare = ({ right }) => Math.min(1, right / GOAL);
export const isRunningOut = ({ left }) => left !== null && left <= FEW_LEFT;
