// The screen at the end of a round: today's stripe on the cloth, what was done
// and what comes next.

import { usesAccounts } from "../account.js";
import { currentDay, currentDeck, hasCourse } from "../app.js";
import { MIN_DAY_ANSWERS } from "../core/plan.js";
import { STRIPE, ribbon } from "../core/ribbon.js";
import { h } from "../lib/dom.js";
import { space } from "../store.js";
import { band } from "./band.js";
import { button, nextButton } from "./parts.js";
import { goToTutor } from "./tutor.js";

const PERCENT = 100;
const BAND_DAYS = 14;

function stat(value, label) {
  return h("div", { class: "stat" }, h("span", { class: "num" }, String(value)), h("span", null, label));
}

function headline(day) {
  if (day.isFull) return { title: "Bugungi reja bajarildi", text: `Ketma-ket ${day.streak.streak} kun. Ertaga yana kutaman.` };
  const left = [
    day.due.length > 0 ? `${day.due.length} ta takror` : "",
    day.newLeft > 0 ? `${day.newLeft} ta yangi so'z` : "",
  ].filter(Boolean);
  return { title: "Raund tugadi", text: `Bugunga yana ${left.join(" va ")} qoldi.` };
}

/** What today's stripe looks like now, in words. */
function stripeNote(kind, day) {
  if (kind === STRIPE.knot) return "Yetti kun ketma-ket: bitta zaxira kun qo'shildi.";
  if (kind === STRIPE.full) return "Bugungi chiziq to'liq to'qildi.";
  if (kind === STRIPE.min) return "Bugungi chiziq bor. Reja tugasa, to'q rangga kiradi.";
  const missing = Math.max(1, MIN_DAY_ANSWERS - (day.entry.a ?? 0));
  return `Yana ${missing} ta javob: bugungi chiziq paydo bo'ladi.`;
}

/** The last two weeks of cloth, with today's stripe woven in as the screen opens. */
function todayBand(day) {
  const { days } = space(currentDeck().id);
  const stripes = ribbon({ days, today: day.today, todayStatus: day.status, length: BAND_DAYS, start: day.today - BAND_DAYS + 1 });
  const note = stripeNote(stripes[stripes.length - 1].kind, day);
  return [band(stripes, { variant: "fresh", marksToday: true }), h("p", { class: "band-cap" }, h("span", null, note))];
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
  const { title, text } = headline(day);
  const next = day.due.length > 0 ? "review" : day.newLeft > 0 ? "learn" : null;

  const body = h(
    "div",
    { class: "summary" },
    todayBand(day),
    h("h2", { class: "display" }, title),
    h("p", { class: "muted" }, text),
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
