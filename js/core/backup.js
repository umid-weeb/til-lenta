// Backup file: all progress as one JSON document, for carrying it between
// devices by hand and for surviving a deleted app. Pure functions. A file is
// outside data, so every entry is checked before the store sees it.

import { MAX_CUSTOM_ITEMS } from "./decks.js";
import { packCard, unpackCard } from "./merge.js";
import { dayNumber } from "./srs.js";

export const BACKUP_APP = "til-lenta";
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_CHARS = 4_000_000;

const ID_PATTERN = /^[A-Za-z0-9_.~:@+-]{1,64}$/;
const DAY_PATTERN = /^\d{1,6}$/;
const PACES = Object.freeze(["light", "plan", "turbo"]);
const VOICES = Object.freeze(["auto", "device", "claude", "off"]);
const MAX_NAME_CHARS = 80;
const MAX_LANG_CHARS = 12;
// Sanity bounds, far above anything real: a damaged number must not live on
// forever in counters that only grow, or schedule a word for the year 4000.
const MAX_STAGE = 200;
const MAX_COUNT = 1_000_000_000;
const MAX_DAYS_AHEAD = 400;
const MAX_HOUR = 23;
const SECONDS_PER_DAY = 86_400;
const MS_PER_SECOND = 1000;

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const has = (record, key) => Object.prototype.hasOwnProperty.call(record, key);
// "prototype" and every name an object inherits ("__proto__", "constructor",
// "toString"...) are refused: read back as record[key] they would not be data.
const isId = (key) => ID_PATTERN.test(key) && key !== "prototype" && !(key in Object.prototype);
const isWhole = (value, max = MAX_COUNT) => Number.isInteger(value) && value >= 0 && value <= max;
const isText = (value, max) => typeof value === "string" && value.length > 0 && value.length <= max;

/**
 * Keep the entries of a record that pass both checks. `clean` returns the
 * value to keep, or undefined to drop it; `tally` counts what was dropped.
 */
function cleanRecord(value, isKey, clean, tally) {
  if (!isRecord(value)) return {};
  const kept = [];
  for (const [key, entry] of Object.entries(value)) {
    const cleaned = isKey(key) ? clean(entry) : undefined;
    if (cleaned === undefined) tally.skipped += 1;
    else kept.push([key, cleaned]);
  }
  return Object.fromEntries(kept);
}

/** @param latest  the latest moment an answer may carry: {seconds, day} */
function cleanCard(packed, latest) {
  const card = unpackCard(packed);
  if (!card) return undefined;
  const isSane =
    isWhole(card.s, MAX_STAGE) && card.s >= 1 && isWhole(card.d, latest.day + MAX_DAYS_AHEAD) && isWhole(card.l) && isWhole(card.u, latest.seconds);
  return isSane ? packCard(card) : undefined;
}

/** A record of whole numbers no larger than `max`, as one cleaner for cleanRecord. */
const cleanNumbers = (max, tally) => (entry) =>
  isRecord(entry) ? cleanRecord(entry, isId, (value) => (isWhole(value, max) ? value : undefined), tally) : undefined;

function cleanSpace(value, latest, tally) {
  if (!isRecord(value)) return undefined;
  const isPastDay = (key) => DAY_PATTERN.test(key) && Number(key) <= latest.day;
  return {
    c: cleanRecord(value.c, isId, (packed) => cleanCard(packed, latest), tally),
    days: cleanRecord(value.days, isPastDay, cleanNumbers(MAX_COUNT, tally), tally),
    // A track entry is the study day on which a lesson was finished.
    tracks: cleanRecord(value.tracks, isId, cleanNumbers(latest.day, tally), tally),
  };
}

function cleanDeck(meta) {
  if (!isRecord(meta) || !isText(meta.name, MAX_NAME_CHARS) || !isText(meta.lang, MAX_LANG_CHARS)) return undefined;
  return { name: meta.name, lang: meta.lang, count: isWhole(meta.count) ? meta.count : 0 };
}

/**
 * A word list is taken whole or not at all: a card's id is its word's place in
 * the list, so a list with a pair missing would pin progress on wrong words.
 * No limit per word: the app has none, and the file size bounds the total.
 */
function cleanItems(items) {
  if (!Array.isArray(items) || items.length > MAX_CUSTOM_ITEMS) return undefined;
  const isPair = (pair) => Array.isArray(pair) && pair.length === 2 && pair.every((text) => typeof text === "string" && text.length > 0);
  return items.every(isPair) ? items.map(([front, back]) => [front, back]) : undefined;
}

function cleanPrefs(value) {
  if (!isRecord(value)) return {};
  const prefs = {};
  if (typeof value.deck === "string" && isId(value.deck)) prefs.deck = value.deck;
  if (PACES.includes(value.pace)) prefs.pace = value.pace;
  if (VOICES.includes(value.voice)) prefs.voice = value.voice;
  if (typeof value.autoSpeak === "boolean") prefs.autoSpeak = value.autoSpeak;
  if (typeof value.sounds === "boolean") prefs.sounds = value.sounds;
  const isHour = (hour) => Number.isInteger(hour) && hour >= 0 && hour <= MAX_HOUR;
  if (Array.isArray(value.nagHours) && value.nagHours.length > 0 && value.nagHours.every(isHour)) prefs.nagHours = [...value.nagHours];
  return prefs;
}

/** Everything the store holds, in the shape that is written to a backup file. */
export function buildBackup(state, now) {
  const spaces = Object.entries(state.spaces).map(([deckId, space]) => [
    deckId,
    {
      c: Object.fromEntries(Object.entries(space.cards ?? {}).map(([id, card]) => [id, packCard(card)])),
      days: space.days ?? {},
      tracks: space.tracks ?? {},
    },
  ]);
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    savedAt: now,
    prefs: state.prefs,
    decks: state.decks,
    deckItems: state.deckItems,
    spaces: Object.fromEntries(spaces),
  };
}

/** How many words a backup (or the state it was built from) has progress for. */
export function countCards(backup) {
  return Object.values(backup.spaces).reduce((total, space) => total + Object.keys(space.c).length, 0);
}

/**
 * Read the text of a backup file.
 * @param {string} text
 * @param {number} now  current time in milliseconds; no answer in the file may be dated later
 * @returns {{ok: true, backup: object, skipped: number} | {ok: false, reason: "too_big" | "not_json" | "not_backup" | "newer_version"}}
 */
export function readBackup(text, now) {
  if (typeof text !== "string" || text.length > MAX_BACKUP_CHARS) return { ok: false, reason: "too_big" };
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: "not_json" };
  }
  if (!isRecord(raw) || raw.app !== BACKUP_APP || !Number.isInteger(raw.version)) return { ok: false, reason: "not_backup" };
  if (raw.version > BACKUP_VERSION) return { ok: false, reason: "newer_version" };

  // Counts every entry that is left out, so the learner is told about it.
  const tally = { skipped: 0 };
  // A clock that is a day off must not turn a real answer into a "future" one.
  const latest = { seconds: Math.floor(now / MS_PER_SECOND) + SECONDS_PER_DAY, day: dayNumber(new Date(now)) + 1 };
  const named = cleanRecord(raw.decks, isId, cleanDeck, tally);
  const deckItems = cleanRecord(raw.deckItems, (key) => isId(key) && has(named, key), cleanItems, tally);
  // A list without its words cannot be studied.
  const decks = Object.fromEntries(Object.entries(named).filter(([deckId]) => has(deckItems, deckId)));
  const backup = {
    savedAt: isWhole(raw.savedAt, Number.MAX_SAFE_INTEGER) ? raw.savedAt : 0,
    prefs: cleanPrefs(raw.prefs),
    decks,
    deckItems,
    spaces: cleanRecord(raw.spaces, isId, (space) => cleanSpace(space, latest, tally), tally),
  };
  const withoutWords = Object.keys(named).length - Object.keys(decks).length;
  return { ok: true, backup, skipped: tally.skipped + withoutWords };
}
