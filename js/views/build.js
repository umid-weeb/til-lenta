// The build steps as whole screens on a stage: prompt, board, tray and foot.
// A study round and the sentence drill both show them.

import { speak } from "../audio.js";
import { sentencePasses, sentenceTiles, stressedPieces } from "../core/build.js";
import { adverbOf, capital } from "../core/courses.js";
import { makeTiles } from "../core/session.js";
import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { sentenceBoard, wordBoard } from "./boards.js";
import { button } from "./parts.js";

const SLOW_RATE = 0.6;

/**
 * Build `item.ru` from its letters (or, for a phrase, its words).
 * @param stage   handles from openStage()
 * @param options { item, lang, others: Russian headwords that lend decoy letters (none for a word met today), onDone(passed) }
 */
export function showWordBuild(stage, { item, lang, others, onDone }) {
  const { answer, tiles } = makeTiles(item.ru, others);
  const board = wordBoard({
    answer,
    tiles,
    finished: stressedPieces(answer, item.st),
    lang,
    spaced: item.ru.includes(" "),
    onDone,
  });
  stage.show(
    [
      h(
        "div",
        { class: "prompt" },
        item.em ? h("div", { class: "emoji" }, item.em) : null,
        h("p", { class: "ask" }, `${capital(adverbOf(lang))}sini yig'`),
        h("div", { class: "meaning" }, item.uz),
        board.loom,
        board.note,
      ),
      board.tray,
    ],
    [h("div", { class: "pair" }, button("Yordam", board.hint, "ghost", "eye"), button("Bilmayman", board.giveUp, "ghost"))],
  );
}

/**
 * Says a sentence on request. Only the latest request counts: a replay cancels
 * the one before it, and that one's "not spoken" is not a silent device.
 * @returns {{ say: (rate?: number) => void, stop: () => void }}
 */
function sentenceVoice({ text, lang, onSilent }) {
  let latest = 0;
  let listening = true;
  const say = (rate) => {
    latest += 1;
    const mine = latest;
    speak(text, rate ? { lang, rate } : { lang }).then((spoken) => {
      if (!spoken && listening && mine === latest) onSilent();
    });
  };
  const stop = () => {
    listening = false;
  };
  return { say, stop };
}

/** What the sentence step asks: listen (again, or slowly), read the meaning, lay the line. */
function sentencePrompt({ meaning, hear, written, box }) {
  return h(
    "div",
    { class: "prompt" },
    h("p", { class: "ask" }, "Tingla va gapni yig'"),
    h(
      "div",
      { class: "row tight" },
      h("button", { class: "speak mid", "aria-label": "Gapni tinglash", onclick: () => hear() }, icon("speaker")),
      h("button", { class: "btn sm ghost", onclick: () => hear(SLOW_RATE) }, "Sekinroq"),
    ),
    h("div", { class: "meaning" }, meaning),
    written,
    box,
  );
}

/**
 * Hear `item.ex`, see what it means, build it from word tiles. What is heard
 * settles the word order. On a device that cannot say it, `onSilent` decides
 * what the step becomes; without one the sentence is shown to read.
 * @param stage   handles from openStage()
 * @param options { item, lang, others: items whose examples lend decoy words, decoys: how many, onDone(passed), onSilent?() }
 */
export function showSentenceBuild(stage, { item, lang, others, decoys, onDone, onSilent }) {
  const { answer, tiles } = sentenceTiles(item, others, Math.random, decoys);
  const written = h("p", { class: "build-text", lang, hidden: true }, item.ex);
  const voice = sentenceVoice({
    text: item.ex,
    lang,
    onSilent: () => {
      // The screen may have moved on, or the stage may be closed, by the time the voice gives up.
      if (!stage.isOpen() || !written.isConnected) return;
      if (onSilent) onSilent();
      else written.hidden = false;
    },
  });
  const hear = (rate) => voice.say(rate);
  const checkButton = button("Tekshirish", () => board.check());
  const board = sentenceBoard({
    answer,
    tiles,
    lang,
    onReady: (ready, byKeyboard) => {
      checkButton.disabled = !ready;
      if (ready && byKeyboard) checkButton.focus();
    },
    onMiss: () => hear(SLOW_RATE),
    onDone: (result) => {
      voice.stop();
      onDone(sentencePasses(result));
    },
  });
  stage.show(
    [sentencePrompt({ meaning: item.exu, hear, written, box: board.box }), board.tray],
    [h("div", { class: "pair stack" }, checkButton, button("Bilmayman", board.giveUp, "ghost"))],
  );
  hear();
}
