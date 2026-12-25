// What is kept of a talk: the words of everybody, and a tester's voice as well.
// Nobody is asked about it before a talk. The settings tell of it, and there a
// tester can say no; while a voice is being kept, the talk says "REC".

/** What a tester has said on this device. words: they would rather not have their voice kept. */
export const TOLD = Object.freeze({ nothing: "", words: "words" });
/** What the server is asked to keep; as in backend/tutor/diary.js. */
const KEEPS = Object.freeze({ text: "text", voice: "voice" });

/** @param {unknown} saved @returns {string} one of TOLD */
export const readTold = (saved) => Object.values(TOLD).find((one) => one === saved) ?? TOLD.nothing;

/**
 * A no holds only for as long as somebody is a tester.
 * @param {string} told @param {boolean | null} isTester  null while the server has not said
 */
export const toldAfter = (told, isTester) => (isTester === false ? TOLD.nothing : told);

/** @param {string} told @param {boolean | null} isTester @returns {"text" | "voice"} */
export const keepsAfter = (told, isTester) => (isTester === true && told !== TOLD.words ? KEEPS.voice : KEEPS.text);
