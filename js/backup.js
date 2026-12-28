// Backup file in and out. When the app runs on its own, outside Claude, this
// is the only way progress leaves the device.

import { deckById, readCourse } from "./app.js";
import { APP_NAME } from "./config.js";
import { MAX_BACKUP_CHARS, buildBackup, readBackup } from "./core/backup.js";
import { isCourseId } from "./core/courses.js";
import { bucketOf } from "./core/decks.js";
import { LIVE_BUCKET, isLiveCard } from "./core/live.js";
import { getState, mergeSpace, saveDeck, saveLocalNow, savePrefs } from "./store.js";

const LAST_BACKUP_KEY = "til-lenta:backup-at";
const FILE_TYPE = "application/json";
const MAX_FILE_BYTES = MAX_BACKUP_CHARS * 4; // UTF-8 needs at most four bytes per character
const MS_PER_DAY = 86_400_000;
const LINK_LIFETIME_MS = 60_000;

const learnedCount = (spaces) => Object.values(spaces).reduce((total, space) => total + Object.keys(space.cards ?? {}).filter((id) => !isLiveCard(id)).length, 0);

/** How many words this device has progress for, over all word lists. */
export function progressCount() {
  return learnedCount(getState().spaces);
}

/** Whole days since a backup was last saved from this device; null when never. */
export function daysSinceBackup(now = Date.now()) {
  try {
    const at = Number(localStorage.getItem(LAST_BACKUP_KEY));
    return at > 0 ? Math.max(0, Math.floor((now - at) / MS_PER_DAY)) : null;
  } catch {
    return null; // storage is closed to the page: treat it as "never saved"
  }
}

function markSaved(now) {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, String(now));
  } catch {
    // Not remembered: the app will simply suggest a backup again.
  }
}

function fileName(now) {
  const date = new Date(now);
  const two = (value) => String(value).padStart(2, "0");
  return `${APP_NAME.toLowerCase()}-zaxira-${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}.json`;
}

function download(file) {
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement("a"), { href: url, download: file.name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), LINK_LIFETIME_MS);
}

/**
 * Hand the backup file to the system: the share sheet on a phone ("Save to
 * Files" puts it in iCloud Drive), a download on a computer.
 *
 * "unsure" means a phone that would not share the file was given a download
 * instead. Inside a home-screen app that may do nothing, so the backup is not
 * recorded as saved and the learner is told to check.
 * @returns {Promise<"shared" | "downloaded" | "cancelled" | "unsure">}
 */
export async function saveBackup(now = Date.now()) {
  const file = new File([JSON.stringify(buildBackup(getState(), now))], fileName(now), { type: FILE_TYPE });
  const isTouchDevice = navigator.maxTouchPoints > 0;
  if (isTouchDevice && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `${APP_NAME} zaxira` });
      markSaved(now);
      return "shared";
    } catch (error) {
      if (error?.name === "AbortError") return "cancelled";
      // The share sheet refused the file: try a plain download below.
    }
  }
  download(file);
  if (isTouchDevice) return "unsure";
  markSaved(now);
  return "downloaded";
}

/** Fold the progress of one word list in; says how many cards changed and how many had no word to belong to. */
function restoreSpace(deckId, incoming) {
  const cardIds = Object.keys(incoming.c);
  const deck = deckById(deckId);
  if (!deck) return { changed: 0, homeless: cardIds.length };
  const isLiving = (cardId) => isCourseId(deckId) && isLiveCard(cardId); // a phrase from the talks, which is no word of the course
  const cardBucket = (cardId) => (isLiving(cardId) ? LIVE_BUCKET : deck.byId.has(cardId) ? bucketOf(deck.byId.get(cardId)) : null);
  return {
    changed: mergeSpace(deckId, incoming, cardBucket),
    homeless: cardIds.filter((cardId) => cardBucket(cardId) === null).length,
  };
}

/**
 * Fold a checked backup into the progress this device shows; nothing here is lost. It may hold
 * progress in a language that is not learned now, so its lessons are read first.
 * @returns {Promise<{cards: number, decks: number, homeless: number}>}
 * @throws when those lessons cannot be read: then nothing was changed
 */
export async function foldBackup(backup) {
  await Promise.all(Object.keys(backup.spaces).filter(isCourseId).map(readCourse));
  const wasEmpty = progressCount() === 0;
  const newDecks = Object.entries(backup.decks).filter(([deckId]) => !getState().decks[deckId]);
  for (const [deckId, meta] of newDecks) saveDeck(deckId, meta, backup.deckItems[deckId]);
  const restored = Object.entries(backup.spaces).map(([deckId, incoming]) => restoreSpace(deckId, incoming));
  // Settings travel only to a device that has not been used yet.
  if (wasEmpty && Object.keys(backup.prefs).length > 0) savePrefs(backup.prefs);
  saveLocalNow();
  const sum = (key) => restored.reduce((total, result) => total + result[key], 0);
  return { cards: sum("changed"), decks: newDecks.length, homeless: sum("homeless") };
}

/**
 * Read a backup file the learner picked and fold it in.
 * @param {File} file
 * @returns {Promise<{ok: true, cards: number, decks: number, skipped: number} | {ok: false, reason: string}>}
 */
export async function restoreBackup(file, now = Date.now()) {
  if (file.size > MAX_FILE_BYTES) return { ok: false, reason: "too_big" };
  const result = readBackup(await file.text(), now);
  if (!result.ok) return result;
  const { cards, decks, homeless } = await foldBackup(result.backup);
  return { ok: true, cards, decks, skipped: result.skipped + homeless };
}
