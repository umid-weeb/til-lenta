// Finding a word of the list by its Russian or its Uzbek, typed or said aloud.

import { bare, normalizeRu } from "./session.js";

export const MIN_QUERY = 2;
const LIMIT = 30;
/** The apostrophe of Uzbek: phones put different marks for it, and people often leave it out. */
const APOSTROPHES = /['\u2018\u2019\u02bb\u02bc`\u00b4]/g;

const keyOf = (text) => normalizeRu(text).replace(APOSTROPHES, "");

/** 0 for the word itself, 1 for one that begins with it, 2 for one that has it inside, null for no match. */
function closeness(word, needle) {
  const [ru, uz] = [keyOf(word.ru), keyOf(word.uz)];
  if (ru === needle || uz === needle) return 0;
  if (ru.startsWith(needle) || uz.startsWith(needle)) return 1;
  return ru.includes(needle) || uz.includes(needle) ? 2 : null;
}

/** @returns {object[]} the words that match, the closest first */
export function findWords(deck, text) {
  const needle = keyOf(bare(text.trim()));
  if (needle.length < MIN_QUERY) return [];
  return deck.words
    .map((word) => ({ word, distance: closeness(word, needle) }))
    .filter(({ distance }) => distance !== null)
    .sort((one, other) => one.distance - other.distance)
    .slice(0, LIMIT)
    .map(({ word }) => word);
}
