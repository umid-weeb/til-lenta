// The turns of a talk: what the learner said goes to the teacher, and the
// answer is shown and played as it arrives.

import { countAnswer, noteLiving, noteMiss, noteTalk } from "../actions.js";
import { course as courseContent, courseDeck, courseNow, currentDeck, livingPhrases } from "../app.js";
import { speak, stopSpeaking } from "../audio.js";
import { FIRST_FACES } from "../core/cast.js";
import { buildDay } from "../core/day.js";
import { dayTasks } from "../core/dayplan.js";
import { createRecheck, liveNow } from "../core/live.js";
import { shuffle } from "../core/session.js";
import { dayNumber } from "../core/srs.js";
import { IN_USE, PHASE, isAttempt, isMissed, isRight, newTalk, onEvent, settled, toPhase, withProblem, withUse, withWords } from "../core/talk.js";
import { itemSaid, phrasesFor, progressFor, topicExamples, topicFor, withoutPassed } from "../core/tutor.js";
import { setAudioSession } from "../lib/recorder.js";
import { createVoicePlayer } from "../lib/voiceplayer.js";
import { getState, space } from "../store.js";
import { askTutor } from "../tutor-api.js";
import { followWallet } from "../wallet.js";

/** Where the learner stands in the course, which is what the teachers teach whatever list is being studied, and what to practise in a talk. */
export function lessonNow() {
  const deck = courseDeck();
  const saved = space(deck.id);
  const day = buildDay(deck, saved, getState().prefs.pace);
  const { grammar } = courseContent();
  return { progress: progressFor(day, deck, saved, dayTasks(day, courseContent())), topic: topicFor(day, grammar), phrases: phrasesFor(deck, saved, shuffle, day.today, topicExamples(day, grammar)) };
}

/** The face of a teacher who worries about the learner. */
const CARING = "caring";
/** A slow network must not hold the learner's words back for the sake of the list. */
const LIST_MS = 1_500;

/** Without a line to the streaming listener the words come when the teacher has heard them. */
const NO_EAR = Object.freeze({ wantsPass: () => false, accept() {} });

/** The living phrases to be asked for and taught now. Without the list, which is one more file to be fetched, the talk goes on without them. */
async function livingNow(isDueInTalk) {
  const late = new Promise((resolve) => { setTimeout(resolve, LIST_MS, []); });
  const entries = await Promise.race([livingPhrases().catch(() => []), late]);
  return liveNow(entries, space(courseDeck().id).cards, { today: dayNumber(), isDueInTalk, shuffle });
}

/** Everything heard in a talk. To be made inside a tap: a phone keeps a page silent otherwise. */
export function talkSound() {
  const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  const context = Context ? new Context() : null;
  const player = context ? createVoicePlayer(context) : null;
  // A phone also puts sound to sleep after a call or a recording, so every tap wakes it again.
  const wake = () => context?.resume().catch(() => {}); // stays asleep: the words are still on the screen
  return {
    context,
    player,
    /** Out of the loudspeaker, and heard even with the phone's silent switch on. */
    toSpeaker() {
      setAudioSession("playback");
      wake();
    },
    hush() {
      wake();
      player?.stop();
      stopSpeaking();
    },
    close() {
      player?.close();
      setAudioSession("auto");
      context?.close().catch(() => {}); // closed already
    },
  };
}

/**
 * @param {{
 *   mode: "kind" | "strict" | "joker",
 *   keeps: "" | "text" | "voice",
 *   sound: ReturnType<typeof talkSound>,
 *   isOpen: () => boolean,
 *   isHeard: () => boolean,
 *   paint: (talk: object) => void,
 *   onFail: (error: Error) => void,
 *   onUnheard?: () => boolean,
 *   ear?: { wantsPass: () => boolean, accept: (pass: object) => void },
 * }} setup  ear: the line to the streaming listener, for which the server gives passes; onUnheard: nothing was understood of the learner's line; true when the teacher need not say so
 */
export function talkTurns({ mode, keeps, sound, isOpen, isHeard, paint, onFail, onUnheard = () => false, ear = NO_EAR }) {
  const leaving = new AbortController();
  const recheck = createRecheck();
  let { phrases } = lessonNow();
  let talk = newTalk(mode, FIRST_FACES[mode]);
  let lastTurn = null; // kept until the next one: a recording is not asked for twice because of the network
  let askedAt = 0; // the server's clock moves when it is asked, not when the answer arrives
  let turnNumber = 0; // an answer is heard out only while no newer turn has begun
  let isByPhone = false; // the phone's own voice is speaking
  let isHeardOf = false; // the teacher has told what they heard: the words written meanwhile are of no more use

  const set = (next) => {
    talk = next;
    if (isOpen()) paint(talk);
  };
  const toPhaseNow = (phase) => set(toPhase(talk, phase));
  const settle = () => set(settled(talk));

  /** An attempt at a phrase is an answer of the day like any other, and its word is missed like any other. @param {string} tried  the phrase, which need not be the one asked for */
  function countAttempt(tried) {
    const deck = courseDeck();
    countAnswer(isRight(talk), 0, deck);
    noteTalk(deck);
    if (currentDeck().id !== deck.id) noteTalk(currentDeck()); // the way to its red diamond asks for extras too
    const item = isMissed(talk) ? itemSaid(deck, tried) : null;
    if (item) noteMiss(item.id, deck);
  }

  function receive(event) {
    if (event.type === "audio" && isHeard()) sound.player?.push(event.data);
    if (event.type !== "audio" || talk.phase !== PHASE.speaking) set(onEvent(talk, { ...event, at: askedAt }));
    if (event.type !== "reply") return;
    followWallet(event.wallet);
    recheck.follow(event.live);
    noteLiving(event.live, courseDeck());
    const left = withoutPassed(phrases, event.passed);
    phrases = left.length > 0 ? left : lessonNow().phrases; // a long talk goes round again
    if (isAttempt(talk)) countAttempt(event.judged);
  }

  /** "I did not hear you", which in a talk without a button is only shown. A teacher who says it to somebody in trouble says it aloud. */
  function isLeftUnsaid(reply) {
    if (reply.face === CARING) return false;
    lastTurn = { ...lastTurn, before: withUse(lastTurn.before, { ...reply, at: askedAt }) }; // the turn has been counted all the same
    followWallet(reply.wallet);
    return onUnheard();
  }

  /** Until the teacher's voice has ended; without one the phone says the phrase itself. */
  async function hearOut(hasVoice, isCurrent) {
    if (sound.player && hasVoice) {
      await sound.player.finished();
    } else if (talk.phrase && isHeard()) {
      isByPhone = true;
      toPhaseNow(PHASE.speaking);
      await speak(talk.phrase.ru, { lang: courseNow().lang });
      if (isCurrent()) isByPhone = false; // else it is another turn's by now
    }
  }

  /**
   * @param {{ start?: true, audio?: object }} said
   * @param {{ phrase: object | null, history: object[], quiz: object | null, moves: string[] }} asked  what the learner was answering
   */
  async function ask(said, { phrase, history, quiz, moves } = talk) {
    turnNumber += 1;
    const asked = { phrase, history, quiz, moves };
    const request = new AbortController();
    leaving.signal.addEventListener("abort", () => request.abort(), { once: true });
    lastTurn = { said, asked, request, before: talk };
    const mine = turnNumber;
    const isCurrent = () => mine === turnNumber && isOpen();
    let hasReply = false;
    let hasVoice = false;
    let isUnheard = false;
    askedAt = Date.now();
    isHeardOf = false;
    talk = { ...talk, ...asked };
    toPhaseNow(PHASE.thinking);
    try {
      const { progress, topic } = lessonNow();
      const live = await livingNow(recheck.isDue);
      if (!isCurrent()) return;
      await askTutor({ course: courseNow().id, mode, ...(keeps ? { keeps } : {}), phrases, ...asked, progress, topic, live, ...(ear.wantsPass() ? { ear: true } : {}), ...said }, (event) => {
        if (event.type === "ear") {
          ear.accept(event); // good for the whole talk, whatever becomes of this turn
          return;
        }
        if (!isCurrent()) return;
        isHeardOf ||= event.type === "heard";
        isUnheard ||= event.type === "heard" && event.text === "";
        if (event.type === "reply" && isUnheard && isLeftUnsaid(event)) return;
        hasReply ||= event.type === "reply";
        hasVoice ||= event.type === "audio";
        receive(event);
      }, request.signal);
    } catch (error) {
      if (!isCurrent()) return;
      if (!hasReply) {
        onFail(error);
        return;
      }
      // The words had come before the network broke off: only the voice is cut short.
    }
    if (isCurrent()) await hearOut(hasVoice, isCurrent);
    if (isCurrent()) settle();
  }

  /** The learner speaks over the teacher: the rest of the answer is dropped. */
  function interrupt() {
    turnNumber += 1;
    isByPhone = false;
    sound.hush();
  }

  /** The last question is taken back before its answer has come: the talk is as it was before. The server has counted a turn all the same. */
  function withdraw() {
    if (!lastTurn) return;
    turnNumber += 1;
    lastTurn.request.abort();
    isHeardOf = false;
    talk = { ...lastTurn.before, words: talk.words || lastTurn.before.words };
  }

  /** What has been written down of the line so far. @param {string} text */
  function showWords(text) {
    if (IN_USE.includes(talk.phase) || (talk.phase === PHASE.thinking && !isHeardOf)) set(withWords(talk, text));
  }

  return {
    now: () => talk,
    isByPhone: () => isByPhone,
    withdraw,
    showWords,
    toPhase: toPhaseNow,
    settle,
    /** @param {string} problem  a code of core/problems.js */
    fail: (problem) => set(withProblem(talk, problem)),
    ask,
    /** The same words once more, after they were lost on the way. */
    askAgain() {
      if (!lastTurn) return;
      interrupt();
      ask(lastTurn.said, lastTurn.asked);
    },
    interrupt,
    leave: () => leaving.abort(),
  };
}
