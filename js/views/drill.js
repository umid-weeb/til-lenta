// "Gap yig'ish": a short run of sentences to build by ear, from words the
// learner already has. Practice only: it never moves a word's review date.
// A missed sentence comes back at the end until it is built.

import { countAnswer, finishActivity, noteMiss } from "../actions.js";
import { currentDay, currentDeck } from "../app.js";
import { speak } from "../audio.js";
import { drillStep, newDrill, pickBuildItems } from "../core/build.js";
import { toast } from "../lib/dom.js";
import { getState, space } from "../store.js";
import { showSentenceBuild } from "./build.js";
import { button, doneBlock, verdict } from "./parts.js";
import { openStage } from "./stage.js";

const ADVANCE_DELAY_MS = 900;
const DRILL_DECOYS = 2;
const MIN_FAMILIAR_POOL = 12;

/** Words that lend decoys: the ones the learner has met, when there are enough of them. */
function decoyPool(deck) {
  const { cards } = space(deck.id);
  const familiar = deck.words.filter((word) => cards[word.id]);
  return familiar.length >= MIN_FAMILIAR_POOL ? familiar : deck.words;
}

function showDone(stage, total, firstTry) {
  stage.setProgress(1);
  stage.setCombo(0);
  finishActivity("sb", currentDay().today, "sb");
  stage.show(
    [doneBlock({ picture: "task-build", title: "Gaplar yig'ildi", text: `${total} ta gapdan ${firstTry} tasi birinchi urinishda. Gap ichida eshitilgan so'z ko'chada ham esga keladi.` })],
    [button(`Yana ${total} ta`, openSentenceDrill), button("Tayyor", stage.close, "ghost")],
  );
}

export function openSentenceDrill() {
  const deck = currentDeck();
  const items = pickBuildItems(deck.words, space(deck.id).cards);
  if (items.length === 0) {
    toast("Bu ro'yxatda yig'iladigan gaplar yo'q");
    return;
  }
  const stage = openStage();
  const pool = decoyPool(deck);
  const total = items.length;
  let run = newDrill(items);

  const next = () => {
    if (!stage.isOpen()) return;
    if (run.queue.length === 0) showDone(stage, total, run.firstTry);
    else ask(run.queue[0]);
  };
  const answer = (item, passed) => {
    run = drillStep(run, passed);
    countAnswer(passed, run.combo);
    stage.setCombo(run.combo);
    if (passed) {
      stage.setFoot(verdict(true, "To'g'ri!", `${item.ex} — ${item.exu}`));
      setTimeout(next, ADVANCE_DELAY_MS);
      return;
    }
    noteMiss(item.id);
    if (getState().prefs.autoSpeak) speak(item.ex, { lang: deck.lang });
    stage.setFoot(verdict(false, item.ex, item.exu), button("Tushundim", next));
  };
  const ask = (item) => {
    stage.setProgress((total - run.queue.length) / total);
    showSentenceBuild(stage, {
      item,
      lang: deck.lang,
      others: pool.filter((other) => other.id !== item.id),
      decoys: DRILL_DECOYS,
      onDone: (passed) => answer(item, passed),
    });
  };

  next();
}
