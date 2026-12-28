// The row about the AI teachers: what they remember of the learner, with a way
// to have it forgotten.

import { courseNow } from "../app.js";
import { h, toast } from "../lib/dom.js";
import { askWhatTheyKnow, forgetEverything, teachersKnow } from "../teachers-know.js";
import { dangerButton } from "./forms.js";
import { foldRow } from "./setlist.js";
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
  return h("p", { class: "small" }, today.length > 0 ? "Bugun adashganing: " : "Kecha adashganing: ", list);
}

/** What the server answers is drawn by js/main.js, which leaves a half-typed form alone. @param {() => void} redraw */
export function memoryRow(redraw) {
  const { facts } = teachersKnow();
  askWhatTheyKnow();
  const known = facts.length > 0
    ? h("ul", { class: "remembered" }, facts.map((fact) => h("li", null, fact)))
    : h("p", { class: "small" }, "Hali hech narsa. Suhbatlashsang, ustozlar seni taniy boradi.");
  return foldRow(
    "teachers-memory",
    { mark: "users", title: "Ustoz eslab qolgani", value: facts.length > 0 ? `${facts.length} ta` : "Hali yo'q" },
    known,
    missedWords(),
    facts.length > 0 ? dangerButton("teachers-forget", "Hammasini unutsin", "Ha, unutsin", async () => { await forget(); redraw(); }, redraw) : null,
  );
}
