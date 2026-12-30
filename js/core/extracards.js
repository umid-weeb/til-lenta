// Cards that are kept beside the words of a course and are no words: the living
// phrases of the talks and the lessons said aloud. Each kind has a document of
// its own. Pure functions.

import { LIVE_BUCKET, isLiveCard } from "./live.js";
import { SAY_BUCKET, isSayCard } from "./say.js";

/** @param {string} cardId @returns {string | null}  the document of such a card; null for a word */
export function extraBucket(cardId) {
  if (isLiveCard(cardId)) return LIVE_BUCKET;
  return isSayCard(cardId) ? SAY_BUCKET : null;
}

/** How many of the cards are words. @param {Record<string, object>} [cards] @returns {number} */
export const countWords = (cards = {}) => Object.keys(cards).filter((cardId) => extraBucket(cardId) === null).length;
