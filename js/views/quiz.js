// A run of four-option questions. A missed question comes back at the end
// until it is answered right, so a quiz always ends with everything correct.

import { countAnswer } from "../actions.js";
import { speak } from "../audio.js";
import { h } from "../lib/dom.js";
import { getState } from "../store.js";
import { markOptions, mixedText, nextButton, optionButtons, verdict } from "./parts.js";

const ADVANCE_DELAY_MS = 1500;
const BLANK = "___";
const CYRILLIC = /\p{Script=Cyrillic}/u;

/** The full sentence of a fill-in question: `say`, or in the Russian course the question itself when it is a Russian one. */
function sentenceOf(question) {
  if (question.say) return question.say;
  if (!question.q.includes(BLANK)) return "";
  const filled = question.q.replace(BLANK, question.opts[question.a]).replace(/\([^)]*\)/g, "").trim();
  return CYRILLIC.test(filled) ? filled : "";
}

/**
 * @param stage     handles from openStage()
 * @param questions [{ q, opts, a, why, say? }]
 * @param options   { lead: a line saying what this run of questions is, lang, onDone({ total, firstTry }) }
 */
export function runQuiz(stage, questions, { lead = "", lang = "ru", onDone }) {
  const total = questions.length;
  let run = { queue: questions.map((question, key) => ({ ...question, key })), missed: [], firstTry: 0, combo: 0 };

  let advanceTimer = 0;

  const next = () => {
    clearTimeout(advanceTimer);
    if (!stage.isOpen()) return;
    if (run.queue.length === 0) {
      stage.setProgress(1);
      stage.setCombo(0);
      onDone({ total, firstTry: run.firstTry });
      return;
    }
    ask(run.queue[0]);
  };

  const answer = (question, picked, buttons) => {
    const isRight = picked === question.a;
    markOptions(buttons, question.a, picked);
    const [, ...rest] = run.queue;
    const wasMissed = run.missed.includes(question.key);
    const combo = isRight ? run.combo + 1 : 0;
    run = {
      queue: isRight ? rest : [...rest, question],
      missed: isRight || wasMissed ? run.missed : [...run.missed, question.key],
      firstTry: run.firstTry + (isRight && !wasMissed ? 1 : 0),
      combo,
    };
    countAnswer(isRight, combo);
    stage.setCombo(combo);
    const sentence = sentenceOf(question);
    if (sentence && getState().prefs.autoSpeak) speak(sentence, { lang });
    const title = isRight ? "To'g'ri!" : `To'g'risi: ${question.opts[question.a]}`;
    stage.setFoot(verdict(isRight, title, mixedText(question.why)), nextButton("Davom", next));
    if (isRight) advanceTimer = setTimeout(next, ADVANCE_DELAY_MS);
  };

  const ask = (question) => {
    stage.setProgress((total - run.queue.length) / total);
    const buttons = optionButtons(question.opts, (position) => answer(question, position, buttons), { isRussian: true });
    stage.show([
      h(
        "div",
        { class: "prompt" },
        lead ? h("p", { class: "ask" }, lead) : null,
        h("div", { class: "meaning" }, question.q),
      ),
      h("div", { class: "options" }, buttons),
    ]);
  };

  next();
}
