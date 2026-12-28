// Settings block about the three AI teachers: what they remember of the
// learner, with a way to have it forgotten.

import { courseNow } from "../app.js";
import { TEACHER_NAMES } from "../core/cast.js";
import { TEXT_DAYS } from "../core/talklog.js";
import { h, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { openSheet } from "../lib/sheet.js";
import { askWhatTheyKnow, forgetEverything, teachersKnow } from "../teachers-know.js";
import { cardHead } from "./cardhead.js";
import { showKept } from "./consent.js";
import { lessonNow } from "./talkturns.js";

async function forget() {
  try {
    await forgetEverything();
    toast("Ustozlar hammasini unutdi");
  } catch {
    toast("O'chirib bo'lmadi. Internetni tekshirib, yana urinib ko'r.");
  }
}

/** What went wrong lately in the lessons: the teachers bring it up in a talk. */
function missedWords() {
  const { today, yesterday } = lessonNow().progress.slipped;
  const words = today.length > 0 ? today : yesterday;
  if (words.length === 0) return null;
  const list = words.flatMap((word, at) => [at > 0 ? ", " : "", h("b", { lang: courseNow().lang }, word)]);
  return h("p", null, today.length > 0 ? "Bugun adashganing: " : "Kecha adashganing: ", list);
}

/** Asked twice before it is forgotten, as it cannot be brought back. */
function showMemory() {
  const { facts } = teachersKnow();
  openSheet("Seni eslab qolishgan", (close) => {
    const sure = h("button", { class: "btn block line danger", type: "button", hidden: true, onclick: () => { close(); forget(); } }, "Ha, hammasi o'chirilsin");
    const first = h("button", { class: "btn block line", type: "button", onclick: () => { first.hidden = true; sure.hidden = false; sure.focus(); } }, icon("trash", { size: "sm" }), "Hammasini unutishsin");
    if (facts.length === 0) return [h("p", null, "Hali hech narsa. Suhbatlashsang, ustozlar seni taniy boradi."), missedWords()];
    return [h("ul", { class: "remembered" }, facts.map((fact) => h("li", null, fact))), missedWords(), h("p", { class: "muted small" }, `Suhbatlar matni bunga kirmaydi: u ${TEXT_DAYS} kundan keyin o'zi o'chadi.`), first, sure];
  });
}

/** What the server answers is drawn by js/main.js, which leaves a half-typed form alone. */
export function teachersCard() {
  const { facts } = teachersKnow();
  askWhatTheyKnow();
  const line = (mark, text, onclick) => h("button", { class: "note-line", type: "button", onclick }, icon(mark, { size: "sm" }), h("span", { class: "grow" }, text), icon("chevronRight", { size: "sm" }));
  return h(
    "section",
    { class: "card stack" },
    cardHead({ mark: "mic", dye: "orange", title: "Suhbat", note: `${Object.values(TEACHER_NAMES).join(", ")}` }),
    h(
      "div",
      { class: "note-lines" },
      line("users", facts.length > 0 ? `Seni eslab qolishgan: ${facts.length} ta narsa` : "Ustozlar seni hali tanimaydi", showMemory),
      line("chat", "Suhbatlar qancha saqlanadi", showKept),
    ),
  );
}
