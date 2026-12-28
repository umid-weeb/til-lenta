// What is kept of a talk: the words of everybody, and a tester's voice as well.
// The superadmin says who is a tester (views/talklog.js). Nobody is asked about
// it, before a talk or anywhere else; one line of the settings tells of it.

import { TEXT_DAYS, VOICE_DAYS } from "./talklog.js";

/** What the server is asked to keep; as in backend/tutor/diary.js. */
const KEEPS = Object.freeze({ text: "text", voice: "voice" });

/** @param {boolean | null} [isTester]  null while the server has not said @returns {"text" | "voice"} */
export const keepsOf = (isTester) => (isTester === true ? KEEPS.voice : KEEPS.text);

/** The line under the settings of the talk. @param {boolean | null} [isTester] @returns {string} */
export function keptText(isTester) {
  const kept = isTester === true
    ? `Suhbating matni ${TEXT_DAYS} kun, ovozing ${VOICE_DAYS} kun saqlanadi. Ularni faqat ilova egasi ko'radi.`
    : `Suhbating matni ${TEXT_DAYS} kun saqlanadi. Uni faqat ilova egasi o'qiydi.`;
  return `${kept} Parol yoki karta raqamini aytma.`;
}
