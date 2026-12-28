// Decks: the course the account learns and any list the learner pastes in.
// A deck item always has `ru` (the word being learned) and `uz` (its meaning),
// whatever the two languages really are. Pure functions.

import { DEFAULT_COURSE } from "./courses.js";

export const PHRASE_BUCKET = "ph";
export const MAX_CUSTOM_ITEMS = 2000;
const CUSTOM_BUCKET_SIZE = 60;
const SEPARATORS = Object.freeze(["\t", " — ", " – ", " - ", " = ", ";", "—", "="]);

function index(items) {
  return new Map(items.map((item) => [item.id, item]));
}

/** Key phrases of the dialogues, as review items that join the deck once a dialogue is finished. */
export function phraseItems(dialogs) {
  return dialogs.flatMap((dialog) =>
    dialog.key.map((phrase, position) => ({
      id: `ph${dialog.n}x${position}`,
      u: PHRASE_BUCKET,
      k: "p",
      pos: "phr",
      ru: phrase.ru,
      uz: phrase.uz,
      st: phrase.ru,
    })),
  );
}

/** @param {import("./courses.js").Course} [course]  the one the words and dialogues are of */
export function builtinDeck(wordData, dialogs, course = DEFAULT_COURSE) {
  const extras = phraseItems(dialogs);
  return {
    id: course.id,
    name: course.name,
    lang: course.lang,
    builtin: true,
    units: wordData.units,
    words: wordData.words,
    extras,
    byId: index([...wordData.words, ...extras]),
  };
}

export function customDeck(deckId, meta, items) {
  const words = (items ?? []).map(([front, back], position) => ({
    id: `w${position}`,
    u: Math.floor(position / CUSTOM_BUCKET_SIZE),
    k: "n",
    ru: front,
    uz: back,
    st: front,
  }));
  return {
    id: deckId,
    name: meta.name,
    lang: meta.lang,
    builtin: false,
    units: [],
    words,
    extras: [],
    byId: index(words),
  };
}

function splitLine(line) {
  for (const separator of SEPARATORS) {
    const at = line.indexOf(separator);
    if (at > 0) return [line.slice(0, at).trim(), line.slice(at + separator.length).trim()];
  }
  return null;
}

/**
 * Parse pasted "word - translation" lines.
 * Returns the usable pairs and the line numbers that could not be read.
 */
export function parseDeckText(text) {
  const seen = new Set();
  const items = [];
  const badLines = [];
  text.split(/\r?\n/).forEach((raw, position) => {
    const line = raw.replace(/^\s*\d+[.)]\s*/, "").trim();
    if (!line) return;
    const pair = splitLine(line);
    if (!pair || !pair[0] || !pair[1]) {
      badLines.push(position + 1);
      return;
    }
    const key = pair[0].toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    items.push(pair);
  });
  return { items: items.slice(0, MAX_CUSTOM_ITEMS), badLines };
}

/** Database bucket a card is stored in: small documents, grouped by unit. */
export function bucketOf(item) {
  return String(item.u);
}
