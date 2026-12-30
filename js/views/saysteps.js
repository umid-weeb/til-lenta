// One sentence of "Tez ayt" on a stage: the Uzbek line and a clock, then what
// is right. The browser listens (sayByEar), or the learners judge themselves
// (sayAlone), as on phones where a page cannot listen.

import { localeOf, speak } from "../audio.js";
import { secondsFor } from "../core/say.js";
import { inStyleOf, isSaidRight } from "../core/spoken.js";
import { compareWords, inOneLine } from "../core/worddiff.js";
import { h } from "../lib/dom.js";
import { OUTCOME, hearOut } from "../lib/hearout.js";
import { getState } from "../store.js";
import { button, mixedText, nextButton, speakButton, verdict } from "./parts.js";
import { sayDial } from "./saydial.js";

const MS_PER_SECOND = 1000;
const ADVANCE_DELAY_MS = 1100;
/** The second tap of a double one falls on what has just come up: it is not meant. */
const DOUBLE_TAP_MS = 350;
/** For the microphone to come on; the first time, people have a question of the phone to answer. */
const SECONDS_TO_START = 8;
const SECONDS_TO_ALLOW = 40;
let isAllowed = false;

/**
 * @typedef {object} Step
 * @property {import("../core/say.js").SayItem} item
 * @property {string} lead  which lesson it is from, or that it is an old one
 * @property {string} lang
 * @property {(passed: boolean) => void} onAnswer  counts the answer
 * @property {() => void} onNext
 */

const uzbekLine = (text) => h("p", { class: "say-line", tabIndex: -1 }, text);

/** What a button does, once the screen has stood for a moment. */
function settled() {
  const shownAt = performance.now();
  return (act) => () => {
    if (performance.now() - shownAt >= DOUBLE_TAP_MS) act();
  };
}

/** The button that was pressed is gone: a screen reader goes on from here. */
const readFrom = (selector) => document.querySelector(`#overlay ${selector}`)?.focus({ preventScroll: true });

/** The question: the sentence in Uzbek, words not learned yet, the clock, and a line that tells what goes on. */
function question({ item, lead }, dial, status) {
  return h("div", { class: "prompt say-prompt" }, h("p", { class: "ask" }, lead), uzbekLine(item.uz), item.hint ? h("p", { class: "say-hint" }, mixedText(item.hint)) : null, dial.node, status);
}

const wordsMarked = (words, tag) => inOneLine(words).map(({ text, isOff }) => (isOff ? h(tag, null, text) : text));

/** The right sentence, large, and said aloud. After a mistake: what was heard, and in both the words that differ. */
function showAnswer(stage, { item, lead, lang }, heard = "") {
  const { said, right } = compareWords(inStyleOf(heard, item.ru), item.ru);
  const answer = heard === "" ? item.ru : wordsMarked(right, "b");
  stage.show([
    h("div", { class: "prompt say-prompt is-told" }, h("p", { class: "ask" }, lead), uzbekLine(item.uz), h("p", { class: "say-answer", lang, tabIndex: -1 }, answer), speakButton(item.ru, lang, { big: true })),
    heard === "" ? null : h("div", { class: "say-heard" }, h("span", { class: "muted small" }, "Eshitganim"), h("p", { lang }, wordsMarked(said, "s"))),
  ].filter(Boolean));
  readFrom(".say-answer");
  if (getState().prefs.autoSpeak) speak(item.ru, { lang });
}

/** @param {{ title: string, heard?: string, claim?: string }} miss  claim: for whoever did say it, and was not heard right */
function showMiss(stage, step, { title, heard = "", claim = "" }) {
  const tap = settled();
  const settle = (passed) => tap(() => {
    step.onAnswer(passed);
    step.onNext();
  });
  showAnswer(stage, step, heard);
  const foot = [verdict(false, title, "Eshitib, ovoz chiqarib qaytar."), nextButton("Tushundim", settle(false)), claim ? button(claim, settle(true), "ghost") : null];
  stage.setFoot(...foot);
}

const MISSES = Object.freeze({
  [OUTCOME.wrong]: (heard) => ({ title: "Bir oz boshqacha", heard, claim: "To'g'ri aytgandim" }),
  [OUTCOME.silent]: () => ({ title: "Hech narsa eshitmadim", claim: "Aytgandim, to'g'ri edi" }),
});

/**
 * The browser listens and judges.
 * @param stage  handles from openStage()
 * @param {Step & { onSound: () => void, onSilent: () => void, onDeaf: (isForGood: boolean) => void, onAlone: () => void }} step
 *   onSound: something was heard; onSilent: nothing was; onDeaf: the browser did not listen, for good where the learner
 *   has not allowed it; onAlone: the learner would rather go without
 * @returns {() => boolean} calls it off; says whether the sentence was still being asked
 */
export function sayByEar(stage, step) {
  const { item, lang, onAnswer, onNext, onSound, onSilent, onDeaf, onAlone } = step;
  const seconds = secondsFor(item);
  const dial = sayDial(seconds);
  const status = h("p", { class: "say-status", role: "status", lang: "uz" }, "Mikrofon ochilyapti…");
  const tap = settled();
  let advance = 0;
  let isAsked = true;

  const done = ({ outcome, heard }) => {
    dial.stop();
    isAsked = outcome === OUTCOME.right; // it goes on by itself in a moment
    if (outcome === OUTCOME.denied || outcome === OUTCOME.failed) return onDeaf(outcome === OUTCOME.denied && !isAllowed);
    if (outcome === OUTCOME.right) {
      onAnswer(true);
      stage.setFoot(verdict(true, "To'g'ri!", h("span", { lang }, item.ru)));
      advance = setTimeout(() => {
        isAsked = false;
        onNext();
      }, ADVANCE_DELAY_MS);
      return undefined;
    }
    if (outcome === OUTCOME.silent) onSilent();
    return showMiss(stage, step, MISSES[outcome](heard));
  };
  const leave = (next) => tap(() => {
    callOff();
    isAsked = false;
    next();
  });

  stage.show([question(step, dial, status)], [
    h("div", { class: "pair" }, button("Mikrofonsiz", leave(onAlone), "ghost"), button("Bilmayman", leave(() => showMiss(stage, step, { title: "Mana javobi" })), "ghost")),
  ]);
  readFrom(".say-line");
  const stopHearing = hearOut({
    locale: localeOf(lang),
    seconds,
    secondsToStart: isAllowed ? SECONDS_TO_START : SECONDS_TO_ALLOW,
    isRight: (heard) => isSaidRight(heard, item),
    onStart: () => {
      isAllowed = true;
      dial.start();
      status.textContent = "Inglizcha ayt, eshityapman";
    },
    onHeard: (heard) => {
      onSound();
      dial.markSpeaking();
      status.lang = lang;
      status.textContent = heard;
    },
    onDone: done,
  });
  function callOff() {
    clearTimeout(advance);
    dial.stop();
    stopHearing();
    return isAsked;
  }
  return callOff;
}

/**
 * The learner says it, sees what is right and judges.
 * @param stage  handles from openStage()
 * @param {Step & { onEar?: () => void }} step  onEar: where the browser may be able to listen
 * @returns {() => boolean} calls it off; says whether the sentence was still being asked
 */
export function sayAlone(stage, step) {
  const { item, onAnswer, onNext, onEar } = step;
  const seconds = secondsFor(item);
  const dial = sayDial(seconds);
  const tap = settled();
  let timeUp = 0;
  let isAsked = true;
  const callOff = () => {
    clearTimeout(timeUp);
    dial.stop();
    return isAsked;
  };
  const compare = () => {
    callOff();
    isAsked = false;
    showAnswer(stage, step);
    const tapNow = settled();
    const settle = (passed) => tapNow(() => {
      onAnswer(passed);
      onNext();
    });
    stage.setFoot(h("p", { class: "say-judge" }, "Shunday dedingmi?"), h("div", { class: "pair" }, button("Yo'q, adashdim", settle(false), "ghost"), button("Ha, to'g'ri", settle(true))));
  };
  const instead = (next) => tap(() => {
    callOff();
    isAsked = false;
    next();
  });

  stage.show([question(step, dial, h("p", { class: "say-status" }, "Ovoz chiqarib inglizcha ayt"))], [
    button("Aytdim", tap(compare)),
    h("div", { class: "pair" }, onEar ? button("Mikrofon bilan", instead(onEar), "ghost") : null, button("Bilmayman", instead(() => showMiss(stage, step, { title: "Mana javobi" })), "ghost")),
  ]);
  readFrom(".say-line");
  dial.start();
  timeUp = setTimeout(compare, seconds * MS_PER_SECOND);
  return callOff;
}
