// What is kept of a talk. The words of everybody, which the settings tell of
// without standing in anybody's way; the voice of a tester alone, and only
// after a yes.

/** What a tester has answered on this device. words: they would rather not have their voice kept. */
export const TOLD = Object.freeze({ nothing: "", voice: "voice", words: "words" });
/** What the server is asked to keep; as in backend/tutor/diary.js. */
const KEEPS = Object.freeze({ text: "text", voice: "voice" });

/** @param {unknown} saved @returns {string} one of TOLD */
export const readTold = (saved) => Object.values(TOLD).find((one) => one === saved) ?? TOLD.nothing;

/**
 * An answer holds only for as long as somebody is a tester: chosen anew, they are asked anew.
 * @param {string} told @param {boolean | null} isTester  null while the server has not said
 */
export const toldAfter = (told, isTester) => (isTester === false ? TOLD.nothing : told);

/** Whether something has to be asked before the talk: of a tester alone, and once. @param {string} told @param {boolean | null} isTester */
export const isAsked = (told, isTester) => isTester === true && told === TOLD.nothing;

/** @param {string} told @param {boolean | null} isTester @returns {"text" | "voice"} */
export const keepsAfter = (told, isTester) => (isTester === true && told === TOLD.voice ? KEEPS.voice : KEEPS.text);
