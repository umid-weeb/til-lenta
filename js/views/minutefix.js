// Between two rounds of "1 daqiqa gapir" the learner says rightly what was
// wrong: from the Uzbek and a hint, before the right words are shown.

import { countAnswer } from "../actions.js";
import { courseDeck, courseNow } from "../app.js";
import { stopSpeaking } from "../audio.js";
import { canDictate } from "../lib/dictation.js";
import { h, toast } from "../lib/dom.js";
import { sayAlone, sayByEar } from "./saysteps.js";

/** Longer than in "Tez ayt": here the learner looks for a mistake as well. */
const SECONDS = 15;

/** The browser does not listen, or may not: it is not tried again while the page is open. */
let isDeaf = false;

/**
 * @param stage  handles from openStage()
 * @param {import("../core/minuterun.js").Fix[]} fixes
 * @param {{ onDone: () => void, setCancel: (cancel: () => boolean) => void }} way
 * @returns {() => void} asks the sentence that was called off once more
 */
export function putRight(stage, fixes, { onDone, setCancel }) {
  const { lang } = courseNow();
  const deck = courseDeck();
  let at = 0;
  let isByEar = true;

  const next = () => {
    stopSpeaking(); // or the microphone would hear it
    if (!stage.isOpen()) return;
    if (at === fixes.length) onDone();
    else ask();
  };
  const alone = () => {
    isByEar = false;
    ask();
  };
  function ask() {
    const { said, ru, uz, hint } = fixes[at];
    const step = {
      item: { said, ru, uz, hint }, lead: ["Sen aytding:", h("b", { class: "minute-said", lang }, said)], lang, seconds: SECONDS,
      onAnswer(passed) {
        at += 1; // here, not on the way to the next one: that may be called off, and this one would be asked twice
        countAnswer(passed, 0, deck);
      },
      onNext: next,
    };
    const onDeaf = (isForGood) => {
      isDeaf = isDeaf || isForGood;
      toast("Mikrofon ishlamadi. O'zing baholab davom et.");
      alone();
    };
    if (isByEar && !isDeaf && canDictate()) setCancel(sayByEar(stage, { ...step, onSound: () => {}, onSilent: () => {}, onDeaf, onAlone: alone }));
    else setCancel(sayAlone(stage, step));
  }

  next();
  return next;
}
