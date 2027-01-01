// "Darslar": every grammar lesson, dialogue and reward, in order.

import { course, courseNow, currentDay, hasCourse } from "../app.js";
import { usesAccounts } from "../account.js";
import { h, mount } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { openDialog } from "./dialog.js";
import { openSentenceDrill } from "./drill.js";
import { openMedia } from "./extras.js";
import { openDrill, openLesson } from "./grammar.js";
import { cardHead } from "./cardhead.js";
import { hasMinute, openMinute } from "./minute.js";
import { pageHead } from "./pagehead.js";
import { openSay } from "./say.js";
import { mixedText } from "./parts.js";
import { goToTutor } from "./tutor.js";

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

/** @param {{ mark: string, dye: string, title: string, note: string }} head */
function section(head, rows) {
  return h("section", { class: "card stack" }, cardHead(head), h("div", { class: "rows" }, rows));
}

export function renderLessons(view) {
  if (!hasCourse()) {
    mount(
      view,
      pageHead({ title: "Darslar" }, h("section", { class: "card stack" }, h("h2", { class: "title" }, "Bu ro'yxatda darslar yo'q"), h("p", { class: "muted" }, `Darslar, dialoglar va qo'shiqlar hozircha faqat ${courseNow().name.toLowerCase()} kursida bor. O'z ro'yxatingda so'zlar va takrorlash to'liq ishlaydi.`))),
    );
    return;
  }
  const { grammar, dialogs, media, say } = course();
  const { tracks } = currentDay();
  const finished = (track, n) => tracks[track]?.[n] !== undefined;

  mount(
    view,
    pageHead({ title: "Darslar" }, section({ mark: "bolt", dye: "orange", title: "Mashqlar", note: "O'zing bilgan so'zlardan. Har biri kuniga bir marta, 2-3 daqiqa." }, [
      say.length > 0 ? row({ mark: icon("mic"), dye: "saffron", title: "Tez ayt", detail: "O'zbekcha gapni soat tugaguncha inglizcha ayt", isDone: false, onclick: openSay }) : null,
      hasMinute() ? row({ mark: icon("chat"), dye: "violet", title: "1 daqiqa gapir", detail: "Bitta mavzuni Mehribonga 3 marta gapirib ber", isDone: false, onclick: () => openMinute() }) : null,
      row({ mark: icon("shuffle"), dye: "indigo", title: "Gap yig'ish", detail: "Tinglab, so'zlardan gap tuzish: 6 ta gap", isDone: false, onclick: openSentenceDrill }),
      row({ mark: icon("bolt"), dye: "ruby", title: courseNow().forms.title, detail: courseNow().forms.detail, isDone: false, onclick: openDrill }),
    ])),
    section({ mark: "book", dye: "violet", title: "Grammatika", note: "Kuniga bitta dars. Har biri 5 daqiqa." }, grammar.map((lesson, at) =>
      row({ mark: String(at + 1), title: lesson.title, detail: mixedText(lesson.hook), isDone: finished("g", lesson.n), onclick: () => openLesson(lesson.n) }),
    )),
    section({ mark: "chat", dye: "blue", title: "Dialoglar", note: "Ko'chada kerak bo'ladigan vaziyatlar." }, [
      usesAccounts() ? row({ mark: icon("mic"), dye: "ruby", title: "Jonli suhbat", detail: "Mehribon, Yovuz yoki Hazilkash ustoz bilan ovozli gaplash", isDone: false, onclick: goToTutor }) : null,
      ...dialogs.map((dialog) => row({ mark: String(dialog.n), title: dialog.title, detail: "", isDone: finished("d", dialog.n), onclick: () => openDialog(dialog.n) })),
    ]),
    section({ mark: "music", dye: "pink", title: "Qo'shiq va video", note: "Kun rejasi tugagach beriladigan mukofotlar." }, media.map((entry) =>
      row({ mark: icon("music"), title: entry.song.t, detail: entry.song.a, isDone: finished("m", entry.n), onclick: () => openMedia(entry.n) }),
    )),
  );
}
