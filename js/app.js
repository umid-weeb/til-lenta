// The running app: loaded course content plus the helpers every screen uses
// to read "which deck, which day".

import { BUILTIN_DECK_ID, builtinDeck, customDeck } from "./core/decks.js";
import { buildDay } from "./core/day.js";
import { dayTasks } from "./core/dayplan.js";
import { getState, space } from "./store.js";

let content = null;
let builtin = null;
const customCache = new Map();

export async function loadContent() {
  const [words, grammar, dialogs, media] = await Promise.all([
    import("../data/words.js"),
    import("../data/grammar.js"),
    import("../data/dialogs.js"),
    import("../data/media.js"),
  ]);
  content = { grammar: grammar.default, dialogs: dialogs.default, media: media.default };
  builtin = builtinDeck(words.default, dialogs.default);
}

let living = null;
/** The living phrases of the talks, read only when somebody is about to talk. */
export async function livingPhrases() {
  living ??= (await import("../data/live.js")).default;
  return living;
}

export function isReady() {
  return content !== null;
}

export function course() {
  return content;
}

function custom(deckId) {
  const { decks, deckItems } = getState();
  const meta = decks[deckId];
  const items = deckItems[deckId];
  if (!meta || !items) return null;
  const cached = customCache.get(deckId);
  if (cached?.items === items) return cached.deck;
  const deck = customDeck(deckId, meta, items);
  customCache.set(deckId, { items, deck });
  return deck;
}

/** Any deck by its id; null while a custom deck's words are not loaded. */
export function deckById(deckId) {
  return deckId === BUILTIN_DECK_ID ? builtin : custom(deckId);
}

/** The deck being studied; falls back to Russian if a custom deck is not loaded yet. */
export function currentDeck() {
  const wanted = getState().prefs.deck;
  return (wanted !== BUILTIN_DECK_ID && custom(wanted)) || builtin;
}

export function deckChoices() {
  const { decks } = getState();
  return [
    { id: BUILTIN_DECK_ID, name: builtin.name, count: builtin.words.length },
    ...Object.entries(decks).map(([id, meta]) => ({ id, name: meta.name, count: meta.count ?? 0 })),
  ];
}

export function currentDay(now = new Date(), deck = currentDeck()) {
  return buildDay(deck, space(deck.id), getState().prefs.pace, now);
}

/** What was done on each day in the word list being studied. */
export const currentDays = () => space(currentDeck().id).days;

/** Lessons, dialogues and media belong to the Russian course only. */
export function hasCourse() {
  return currentDeck().builtin;
}

/** What has to be done today for the white diamond. @param day  result of currentDay */
export const todayTasks = (day = currentDay()) => dayTasks(day, hasCourse() ? content : null);
