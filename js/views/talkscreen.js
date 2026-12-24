// What the talk looks like: the teacher, both sides' last words, the phrase to
// say, and the microphone in the middle. Built once, then only repainted, so
// that the drawing's movements are never cut.

import { FIRST_FACES, REACTIONS, TEACHER_NAMES } from "../core/cast.js";
import { PHASE, isAttempt, isRight, isRunningOut } from "../core/talk.js";
import { h, mount } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { reducedMotion } from "../lib/motion.js";
import { holdButton } from "./holdbutton.js";
import { tutorFace } from "./tutorface.js";

const MAX_TYPED = 200;
const ENTRANCE_MS = 2_600;
/** Speech is far from full volume; this brings its usual loudness up to a wide open mouth. */
const LOUDNESS = 5.5;
const EASING = 0.35;

function statusText(talk) {
  const name = TEACHER_NAMES[talk.mode];
  switch (talk.phase) {
    case PHASE.opening: return "Mikrofon ochilyapti…";
    case PHASE.listening: return "Eshityapman, gapir";
    case PHASE.thinking: return talk.heard || talk.say ? `${name} o'ylayapti…` : `${name} kelyapti…`;
    case PHASE.reacting: return `${name} ${REACTIONS[talk.face] ?? "javob beryapti"}`;
    case PHASE.speaking: return `${name} gapiryapti`;
    default: return "Sening navbating";
  }
}

/** The answer has come, and may be cut short. */
const isTeachersTurn = ({ phase }) => phase === PHASE.reacting || phase === PHASE.speaking;

function hintText(talk) {
  if (talk.phase === PHASE.opening) return "Ochilmasa, yana bosib bekor qil";
  if (talk.phase === PHASE.listening) return "Aytib bo'lgach, qo'yib yubor yoki yana bos";
  if (isRunningOut(talk)) return `Bugun yana ${talk.left} ta gap qoldi`;
  return isTeachersTurn(talk) ? "Bosib, gapini bo'lsang ham bo'ladi" : "Bosib turib gapir";
}

/** The learner's words, and later what they were worth: a mark is added to the line, which is not read out again. */
function heardLine() {
  const words = h("span");
  const verdict = h("span", { class: "talk-line" });
  const line = h("p", { class: "said me", hidden: true }, h("span", { class: "sr-only" }, "Sen: "), verdict, words);
  const paintWords = whenChanged(({ heard }) => {
    words.textContent = heard;
    line.hidden = heard === "";
  }, ["heard"]);
  const paintVerdict = whenChanged((talk) => {
    const isTried = isAttempt(talk);
    line.classList.toggle("ok", isTried && isRight(talk));
    line.classList.toggle("no", isTried && !isRight(talk));
    mount(verdict, isTried ? [h("span", { class: "sr-only" }, isRight(talk) ? "To'g'ri: " : "Xato: "), icon(isRight(talk) ? "check" : "close", { size: "sm" })] : []);
  }, ["verdict", "own"]);
  return { line, paint(talk) { paintWords(talk); paintVerdict(talk); } };
}

function phraseCard(phrase, onRepeat) {
  if (!phrase) return null;
  return h(
    "div",
    { class: "to-say" },
    h("div", { class: "grow" }, h("div", { class: "ru", lang: "ru" }, phrase.ru), h("div", { class: "muted small" }, phrase.uz), phrase.word ? h("div", { class: "missed-word small" }, "Adashganing: ", h("b", { lang: "ru" }, phrase.word)) : null),
    h("button", { class: "speak", type: "button", "aria-label": "Iborani tinglash", onclick: () => onRepeat(phrase) }, icon("speaker")),
  );
}

/** Both sides' last words, read out as they come, and what went wrong. */
function lastWords(mode) {
  const heard = heardLine();
  const reply = h("div", { class: "talk-line" });
  const paintReply = whenChanged((talk) => {
    const answer = talk.say ? h("p", { class: "said" }, h("span", { class: "sr-only" }, `${TEACHER_NAMES[mode]}: `), talk.say) : null;
    const problem = talk.error ? h("div", { class: "banner small", role: "alert" }, talk.error) : null;
    mount(reply, answer, problem);
    // On a very short screen the newest words may start below the edge.
    (problem ?? answer)?.scrollIntoView({ block: "nearest" });
  }, ["say", "error"]);
  return {
    node: h("div", { class: "talk-lines", "aria-live": "polite" }, heard.line, reply),
    paint(talk) { heard.paint(talk); paintReply(talk); },
  };
}

/** Typing instead of speaking: for a noisy bus, or a phone that lets no page listen. */
function typing(onType) {
  const input = h("input", { class: "input", type: "text", maxLength: MAX_TYPED, placeholder: "Ruscha yoki o'zbekcha yoz", "aria-label": "Yozma javob", autocomplete: "off" });
  const form = h(
    "form",
    {
      class: "chat-form",
      hidden: true,
      onsubmit: (event) => {
        event.preventDefault();
        const text = input.value.trim();
        if (text !== "" && onType(text)) input.value = ""; // refused while the teacher thinks: the words stay
      },
    },
    input,
    h("button", { class: "btn peek", type: "submit", "aria-label": "Yuborish" }, icon("send")),
  );
  const toggle = h("button", {
    class: "side", type: "button", "aria-label": "Yozib gaplashish", "aria-expanded": "false",
    onclick: () => {
      form.hidden = !form.hidden;
      toggle.setAttribute("aria-expanded", String(!form.hidden));
      if (!form.hidden) input.focus();
    },
  }, icon("keyboard"));
  return { form, toggle };
}

/** Repaint only when one of these has changed: replaced words would animate in again and be read out again. */
function whenChanged(paint, names) {
  let painted = null;
  return (talk) => {
    if (painted && names.every((name) => painted[name] === talk[name])) return;
    painted = talk;
    paint(talk);
  };
}

/** Move the mouth and the ring with the sound, once a frame. */
function followSound(face, mic, level) {
  const isStill = reducedMotion();
  let shown = 0;
  let frame = 0;
  const step = () => {
    const loudness = level(); // asked for even when nothing moves: a recording learns from it whether anybody spoke
    shown = isStill ? 0 : shown + (Math.min(1, loudness * LOUDNESS) - shown) * EASING;
    face.style.setProperty("--mouth", shown.toFixed(3));
    mic.style.setProperty("--level", shown.toFixed(3));
    frame = requestAnimationFrame(step);
  };
  step();
  return () => cancelAnimationFrame(frame);
}

/**
 * @param {"kind" | "strict" | "joker"} mode
 * @param {{ onStart: () => void, onFinish: () => void, onGiveUp: () => void, isActive: () => boolean, onType: (text: string) => boolean, onRepeat: (phrase: object) => void, level: () => number }} actions
 */
export function talkScreen(mode, { onType, onRepeat, level, ...pressing }) {
  const face = tutorFace(mode, FIRST_FACES[mode]);
  const status = h("p", { class: "talk-status", role: "status" });
  const lines = lastWords(mode);
  // Beside the microphone, not among the words: it must never scroll out of sight.
  const card = h("div", { class: "talk-card" });
  const hint = h("p", { class: "talk-hint muted small" });
  const mic = holdButton(pressing);
  const { form, toggle } = typing(onType);
  const stopFollowing = followSound(face, mic.node, level);
  document.addEventListener("keydown", mic.onKey);
  document.addEventListener("keyup", mic.onKey);
  face.classList.add("enters");
  setTimeout(() => face.classList.remove("enters"), ENTRANCE_MS);

  const paintPhrase = whenChanged(({ phrase }) => mount(card, phraseCard(phrase, onRepeat)), ["phrase"]);

  return {
    body: h("div", { class: `talk ${mode}-talk` }, h("div", { class: "talk-face" }, face), status, lines.node),
    foot: h("div", { class: "talk-foot" }, card, form, h("div", { class: "talk-controls" }, toggle, mic.node, h("span", { class: "side", "aria-hidden": "true" })), hint),
    paint(talk) {
      face.setAttribute("data-face", talk.face);
      face.setAttribute("data-phase", talk.phase);
      mic.node.dataset.phase = talk.phase;
      // Not "disabled": the keyboard would lose its place on the page with every turn.
      mic.node.setAttribute("aria-disabled", String(talk.phase === PHASE.thinking));
      mic.node.setAttribute("aria-label", talk.phase === PHASE.listening ? "Gapni tugatish" : "Gapirish");
      status.textContent = statusText(talk);
      hint.textContent = hintText(talk);
      lines.paint(talk);
      paintPhrase(talk);
    },
    close() {
      stopFollowing();
      document.removeEventListener("keydown", mic.onKey);
      document.removeEventListener("keyup", mic.onKey);
    },
  };
}
