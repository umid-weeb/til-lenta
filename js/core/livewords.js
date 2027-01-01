// The words of somebody who is still speaking, put together from what the
// streaming listener tells: guesses that are written over again and again, and
// now and then a piece that is certain.

/** @typedef {{ said: string, last: string, now: string }} Words  said: certain; last: the newest certain piece; now: the guess at what comes after it */

/** @type {Readonly<Words>} */
export const NO_WORDS = Object.freeze({ said: "", last: "", now: "" });

const tidy = (text) => text.replace(/\s+/g, " ").trim();
const joinedBySpace = (...parts) => parts.filter(Boolean).join(" ");
/** The words alone, for comparing: a guess has other full stops and capitals. */
const bare = (text) => tidy(text.toLowerCase().replace(/[^\p{L}\p{N}'\s]/gu, " "));

/** @param {Words} words @returns {string} */
export const textOf = ({ said, now }) => joinedBySpace(said, now);

/** The order of the messages is not certain: a guess may still arrive after the words it was a guess at. */
const isLate = (guess, { last }) => last !== "" && bare(last).startsWith(bare(guess));

/**
 * @param {Words} words
 * @param {object | null} message  as the listener sends it
 * @returns {Words} the same ones when the message is about something else
 */
export function withMessage(words, message) {
  const { inputTranscription: certain, interimInputTranscription: guess } = message?.serverContent ?? {};
  if (typeof certain?.text === "string" && tidy(certain.text) !== "") {
    const last = tidy(certain.text);
    return { said: joinedBySpace(words.said, last), last, now: "" };
  }
  if (typeof guess?.text !== "string" || isLate(guess.text, words)) return words;
  return { ...words, now: tidy(guess.text) };
}

/** Three dots are somebody looking for a word. */
const ENDS = /[.?!]["'»”)]*$/;
const TRAILS_OFF = /\.\.["'»”)]*$/;
/** Does it end as a sentence does? @param {string} text @returns {boolean} */
export const isSentence = (text) => ENDS.test(text) && !TRAILS_OFF.test(text);
