// The day's activities as a grid of tiles: a picture, a name, one short line.

import { course, hasCourse, todayTasks } from "../app.js";
import { nextInTrack, placeOf } from "../core/day.js";
import { BUILD_FROM_WORDS, TASK } from "../core/dayplan.js";
import { h, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { openDialog } from "./dialog.js";
import { openSentenceDrill } from "./drill.js";
import { openMedia, openNight } from "./extras.js";
import { openLesson } from "./grammar.js";
import { openSay, sayRow } from "./say.js";
import { startRound } from "./study.js";

const picture = (name) => h("img", { class: "pic", src: `img/${name}.svg`, alt: "" });

/** What stands on the corner of a tile: done, a number, or nothing. */
function corner({ isDone, tail }) {
  if (tail) return h("span", { class: "task-tail" }, tail);
  return isDone ? h("span", { class: "task-check" }, icon("check"), h("span", { class: "sr-only" }, " (bajarildi)")) : null;
}

function tile({ image, name, detail, tail = "", isDone = false, isLocked = false, onclick }) {
  return h(
    "button",
    { class: isLocked ? "task locked" : "task", type: "button", onclick },
    h("span", { class: "task-face" }, picture(image), corner({ isDone, tail })),
    h("span", { class: "task-name" }, name),
    h("span", { class: "task-detail" }, detail),
  );
}

function wordTiles(day) {
  const toReview = day.due.length;
  return [
    tile({
      image: "task-review",
      name: "Takrorlash",
      detail: toReview > 0 ? "1, 3, 7, 14 kun oldingi so'zlar" : "Bugunga takror qolmadi",
      tail: toReview > 0 ? String(toReview) : "",
      isDone: toReview === 0,
      onclick: () => (toReview > 0 ? startRound("review") : toast("Bugunga takror yo'q")),
    }),
    tile({
      image: "task-learn",
      name: "Yangi so'zlar",
      detail: day.unseen.length === 0 ? "Hamma so'z kiritilgan" : "Har raund 5 tadan",
      tail: `${day.newDone}/${day.quota}`,
      onclick: () => startRound(day.newLeft > 0 ? "learn" : "bonus"),
    }),
  ];
}

function courseTiles(day) {
  const { grammar, dialogs } = course();
  const lesson = nextInTrack(grammar, day.tracks.g, day.today);
  const dialog = nextInTrack(dialogs, day.tracks.d, day.today);
  const canBuild = day.learnedCount >= BUILD_FROM_WORDS;
  return [
    tile({ image: "task-grammar", name: "Grammatika", detail: `${placeOf(grammar, lesson.item.n)}-dars: ${lesson.item.title}`, tail: lesson.done ? "" : "5 daq", isDone: lesson.done, onclick: () => openLesson(lesson.item.n) }),
    tile({ image: "task-dialog", name: "Dialog", detail: dialog.item.title, tail: dialog.done ? "" : "3 daq", isDone: dialog.done, onclick: () => openDialog(dialog.item.n) }),
    tile({
      image: "task-build",
      name: "Gap yig'ish",
      detail: canBuild ? "Har kuni mashq" : `${BUILD_FROM_WORDS} ta so'zdan keyin`,
      tail: day.entry.sb || !canBuild ? "" : "3 daq",
      isDone: Boolean(day.entry.sb),
      isLocked: !canBuild,
      onclick: () => (canBuild ? openSentenceDrill() : toast(`Avval ${BUILD_FROM_WORDS} ta so'z o'rgan: gaplar shulardan yig'iladi`)),
    }),
  ];
}

/** "Tez ayt", while the course has sentences for it. @param day  result of currentDay */
export function sayingRow(day) {
  if (!hasCourse() || course().say.length === 0) return null;
  const task = todayTasks(day).find(({ id }) => id === TASK.say);
  return sayRow({ day, isDone: task?.isDone ?? true });
}

/** @param day  result of currentDay */
export function taskGrid(day) {
  const night = tile({ image: "task-night", name: "Tungi takror", detail: "Bugun 21:00 da", isDone: Boolean(day.entry.nt), onclick: openNight });
  return h("section", { class: "task-grid", "aria-label": "Bugungi vazifalar" }, wordTiles(day), hasCourse() ? courseTiles(day) : null, night);
}

/** The song of the day: opens once the words are done. */
export function rewardRow(day) {
  if (!hasCourse()) return null;
  const { item, done } = nextInTrack(course().media, day.tracks.m, day.today);
  const isOpen = day.isFull || done;
  return h(
    "button",
    { class: isOpen ? "reward" : "reward locked", type: "button", onclick: () => (isOpen ? openMedia(item.n) : toast("Avval bugungi so'zlarni tugat, mukofot shundan keyin")) },
    picture("task-gift"),
    h("span", { class: "grow" }, h("span", { class: "task-name" }, "Mukofot: qo'shiq va video"), h("span", { class: "task-detail" }, isOpen ? item.song.t : "So'zlar tugagach ochiladi")),
    done ? h("span", { class: "task-check" }, icon("check"), h("span", { class: "sr-only" }, " (bajarildi)")) : icon(isOpen ? "chevronRight" : "lock", { size: "sm" }),
  );
}

/** What the start button does for each task that may come next. */
export function startOf(id, day) {
  const next = (items, track) => nextInTrack(items, day.tracks[track], day.today).item.n;
  return {
    [TASK.review]: { label: "Boshlash: takror", run: () => startRound("review") },
    [TASK.learn]: { label: "Boshlash: yangi so'zlar", run: () => startRound("learn") },
    [TASK.grammar]: { label: "Boshlash: grammatika", run: () => openLesson(next(course().grammar, "g")) },
    [TASK.say]: { label: "Boshlash: tez ayt", run: openSay },
    [TASK.dialog]: { label: "Boshlash: dialog", run: () => openDialog(next(course().dialogs, "d")) },
    [TASK.build]: { label: "Boshlash: gap yig'ish", run: openSentenceDrill },
    [TASK.night]: { label: "Boshlash: tungi takror", run: openNight },
  }[id];
}
