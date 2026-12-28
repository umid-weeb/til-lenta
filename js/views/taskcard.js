// The card above the microphone while the teacher asks or teaches something:
// a living phrase beside its textbook twin, one to be remembered, a long
// number, or the time on a clock.

import { courseNow } from "../app.js";
import { capital } from "../core/courses.js";
import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

/** Where a phrase belongs; one that everybody says needs no word about it. */
export const PLACES = Object.freeze({ s: "do'stlar orasida", f: "rasmiy joyda" });

const listenButton = (ru, label, onListen) => h("button", { class: "speak", type: "button", "aria-label": label, onclick: () => onListen({ ru }) }, icon("speaker"));

/** "kitobda «…» · do'stlar orasida"; null when there is nothing to tell. */
export function besideLine({ plain, tag }) {
  const parts = [plain ? ["kitobda ", h("span", { lang: courseNow().lang }, plain)] : null, PLACES[tag] ?? null].filter(Boolean);
  return parts.length > 0 ? h("p", { class: "muted small beside" }, parts.flatMap((part, at) => (at > 0 ? [" · ", part] : [part]).flat())) : null;
}

export function phraseCard({ ru, uz, word }, card, onListen) {
  const isLiving = card?.kind === "live" && card.ru === ru;
  return h(
    "div",
    { class: isLiving ? "to-say living-card" : "to-say" },
    h("div", { class: "grow" }, h("p", { class: "ru", lang: courseNow().lang }, ru), h("p", { class: "muted small" }, uz, word ? [" · adashganing: ", h("b", { lang: courseNow().lang }, word)] : null), isLiving ? besideLine(card) : null),
    listenButton(ru, "Iborani tinglash", onListen),
  );
}

const TASKS = Object.freeze({
  recall: { say: () => `Eslaysanmi? ${capital(courseNow().adverb)} ayt`, tell: () => "Bu nima degani edi?" },
  number: { say: () => `Shu sonni ${courseNow().adverb} ayt`, tell: () => "Bu qaysi son?" },
  clock: { say: () => `Soatni ${courseNow().adverb} ayt`, tell: () => "Soat necha bo'libdi?" },
});

/** @param {{ kind: string, way: string, text: string, hint?: string }} card  see cardOf in core/talk.js */
export function taskCard({ kind, way, text, hint }, onListen) {
  const label = h("p", { class: "muted small" }, TASKS[kind][way]());
  if (way === "tell") return h("div", { class: "to-say quiz-card" }, h("div", { class: "grow" }, label, h("p", { class: "ru", lang: courseNow().lang }, text)), listenButton(text, "Yana tinglash", onListen));
  const asked = h("p", { class: kind === "recall" ? "situation" : "display big-figure" }, text);
  return h("div", { class: "to-say quiz-card" }, h("div", { class: "grow" }, label, asked, hint ? h("p", { class: "ru", lang: courseNow().lang }, hint) : null));
}
