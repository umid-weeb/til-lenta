// The screen at the end of a round: how far today's tunnel has come, what was
// done and what comes next.

import { usesAccounts } from "../account.js";
import { currentDay, currentDays, hasCourse } from "../app.js";
import { TASK } from "../core/dayplan.js";
import { MIN_DAY_ANSWERS } from "../core/plan.js";
import { STRIPE, ribbon } from "../core/ribbon.js";
import { h } from "../lib/dom.js";
import { mineToday } from "../mining.js";
import { button, nextButton } from "./parts.js";
import { gemPicture } from "./topbar.js";
import { goToTutor } from "./tutor.js";

const PERCENT = 100;
const TASK_NAMES = Object.freeze({ [TASK.grammar]: "grammatika", [TASK.say]: "tez ayt", [TASK.dialog]: "dialog", [TASK.build]: "gap yig'ish", [TASK.night]: "tungi takror" });

function stat(value, label) {
  return h("div", { class: "stat" }, h("span", { class: "num" }, String(value)), h("span", null, label));
}

function headline(day, { tasks, mine }) {
  const words = [
    day.due.length > 0 ? `${day.due.length} ta takror` : "",
    day.newLeft > 0 ? `${day.newLeft} ta yangi so'z` : "",
  ].filter(Boolean);
  if (words.length > 0) return { title: "Raund tugadi", text: `Bugunga yana ${words.join(" va ")} qoldi.` };
  const others = tasks.filter(({ id, isDone }) => !isDone && TASK_NAMES[id]).map(({ id }) => TASK_NAMES[id]);
  if (others.length > 0) return { title: "So'zlar tugadi", text: `Olmosgacha yana: ${others.join(", ")}.` };
  return { title: "Hammasi tayyor", text: mine.isCollected ? "Bugungi olmosing ham qo'lingda." : "Olmosing bosh sahifada kutyapti." };
}

/** What today counts for so far, in words. */
function dayNote(day) {
  const [today] = ribbon({ days: currentDays(), today: day.today, todayStatus: day.status, length: 1, start: day.today });
  if (today.kind === STRIPE.knot) return "Yetti kun ketma-ket: bitta zaxira kun qo'shildi.";
  if (today.kind === STRIPE.full || today.kind === STRIPE.min) return `Bugun ham hisobda: ketma-ket ${day.streak.streak} kun.`;
  return `Yana ${Math.max(1, MIN_DAY_ANSWERS - (day.entry.a ?? 0))} ta javob: bugungi kun ham ketma-ketlikka qo'shiladi.`;
}

/** Today's tunnel in small: how much of it is dug, and the diamond at its end. */
function smallTunnel({ share }) {
  return h("div", { class: "small-tunnel", "aria-hidden": "true" }, h("div", { class: "small-way" }, h("i", { style: `width: ${share * PERCENT}%` })), gemPicture());
}

/** After mistakes: the teacher already knows them, and has the learner say them aloud. */
function toTeacher(round) {
  if (round.wrong === 0 || !usesAccounts() || !hasCourse()) return null;
  const talk = () => {
    round.stage.close();
    goToTutor();
  };
  return button("Xatolarni ustoz bilan gapirib mashq qil", talk, "ghost");
}

/**
 * @param round      finished round state from study.js
 * @param startRound function that starts the next round
 */
export function renderSummary(round, startRound) {
  const day = currentDay();
  const answered = round.right + round.wrong;
  const accuracy = answered > 0 ? Math.round((PERCENT * round.right) / answered) : PERCENT;
  const today = mineToday(day);
  const { title, text } = headline(day, today);
  const next = day.due.length > 0 ? "review" : day.newLeft > 0 ? "learn" : null;

  const body = h(
    "div",
    { class: "summary" },
    smallTunnel(today),
    h("h2", { class: "display" }, title),
    h("p", { class: "muted" }, text, " ", dayNote(day)),
    h("div", { class: "stats" }, stat(round.learned + round.known, "yangi so'z"), stat(round.reviewed, "takror"), stat(`${accuracy}%`, "aniqlik")),
  );
  const nextLabel = next === "review" ? `Takrorni davom ettirish: ${day.due.length}` : `Yangi so'zlar: ${day.newLeft}`;
  const foot = [
    next ? nextButton(nextLabel, () => startRound(next)) : button("Bosh sahifa", round.stage.close),
    toTeacher(round),
    next ? button("Hozircha yetadi", round.stage.close, "ghost") : null,
    !next && day.unseen.length > 0 ? button("Kuchim bor: yana 5 ta so'z", () => startRound("bonus"), "ghost") : null,
  ];
  round.stage.show([body], foot);
}
