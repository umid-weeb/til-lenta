// What the talk looks like: the teacher, both sides' last words, the phrase to
// say, and the microphone under the thumb. Built once, then only repainted, so
// that no movement is cut and nothing jumps when words arrive.

import { FIRST_FACES } from "../core/cast.js";
import { PHASE } from "../core/talk.js";
import { buttonText, hintText, statusText } from "../core/talkhints.js";
import { h } from "../lib/dom.js";
import { holdButton } from "./holdbutton.js";
import { silkWave } from "./silkwave.js";
import { helpCard, learnerWords, teacherBubble, topicLine } from "./talkwords.js";
import { blinking, livingOf, tutorFace } from "./tutorface.js";
import { voiceMotion } from "./voicemotion.js";
import { wayButton } from "./waybutton.js";

const ENTRANCE_MS = 1_800;

/** Only what is new: the same words written again would be read out again. */
const write = (node, text) => { if (node.textContent !== text) node.textContent = text; };

/**
 * @param {"kind" | "strict" | "joker"} mode
 * @param {{
 *   onStart: () => void, onFinish: () => void, onGiveUp: () => void, isActive: () => boolean,
 *   onWay: (() => void) | null, onRepeat: (phrase: { ru: string }) => void, onSend: () => void, onListenAgain: () => void, onLeave: () => void, level: () => number, mouth: () => import("../core/liveliness.js").Shape,
 * }} actions  onWay: talk in the other way; null where there is only one
 */
export function talkScreen(mode, { onWay, onRepeat, onSend, onListenAgain, onLeave, level, mouth, ...pressing }) {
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
  const motion = voiceMotion({ face, ring: mic.ring, wave, level, mouth });
  const way = onWay ? wayButton(onWay) : null;
  const dock = h("div", { class: way ? "dock chooses" : "dock" }, wave.left, mic.node, wave.right, h("i", { class: "shuttle", "aria-hidden": "true" }), way?.node);
  document.addEventListener("keydown", mic.onKey);
  document.addEventListener("keyup", mic.onKey);
  face.classList.add("enters");
  setTimeout(() => face.classList.remove("enters"), ENTRANCE_MS);

  return {
    body: h("div", { class: `talk ${mode}-talk` }, topic.node, h("div", { class: "talk-face" }, face), bubble.node, mine.node, status),
    foot: h("div", { class: `talk-foot ${mode}-talk` }, help.node, dock, hint),
    /** @param {object} talk @param {import("../core/talkhints.js").View} view */
    paint(talk, view) {
      face.setAttribute("data-face", talk.face);
      face.setAttribute("data-phase", talk.phase);
      livingOf(face)?.follow(talk);
      dock.dataset.phase = talk.isOver ? "over" : talk.phase;
      dock.classList.toggle("free", view.isFree);
      dock.classList.toggle("rests", view.isFree && talk.phase === PHASE.idle);
      // Not "disabled": the keyboard would lose its place on the page with every turn.
      mic.node.setAttribute("aria-disabled", String(talk.isOver || talk.phase === PHASE.thinking));
      mic.node.setAttribute("aria-label", buttonText(talk, view));
      way?.paint(view);
      write(status, statusText(talk, view));
      write(hint, hintText(talk, view));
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
