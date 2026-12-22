// A run of four-option questions. A missed question comes back at the end
// until it is answered right, so a quiz always ends with everything correct.

import { countAnswer } from "../actions.js";
import { speak } from "../audio.js";
import { h } from "../lib/dom.js";
import { getState } from "../store.js";
import { button, verdict } from "./parts.js";

const ADVANCE_DELAY_MS = 1500;
const BLANK = "___";
const CYRILLIC = /[а-яё]/i;

/** The full sentence of a fill-in question, if it is a Russian one. */
function sentenceOf(question) {
  if (question.say) return question.say;
  if (!question.q.includes(BLANK)) return "";
  const filled = question.q.replace(BLANK, question.opts[question.a]).replace(/\([^)]*\)/g, "").trim();
  return CYRILLIC.test(filled) ? filled : "";
}

/**
 * @param stage     handles from openStage()
 * @param questions [{ q, opts, a, why, say? }]
 * @param options   { eyebrow, lang, onDone({ total, firstTry }) }
 */
export function runQuiz(stage, questions, { eyebrow = "", lang = "ru", onDone }) {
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
    buttons.forEach((node, position) => {
      node.disabled = true;
      if (position === question.a) node.classList.add("right");
      else if (position === picked) node.classList.add("wrong");
    });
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
    stage.setFoot(verdict(isRight, title, question.why), button("Davom →", next));
    if (isRight) advanceTimer = setTimeout(next, ADVANCE_DELAY_MS);
  };

  const ask = (question) => {
    stage.setProgress((total - run.queue.length) / total);
    const buttons = question.opts.map((option, position) =>
      h("button", { class: "opt ru", onclick: () => answer(question, position, buttons) }, option),
    );
    stage.show([
      h(
        "div",
        { class: "prompt" },
        eyebrow ? h("div", { class: "eyebrow" }, eyebrow) : null,
        h("div", { class: "meaning" }, question.q),
      ),
      h("div", { class: "options" }, buttons),
    ]);
  };

  next();
}
