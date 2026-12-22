// Saved progress as documents: which deck a document belongs to, and how a
// learner's whole state is put together from them. The store uses this for the
// learner's own progress, the teacher's view for a student's.

import { mergeCards, mergeDays, mergeTracks } from "./merge.js";
import { dayNumber } from "./srs.js";

const MS_PER_SECOND = 1000;
const ITEMS_PREFIX = "items_";
const META_SUFFIX = "_meta";
// Study days are counted from 1970; these bounds are the years 2019 and 2079.
const MIN_DAY = 18_000;
const MAX_DAY = 40_000;

const plain = (value) => (value !== null && typeof value === "object" && !Array.isArray(value) ? value : {});

/** The deck a progress document belongs to; null for prefs and item lists. */
export function deckOfDocument(id) {
  if (id === "prefs" || id.startsWith(ITEMS_PREFIX)) return null;
  return /^(.+)_(?:meta|c[A-Za-z0-9]+)$/.exec(id)?.[1] ?? null;
}

/** What a reset at `at` (milliseconds; 0 for never) cuts away: cards answered before `seconds`, days up to `day`. */
export function resetCut(at) {
  const isSet = typeof at === "number" && at > 0;
  return isSet ? { seconds: Math.floor(at / MS_PER_SECOND), day: dayNumber(new Date(at)) } : { seconds: 0, day: 0 };
}

const isRealDay = (value) => Number.isInteger(value) && value >= MIN_DAY && value <= MAX_DAY;

/** Day entries under real day numbers only: a made-up one would send the streak count on an endless walk. */
function realDays(days) {
  return Object.fromEntries(Object.entries(plain(days)).filter(([day]) => isRealDay(Number(day))));
}

function realTracks(tracks) {
  return Object.fromEntries(
    Object.entries(plain(tracks)).map(([track, entries]) => [
      track,
      Object.fromEntries(Object.entries(plain(entries)).filter(([, day]) => isRealDay(day))),
    ]),
  );
}

function withDocument(space, id, data, cut) {
  if (id.endsWith(META_SUFFIX)) {
    return { ...space, days: mergeDays(space.days, realDays(data.days), cut.day), tracks: mergeTracks(space.tracks, realTracks(data.tracks), cut.day) };
  }
  return { ...space, cards: mergeCards(space.cards, plain(data.c), cut.seconds) };
}

/**
 * A learner's saved state, rebuilt from their documents. The documents were
 * written by that learner's device, so every part is read defensively.
 * @param {{id: string, data: object}[]} docs
 * @returns {{prefs: object, decks: object, deckItems: object, spaces: object}}
 */
export function stateFromDocs(docs) {
  const usable = docs.filter((doc) => typeof doc?.id === "string" && doc.data !== null && typeof doc.data === "object");
  const prefsDoc = usable.find((doc) => doc.id === "prefs")?.data ?? {};
  const resets = plain(prefsDoc.resets);
  const deckItems = Object.fromEntries(
    usable
      .filter((doc) => doc.id.startsWith(ITEMS_PREFIX) && Array.isArray(doc.data.items))
      .map((doc) => [doc.id.slice(ITEMS_PREFIX.length), doc.data.items]),
  );
  const spaces = usable.reduce((built, { id, data }) => {
    const deckId = deckOfDocument(id);
    if (!deckId) return built;
    const space = built[deckId] ?? { cards: {}, days: {}, tracks: {} };
    return { ...built, [deckId]: withDocument(space, id, data, resetCut(resets[deckId])) };
  }, {});
  return { prefs: plain(prefsDoc.prefs), decks: plain(prefsDoc.decks), deckItems, spaces };
}
