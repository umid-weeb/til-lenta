// A study round: new words or reviews, one small step at a time.

import { applyResult, countAnswer, noteMiss, startDay } from "../actions.js";
import { currentDay, currentDeck } from "../app.js";
import { speak, voiceFailed } from "../audio.js";
import { canBuildSentence, decoysForStage } from "../core/build.js";
import { adverbOf, capital } from "../core/courses.js";
import { ROUND_NEW, ROUND_REVIEWS } from "../core/day.js";
import { PHRASE_BUCKET } from "../core/decks.js";
import { RESULT, advance, learnQueue, pickOptions, reviewQueue, stepToShow, stepsLeft } from "../core/session.js";
import { h } from "../lib/dom.js";
import { getState, space } from "../store.js";
import { showSentenceBuild, showWordBuild } from "./build.js";
import { button, exampleBox, grammarTag, markOptions, mixedText, nextButton, optionButtons, soundLine, speakButton, stressed, verdict, wordClass } from "./parts.js";
import { openStage } from "./stage.js";
import { renderSummary } from "./summary.js";

const ADVANCE_DELAY_MS = 900;
const MIN_FAMILIAR_POOL = 12;

/** The round in progress; replaced by a new object on every step. */
let round = null;

function buildQueue(kind) {
  const deck = currentDeck();
  const day = currentDay();
  const cards = space(deck.id).cards;
  if (kind === "review") {
    return reviewQueue(day.due.slice(0, ROUND_REVIEWS).map((id) => ({ id, s: cards[id].s })));
  }
  const size = kind === "bonus" ? ROUND_NEW : Math.min(ROUND_NEW, day.newLeft);
  return learnQueue(day.unseen.slice(0, size).map((word) => word.id));
}

/** @param {"review" | "learn" | "bonus"} kind */
export function startRound(kind) {
  const queue = buildQueue(kind);
  if (queue.length === 0) return;
  startDay();
  const deck = currentDeck();
  round = {
    stage: openStage({ onClose: () => { round = null; } }),
    deck,
    lang: deck.lang,
    ids: queue.map((entry) => entry.id),
    queue,
    stepsDone: 0,
    combo: 0,
    right: 0,
    wrong: 0,
    learned: 0,
    known: 0,
    reviewed: 0,
  };
  renderStep();
}

function say(text) {
  if (getState().prefs.autoSpeak) speak(text, { lang: round.lang });
}

function poolFor(item) {
  return item.u === PHRASE_BUCKET ? round.deck.extras : round.deck.words;
}

/**
 * Wrong answers shown in the language learned come from words the learner has met, when
 * there are enough of them: an unknown word would give the answer away.
 */
function familiarPool(item) {
  const all = poolFor(item);
  const cards = space(round.deck.id).cards;
  const familiar = all.filter((word) => cards[word.id] || round.ids.includes(word.id));
  return familiar.length >= MIN_FAMILIAR_POOL ? familiar : all;
}

function tally(current, result) {
  if (result === RESULT.graduated) return { ...current, learned: current.learned + 1 };
  if (result === RESULT.known) return { ...current, known: current.known + 1 };
  return { ...current, reviewed: current.reviewed + 1 };
}

function settle(outcome) {
  if (!round?.stage.isOpen()) return;
  const { queue, done } = advance(round.queue, outcome);
  const stepped = { ...round, queue, stepsDone: round.stepsDone + 1 };
  if (done) applyResult(done);
  round = done ? tally(stepped, done.result) : stepped;
  if (queue.length > 0) {
    renderStep();
    return;
  }
  round.stage.setProgress(1);
  renderSummary(round, startRound);
}

/** What the foot shows once a word step is answered: the pair, and after a miss its example. */
function wordAnswer(item) {
  return { ru: item.ru, uz: item.uz, context: exampleBox(item, round.lang) };
}

/** The same for a sentence step: the sentence itself, and after a miss the word it belongs to. */
function sentenceAnswer(item) {
  return { ru: item.ex, uz: item.exu, context: h("p", { class: "muted small" }, h("span", { lang: round.lang }, item.ru), ` — ${item.uz}`) };
}

function finishStep(item, isRight, { sayAnswer = true, answer = wordAnswer(item) } = {}) {
  const combo = isRight ? round.combo + 1 : 0;
  countAnswer(isRight, combo);
  if (!isRight) noteMiss(item.id);
  round = { ...round, combo, right: round.right + (isRight ? 1 : 0), wrong: round.wrong + (isRight ? 0 : 1) };
  round.stage.setCombo(combo);
  if (sayAnswer) say(answer.ru);
  if (isRight) {
    const { stage } = round;
    stage.setFoot(verdict(true, "To'g'ri!", `${answer.ru} — ${answer.uz}`));
    setTimeout(() => {
      if (round?.stage === stage) settle("ok");
    }, ADVANCE_DELAY_MS);
    return;
  }
  round.stage.setFoot(
    verdict(false, answer.ru, answer.uz),
    answer.context,
    button("Tushundim", () => settle("miss")),
  );
}

function renderIntro(item) {
  const { lang, stage } = round;
  const card = h(
    "div",
    { class: "prompt" },
    item.em ? h("div", { class: "emoji" }, item.em) : null,
    h("div", { class: wordClass(item.ru), lang }, stressed(item.st ?? item.ru)),
    soundLine(item),
    h("div", { class: "row wrap" }, speakButton(item.ru, lang), h("span", { class: "tag new" }, "yangi so'z"), grammarTag(item)),
    h("div", { class: "meaning" }, item.uz),
    item.alt ? h("div", { class: "muted small" }, mixedText(item.alt)) : null,
    item.f ? h("div", { class: "forms", lang }, item.f) : null,
    item.note ? h("div", { class: "muted small" }, item.note) : null,
  );
  stage.show(
    [card, exampleBox(item, lang)],
    [nextButton("Davom", () => settle("ok")), button("Buni bilaman", () => settle("known"), "ghost", "check")],
  );
  say(item.ru);
}

/** A four-option question; `toRussian` flips which side is the prompt. */
function renderChoice(item, promptNodes, { toRussian, sayAnswer }) {
  const options = pickOptions(item, toRussian ? familiarPool(item) : poolFor(item));
  const choose = (pickedAt) => {
    markOptions(buttons, options.findIndex((option) => option.id === item.id), pickedAt);
    finishStep(item, options[pickedAt].id === item.id, { sayAnswer });
  };
  const buttons = optionButtons(options.map((option) => (toRussian ? option.ru : option.uz)), choose, { lang: toRussian ? round.lang : "uz", isRussian: toRussian });
  round.stage.show([h("div", { class: "prompt" }, promptNodes), h("div", { class: "options" }, buttons)]);
}

function renderRead(item) {
  const { lang } = round;
  renderChoice(
    item,
    [
      h("p", { class: "ask" }, "Ma'nosi qaysi?"),
      h("div", { class: wordClass(item.ru), lang }, stressed(item.st ?? item.ru)),
      soundLine(item),
      speakButton(item.ru, lang),
    ],
    { toRussian: false, sayAnswer: false },
  );
  say(item.ru);
}

function renderProduce(item) {
  renderChoice(
    item,
    [
      item.em ? h("div", { class: "emoji" }, item.em) : null,
      h("p", { class: "ask" }, `${capital(adverbOf(round.lang))}si qaysi?`),
      h("div", { class: "meaning" }, item.uz),
    ],
    { toRussian: true, sayAnswer: true },
  );
}

function renderListen(item) {
  const { lang } = round;
  const fallbackWord = h("div", { class: wordClass(item.ru), lang, hidden: true }, stressed(item.st ?? item.ru));
  renderChoice(
    item,
    [h("p", { class: "ask" }, "Tingla. Ma'nosi qaysi?"), speakButton(item.ru, lang, { big: true }), fallbackWord],
    { toRussian: false, sayAnswer: false },
  );
  speak(item.ru, { lang }).then((spoken) => {
    if (!spoken) fallbackWord.hidden = false;
  });
}

/** s: a word met today, from its own letters. t: an older word, with decoy letters among them. */
function renderBuild(item, others) {
  showWordBuild(round.stage, { item, lang: round.lang, others, onDone: (passed) => finishStep(item, passed) });
}

function renderTiles(item) {
  renderBuild(item, poolFor(item).filter((other) => other.id !== item.id).map((other) => other.ru));
}

/** g: the word's example, built by ear. The stronger the word, the more foreign words among the tiles. */
function renderSentence(item) {
  const stageNow = space(round.deck.id).cards[item.id]?.s ?? 0;
  showSentenceBuild(round.stage, {
    item,
    lang: round.lang,
    others: familiarPool(item).filter((other) => other.id !== item.id),
    decoys: decoysForStage(stageNow),
    onDone: (passed) => finishStep(item, passed, { sayAnswer: !passed, answer: sentenceAnswer(item) }),
    // A sentence that cannot be heard would only be copied: such a device builds the word instead.
    onSilent: () => renderTiles(item),
  });
}

const RENDERERS = Object.freeze({
  intro: renderIntro,
  r: renderRead,
  p: renderProduce,
  k: renderProduce,
  l: renderListen,
  s: (item) => renderBuild(item, []),
  t: renderTiles,
  g: renderSentence,
});

function renderStep() {
  const head = round.queue[0];
  const item = round.deck.byId.get(head.id);
  round.stage.setProgress(round.stepsDone / (round.stepsDone + stepsLeft(round.queue)));
  round.stage.setCombo(round.combo);
  // A device that was found to have no voice is treated like a voice switched off.
  const voiceOff = getState().prefs.voice === "off" || voiceFailed();
  const shown = stepToShow(head.step, { voiceOff, hasSentence: canBuildSentence(item) });
  RENDERERS[shown](item);
}
