// What a round of "1 daqiqa gapir" looks like: the teacher and the clock under
// the night sky, and below them what the learner may hold on to. Built once for
// a round, then only repainted: the teacher must not be made anew while she looks.

import { ROUNDS, ROUND_SECONDS, cuesFor } from "../core/minute.js";
import { NEXT, STEP, comparison, faultFor, fixesLine, nextAfter, stepOf } from "../core/minuterun.js";
import { PHASE } from "../core/talk.js";
import { h, mount } from "../lib/dom.js";
import { pastDoubleTap } from "../lib/doubletap.js";
import { button, nextButton } from "./parts.js";
import { sayDial } from "./saydial.js";
import { blinking, livingOf, tutorFace } from "./tutorface.js";
import { voiceMotion } from "./voicemotion.js";

/** Nothing here moves like the threads beside the talk button. */
const NO_WAVE = Object.freeze({ move: () => false });

const NOTES = Object.freeze([
  "Shu mavzuda 3 marta gapirasan. Har safar ko'pi bilan 1 daqiqa va 1 olmos ketadi.",
  "Shu gaplarni yana aytib ber. Endi faqat savollar qoladi.",
  "Oxirgisi: endi savollarsiz. Esingda qolganicha gapir.",
]);
const STATUS = Object.freeze({
  [PHASE.opening]: "Mikrofon ochilyapti…",
  [PHASE.listening]: "Inglizcha gapir, eshityapman",
  [PHASE.thinking]: "Mehribon o'ylayapti…",
});

const chip = ({ en, uz }) => h("li", { class: "minute-word" }, h("b", { lang: "en" }, en), " ", h("span", null, uz));

/** The questions and the words for this round. */
function helpFor(topic, round) {
  const { cues, words } = cuesFor(topic, round);
  if (cues.length === 0) return null;
  return [
    h("ul", { class: "minute-cues", "aria-label": "Yordamchi savollar" }, cues.map((cue) => h("li", null, cue))),
    words.length > 0 ? h("ul", { class: "minute-words", "aria-label": "Kerak bo'ladigan so'zlar" }, words.map(chip)) : null,
  ];
}

/** What is said of a round once it has been answered. */
const notesOn = (run, round) => [comparison(run, round), fixesLine(run, round)].filter(Boolean).map((line) => h("p", { role: "status" }, line));
const heardText = (text) => h("details", { class: "minute-text" }, h("summary", null, h("span", { class: "grow" }, "Eshitganim")), h("p", { lang: "en" }, text));

/** The way on from an answered round. */
function onwards(run, round, { onFix, onRound, onAgain, onEnd, onClose }) {
  switch (nextAfter(run, round)) {
    case NEXT.fix: return nextButton("Xatoni to'g'rilash", onFix);
    case NEXT.round: return nextButton(`${round + 1}-marta gapirish`, onRound);
    case NEXT.end: return nextButton("Natijani ko'rish", onEnd);
    case NEXT.again: return button("Yana urinib ko'rish", onAgain, "", "mic");
    case NEXT.close: return button("Yopish", onClose);
    default: return null;
  }
}

function failed(problem, { onAgain, onSend, onClose }) {
  const { text, act } = faultFor(problem);
  const way = { [NEXT.again]: button("Qaytadan gapirish", onAgain, "", "mic"), [NEXT.send]: button("Qayta yuborish", onSend), [NEXT.close]: button("Yopish", onClose) }[act];
  return { text, way };
}

/**
 * @param {{
 *   topic: import("../core/minute.js").Topic, round: number, stage: object,
 *   level: () => number, mouth: () => import("../core/liveliness.js").Shape,
 *   actions: { onBegin: () => void, onOther: (() => void) | null, onFinish: () => void, onFix: () => void, onRound: () => void, onAgain: () => void, onSend: () => void, onEnd: () => void, onClose: () => void },
 * }} setup  onOther: another topic; null where it is settled
 */
export function minuteScene({ topic, round, stage, level, mouth, actions }) {
  const face = tutorFace("kind", "smile");
  blinking(face);
  const ring = h("i", { class: "minute-ring" });
  const beside = h("div", { class: "minute-beside" });
  const line = h("p", { class: "minute-line", role: "status", tabIndex: -1 });
  const below = h("div", { class: "minute-below" });
  const sky = h(
    "div",
    { class: "prompt minute-sky" },
    h("p", { class: "ask" }, `${round}-marta, jami ${ROUNDS} marta`),
    h("h2", { class: "minute-title" }, topic.title),
    h("div", { class: "minute-pair" }, h("div", { class: "minute-globe" }, ring, face), beside),
    line,
  );
  const motion = voiceMotion({ face, ring, wave: NO_WAVE, level, mouth });
  const notes = h("div", { class: "minute-notes" });
  let dial = null;
  let shown = "";
  let step = "";
  let finish = null; // the button that ends a recording
  let onFinish = () => {};

  const freshDial = () => {
    dial?.stop();
    dial = sayDial(ROUND_SECONDS);
    mount(beside, dial.node);
  };
  const paintStep = {
    [STEP.ready]() {
      freshDial();
      mount(below, helpFor(topic, round));
      stage.setFoot(button("Gapirishni boshlash", actions.onBegin, "", "mic"), actions.onOther && button("Boshqa mavzu", actions.onOther, "ghost"));
    },
    [STEP.telling]() {
      if (step !== STEP.ready) {
        freshDial();
        mount(below, helpFor(topic, round));
      }
      finish = button("Tugatdim", () => onFinish());
      finish.disabled = true; // until the microphone is open there is nothing to finish
      stage.setFoot(finish);
    },
    [STEP.thinking]() {
      dial.stop();
      if (step !== STEP.telling) mount(below); // else the questions stay until there is something to read instead
      stage.setFoot();
    },
    [STEP.answered](talk, run) {
      const { words, isOff, text } = run.rounds[round - 1];
      const isCounted = words > 0 && !isOff;
      if (isCounted) mount(beside, h("p", { class: "minute-count" }, h("b", { class: "say-digits" }, String(words)), h("span", null, "so'z")));
      else mount(beside);
      if (isCounted) mount(notes, notesOn(run, round));
      if (step !== STEP.answered) mount(below, isCounted ? [notes, heardText(text)] : null); // else the text stays open for whoever is reading it
      stage.setFoot(onwards(run, round, actions));
    },
    [STEP.failed]({ problem }) {
      dial.stop();
      mount(below);
      stage.setFoot(failed(problem, actions).way);
    },
  };
  const lineFor = (now, talk) => {
    if (now === STEP.ready) return NOTES[round - 1];
    if (now === STEP.answered) return talk.say;
    return now === STEP.failed ? faultFor(talk.problem).text : STATUS[talk.phase];
  };
  function startListening() {
    dial.start();
    onFinish = pastDoubleTap()(actions.onFinish);
    finish.disabled = false;
  }

  function show(now, seen, talk, run) {
    const hadFocus = shown === "" || !document.body.contains(document.activeElement) || document.activeElement === document.body || document.activeElement.closest(".stage-foot") !== null;
    paintStep[now](talk, run);
    step = now;
    shown = seen;
    if (hadFocus) line.focus({ preventScroll: true }); // the button that was pressed is gone
  }

  return {
    body: h("div", { class: "minute" }, sky, below),
    /** @param {object} talk  as of core/talk.js @param {import("../core/minuterun.js").Run} run */
    paint(talk, run) {
      const now = stepOf(talk);
      const seen = now === STEP.answered ? `${now} ${nextAfter(run, round)}` : now;
      livingOf(face)?.follow(talk);
      motion.follow(talk.phase);
      const text = lineFor(now, talk);
      if (line.textContent !== text) line.textContent = text;
      line.classList.toggle("minute-says", now === STEP.answered);
      if (seen !== shown) show(now, seen, talk, run);
      if (talk.phase === PHASE.listening && finish.disabled) startListening();
    },
    close: motion.stop,
  };
}
