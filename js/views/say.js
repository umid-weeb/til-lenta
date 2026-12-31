// "Tez ayt": the sentences of a grammar lesson said aloud, from Uzbek, before
// the time is up. A lesson comes back on the days of core/say.js with new
// sentences, mixed with those of other lessons. A missed one comes back at the
// end of the round until it is said.

import { countAnswer, finishActivity, noteSaid } from "../actions.js";
import { course, courseNow, currentDay, currentDeck, sayState } from "../app.js";
import { stopSpeaking } from "../audio.js";
import { drillStep, newDrill } from "../core/build.js";
import { placeOf } from "../core/day.js";
import { firstAnswer, practiceRound, roundMinutes, sayRound } from "../core/say.js";
import { shuffle } from "../core/session.js";
import { canDictate } from "../lib/dictation.js";
import { h, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { button, doneBlock, nextButton } from "./parts.js";
import { sayAlone, sayByEar } from "./saysteps.js";
import { openStage } from "./stage.js";

const WAY = Object.freeze({ ear: "ear", alone: "alone" });
/** So many sentences running without a sound, and the microphone is taken to be deaf. */
const SILENT_LIMIT = 2;

/** How the learner goes about it; asked once while the page is open. */
let way = null;
/** The learner has not let the page listen: it is not offered again while the page is open. */
let isDeaf = false;

const canListen = () => canDictate() && !isDeaf;

/** What a round holds: "6 ta yangi, 4 ta takror". @param {{ isReview: boolean }[]} items */
export function roundWords(items) {
  const old = items.filter(({ isReview }) => isReview).length;
  const fresh = items.length - old;
  return [fresh > 0 ? `${fresh} ta yangi` : "", old > 0 ? `${old} ta takror` : ""].filter(Boolean).join(", ");
}

/** The sentences waiting to be said today. */
export const sayingsNow = (day = currentDay()) => sayRound(sayState(day), shuffle);

function intro(stage, items, start) {
  const begin = (chosen) => () => {
    way = chosen;
    start();
  };
  const steps = [
    "O'zbekcha gap chiqadi.",
    "Soat tugaguncha uni inglizcha ovoz chiqarib ayt.",
    canListen() ? "Telefon eshitib, to'g'risini ko'rsatadi." : "To'g'risini ko'r va o'zingni o'zing bahola.",
  ];
  stage.setProgress(0);
  stage.show(
    [doneBlock({ picture: "task-say", isDone: false, title: "Tez ayt", text: `Bugun ${roundWords(items)} gap.` }), h("ol", { class: "steps say-steps" }, steps.map((text) => h("li", null, h("span", null, text))))],
    canListen()
      ? [button("Mikrofon bilan boshlash", begin(WAY.ear), "", "mic"), button("Mikrofonsiz: o'zim baholayman", begin(WAY.alone), "ghost")]
      : [button("Boshlash", begin(WAY.alone))],
  );
}

function showDone(stage, { total, firstTry, isPractice }) {
  const left = sayingsNow();
  const returns = `${firstTry < total ? "Adashgan mavzuing ertaga yana chiqadi. " : ""}Har mavzu 1, 3, 7, 14 va 30 kundan keyin yangi gaplar bilan qaytadi.`;
  const text = isPractice ? "Aytish yengillashgani sari, suhbatda ham gap o'zi chiqadi." : returns;
  stage.setProgress(1);
  stage.setCombo(0);
  stage.show(
    [doneBlock({ picture: "task-say", title: `${total} tadan ${firstTry} tasi birinchi urinishda`, text })],
    left.length > 0
      ? [nextButton(`Davom: yana ${left.length} ta gap`, openSay), button("Tayyor", stage.close, "ghost")]
      : [button("Tayyor", stage.close), button("Yana mashq", openSay, "ghost")],
  );
}

/** Save what the first answers say about the lessons; a sentence that comes back a second time changes nothing. @param deck  the course the round is from */
function createLedger(items, deck) {
  let answers = {};
  return (item, passed) => {
    const { answers: next, settled } = firstAnswer(items, answers, item, passed);
    answers = next;
    if (settled) noteSaid(settled, deck);
    if (settled && Object.keys(answers).length === items.length) finishActivity("sy", currentDay(new Date(), deck).today, "sy", deck);
  };
}

const leadOf = ({ n, isReview }, lessons) => (isReview ? "O'tgan darslardan" : `${placeOf(lessons, n)}-dars: ${lessons.find((lesson) => lesson.n === n).title}`);

/** @returns {() => void} asks the next sentence, or the same one again if it has not been answered */
function runRound(stage, items, { isPractice, setCancel }) {
  // Another word list may be chosen on another device meanwhile: the round stays with its own.
  const deck = currentDeck();
  const { lang } = courseNow();
  const lessons = course().grammar;
  const save = isPractice ? () => {} : createLedger(items, deck);
  let run = newDrill(items);
  let silent = 0;

  const next = () => {
    stopSpeaking(); // or the microphone would hear it
    if (!stage.isOpen()) return;
    if (run.queue.length === 0) showDone(stage, { total: items.length, firstTry: run.firstTry, isPractice });
    else ask(run.queue[0]);
  };
  const answer = (item) => (passed) => {
    save(item, passed);
    run = drillStep(run, passed);
    countAnswer(passed, run.combo, deck);
    stage.setCombo(run.combo);
  };
  /** The same sentence again, the other way. */
  const go = (chosen) => () => {
    way = chosen;
    ask(run.queue[0]);
  };
  const giveUpEar = (isForGood) => {
    isDeaf = isDeaf || isForGood;
    toast("Mikrofon ishlamadi. O'zing baholab davom et.");
    go(WAY.alone)();
  };
  const onSilent = () => {
    silent += 1;
    if (silent < SILENT_LIMIT) return;
    way = WAY.alone; // from the next sentence on; the button leads back
    toast("Mikrofon eshitmayapti shekilli. Keyingisini o'zing bahola.");
  };
  const ask = (item) => {
    stage.setProgress((items.length - run.queue.length) / items.length);
    const step = { item, lead: leadOf(item, lessons), lang, onAnswer: answer(item), onNext: next };
    const onSound = () => { silent = 0; };
    const onEar = () => { silent = 0; go(WAY.ear)(); };
    if (way === WAY.ear && canListen()) setCancel(sayByEar(stage, { ...step, onSound, onSilent, onDeaf: giveUpEar, onAlone: go(WAY.alone) }));
    else setCancel(sayAlone(stage, { ...step, onEar: canListen() ? onEar : undefined }));
  };
  next();
  return next;
}

/**
 * Nobody is listened to, and no clock runs, while the page is out of sight; back on it, the sentence is asked again.
 * @param {{ cancel: () => boolean, resume: () => void }} round  cancel: says whether a sentence was being asked
 * @returns {() => void} ends the watch
 */
function pauseOutOfSight({ cancel, resume }) {
  let isPaused = false;
  const onChange = () => {
    if (document.hidden) isPaused = cancel() || isPaused;
    else if (isPaused) {
      isPaused = false;
      resume();
    }
  };
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/** What is due today; after that, any sentences of the lessons done so far, which change no dates. */
export function openSay() {
  const round = sayingsNow();
  const isPractice = round.length === 0;
  const items = isPractice ? practiceRound(sayState(), shuffle) : round;
  if (items.length === 0) {
    toast("Avval grammatika darsini o't: gaplar shu darsdan chiqadi");
    return;
  }
  let cancel = () => false;
  let resume = () => {};
  const unwatch = pauseOutOfSight({ cancel: () => cancel(), resume: () => resume() });
  const stage = openStage({
    onClose: () => {
      unwatch();
      cancel();
    },
  });
  const start = () => { resume = runRound(stage, items, { isPractice, setCancel: (callOff) => { cancel = callOff; } }); };
  if (way === null) intro(stage, items, start);
  else start();
}

/** The exercise on the home page: a row of its own under the start button. @param {{ day: object, isDone: boolean }} row */
export function sayRow({ day, isDone }) {
  const items = sayingsNow(day);
  const isWaiting = !isDone && items.length === 0;
  const detail = isWaiting ? "Bugungi grammatikadan keyin ochiladi" : isDone ? "Xohlasang, yana mashq qil" : `${roundWords(items)}: ovoz chiqarib ayt`;
  return h(
    "button",
    { class: isWaiting ? "reward say-row locked" : "reward say-row", type: "button", onclick: openSay },
    h("img", { class: "pic", src: "img/task-say.svg", alt: "" }),
    h("span", { class: "grow" }, h("span", { class: "task-name" }, "Tez ayt"), h("span", { class: "task-detail" }, detail)),
    isDone ? h("span", { class: "task-check" }, icon("check"), h("span", { class: "sr-only" }, " (bajarildi)")) : isWaiting ? icon("lock", { size: "sm" }) : h("span", { class: "say-time" }, `${roundMinutes(items)} daq`),
  );
}
