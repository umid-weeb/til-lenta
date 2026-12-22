// The screen at the end of a round: what was done and what comes next.

import { currentDay } from "../app.js";
import { h } from "../lib/dom.js";
import { button } from "./parts.js";

const PERCENT = 100;

function stat(value, label) {
  return h("div", { class: "stat" }, h("span", { class: "num" }, String(value)), h("span", null, label));
}

function headline(day) {
  if (day.isFull) {
    return { flame: "🔥", title: "Bugungi reja bajarildi!", text: `Ketma-ket ${day.streak.streak} kun. Ertaga yana kutaman.` };
  }
  const left = [
    day.due.length > 0 ? `${day.due.length} ta takror` : "",
    day.newLeft > 0 ? `${day.newLeft} ta yangi so'z` : "",
  ].filter(Boolean);
  return { flame: "✅", title: "Raund tugadi", text: `Bugunga yana ${left.join(" va ")} qoldi.` };
}

/**
 * @param round      finished round state from study.js
 * @param startRound function that starts the next round
 */
export function renderSummary(round, startRound) {
  const day = currentDay();
  const answered = round.right + round.wrong;
  const accuracy = answered > 0 ? Math.round((PERCENT * round.right) / answered) : PERCENT;
  const { flame, title, text } = headline(day);
  const next = day.due.length > 0 ? "review" : day.newLeft > 0 ? "learn" : null;

  const body = h(
    "div",
    { class: "summary" },
    h("div", { class: "flame" }, flame),
    h("h2", { class: "title" }, title),
    h("p", { class: "muted" }, text),
    h(
      "div",
      { class: "stats" },
      stat(round.learned + round.known, "yangi so'z"),
      stat(round.reviewed, "takror"),
      stat(`${accuracy}%`, "aniqlik"),
    ),
  );
  const nextLabel = next === "review" ? `Takrorni davom ettirish (${day.due.length})` : `Yangi so'zlar (${day.newLeft})`;
  const foot = [
    next ? button(nextLabel, () => startRound(next)) : button("Bosh sahifa", round.stage.close),
    next ? button("Hozircha yetadi", round.stage.close, "ghost") : null,
    !next && day.unseen.length > 0 ? button("Kuchim bor: yana 5 ta so'z", () => startRound("bonus"), "ghost") : null,
  ];
  round.stage.show([body], foot);
}
