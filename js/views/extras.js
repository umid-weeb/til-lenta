// The day's reward (a song and a short video to find on YouTube) and the
// two-minute replay of today's words before sleep.

import { finishActivity } from "../actions.js";
import { course, currentDay, currentDeck } from "../app.js";
import { speak } from "../audio.js";
import { dayNumber } from "../core/srs.js";
import { h } from "../lib/dom.js";
import { space } from "../store.js";
import { button, doneBlock, searchLink, stressed, wordClass } from "./parts.js";
import { openStage } from "./stage.js";

const NIGHT_WORD_LIMIT = 30;
const PAUSE_BEFORE_MEANING_MS = 900;
const PAUSE_AFTER_MEANING_MS = 1700;
const MS_PER_SECOND = 1000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function mediaCard(kind, entry) {
  return h(
    "div",
    { class: "note stack" },
    h("div", { class: "row" }, h("span", { class: "tag" }, kind), entry.a ? h("span", { class: "muted small", lang: "ru" }, entry.a) : null),
    h("h3", { class: "title", lang: "ru" }, entry.t),
    h("p", { class: "small" }, entry.why),
    searchLink(entry.q, "YouTube'dan topish"),
  );
}

export function openMedia(mediaNumber) {
  const entry = course().media.find((item) => item.n === mediaNumber);
  if (!entry) return;
  const stage = openStage();
  stage.setProgress(1);
  stage.show(
    [
      h("div", { class: "stack tight" }, h("h2", { class: "display md" }, "Endi dam ol: ruscha"), h("p", { class: "muted small" }, `${entry.n}-kun mukofoti`)),
      mediaCard("Qo'shiq", entry.song),
      mediaCard("Video", entry.video),
      h("p", { class: "muted small" }, "Vazifa bitta: tinglayotib kamida 3 ta tanish so'zni ilg'ab ol. Hammasini tushunish shart emas."),
    ],
    [
      button("Tingladim", () => {
        finishActivity("m", entry.n, "m");
        stage.close();
      }, "", "check"),
    ],
  );
}

/** Words touched during today's study day, the freshest (lowest stage) first. */
function todaysWords() {
  const deck = currentDeck();
  const { today } = currentDay();
  const cards = space(deck.id).cards;
  return Object.keys(cards)
    .filter((id) => deck.byId.has(id) && dayNumber(new Date(cards[id].u * MS_PER_SECOND)) === today)
    .sort((a, b) => cards[a].s - cards[b].s)
    .slice(0, NIGHT_WORD_LIMIT)
    .map((id) => deck.byId.get(id));
}

export function openNight() {
  const words = todaysWords();
  const deck = currentDeck();
  const stage = openStage({ dark: true });

  const finish = () => {
    finishActivity("nt", currentDay().today, "nt");
    stage.setProgress(1);
    stage.show(
      [doneBlock({ mark: "moon", dye: "night", title: "Yaxshi tushlar", text: "Miya uyquda bugungi so'zlarni o'zi joylaydi. Ertaga ular birinchi bo'lib so'raladi." })],
      [button("Yopish", stage.close)],
    );
  };

  const play = async () => {
    for (const [position, word] of words.entries()) {
      if (!stage.isOpen()) return;
      stage.setProgress(position / words.length);
      const meaning = h("div", { class: "meaning", style: "visibility:hidden" }, word.uz);
      stage.show([h("div", { class: "prompt" }, h("div", { class: wordClass(word.ru), lang: deck.lang }, stressed(word.st ?? word.ru)), meaning)]);
      await speak(word.ru, { lang: deck.lang });
      await wait(PAUSE_BEFORE_MEANING_MS);
      meaning.style.visibility = "visible";
      await wait(PAUSE_AFTER_MEANING_MS);
    }
    if (stage.isOpen()) finish();
  };

  if (words.length === 0) {
    stage.show(
      [doneBlock({ mark: "moon", dye: "night", title: "Hali erta", text: "Bugun hali so'z o'rganilmadi. Avval bir raund qil, keyin shu yerga qayt." })],
      [button("Yopish", stage.close)],
    );
    return;
  }
  stage.show(
    [doneBlock({ mark: "moon", dye: "night", title: "Tungi takror", text: `Bugungi ${words.length} ta so'z. Yotgan holda qarab tingla: so'z aytiladi, keyin ma'nosi chiqadi. Hech narsa bosish shart emas. Uxlashdan oldingi takror eng yaxshi saqlanadi.` })],
    [button("Boshlash", play)],
  );
}
