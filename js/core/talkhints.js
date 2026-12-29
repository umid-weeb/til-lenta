// The words around the microphone: what a press does now, what is being waited
// for, and the same for somebody who does not see the drawing.

import { REACTIONS, TEACHER_NAMES } from "./cast.js";
import { NOTE } from "./freetalk.js";
import { PHASE, isRunningOut } from "./talk.js";

/**
 * What the screen has to know of the way of talking.
 * @typedef {{ isFree: boolean, isHearing: boolean, isPaused: boolean, canTalkOver: boolean, note: string }} View
 *   isHearing: the learner is speaking at this moment; canTalkOver: the teacher can be interrupted by speaking; note: one of NOTE
 */

/** The button held down, as it was before there was another way. */
export const PRESSED = Object.freeze({ isFree: false, isHearing: false, isPaused: false, canTalkOver: false, note: NOTE.none });

const RESTS = Object.freeze({
  [NOTE.none]: "Tanaffus. Davom etish uchun bos",
  [NOTE.nobody]: "Jim bo'lib qolding. Davom etish uchun bos",
  [NOTE.noisy]: "Shovqin ko'p. O'ngdagi tugma bilan bosib gapir",
  [NOTE.phrase]: "Tingla…",
});

const UNHEARD = "Eshitolmadim, yana bir ayt";

const withLeft = (text, talk) => (isRunningOut(talk) ? `${text} · bugun yana ${talk.left} ta` : text);

/** The learner's turn in a talk without a button. */
function freeHint(talk, { isHearing, note }) {
  if (talk.phase === PHASE.idle) return talk.problem ? RESTS[NOTE.none] : RESTS[note] ?? RESTS[NOTE.none];
  if (isHearing) return "Eshityapman…";
  return note === NOTE.unheard ? UNHEARD : withLeft("Gapiraver, eshityapman", talk);
}

/** The one line under the microphone. @param {object} talk @param {View} view @returns {string} */
export function hintText(talk, view) {
  if (talk.isOver) return "Suhbat vaqti tugadi";
  const name = TEACHER_NAMES[talk.mode];
  switch (talk.phase) {
    case PHASE.opening: return "Mikrofon ochilyapti…";
    case PHASE.thinking: return talk.heard || talk.say ? `${name} o'ylayapti…` : `${name} kelyapti…`;
    case PHASE.reacting:
    case PHASE.speaking: return view.isFree && view.canTalkOver ? "Gapini bo'lish uchun gapir yoki bos" : "Gapini bo'lish uchun bos";
    default:
      if (view.isFree) return freeHint(talk, view);
      return talk.phase === PHASE.listening ? "Eshityapman. Qo'yib yubor yoki yana bos" : withLeft("Bosib turib gapir", talk);
  }
}

/** Whose turn it is, read out. @param {object} talk @param {View} view @returns {string} */
export function statusText({ mode, phase, face, isOver }, view) {
  if (isOver) return ""; // the card that takes the place of the phrase is read out by itself
  const name = TEACHER_NAMES[mode];
  switch (phase) {
    case PHASE.listening:
      if (!view.isFree) return "Eshityapman, gapir";
      return view.note === NOTE.unheard ? UNHEARD : ""; // read out at every turn, it would be heard by the open microphone
    case PHASE.thinking: return `${name} o'ylayapti`;
    case PHASE.reacting: return `${name} ${REACTIONS[face] ?? "javob beryapti"}`;
    case PHASE.speaking: return `${name} gapiryapti`;
    case PHASE.idle: return view.isFree ? RESTS[view.note] ?? RESTS[NOTE.none] : "Sening navbating";
    default: return "";
  }
}

/** What the microphone's button does, as its name. @param {object} talk @param {View} view @returns {string} */
export function buttonText({ phase }, { isFree, isHearing }) {
  if (!isFree) return phase === PHASE.listening ? "Gapni tugatish" : "Gapirish";
  switch (phase) {
    case PHASE.listening: return isHearing ? "Gapni yuborish" : "To'xtatib turish";
    case PHASE.opening: return "To'xtatib turish";
    case PHASE.reacting:
    case PHASE.speaking: return "Gapini bo'lish";
    default: return "Davom etish";
  }
}
