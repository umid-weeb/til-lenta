// A street dialogue in three steps: listen, play the learner's part,
// then keep its key phrases for spaced review.

import { addPhrases, countAnswer, finishActivity } from "../actions.js";
import { course } from "../app.js";
import { speak, stopSpeaking } from "../audio.js";
import { shuffle } from "../core/session.js";
import { h } from "../lib/dom.js";
import { button, speakButton, verdict } from "./parts.js";
import { openStage } from "./stage.js";

const LEARNER = "B";
const DISTRACTORS = 2;
const LANG = "ru";

function bubble(line, { showMeaning = true } = {}) {
  return h(
    "button",
    { class: line.who === LEARNER ? "bubble me" : "bubble", style: "text-align:left", onclick: () => speak(line.ru, { lang: LANG }) },
    h("div", { class: "ru", lang: LANG }, line.ru),
    showMeaning ? h("div", { class: "muted small" }, line.uz) : null,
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
  const header = h("div", { class: "stack" }, h("div", { class: "eyebrow" }, `${dialog.n}-dialog`), h("h2", { class: "title" }, `${dialog.em} ${dialog.title}`));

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
      await speak(line.ru, { lang: LANG });
    }
  };

  const listen = () => {
    stage.setProgress(0.1);
    stage.show(
      [header, h("p", { class: "muted small" }, "Avval tingla. Har bir gapni bosib, alohida eshitsang ham bo'ladi."), h("div", { class: "chat-log" }, dialog.lines.map((line) => bubble(line)))],
      [button("▶ Hammasini tinglash", playAll, "ghost"), button("Endi o'zim gapiraman →", () => { stopPlayback(); rolePlay(0, []); })],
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
      speak(line.ru, { lang: LANG });
      rolePlay(position + 1, [...said, line]);
      return;
    }
    const options = optionsFor(line, dialog);
    const buttons = options.map((option) => h("button", { class: "opt ru", lang: LANG, onclick: () => pick(option) }, option.ru));
    const pick = (option) => {
      const isRight = option.ru === line.ru;
      countAnswer(isRight, 0);
      buttons.forEach((node, index) => {
        node.disabled = true;
        if (options[index].ru === line.ru) node.classList.add("right");
        else if (options[index] === option) node.classList.add("wrong");
      });
      speak(line.ru, { lang: LANG });
      stage.setFoot(
        verdict(isRight, isRight ? "To'g'ri!" : line.ru, line.uz),
        button("Davom →", () => rolePlay(position + 1, [...said, line])),
      );
    };
    stage.show([header, log, h("div", { class: "banner" }, h("div", { class: "eyebrow" }, "Sen ayt"), h("div", { class: "meaning" }, line.uz))], [h("div", { class: "options" }, buttons)]);
  };

  const phrases = () => {
    const ids = dialog.key.map((_, index) => `ph${dialog.n}x${index}`);
    addPhrases(ids);
    finishActivity("d", dialog.n, "dl");
    stage.setProgress(1);
    stage.show(
      [
        h("div", { class: "summary" }, h("div", { class: "flame" }, dialog.em), h("h2", { class: "title" }, "Dialog tugadi"), h("p", { class: "muted" }, "Bu iboralar takrorlashga qo'shildi: ertaga, keyin 3, 7 va 14 kundan so'ng so'raladi.")),
        dialog.key.map((phrase) =>
          h("div", { class: "example" }, h("div", { class: "grow" }, h("div", { class: "ru", lang: LANG }, phrase.ru), h("div", { class: "muted small" }, phrase.uz)), speakButton(phrase.ru, LANG)),
        ),
      ],
      [button("Tayyor", stage.close)],
    );
  };

  listen();
}
