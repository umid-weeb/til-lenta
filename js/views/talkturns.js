// The turns of a talk: what the learner said goes to the teacher, and the
// answer is shown and played as it arrives.

import { countAnswer, noteMiss } from "../actions.js";
import { deckById } from "../app.js";
import { speak, stopSpeaking } from "../audio.js";
import { FIRST_FACES } from "../core/cast.js";
import { buildDay } from "../core/day.js";
import { BUILTIN_DECK_ID } from "../core/decks.js";
import { shuffle } from "../core/session.js";
import { PHASE, isAttempt, isMissed, isRight, newTalk, onEvent, toPhase, withError } from "../core/talk.js";
import { itemSaid, phrasesFor, progressFor, withoutPassed } from "../core/tutor.js";
import { setAudioSession } from "../lib/recorder.js";
import { createVoicePlayer } from "../lib/voiceplayer.js";
import { getState, space } from "../store.js";
import { askTutor } from "../tutor-api.js";

/** The Russian course is what the teachers teach, whatever list is being studied. */
const course = () => deckById(BUILTIN_DECK_ID);

/** Where the learner stands in the course, and what to practise in a talk. */
export function lessonNow() {
  const deck = course();
  const saved = space(deck.id);
  const day = buildDay(deck, saved, getState().prefs.pace);
  return { progress: progressFor(day, deck, saved), phrases: phrasesFor(deck, saved, shuffle, day.today) };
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
 *   sound: ReturnType<typeof talkSound>,
 *   isOpen: () => boolean,
 *   paint: (talk: object) => void,
 *   onFail: (error: Error) => void,
 * }} setup
 */
export function talkTurns({ mode, sound, isOpen, paint, onFail }) {
  const leaving = new AbortController();
  let { phrases } = lessonNow();
  let talk = newTalk(mode, FIRST_FACES[mode]);
  let turnNumber = 0; // an answer is heard out only while no newer turn has begun

  const set = (next) => {
    talk = next;
    if (isOpen()) paint(talk);
  };
  const toPhaseNow = (phase) => set(toPhase(talk, phase));

  /** An attempt at a phrase is an answer of the day like any other, and its word is missed like any other. @param {string} tried  the phrase, which need not be the one asked for */
  function countAttempt(tried) {
    const deck = course();
    countAnswer(isRight(talk), 0, deck);
    const item = isMissed(talk) ? itemSaid(deck, tried) : null;
    if (item) noteMiss(item.id, deck);
  }

  function receive(event) {
    if (event.type === "audio") sound.player?.push(event.data);
    if (event.type !== "audio" || talk.phase !== PHASE.speaking) set(onEvent(talk, event));
    if (event.type !== "reply") return;
    const left = withoutPassed(phrases, event.passed);
    phrases = left.length > 0 ? left : lessonNow().phrases; // a long talk goes round again
    if (isAttempt(talk)) countAttempt(event.judged);
  }

  /** Until the teacher's voice has ended; without one the phone says the phrase itself. */
  async function hearOut(hasVoice) {
    if (sound.player && hasVoice) {
      await sound.player.finished();
    } else if (talk.phrase) {
      toPhaseNow(PHASE.speaking);
      await speak(talk.phrase.ru, { lang: "ru" });
    }
  }

  /** @param {{ start?: true, text?: string, audio?: object }} said */
  async function ask(said) {
    turnNumber += 1;
    const mine = turnNumber;
    const isCurrent = () => mine === turnNumber && isOpen();
    const { phrase, history } = talk;
    let hasVoice = true;
    toPhaseNow(PHASE.thinking);
    try {
      await askTutor({ mode, phrases, phrase, history, progress: lessonNow().progress, ...said }, (event) => {
        if (!isCurrent()) return;
        if (event.type === "novoice") hasVoice = false;
        receive(event);
      }, leaving.signal);
      if (isCurrent()) await hearOut(hasVoice);
      if (isCurrent()) toPhaseNow(PHASE.idle);
    } catch (error) {
      if (isCurrent()) onFail(error);
    }
  }

  return {
    now: () => talk,
    toPhase: toPhaseNow,
    fail: (text) => set(withError(talk, text)),
    ask,
    /** The learner speaks over the teacher: the rest of the answer is dropped. */
    interrupt() {
      turnNumber += 1;
      sound.hush();
    },
    leave: () => leaving.abort(),
  };
}
