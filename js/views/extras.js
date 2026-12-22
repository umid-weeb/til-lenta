// The day's reward (a song and a short video to find on YouTube) and the
// two-minute replay of today's words before sleep.

import { finishActivity } from "../actions.js";
import { course, currentDay, currentDeck } from "../app.js";
import { speak } from "../audio.js";
import { dayNumber } from "../core/srs.js";
import { h } from "../lib/dom.js";
import { space } from "../store.js";
import { button, searchLink, stressed, wordClass } from "./parts.js";
import { openStage } from "./stage.js";

const NIGHT_WORD_LIMIT = 30;
const PAUSE_BEFORE_MEANING_MS = 900;
const PAUSE_AFTER_MEANING_MS = 1700;
const MS_PER_SECOND = 1000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function mediaCard(kind, entry) {
  return h(
    "div",
    { class: "card stack" },
    h("div", { class: "eyebrow" }, kind),
    h("div", { class: "title", lang: "ru" }, entry.t),
    entry.a ? h("div", { class: "muted", lang: "ru" }, entry.a) : null,
    h("p", { class: "small" }, entry.why),
    searchLink(entry.q, "YouTube'dan topish ↗"),
  );
}

export function openMedia(mediaNumber) {
  const entry = course().media.find((item) => item.n === mediaNumber);
  if (!entry) return;
  const stage = openStage();
  stage.setProgress(1);
  stage.show(
    [
      h("div", { class: "stack" }, h("div", { class: "eyebrow" }, `Mukofot · ${entry.n}-kun`), h("h2", { class: "title" }, "Endi dam ol — ruscha")),
      mediaCard("Qo'shiq", entry.song),
      mediaCard("Video", entry.video),
      h("p", { class: "muted small" }, "Vazifa bitta: tinglayotib kamida 3 ta tanish so'zni ilg'ab ol. Hammasini tushunish shart emas."),
    ],
    [
      button("Tingladim ✓", () => {
        finishActivity("m", entry.n, "m");
        stage.close();
      }),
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
      [h("div", { class: "summary" }, h("div", { class: "flame" }, "🌙"), h("h2", { class: "title" }, "Yaxshi tushlar"), h("p", null, "Miya uyquda bugungi so'zlarni o'zi joylaydi. Ertaga ular birinchi bo'lib so'raladi."))],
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
      [h("div", { class: "summary" }, h("div", { class: "flame" }, "🌙"), h("p", null, "Bugun hali so'z o'rganilmadi. Avval bir raund qil, keyin shu yerga qayt."))],
      [button("Yopish", stage.close)],
    );
    return;
  }
  stage.show(
    [
      h(
        "div",
        { class: "summary" },
        h("div", { class: "flame" }, "🌙"),
        h("h2", { class: "title" }, "Tungi takror"),
        h("p", null, `Bugungi ${words.length} ta so'z. Yotgan holda qarab tingla: so'z aytiladi, keyin ma'nosi chiqadi. Hech narsa bosish shart emas. Uxlashdan oldingi takror eng yaxshi saqlanadi.`),
      ),
    ],
    [button("Boshlash", play)],
  );
}
