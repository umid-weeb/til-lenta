// "Bugun": the one screen that says what to do right now. The night sky holds
// the thirty-day path, the day's headline and the miner's tunnel; the tasks
// stand below it in the light.

import { courseNow, currentDay, currentDeck, wantedCourse } from "../app.js";
import { TASK, TASK_NAMES } from "../core/dayplan.js";
import { desktopStatus, enableReminders, installApp } from "../desktop.js";
import { h, mount, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { mineToday, saveMine } from "../mining.js";
import { space } from "../store.js";
import { balance } from "../wallet.js";
import { courseChip } from "./coursepicker.js";
import { rewardRow, sayingRow, startOf, taskGrid } from "./homegrid.js";
import { minuteRow } from "./minute.js";
import { mineScene } from "./minescene.js";
import { redPathLine } from "./redpath.js";
import { webAppAlerts, webAppOffers } from "./webapp.js";

const ROUTE = "bugun";
const COURSE_CHIP = ".course-chip";
// A review is now often a build (letters or a sentence); a new word has four steps.
const SECONDS_PER_REVIEW = 13;
const SECONDS_PER_NEW_WORD = 65;
const SECONDS_PER_MINUTE = 60;
/** How long the other tasks take, as their tiles say. */
const TASK_MINUTES = Object.freeze({ [TASK.grammar]: 5, [TASK.say]: 3, [TASK.dialog]: 3, [TASK.build]: 3, [TASK.night]: 2 });

function minutesFor(day, left) {
  const words = (day.due.length * SECONDS_PER_REVIEW + day.newLeft * SECONDS_PER_NEW_WORD) / SECONDS_PER_MINUTE;
  return Math.max(1, Math.round(left.reduce((sum, { id }) => sum + (TASK_MINUTES[id] ?? 0), words)));
}

function wordsLeft(day) {
  const parts = [
    day.newLeft > 0 ? [h("em", null, String(day.newLeft)), " yangi so'z"] : null,
    day.due.length > 0 ? [h("em", null, String(day.due.length)), " takror"] : null,
  ].filter(Boolean);
  return parts.flatMap((part, index) => (index === 0 ? part : [", ", ...part]));
}

/**
 * The day in one line. "Bajarildi" is said only when the diamond is in the
 * learner's hands: until the miner has brought it up, there is one step left.
 */
function headline(day, { tasks, share, mine }) {
  if (share === 1) return mine.isCollected ? { words: ["Bugungi reja bajarildi"], small: "" } : { words: ["Olmosgacha bir qadam"], small: "" };
  const left = tasks.filter(({ isDone }) => !isDone);
  if (left.length === 0) return { words: ["Bugun vazifa yo'q"], small: "Hamma so'z o'z vaqtida takrorlangan." };
  const time = `Taxminan ${minutesFor(day, left)} daqiqa.`;
  const words = wordsLeft(day);
  if (words.length > 0) return { words, small: `${time} Boshlasang, qolgani oson.` };
  return { words: [h("em", null, String(left.length)), " qadam qoldi"], small: `${left.map(({ id }) => TASK_NAMES[id]).join(", ")}. ${time}` };
}

function hero(day, today) {
  const { days } = space(currentDeck().id);
  const { words, small } = headline(day, today);
  const deck = currentDeck();
  return h(
    "section",
    { class: "sky home-sky under-panel" },
    redPathLine(days, day.today),
    deck.builtin ? null : h("p", { class: "deck-name small" }, deck.name),
    h("div", { class: "home-head" }, h("h1", { class: "display home-title" }, words), courseChip()),
    small ? h("p", { class: "muted small" }, small) : null,
    mineScene.node,
  );
}

function notice(day) {
  if (day.isFull || day.nothingToDo) return null;
  if (day.throttled) {
    return h("div", { class: "banner" }, "Takrorlar yig'ilib qolgan, shuning uchun bugun yangi so'z ataylab kamroq. Avval eskilarini mustahkamlaymiz.");
  }
  if (day.learnedCount === 0) {
    return h("div", { class: "banner good" }, "Birinchi kun: atigi 5 ta so'z. Besh daqiqa. Shu bilan boshlanadi.");
  }
  if (day.streak.frozen.includes(day.today - 1)) {
    return h("div", { class: "banner" }, "Kecha o'tkazib yuborilgan edi: zaxira kun sarflandi, ketma-ketlik saqlandi. Bugun 10 ta javob yetarli.");
  }
  return null;
}

function startButton(day, { tasks }) {
  const next = tasks.find(({ isDone }) => !isDone);
  if (!next) return null;
  const { label, run } = startOf(next.id, day);
  return h("button", { class: "btn block go", onclick: run }, label, icon("arrowRight"));
}

// A permission in one of these states cannot be changed by asking again from the page.
const SETTLED_PERMISSIONS = Object.freeze(["granted", "denied", "unavailable"]);

let appStatus = null; // what this Mac offers: asked once, then kept

const isShown = (view) => view.dataset.route === ROUTE && mineScene.node.isConnected;

function refreshAppStatus(view) {
  desktopStatus()
    .then((status) => {
      appStatus = status;
      if (isShown(view)) renderHome(view);
    })
    .catch(() => {
      // No answer from the desktop side: the page simply shows no offer.
    });
}

/** On a Mac: one tap to make this a real app, then one tap to switch its reminders on. */
function appOffer(view) {
  if (appStatus === null) {
    appStatus = { kind: "none" };
    refreshAppStatus(view);
  }
  const offer = (text, label, action) =>
    h("div", { class: "note stack" }, h("p", { class: "small" }, text), h("button", { class: "btn block line", onclick: action }, label));
  if (appStatus.kind === "installable") {
    return offer("Mac'da alohida ilova qilib o'rnat: Dock'da belgi, menyu qatorida hisoblagich, bildirishnomalar.", "Mac ilovasi qilib o'rnatish", async () => {
      const result = await installApp().catch(() => "failed");
      toast(result === "installed" ? "O'rnatilmoqda" : "O'rnatilmadi");
      refreshAppStatus(view);
    });
  }
  const canAsk = (state) => !SETTLED_PERMISSIONS.includes(state);
  const needsPermission = appStatus.kind === "app" && (canAsk(appStatus.notifications) || canAsk(appStatus.menuBar));
  if (needsPermission) {
    return offer("Bu Mac ilovasi. Reja bajarilmaguncha eslatib turishi uchun bir marta ruxsat ber.", "Eslatmalarni yoqish", async () => {
      await enableReminders().catch(() => toast("Ruxsat so'rab bo'lmadi"));
      refreshAppStatus(view);
    });
  }
  return null;
}

/** Let the miner show what has been finished since the learner last looked. */
function playWaiting(view, deckId) {
  mineScene.play({
    // Between the choice of another language and its lessons the tunnel is still that of the old one.
    isCurrent: () => wantedCourse() === courseNow() && currentDeck().id === deckId,
    read: () => mineToday().mine,
    save: (mine) => saveMine(deckId, mine),
    // The diamond is counted the moment it lands; some of its minutes may have been talked away before.
    balanceAfter: balance,
    onEnd: () => { if (isShown(view)) renderHome(view); },
  });
}

export function renderHome(view) {
  const day = currentDay();
  const today = mineToday(day);
  const redraw = () => renderHome(view);
  mineScene.paint(today);
  const isOnChip = document.activeElement?.matches(COURSE_CHIP) ?? false;
  mount(
    view,
    hero(day, today),
    webAppAlerts(redraw),
    taskGrid(day),
    startButton(day, today),
    notice(day),
    sayingRow(day),
    minuteRow(day),
    rewardRow(day),
    // Offers come after the day's tasks: they must not stand between the learner and the start.
    appOffer(view),
    webAppOffers(redraw),
    day.unseen.length > 0
      ? h("p", { class: "muted small foot-note" }, `${currentDeck().name}: shu sur'atda yana taxminan ${day.daysLeft + 1} kunda hamma so'z kiritiladi.`)
      : null,
  );
  // Whoever chose a language by the keyboard goes on from there: the page is drawn anew under them.
  if (isOnChip) view.querySelector(COURSE_CHIP)?.focus({ preventScroll: true });
  playWaiting(view, today.deckId);
}
