// A street dialogue in three steps: listen, play the learner's part,
// then keep its key phrases for spaced review.

import { addPhrases, countAnswer, finishActivity } from "../actions.js";
import { course, courseNow } from "../app.js";
import { speak, stopSpeaking } from "../audio.js";
import { capital } from "../core/courses.js";
import { shuffle } from "../core/session.js";
import { h } from "../lib/dom.js";
import { button, doneBlock, markOptions, nextButton, optionButtons, speakButton, stageHead, verdict } from "./parts.js";
import { openStage } from "./stage.js";

const LEARNER = "B";
const DISTRACTORS = 2;

function bubble(line, { showMeaning = true } = {}) {
  return h(
    "button",
    { class: line.who === LEARNER ? "bubble me" : "bubble", onclick: () => speak(line.ru, { lang: courseNow().lang }) },
    h("span", { class: "sr-only" }, "Tinglash: "),
    h("span", { class: "ru", lang: courseNow().lang }, line.ru),
    showMeaning ? h("span", { class: "muted small" }, line.uz) : null,
  );
}

function otherLearnerLines(dialog) {
  const own = dialog.lines.filter((line) => line.who === LEARNER);
  const foreign = course().dialogs.filter((other) => other.n !== dialog.n).flatMap((other) => other.lines.filter((line) => line.who === LEARNER));
  return [...shuffle(own), ...shuffle(foreign)];
}

function optionsFor(line, dialog) {
  const wrong = otherLearnerLines(dialog).filter((other) => other.ru !== line.ru).slice(0, DISTRACTORS);
  return shuffle([line, ...wrong]);
}

export function openDialog(dialogNumber) {
  const dialog = course().dialogs.find((entry) => entry.n === dialogNumber);
  if (!dialog) return;
  const stage = openStage();
  const header = (note = "") => stageHead({ kicker: `${dialog.n}-dialog`, title: dialog.title, note });

  let playCount = 0;
  const stopPlayback = () => {
    playCount += 1;
    stopSpeaking();
  };
  const playAll = async () => {
    stopPlayback();
    const mine = playCount;
    for (const line of dialog.lines) {
      if (!stage.isOpen() || mine !== playCount) return;
      await speak(line.ru, { lang: courseNow().lang });
    }
  };

  const listen = () => {
    stage.setProgress(0.1);
    stage.show(
      [header("Avval tingla. Har bir gapni bosib, alohida eshitsang ham bo'ladi."), h("div", { class: "chat-log" }, dialog.lines.map((line) => bubble(line)))],
      [nextButton("Endi o'zim gapiraman", () => { stopPlayback(); rolePlay(0, []); }), button("Hammasini tinglash", playAll, "ghost", "play")],
    );
  };

  const rolePlay = (position, said) => {
    if (!stage.isOpen()) return;
    stage.setProgress(0.1 + (0.75 * position) / dialog.lines.length);
    const line = dialog.lines[position];
    if (!line) {
      phrases();
      return;
    }
    const log = h("div", { class: "chat-log" }, said.map((earlier) => bubble(earlier, { showMeaning: false })));
    if (line.who !== LEARNER) {
      speak(line.ru, { lang: courseNow().lang });
      rolePlay(position + 1, [...said, line]);
      return;
    }
    const options = optionsFor(line, dialog);
    const pick = (pickedAt) => {
      const isRight = options[pickedAt].ru === line.ru;
      countAnswer(isRight, 0);
      markOptions(buttons, options.findIndex((option) => option.ru === line.ru), pickedAt);
      speak(line.ru, { lang: courseNow().lang });
      stage.setFoot(
        verdict(isRight, isRight ? "To'g'ri!" : line.ru, line.uz),
        nextButton("Davom", () => rolePlay(position + 1, [...said, line])),
      );
    };
    const buttons = optionButtons(options.map((option) => option.ru), pick, { lang: courseNow().lang, isRussian: true });
    const question = h("div", { class: "banner" }, h("p", { class: "small muted" }, `Sening gaping. ${capital(courseNow().adverb)}sini tanla:`), h("div", { class: "meaning" }, line.uz));
    stage.show([header(), log, question], [h("div", { class: "options" }, buttons)]);
    question.scrollIntoView({ block: "nearest" }); // a longer talk pushes it out of sight
  };

  const phrases = () => {
    const ids = dialog.key.map((_, index) => `ph${dialog.n}x${index}`);
    addPhrases(ids);
    finishActivity("d", dialog.n, "dl");
    stage.setProgress(1);
    stage.show(
      [
        doneBlock({ picture: "task-dialog", title: "Dialog tugadi", text: "Bu iboralar takrorlashga qo'shildi: ertaga, keyin 3, 7 va 14 kundan so'ng so'raladi." }),
        dialog.key.map((phrase) =>
          h("div", { class: "example" }, h("div", { class: "grow" }, h("div", { class: "ru", lang: courseNow().lang }, phrase.ru), h("div", { class: "muted small" }, phrase.uz)), speakButton(phrase.ru, courseNow().lang)),
        ),
      ],
      [button("Tayyor", stage.close)],
    );
  };

  listen();
}
