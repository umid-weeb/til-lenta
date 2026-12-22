// A study round: new words or reviews, one small step at a time.

import { applyResult, countAnswer, startDay } from "../actions.js";
import { currentDay, currentDeck } from "../app.js";
import { speak } from "../audio.js";
import { ROUND_NEW, ROUND_REVIEWS } from "../core/day.js";
import { PHRASE_BUCKET } from "../core/decks.js";
import { RESULT, advance, learnQueue, makeTiles, pickOptions, reviewQueue, stepsLeft } from "../core/session.js";
import { h } from "../lib/dom.js";
import { getState, space } from "../store.js";
import { button, exampleBox, grammarTag, speakButton, stressed, verdict, wordClass } from "./parts.js";
import { openStage } from "./stage.js";
import { renderSummary } from "./summary.js";

const ADVANCE_DELAY_MS = 900;
const SHAKE_MS = 320;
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
 * Wrong answers shown in Russian come from words the learner has met, when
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

function finishStep(item, isRight, { sayAnswer = true } = {}) {
  const combo = isRight ? round.combo + 1 : 0;
  countAnswer(isRight, combo);
  round = { ...round, combo, right: round.right + (isRight ? 1 : 0), wrong: round.wrong + (isRight ? 0 : 1) };
  round.stage.setCombo(combo);
  if (sayAnswer) say(item.ru);
  if (isRight) {
    const { stage } = round;
    stage.setFoot(verdict(true, "To'g'ri!", `${item.ru} — ${item.uz}`));
    setTimeout(() => {
      if (round?.stage === stage) settle("ok");
    }, ADVANCE_DELAY_MS);
    return;
  }
  round.stage.setFoot(
    verdict(false, item.ru, item.uz),
    exampleBox(item, round.lang),
    button("Tushundim", () => settle("miss")),
  );
}

function renderIntro(item) {
  const { lang, stage } = round;
  const card = h(
    "div",
    { class: "prompt" },
    item.em ? h("div", { class: "emoji" }, item.em) : null,
    h("div", { class: "eyebrow" }, "Yangi so'z"),
    h("div", { class: wordClass(item.ru), lang }, stressed(item.st ?? item.ru)),
    h("div", { class: "row" }, speakButton(item.ru, lang), grammarTag(item)),
    h("div", { class: "meaning" }, item.uz),
    item.alt ? h("div", { class: "muted small" }, item.alt) : null,
    item.f ? h("div", { class: "forms", lang }, item.f) : null,
    item.note ? h("div", { class: "muted small" }, item.note) : null,
  );
  stage.show(
    [card, exampleBox(item, lang)],
    [button("Davom →", () => settle("ok")), button("Buni bilaman ✓", () => settle("known"), "ghost")],
  );
  say(item.ru);
}

/** A four-option question; `toRussian` flips which side is the prompt. */
function renderChoice(item, promptNodes, { toRussian, sayAnswer }) {
  const options = pickOptions(item, toRussian ? familiarPool(item) : poolFor(item));
  const buttons = options.map((option) =>
    h(
      "button",
      { class: toRussian ? "opt ru" : "opt", lang: toRussian ? round.lang : "uz", onclick: () => choose(option) },
      toRussian ? option.ru : option.uz,
    ),
  );
  const choose = (picked) => {
    buttons.forEach((node, position) => {
      node.disabled = true;
      if (options[position].id === item.id) node.classList.add("right");
      else if (options[position] === picked) node.classList.add("wrong");
    });
    finishStep(item, picked.id === item.id, { sayAnswer });
  };
  round.stage.show([h("div", { class: "prompt" }, promptNodes), h("div", { class: "options" }, buttons)]);
}

function renderRead(item) {
  const { lang } = round;
  renderChoice(
    item,
    [
      h("div", { class: "eyebrow" }, "Ma'nosi qaysi?"),
      h("div", { class: wordClass(item.ru), lang }, stressed(item.st ?? item.ru)),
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
      h("div", { class: "eyebrow" }, "Ruschasi qaysi?"),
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
    [h("div", { class: "eyebrow" }, "Tingla. Ma'nosi qaysi?"), speakButton(item.ru, lang, { big: true }), fallbackWord],
    { toRussian: false, sayAnswer: false },
  );
  speak(item.ru, { lang }).then((spoken) => {
    if (!spoken) fallbackWord.hidden = false;
  });
}

function renderTiles(item) {
  const { lang, stage } = round;
  const others = poolFor(item).filter((other) => other.id !== item.id).map((other) => other.ru);
  const { answer, tiles } = makeTiles(item.ru, others);
  const progress = { placed: 0, mistakes: 0, over: false };
  const slots = h("div", { class: "slots", lang, "aria-label": "Yig'ilayotgan so'z" });

  const place = (text) => {
    slots.append(h("span", { class: "tile placed" }, text));
    progress.placed += 1;
  };
  const finish = (isRight) => {
    progress.over = true;
    finishStep(item, isRight);
  };
  const tap = (node, text) => {
    if (progress.over) return;
    if (text !== answer[progress.placed]) {
      progress.mistakes += 1;
      node.classList.add("shake");
      setTimeout(() => node.classList.remove("shake"), SHAKE_MS);
      return;
    }
    node.classList.add("used");
    node.disabled = true;
    place(text);
    if (progress.placed === answer.length) finish(progress.mistakes === 0);
  };
  const giveUp = () => {
    if (progress.over) return;
    answer.slice(progress.placed).forEach(place);
    finish(false);
  };

  stage.show(
    [
      h(
        "div",
        { class: "prompt" },
        item.em ? h("div", { class: "emoji" }, item.em) : null,
        h("div", { class: "eyebrow" }, "Ruschasini yig'"),
        h("div", { class: "meaning" }, item.uz),
        slots,
      ),
      h("div", { class: "tiles" }, tiles.map((text) => h("button", { class: "tile", lang, onclick: (event) => tap(event.currentTarget, text) }, text))),
    ],
    [button("Bilmayman", giveUp, "ghost")],
  );
}

const RENDERERS = Object.freeze({
  intro: renderIntro,
  r: renderRead,
  p: renderProduce,
  k: renderProduce,
  l: renderListen,
  t: renderTiles,
});

function renderStep() {
  const head = round.queue[0];
  const item = round.deck.byId.get(head.id);
  round.stage.setProgress(round.stepsDone / (round.stepsDone + stepsLeft(round.queue)));
  round.stage.setCombo(round.combo);
  const voiceOff = getState().prefs.voice === "off";
  RENDERERS[head.step === "l" && voiceOff ? "r" : head.step](item);
}
