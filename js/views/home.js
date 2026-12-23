// "Bugun": the one screen that says what to do right now.

import { course, currentDay, currentDeck, hasCourse } from "../app.js";
import { nextInTrack } from "../core/day.js";
import { ribbon, ribbonCounts, studyDayNumber } from "../core/ribbon.js";
import { desktopStatus, enableReminders, installApp } from "../desktop.js";
import { h, mount, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { space } from "../store.js";
import { band } from "./band.js";
import { openDialog } from "./dialog.js";
import { openSentenceDrill } from "./drill.js";
import { openMedia, openNight } from "./extras.js";
import { openLesson } from "./grammar.js";
import { startRound } from "./study.js";
import { webAppAlerts, webAppOffers } from "./webapp.js";

const BAND_DAYS = 30;
// A review is now often a build (letters or a sentence); a new word has four steps.
const SECONDS_PER_REVIEW = 13;
const SECONDS_PER_NEW_WORD = 65;
/** The sentence drill joins the day's list once there are words to build from. */
const SENTENCE_DRILL_FROM = 5;
const SECONDS_PER_MINUTE = 60;

function minutesFor(day) {
  const seconds = day.due.length * SECONDS_PER_REVIEW + day.newLeft * SECONDS_PER_NEW_WORD;
  return Math.max(1, Math.round(seconds / SECONDS_PER_MINUTE));
}

/** What the line under the band says about the days on it. */
function bandCounts(stripes) {
  const { woven, spare, bare } = ribbonCounts(stripes);
  if (woven === 0) return "Har o'qigan kuning bitta chiziq bo'ladi";
  return [`${woven} kun to'qildi`, spare > 0 ? `${spare} zaxira` : "", bare > 0 ? `${bare} bo'sh` : ""].filter(Boolean).join(" · ");
}

/** The last thirty days as cloth; a tap opens the calendar, where the colours are explained. */
function dayBand(day, days) {
  const stripes = ribbon({ days, today: day.today, todayStatus: day.status, length: BAND_DAYS });
  const counts = bandCounts(stripes);
  return [
    h("a", { class: "band-link", href: "#natija", "aria-label": `Kunlar lentasi: ${counts}. Taqvimni ochish` }, band(stripes, { variant: "wide", marksToday: true })),
    h("p", { class: "band-cap" }, h("span", null, h("b", null, `${studyDayNumber(days, day.today)}-kun`), " · bugun"), h("span", null, counts)),
  ];
}

/** The day's load in one line; the counts are the part to read first. */
function headline(day) {
  if (day.isFull) return { words: ["Bugungi reja bajarildi"], small: `Ketma-ket ${day.streak.streak} kun. Mukofot va tungi takror pastda.` };
  if (day.nothingToDo) return { words: ["Bugun vazifa yo'q"], small: "Hamma so'z o'z vaqtida takrorlangan." };
  const parts = [
    day.newLeft > 0 ? [h("em", null, String(day.newLeft)), " yangi so'z"] : null,
    day.due.length > 0 ? [h("em", null, String(day.due.length)), " takror"] : null,
  ].filter(Boolean);
  const words = parts.flatMap((part, index) => (index === 0 ? part : [", ", ...part]));
  return { words, small: `Taxminan ${minutesFor(day)} daqiqa. Boshlasang bo'ldi, qolgani o'zi ketadi.` };
}

function hero(day, days) {
  const text = headline(day);
  const next = day.due.length > 0 ? "review" : day.newLeft > 0 ? "learn" : null;
  return h(
    "section",
    { class: "hero" },
    dayBand(day, days),
    h("h1", { class: "big" }, text.words),
    h("p", { class: "muted" }, text.small),
    next
      ? h("button", { class: "btn block go", onclick: () => startRound(next) }, next === "review" ? "Boshlash: takror" : "Boshlash: yangi so'zlar", icon("arrowRight"))
      : null,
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

/**
 * One row of the day's list. A dyed tile means the task counts toward today's
 * stripe; an undyed one is an extra.
 */
function mission({ mark, dye = "", name, detail, tail, done = false, locked = false, onclick }) {
  const state = done ? " done" : locked ? " locked" : "";
  const shown = done ? "check" : locked ? "lock" : mark;
  return h(
    "button",
    { class: `mission${state}`, onclick },
    h("span", { class: `ico ${done || locked ? "" : dye}`.trim() }, icon(shown)),
    h("span", { class: "grow" }, h("span", { class: "name" }, name, done ? h("span", { class: "sr-only" }, " (bajarildi)") : null), h("span", { class: "detail muted small" }, detail)),
    tail ? h("span", { class: "tail" }, tail) : null,
    icon("chevronRight", { size: "sm" }),
  );
}

function wordMissions(day) {
  return [
    mission({
      mark: "repeat",
      dye: "indigo",
      name: "Takrorlash",
      detail: day.due.length > 0 ? "1, 3, 7, 14 kun oldingi so'zlar" : "Bugunga takror qolmadi",
      tail: day.due.length > 0 ? String(day.due.length) : "",
      done: day.due.length === 0 && (day.entry.r ?? 0) > 0,
      onclick: () => (day.due.length > 0 ? startRound("review") : toast("Bugunga takror yo'q")),
    }),
    mission({
      mark: "plusCard",
      dye: "ruby",
      name: "Yangi so'zlar",
      detail: day.unseen.length === 0 ? "Hamma so'z kiritilgan" : "Har raund 5 tadan",
      tail: `${day.newDone}/${day.quota}`,
      done: day.newLeft === 0 && day.quota > 0,
      onclick: () => (day.newLeft > 0 ? startRound("learn") : startRound("bonus")),
    }),
  ];
}

function courseMissions(day) {
  const { grammar, dialogs, media } = course();
  const lesson = nextInTrack(grammar, day.tracks.g, day.today);
  const dialog = nextInTrack(dialogs, day.tracks.d, day.today);
  const reward = nextInTrack(media, day.tracks.m, day.today);
  return [
    mission({
      mark: "book",
      name: "Grammatika",
      detail: `${lesson.item.n}-dars: ${lesson.item.title}`,
      tail: lesson.done ? "" : "5 daq",
      done: lesson.done,
      onclick: () => openLesson(lesson.item.n),
    }),
    mission({
      mark: "chat",
      name: "Dialog",
      detail: dialog.item.title,
      tail: dialog.done ? "" : "3 daq",
      done: dialog.done,
      onclick: () => openDialog(dialog.item.n),
    }),
    day.learnedCount >= SENTENCE_DRILL_FROM
      ? mission({
          mark: "shuffle",
          name: "Gap yig'ish",
          detail: "O'rgangan so'zlaringdan 6 ta gap",
          tail: day.entry.sb ? "" : "3 daq",
          done: Boolean(day.entry.sb),
          onclick: openSentenceDrill,
        })
      : null,
    mission({
      mark: "headphones",
      name: "Mukofot: qo'shiq va video",
      detail: day.isFull || reward.done ? reward.item.song.t : "So'zlar tugagach ochiladi",
      tail: "",
      done: reward.done,
      locked: !day.isFull && !reward.done,
      onclick: () => (day.isFull || reward.done ? openMedia(reward.item.n) : toast("Avval bugungi so'zlarni tugat, mukofot shundan keyin")),
    }),
  ];
}

// A permission in one of these states cannot be changed by asking again from the page.
const SETTLED_PERMISSIONS = Object.freeze(["granted", "denied", "unavailable"]);

let appStatus = null; // what this Mac offers: asked once, then kept

function refreshAppStatus(view) {
  desktopStatus()
    .then((status) => {
      appStatus = status;
      if (view.dataset.route === "bugun") renderHome(view);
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

export function renderHome(view) {
  const day = currentDay();
  const { days } = space(currentDeck().id);
  const night = mission({
    mark: "moon",
    name: "Tungi takror",
    detail: "Uxlashdan oldin 2 daqiqa tinglash",
    tail: "",
    done: Boolean(day.entry.nt),
    onclick: openNight,
  });
  const redraw = () => renderHome(view);
  mount(
    view,
    hero(day, days),
    webAppAlerts(redraw),
    notice(day),
    h("section", { class: "missions", "aria-label": "Bugungi vazifalar" }, wordMissions(day), hasCourse() ? courseMissions(day) : null, night),
    // Offers come after the day's tasks: they must not stand between the learner and the start.
    appOffer(view),
    webAppOffers(redraw),
    day.unseen.length > 0
      ? h("p", { class: "muted small foot-note" }, `${currentDeck().name}: shu sur'atda yana taxminan ${day.daysLeft + 1} kunda hamma so'z kiritiladi.`)
      : null,
  );
}
