// The day's reward (a song and a short video to find on YouTube) and the
// two-minute replay of today's words before sleep.

import { finishActivity } from "../actions.js";
import { course, courseNow, currentDay, currentDeck, todayTasks } from "../app.js";
import { speak } from "../audio.js";
import { nightWords } from "../core/day.js";
import { TASK } from "../core/dayplan.js";
import { h } from "../lib/dom.js";
import { space } from "../store.js";
import { cardHead } from "./cardhead.js";
import { button, doneBlock, searchLink, stageHead, stressed, wordClass } from "./parts.js";
import { openStage } from "./stage.js";

const PAUSE_BEFORE_MEANING_MS = 900;
const PAUSE_AFTER_MEANING_MS = 1700;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function mediaCard({ mark, dye, kind }, entry) {
  return h(
    "section",
    { class: "card stack" },
    cardHead({ mark, dye, title: kind, note: entry.a ? h("span", { lang: courseNow().lang }, entry.a) : "" }),
    h("h3", { class: "title", lang: courseNow().lang }, entry.t),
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
      stageHead({ kicker: `${entry.n}-kun mukofoti`, title: `Endi dam ol: ${courseNow().adverb}`, note: "Vazifa bitta: tinglayotib kamida 3 ta tanish so'zni ilg'ab ol. Hammasini tushunish shart emas." }),
      mediaCard({ mark: "music", dye: "pink", kind: "Qo'shiq" }, entry.song),
      mediaCard({ mark: "play", dye: "red", kind: "Video" }, entry.video),
    ],
    [
      button("Tingladim", () => {
        finishActivity("m", entry.n, "m");
        stage.close();
      }, "", "check"),
    ],
  );
}

export function openNight() {
  const deck = currentDeck();
  const day = currentDay();
  const isOnlyTask = todayTasks(day).some(({ id }) => id === TASK.night);
  const words = nightWords(deck, space(deck.id).cards, day.today, isOnlyTask);
  const stage = openStage({ dark: true });

  const finish = () => {
    finishActivity("nt", currentDay().today, "nt");
    stage.setProgress(1);
    stage.show(
      [doneBlock({ picture: "task-night", title: "Yaxshi tushlar", text: "Miya uyquda bugungi so'zlarni o'zi joylaydi. Ertaga ular birinchi bo'lib so'raladi." })],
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
      [doneBlock({ picture: "task-night", isDone: false, title: "Hali erta", text: "Bugun hali so'z o'rganilmadi. Avval bir raund qil, keyin shu yerga qayt." })],
      [button("Yopish", stage.close)],
    );
    return;
  }
  stage.show(
    [doneBlock({ picture: "task-night", isDone: false, title: "Tungi takror", text: `${isOnlyTask ? "So'nggi" : "Bugungi"} ${words.length} ta so'z. Yotgan holda qarab tingla: so'z aytiladi, keyin ma'nosi chiqadi. Hech narsa bosish shart emas. Uxlashdan oldingi takror eng yaxshi saqlanadi.` })],
    [button("Boshlash", play)],
  );
}
