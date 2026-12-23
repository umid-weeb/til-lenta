// "Darslar": every grammar lesson, dialogue and reward, in order.

import { course, currentDay, hasCourse } from "../app.js";
import { h, mount } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { openDialog } from "./dialog.js";
import { openMedia } from "./extras.js";
import { openDrill, openLesson } from "./grammar.js";

/** @param {{ mark: string | Node, dye?: string }} row  mark: the lesson's number, or an icon */
function row({ mark, dye = "", title, detail, isDone, onclick }) {
  return h(
    "button",
    { class: isDone ? "mission done" : "mission", onclick },
    h("span", { class: `ico ${isDone ? "" : dye}`.trim() }, isDone ? icon("check") : mark),
    h("span", { class: "grow" }, h("span", { class: "name" }, title, isDone ? h("span", { class: "sr-only" }, " (bajarildi)") : null), detail ? h("span", { class: "detail muted small" }, detail) : null),
    icon("chevronRight", { size: "sm" }),
  );
}

function section(title, note, rows) {
  return h(
    "section",
    { class: "stack" },
    h("div", { class: "stack tight" }, h("h2", { class: "display md" }, title), note ? h("p", { class: "muted small" }, note) : null),
    h("div", { class: "missions" }, rows),
  );
}

export function renderLessons(view) {
  if (!hasCourse()) {
    mount(
      view,
      h("section", { class: "stack" }, h("h1", { class: "display md" }, "Bu ro'yxatda darslar yo'q"), h("p", { class: "muted" }, "Darslar, dialoglar va qo'shiqlar hozircha faqat rus tili kursida bor. O'z ro'yxatingda so'zlar va takrorlash to'liq ishlaydi.")),
    );
    return;
  }
  const { grammar, dialogs, media } = course();
  const { tracks } = currentDay();
  const finished = (track, n) => tracks[track]?.[n] !== undefined;

  mount(
    view,
    section("Jins mashqi", "он / она / оно, мой / моя / моё: o'zing bilgan so'zlardan 10 ta savol.", [
      row({ mark: icon("bolt"), dye: "ruby", title: "Mashqni boshlash", detail: "Har kuni bir marta, 2 daqiqa", isDone: false, onclick: openDrill }),
    ]),
    section("Grammatika", "Kuniga bitta dars. Har biri 5 daqiqa.", grammar.map((lesson) =>
      row({ mark: String(lesson.n), title: lesson.title, detail: lesson.hook, isDone: finished("g", lesson.n), onclick: () => openLesson(lesson.n) }),
    )),
    section("Dialoglar", "Ko'chada kerak bo'ladigan vaziyatlar.", dialogs.map((dialog) =>
      row({ mark: String(dialog.n), title: dialog.title, detail: "", isDone: finished("d", dialog.n), onclick: () => openDialog(dialog.n) }),
    )),
    section("Qo'shiq va video", "Kun rejasi tugagach beriladigan mukofotlar.", media.map((entry) =>
      row({ mark: icon("music"), title: entry.song.t, detail: entry.song.a, isDone: finished("m", entry.n), onclick: () => openMedia(entry.n) }),
    )),
  );
}
