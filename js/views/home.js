// "Bugun": the one screen that says what to do right now.

import { course, currentDay, currentDeck, hasCourse } from "../app.js";
import { nextInTrack } from "../core/day.js";
import { desktopStatus, enableReminders, installApp } from "../desktop.js";
import { h, mount, toast } from "../lib/dom.js";
import { openDialog } from "./dialog.js";
import { openMedia, openNight } from "./extras.js";
import { openLesson } from "./grammar.js";
import { startRound } from "./study.js";
import { webAppNotice } from "./webapp.js";

const RING_RADIUS = 40;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const SECONDS_PER_REVIEW = 9;
const SECONDS_PER_NEW_WORD = 50;
const SECONDS_PER_MINUTE = 60;
const SVG_NS = "http://www.w3.org/2000/svg";

function ring(done, total) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 92 92");
  for (const name of ["track", "fill"]) {
    const circle = document.createElementNS(SVG_NS, "circle");
    circle.setAttribute("class", name);
    circle.setAttribute("cx", "46");
    circle.setAttribute("cy", "46");
    circle.setAttribute("r", String(RING_RADIUS));
    circle.setAttribute("fill", "none");
    circle.setAttribute("stroke-width", "9");
    if (name === "fill") {
      circle.setAttribute("stroke-dasharray", String(RING_LENGTH));
      circle.setAttribute("stroke-dashoffset", String(RING_LENGTH * (1 - (total > 0 ? done / total : 0))));
    }
    svg.append(circle);
  }
  return h(
    "div",
    { class: "ring", role: "img", "aria-label": `${total} tadan ${done} ta so'z o'rganildi` },
    svg,
    h("div", { class: "label" }, h("div", null, h("div", { class: "num" }, String(done)), h("div", { class: "muted small" }, `/ ${total}`))),
  );
}

function minutesFor(day) {
  const seconds = day.due.length * SECONDS_PER_REVIEW + day.newLeft * SECONDS_PER_NEW_WORD;
  return Math.max(1, Math.round(seconds / SECONDS_PER_MINUTE));
}

function heroText(day) {
  if (day.isFull) return { big: "Bugungi reja bajarildi", small: `Ketma-ket ${day.streak.streak} kun. Mukofot va tungi takror pastda.` };
  if (day.nothingToDo) return { big: "Bugun vazifa yo'q", small: "Hamma so'z o'z vaqtida takrorlangan." };
  const parts = [
    day.newLeft > 0 ? `${day.newLeft} ta yangi so'z` : "",
    day.due.length > 0 ? `${day.due.length} ta takror` : "",
  ].filter(Boolean);
  return { big: parts.join(" + "), small: `Taxminan ${minutesFor(day)} daqiqa. Boshlasang bo'ldi, qolgani o'zi ketadi.` };
}

function hero(day) {
  const text = heroText(day);
  const next = day.due.length > 0 ? "review" : day.newLeft > 0 ? "learn" : null;
  return h(
    "section",
    { class: "card hero" },
    h(
      "div",
      { class: "row" },
      ring(day.learnedCount, day.total),
      h("div", { class: "grow stack", style: "gap:6px" }, h("div", { class: "eyebrow" }, `Bugun · ${day.level + 1}-bosqich`), h("div", { class: "big" }, text.big), h("div", { class: "muted small" }, text.small)),
    ),
    next ? h("button", { class: "btn block hot", onclick: () => startRound(next) }, next === "review" ? "Boshlash: takror" : "Boshlash: yangi so'zlar") : null,
  );
}

function notice(day) {
  if (day.isFull || day.nothingToDo) return null;
  if (day.throttled) {
    return h("div", { class: "banner" }, "Takrorlar yig'ilib qolgan, shuning uchun bugun yangi so'z ataylab kamroq. Avval eskilarini mustahkamlaymiz.");
  }
  if (day.learnedCount === 0) {
    return h("div", { class: "banner good" }, "Birinchi kun: atigi 5 ta so'z. Uch daqiqa. Shu bilan boshlanadi.");
  }
  if (day.streak.frozen.includes(day.today - 1)) {
    return h("div", { class: "banner" }, "Kecha o'tkazib yuborilgan edi: zaxira kun sarflandi, ketma-ketlik saqlandi. Bugun 10 ta javob yetarli.");
  }
  return null;
}

function mission({ icon, name, detail, tail, done = false, locked = false, onclick }) {
  const state = done ? " done" : locked ? " locked" : "";
  return h(
    "button",
    { class: `mission${state}`, onclick },
    h("span", { class: "ico" }, done ? "✓" : icon),
    h("span", { class: "grow" }, h("span", { class: "name" }, name), h("span", { class: "detail muted small" }, detail)),
    h("span", { class: "tail" }, tail),
  );
}

function wordMissions(day) {
  return [
    mission({
      icon: "🔁",
      name: "Takrorlash",
      detail: day.due.length > 0 ? "1, 3, 7, 14 kun oldingi so'zlar" : "Bugunga takror qolmadi",
      tail: day.due.length > 0 ? String(day.due.length) : "",
      done: day.due.length === 0 && (day.entry.r ?? 0) > 0,
      onclick: () => (day.due.length > 0 ? startRound("review") : toast("Bugunga takror yo'q")),
    }),
    mission({
      icon: "✨",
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
      icon: "🧩",
      name: "Grammatika",
      detail: `${lesson.item.n}-dars: ${lesson.item.title}`,
      tail: lesson.done ? "" : "5 daq",
      done: lesson.done,
      onclick: () => openLesson(lesson.item.n),
    }),
    mission({
      icon: "💬",
      name: "Dialog",
      detail: `${dialog.item.em} ${dialog.item.title}`,
      tail: dialog.done ? "" : "3 daq",
      done: dialog.done,
      onclick: () => openDialog(dialog.item.n),
    }),
    mission({
      icon: "🎧",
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
    h("div", { class: "card stack" }, h("p", { class: "small" }, text), h("button", { class: "btn block", onclick: action }, label));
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
  const night = mission({
    icon: "🌙",
    name: "Tungi takror",
    detail: "Uxlashdan oldin 2 daqiqa tinglash",
    tail: "",
    done: Boolean(day.entry.nt),
    onclick: openNight,
  });
  mount(
    view,
    hero(day),
    appOffer(view),
    webAppNotice(() => renderHome(view)),
    notice(day),
    h("section", { class: "missions", "aria-label": "Bugungi vazifalar" }, wordMissions(day), hasCourse() ? courseMissions(day) : null, night),
    day.unseen.length > 0
      ? h("p", { class: "muted small", style: "text-align:center" }, `${currentDeck().name}: shu sur'atda yana taxminan ${day.daysLeft + 1} kunda hamma so'z kiritiladi.`)
      : null,
  );
}
