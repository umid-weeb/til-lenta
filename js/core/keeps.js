// What is kept of a talk, by what the learner has been told and has agreed to.
// The words of everybody, once they have been told so; the voice of a tester
// alone, and only after a yes.

/** What a learner has answered on this device. words: a tester who would rather not have their voice kept. */
export const TOLD = Object.freeze({ nothing: "", text: "text", voice: "voice", words: "words" });
/** What the server is asked to keep; as in backend/tutor/diary.js. */
const KEEPS = Object.freeze({ text: "text", voice: "voice" });

/** @param {unknown} saved @returns {string} one of TOLD */
export const readTold = (saved) => Object.values(TOLD).find((one) => one === saved) ?? TOLD.nothing;

/**
 * An answer about the voice holds only for as long as somebody is a tester: chosen anew, they are asked anew.
 * @param {string} told @param {boolean | null} isTester  null while the server has not said
 */
export const toldAfter = (told, isTester) => (isTester === false && (told === TOLD.voice || told === TOLD.words) ? TOLD.text : told);

/** Whether something has to be said before the talk. @param {string} told @param {boolean | null} isTester */
export const isNews = (told, isTester) => told === TOLD.nothing || (isTester === true && told === TOLD.text);

/** @returns {"" | "text" | "voice"} "" for a learner who has not been told: then nothing is kept */
export function keepsAfter(told, isTester) {
  if (told === TOLD.nothing) return "";
  return isTester && told === TOLD.voice ? KEEPS.voice : KEEPS.text;
}
