// The minutes on the screen: a clock beside the progress of a talk, the card
// that ends it, and the line under the teachers while they rest.
// What is counted is in core/talktime.js.

import { clockText, isUp, runningOut, secondsLeft, secondsToWait, waitText } from "../core/talktime.js";
import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { spentText } from "./spent.js";
import { gemPicture } from "./topbar.js";

const TICK_MS = 500;
/** From here on the clock is red. */
const LOW = 60;
const LAST_LINE = "Oxirgi gap";

/** Paint now, and again and again for as long as the node is on the page. */
function ticking(node, paint) {
  paint();
  const timer = setInterval(() => {
    if (node.isConnected) paint();
    else clearInterval(timer);
  }, TICK_MS);
  return node;
}

const write = (node, text) => { if (node.textContent !== text) node.textContent = text; };

/** The figures of the clock, and what is read out: they are not read as they change, only two moments are. */
function clockWords(left, isOver) {
  if (isOver || left > LOW) return { figures: clockText(left), news: "" };
  // When the time runs out in the middle of a talk, one line may still be said.
  return left > 0 ? { figures: clockText(left), news: "Bir daqiqadan kam qoldi" } : { figures: LAST_LINE, news: "Vaqt tugadi, oxirgi gaping" };
}

/**
 * @param {ReturnType<typeof runningOut>} known  what is left before the first answer; it stands still until then
 * @returns {{ node: HTMLElement, follow: (talk: { time: object | null, wallet: object | null, isOver: boolean }) => void }}
 */
export function talkClock(known) {
  let time = known;
  let isRunning = false;
  let hasEnded = false; // said by the server, or nothing is left after the last answer
  const figures = h("span");
  const news = h("span", { class: "sr-only", role: "status" });
  const node = h("p", { class: "talk-clock" }, gemPicture(), h("span", { class: "sr-only" }, "Qolgan vaqt: "), figures, news);
  const paint = () => {
    node.hidden = time === null;
    if (time === null) return;
    const left = hasEnded ? 0 : isRunning ? secondsLeft(time, Date.now()) : time.left;
    const words = clockWords(left, hasEnded);
    write(figures, words.figures);
    write(news, words.news);
    node.classList.toggle("low", left <= LOW);
  };
  return {
    node: ticking(node, paint),
    follow({ isOver, ...talk }) {
      const told = runningOut(talk.time, talk.wallet);
      isRunning ||= told !== null;
      time = told ?? time;
      hasEnded = isOver || (isRunning && isUp(time));
      paint();
    },
  };
}

/**
 * In place of the phrase to say, once the time is used up. The wait goes down
 * on the card, but is read out once.
 * @param {object | null} time  null when the server refused before any answer
 */
export function overCard(time, onLeave) {
  const waitNow = () => {
    if (!isUp(time)) return "Birozdan keyin yana gaplashamiz.";
    const wait = secondsToWait(time, Date.now());
    return wait > 0 ? `${waitText(wait)}dan keyin yana gaplashamiz.` : "Yana gaplashsak bo'ladi: chiqib, qaytadan kir.";
  };
  const words = h("span");
  const card = h(
    "div",
    { class: "to-say problem" },
    h("p", { class: "sr-only", role: "alert" }, `Vaqting tugadi. ${waitNow()}`),
    h("p", { class: "grow small", "aria-hidden": "true" }, h("b", null, "Vaqting tugadi. "), words),
    h("button", { class: "btn sm line", type: "button", onclick: onLeave }, "Chiqish"),
  );
  return ticking(card, () => write(words, waitNow()));
}

/** In place of the phrase to say, once the last diamond is spent: what brings new ones. */
export function spentCard(onLeave) {
  const toTasks = () => {
    onLeave();
    location.hash = "bugun";
  };
  return h(
    "div",
    { class: "to-say problem", role: "alert" },
    h("p", { class: "grow small" }, spentText()),
    h("button", { class: "btn sm line", type: "button", onclick: toTasks }, "Vazifalar"),
  );
}

/** In place of the talk while it is closed: when it opens. @param {() => void} onOpen  called when the wait is over: draws the page anew, without this line */
export function restLine(time, onOpen) {
  const words = h("span");
  const node = h("p", { class: "rest-line" }, icon("clock", { size: "sm" }), words);
  return ticking(node, () => {
    const wait = secondsToWait(time, Date.now());
    if (wait > 0) write(words, `${waitText(wait)}dan keyin ochiladi`);
    else onOpen();
  });
}
