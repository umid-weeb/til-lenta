// What the talk looks like: the teacher, both sides' last words, the phrase to
// say, and the microphone under the thumb. Built once, then only repainted, so
// that no movement is cut and nothing jumps when words arrive.

import { FIRST_FACES, REACTIONS, TEACHER_NAMES } from "../core/cast.js";
import { PHASE, isRunningOut } from "../core/talk.js";
import { h } from "../lib/dom.js";
import { holdButton } from "./holdbutton.js";
import { silkWave } from "./silkwave.js";
import { helpCard, learnerWords, teacherBubble, topicLine } from "./talkwords.js";
import { blinking, livingOf, tutorFace } from "./tutorface.js";
import { voiceMotion } from "./voicemotion.js";

const ENTRANCE_MS = 1_800;

/** The state in words, for somebody who does not see the drawing. */
function statusText({ mode, phase, face, isOver }) {
  if (isOver) return ""; // the card that takes the place of the phrase is read out by itself
  const name = TEACHER_NAMES[mode];
  switch (phase) {
    case PHASE.listening: return "Eshityapman, gapir";
    case PHASE.thinking: return `${name} o'ylayapti`;
    case PHASE.reacting: return `${name} ${REACTIONS[face] ?? "javob beryapti"}`;
    case PHASE.speaking: return `${name} gapiryapti`;
    case PHASE.idle: return "Sening navbating";
    default: return "";
  }
}

/** The one line under the microphone: what a press does now. */
function hintText(talk) {
  if (talk.isOver) return "Suhbat vaqti tugadi";
  const name = TEACHER_NAMES[talk.mode];
  switch (talk.phase) {
    case PHASE.opening: return "Mikrofon ochilyapti…";
    case PHASE.listening: return "Eshityapman. Qo'yib yubor yoki yana bos";
    case PHASE.thinking: return talk.heard || talk.say ? `${name} o'ylayapti…` : `${name} kelyapti…`;
    case PHASE.reacting:
    case PHASE.speaking: return "Gapini bo'lish uchun bos";
    default: return isRunningOut(talk) ? `Bosib turib gapir · bugun yana ${talk.left} ta` : "Bosib turib gapir";
  }
}

/**
 * @param {"kind" | "strict" | "joker"} mode
 * @param {{
 *   onStart: () => void, onFinish: () => void, onGiveUp: () => void, isActive: () => boolean,
 *   onRepeat: (phrase: { ru: string }) => void, onSend: () => void, onListenAgain: () => void, onLeave: () => void, level: () => number,
 * }} actions
 */
export function talkScreen(mode, { onRepeat, onSend, onListenAgain, onLeave, level, ...pressing }) {
  const face = tutorFace(mode, FIRST_FACES[mode]);
  blinking(face);
  const status = h("p", { class: "sr-only", role: "status" });
  const topic = topicLine();
  const bubble = teacherBubble(mode);
  const mine = learnerWords(onRepeat);
  const hint = h("p", { class: "talk-hint muted small", "aria-hidden": "true" });
  const mic = holdButton(pressing);
  // The pressed button goes away with its card: whoever goes by keyboard is put on the microphone.
  const thenMic = (retry) => () => {
    retry();
    mic.node.focus({ preventScroll: true });
  };
  const help = helpCard({ onRepeat, onSend: thenMic(onSend), onListenAgain: thenMic(onListenAgain), onLeave });
  const wave = silkWave();
  const motion = voiceMotion({ face, ring: mic.ring, wave, level });
  const dock = h("div", { class: "dock" }, wave.left, mic.node, wave.right, h("i", { class: "shuttle", "aria-hidden": "true" }));
  document.addEventListener("keydown", mic.onKey);
  document.addEventListener("keyup", mic.onKey);
  face.classList.add("enters");
  setTimeout(() => face.classList.remove("enters"), ENTRANCE_MS);

  return {
    body: h("div", { class: `talk ${mode}-talk` }, topic.node, h("div", { class: "talk-face" }, face), bubble.node, mine.node, status),
    foot: h("div", { class: `talk-foot ${mode}-talk` }, help.node, dock, hint),
    paint(talk) {
      face.setAttribute("data-face", talk.face);
      face.setAttribute("data-phase", talk.phase);
      livingOf(face)?.follow(talk);
      dock.dataset.phase = talk.isOver ? "over" : talk.phase;
      // Not "disabled": the keyboard would lose its place on the page with every turn.
      mic.node.setAttribute("aria-disabled", String(talk.isOver || talk.phase === PHASE.thinking));
      mic.node.setAttribute("aria-label", talk.phase === PHASE.listening ? "Gapni tugatish" : "Gapirish");
      status.textContent = statusText(talk);
      hint.textContent = hintText(talk);
      for (const part of [topic, bubble, mine, help]) part.paint(talk);
      motion.follow(talk.phase);
    },
    forgetPress: mic.forget,
    close() {
      motion.stop();
      bubble.close();
      mine.close();
      document.removeEventListener("keydown", mic.onKey);
      document.removeEventListener("keyup", mic.onKey);
    },
  };
}
