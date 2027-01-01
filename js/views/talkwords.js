// The words of a talk, each beside the one who said them: the teacher's in a
// bubble under the drawing, the learner's in a small one above the microphone
// with the mistake behind a press, and a card with the phrase to say or the task.

import { courseNow } from "../app.js";
import { TEACHER_NAMES } from "../core/cast.js";
import { RETRY, problemOf } from "../core/problems.js";
import { SPENT, TIME_UP, correctionOf, isAttempt, isRight } from "../core/talk.js";
import { compareWords, inOneLine } from "../core/worddiff.js";
import { h, mount } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { popover } from "../lib/popover.js";
import { overCard, spentCard } from "./talkclock.js";
import { phraseCard, taskCard } from "./taskcard.js";

/** Repaint only when what is seen has changed: replaced words would come in again and be read out again. */
function whenChanged(seenOf, paint) {
  let painted = null;
  return (talk) => {
    const seen = seenOf(talk);
    if (painted && seen.every((value, at) => painted[at] === value)) return;
    painted = seen;
    paint(talk);
  };
}

/** Words of more letters than this are an explanation, and set smaller. */
const LONG_FROM = 130;

/** The teacher's words: a few lines, the rest after a press. */
export function teacherBubble(mode) {
  const text = h("p", { class: "speech-text" });
  const more = h("button", { class: "speech-more", type: "button", "aria-expanded": "false", "aria-label": "Gapni to'liq ko'rsatish" }, icon("chevronRight", { size: "sm" }));
  const bubble = h("div", { class: "speech", hidden: true }, h("span", { class: "sr-only" }, `${TEACHER_NAMES[mode]}: `), text, more);
  const setOpen = (isOpen) => {
    bubble.classList.toggle("open", isOpen);
    more.setAttribute("aria-expanded", String(isOpen));
    if (!isOpen) text.scrollTop = 0;
  };
  // The whole bubble answers a finger; the button in it is there for a key and a screen reader.
  const measure = () => {
    if (!bubble.classList.contains("open")) more.hidden = text.scrollHeight <= text.clientHeight + 1;
  };
  const watcher = new ResizeObserver(measure); // turned on its side, a phone shows fewer lines
  watcher.observe(text);
  bubble.addEventListener("click", () => { if (!more.hidden) setOpen(!bubble.classList.contains("open")); });
  return {
    node: h("div", { class: "speech-slot", "aria-live": "polite" }, bubble),
    close: () => watcher.disconnect(),
    paint: whenChanged(({ say }) => [say], ({ say }) => {
      setOpen(false);
      bubble.hidden = say === "";
      text.textContent = say;
      text.classList.toggle("long", say.length > LONG_FROM);
      if (say === "") return;
      measure();
      restart(bubble);
    }),
  };
}

/** The topic of the talk, and how much of it has been explained. */
export function topicLine() {
  const title = h("b", { class: "topic-title" });
  const steps = h("span", { class: "topic-steps", role: "img" });
  const node = h("p", { class: "talk-topic" }, icon("book", { size: "sm" }), h("span", { class: "sr-only" }, "Mavzu: "), title, steps);
  node.style.visibility = "hidden"; // its place is kept: the drawing does not shrink when the topic comes
  return {
    node,
    paint: whenChanged(({ topic }) => [topic?.title, topic?.at], ({ topic }) => {
      node.style.visibility = topic ? "" : "hidden";
      if (!topic) return;
      title.textContent = topic.title;
      steps.setAttribute("aria-label", `${topic.of} qismdan ${topic.at} tasi tushuntirildi`);
      mount(steps, Array.from({ length: topic.of }, (_, at) => h("i", { class: at < topic.at ? "done" : "" })));
    }),
  };
}

/** Let the entrance play for new words in an old element. */
function restart(node) {
  node.classList.remove("arrives");
  requestAnimationFrame(() => node.classList.add("arrives"));
}

const wordsMarked = (words, tag) => inOneLine(words).map(({ text, isOff }) => (isOff ? h(tag, null, text) : text));

/** What was said, what is right, and why. */
function correctionPanel({ said, ru, uz, why }, onListen) {
  const { said: first, right } = compareWords(said, ru);
  return h(
    "div",
    { class: "correction", role: "group", "aria-label": "Xato va to'g'risi" },
    h("div", { class: "as-said" }, icon("close", { size: "sm" }), h("p", { lang: courseNow().lang }, h("span", { class: "sr-only", lang: "uz" }, "Sen aytding: "), wordsMarked(first, "s"))),
    h(
      "div",
      { class: "as-right" },
      icon("check", { size: "sm" }),
      h("div", { class: "grow" }, h("p", { lang: courseNow().lang }, h("span", { class: "sr-only", lang: "uz" }, "To'g'risi: "), wordsMarked(right, "b")), uz ? h("p", { class: "muted small" }, uz) : null),
      h("button", { class: "speak", type: "button", "aria-label": "To'g'risini tinglash", onclick: () => onListen({ ru }) }, icon("speaker")),
    ),
    why ? h("p", { class: "why small" }, why) : null,
  );
}

/** What is being said at this moment: one line, of which the newest words are always seen. Nothing is read out before it is certain. */
function wordsComing() {
  const text = h("span", { class: "words" });
  const line = h("p", { class: "mine coming", "aria-hidden": "true", hidden: true }, text);
  return {
    node: line,
    paint: whenChanged(({ words }) => [words], ({ words }) => {
      line.hidden = words === "";
      text.textContent = words;
      if (words !== "") line.classList.toggle("runs", text.offsetWidth > line.clientWidth - 2 * parseFloat(getComputedStyle(line).paddingLeft));
    }),
  };
}

/** The learner's words with a mark; the mark of a mistake opens the correction. */
export function learnerWords(onListen) {
  const coming = wordsComing();
  const node = h("div", { class: "mine-slot" });
  const spoken = h("div", { class: "mine-live", "aria-live": "polite" });
  let panel = null;
  let isComing = false; // the certain words take the place of those that stood there
  const plain = (talk, mark, className) => h("p", { class: `mine ${className}` }, h("span", { class: "sr-only" }, mark ? "Sen, to'g'ri: " : "Sen: "), mark ? icon(mark, { size: "sm" }) : null, h("span", { class: "words" }, talk.heard));

  const isPraised = (talk) => isAttempt(talk) && isRight(talk);

  function wrong(talk, correction) {
    const chip = h("button", { class: "mine no", type: "button" }, icon("close", { size: "sm" }), h("span", { class: "sr-only" }, "Xato: "), h("span", { class: "words" }, talk.heard), h("span", { class: "look-in" }, "Tuzatish"));
    const card = correctionPanel(correction, onListen);
    panel = popover(chip, card);
    mount(spoken, chip);
    mount(node, spoken, coming.node, card);
  }

  const paintSaid = whenChanged((talk) => [talk.heard, talk.fix, isPraised(talk)], (talk) => {
    panel?.close();
    panel = null;
    mount(node, spoken, coming.node);
    spoken.classList.toggle("follows", isComing);
    const correction = correctionOf(talk);
    if (talk.heard === "") mount(spoken);
    else if (correction) wrong(talk, correction);
    else mount(spoken, isPraised(talk) ? plain(talk, "check", "ok") : plain(talk, null, ""));
  });

  return {
    node,
    paint(talk) {
      paintSaid(talk);
      isComing = talk.words !== "";
      spoken.classList.toggle("gives-way", isComing); // only out of sight: put back later, it would be read out again
      coming.paint(talk);
    },
    close: () => panel?.close(),
  };
}

function problemCard(code, { onSend, onListenAgain }) {
  const { text, retry } = problemOf(code);
  return h(
    "div",
    { class: "to-say problem", role: "alert" },
    h("p", { class: "grow small" }, text),
    retry ? h("button", { class: "btn sm line", type: "button", onclick: retry === RETRY.send ? onSend : onListenAgain }, "Qayta urinish") : null,
  );
}

/** Above the microphone: the phrase to say or what is asked, or in its place what went wrong. */
export function helpCard({ onRepeat, onSend, onListenAgain, onLeave }) {
  const node = h("div", { class: "help-slot" });
  return {
    node,
    paint: whenChanged(({ phrase, problem, card }) => [phrase, problem, card], ({ phrase, problem, card, time }) => {
      if (problem === TIME_UP) mount(node, overCard(time, onLeave));
      else if (problem === SPENT) mount(node, spentCard(onLeave));
      else if (problem) mount(node, problemCard(problem, { onSend, onListenAgain }));
      else if (phrase) mount(node, phraseCard(phrase, card, onRepeat));
      else mount(node, card && card.kind !== "live" ? taskCard(card, onRepeat) : null);
    }),
  };
}
