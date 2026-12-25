// Progress store. The truth lives in a database (per person, shared by all
// their devices): Claude's own inside Claude, the accounts backend when the app
// runs on its own address and someone is signed in. localStorage is only a
// fast-start copy, kept apart for every account.
//
// Safety rules:
// - nothing is written until a snapshot that is not from cache has arrived;
// - a whole document is created only after the server itself confirmed that it
//   does not exist; every other write is a field-level merge, so a stale device
//   can never wipe what another device saved;
// - a patch stays in the local copy until its write has landed;
// - a reset leaves a timestamp, and progress older than it is ignored everywhere.

import { deckOfDocument as deckOf, resetCut } from "./core/docs.js";
import { deepMerge, mergeCards, mergeDays, mergeTracks, packCard, patchSince, spaceSince } from "./core/merge.js";

/** Where progress is kept on a device that nobody is signed in on. */
export const DEVICE_KEY = "til-lenta:v1";
const FLUSH_DELAY_MS = 900;
const LOCAL_SAVE_DELAY_MS = 400;
const LOAD_TIMEOUT_MS = 10_000;
const RETRY_DELAY_MS = 8_000;
const REFUSED_RETRY_DELAY_MS = 10 * 60_000;
// Refusals that the same write will meet again until something is freed or made smaller.
const LASTING_WRITE_ERRORS = Object.freeze(["quota", "too_large"]);
const MAX_LISTEN_DELAY_MS = 5 * 60_000;
// After these the database is gone for this page load; listening again cannot help.
const FINAL_LISTENER_ERRORS = Object.freeze(["revoked", "invalid_argument", "not_granted", "unauthorized"]);

export const DEFAULT_PREFS = Object.freeze({
  deck: "ru",
  pace: "plan",
  voice: "auto",
  autoSpeak: true,
  sounds: true,
  nagHours: Object.freeze([9, 13, 19, 22]),
});

const emptySpace = () => ({ cards: {}, days: {}, tracks: {} });

let state = { status: "loading", prefs: { ...DEFAULT_PREFS }, decks: {}, spaces: {}, deckItems: {}, resets: {} };
let pending = {}; // patches waiting to be written, by document id
let sending = {}; // patches being written right now
let collection = null;
let localKey = DEVICE_KEY;
let hasStarted = false; // true once init() has read the local copy
let hasHost = false; // false when the page runs on its own with nobody signed in
let definitive = false;
let blockedUntil = 0;
let flushing = null; // the send that is under way: whoever leaves the app waits for it
const existing = new Set();
const listeners = new Set();
let flushTimer = 0;
let localTimer = 0;
let loadTimer = 0;
let listenDelay = RETRY_DELAY_MS;
let syncError = "";
let localSaveFailed = false;
let hasOwnChanges = false; // true once this page has had an answer to send

export function getState() {
  return state;
}

export function getSyncError() {
  return syncError;
}

/** True when the last write of the device copy was refused (storage full or closed to the page). */
export function hasLocalSaveFailed() {
  return localSaveFailed;
}

export function space(deckId) {
  return state.spaces[deckId] ?? emptySpace();
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  for (const listener of listeners) listener(state);
}

function setState(next) {
  state = next;
  scheduleLocalSave();
  emit();
}

function withSpace(deckId, update) {
  return { ...state, spaces: { ...state.spaces, [deckId]: update(space(deckId)) } };
}

const omit = (entries, test) => Object.fromEntries(Object.entries(entries).filter(([id]) => !test(id)));

const resetPoint = (deckId) => resetCut(state.resets[deckId]);

// ---- local copy -----------------------------------------------------------

function loadLocal() {
  try {
    const raw = localStorage.getItem(localKey);
    if (!raw) return;
    const saved = JSON.parse(raw);
    state = {
      ...state,
      prefs: { ...DEFAULT_PREFS, ...(saved.prefs ?? {}) },
      decks: saved.decks ?? {},
      spaces: saved.spaces ?? {},
      deckItems: saved.deckItems ?? {},
      resets: saved.resets ?? {},
    };
    pending = saved.pending ?? {};
    hasOwnChanges = Object.keys(pending).length > 0;
  } catch {
    // No usable local copy (private mode, corrupt JSON): start empty and rely on the database.
  }
}

/** Another open page (the lessons beside the panel) left answers in the copy that have not been sent. */
function hasUnsentCopy() {
  try {
    return Object.keys(JSON.parse(localStorage.getItem(localKey) ?? "null")?.pending ?? {}).length > 0;
  } catch {
    return false; // unreadable: there is nothing in it to spare
  }
}

/** Write the fast-start copy right away; also called when the page is being hidden. */
export function saveLocalNow() {
  // Before init() the state is still empty and the key is not the account's
  // yet: saving now would wipe the copy that init() is about to read.
  if (!hasStarted) return;
  clearTimeout(localTimer);
  const hadFailed = localSaveFailed;
  try {
    if (!hasOwnChanges && hasUnsentCopy()) return;
    const { prefs, decks, spaces, deckItems, resets } = state;
    const unsent = { ...sending };
    for (const [id, patch] of Object.entries(pending)) unsent[id] = deepMerge(unsent[id] ?? {}, patch);
    localStorage.setItem(localKey, JSON.stringify({ prefs, decks, spaces, deckItems, resets, pending: unsent }));
    localSaveFailed = false;
  } catch {
    // Storage full or unavailable. With an account the database still holds the
    // progress; on its own the app has no other copy, so the screens are told.
    localSaveFailed = true;
  }
  if (localSaveFailed !== hadFailed) emit();
}

function scheduleLocalSave() {
  clearTimeout(localTimer);
  localTimer = setTimeout(saveLocalNow, LOCAL_SAVE_DELAY_MS);
}

// ---- reading the database -------------------------------------------------

/** Another device reset a deck: keep only what this device recorded after that. */
function applyResets(remote) {
  for (const [deckId, at] of Object.entries(remote ?? {})) {
    if (typeof at !== "number" || at <= (state.resets[deckId] ?? 0)) continue;
    state = { ...state, resets: { ...state.resets, [deckId]: at } };
    const { seconds, day } = resetPoint(deckId);
    if (state.spaces[deckId]) state = withSpace(deckId, (current) => spaceSince(current, seconds, day));
    const isOfDeck = (id) => deckOf(id) === deckId;
    sending = omit(sending, isOfDeck);
    pending = Object.fromEntries(
      Object.entries(pending).flatMap(([id, patch]) => {
        if (!isOfDeck(id)) return [[id, patch]];
        const kept = patchSince(patch, seconds, day);
        return kept ? [[id, kept]] : [];
      }),
    );
  }
}

function applyDocument(id, data) {
  if (id === "prefs") {
    applyResets(data.resets);
    state = {
      ...state,
      prefs: { ...DEFAULT_PREFS, ...(data.prefs ?? {}), ...(pending.prefs?.prefs ?? {}) },
      decks: { ...(data.decks ?? {}), ...(pending.prefs?.decks ?? {}) },
    };
    return;
  }
  if (id.startsWith("items_")) {
    const deckId = id.slice("items_".length);
    if (Array.isArray(data.items)) state = { ...state, deckItems: { ...state.deckItems, [deckId]: data.items } };
    return;
  }
  const deckId = deckOf(id);
  if (!deckId) return;
  const { seconds, day } = resetPoint(deckId);
  if (id.endsWith("_meta")) {
    state = withSpace(deckId, (current) => ({
      ...current,
      days: mergeDays(current.days, data.days, day),
      tracks: mergeTracks(current.tracks, data.tracks, day),
    }));
    return;
  }
  state = withSpace(deckId, (current) => ({ ...current, cards: mergeCards(current.cards, data.c, seconds) }));
}

function onSnapshot(snapshot) {
  const fromCache = snapshot.metadata?.fromCache ?? false;
  const docs = snapshot.docs.filter((doc) => doc.exists);
  // Preferences first: they carry the reset timestamps the other documents are read against.
  const ordered = [...docs.filter((doc) => doc.id === "prefs"), ...docs.filter((doc) => doc.id !== "prefs")];
  for (const doc of ordered) {
    applyDocument(doc.id, doc.data() ?? {});
    if (!fromCache) existing.add(doc.id);
  }
  if (!fromCache) {
    definitive = true;
    listenDelay = RETRY_DELAY_MS;
    state = { ...state, status: "synced" };
    syncError = "";
    scheduleFlush();
  }
  scheduleLocalSave();
  emit();
}

// ---- writing the database -------------------------------------------------

function creationDocument(id, patch) {
  if (id === "prefs") return { prefs: state.prefs, decks: state.decks, resets: state.resets };
  if (id.startsWith("items_")) return { items: state.deckItems[id.slice("items_".length)] ?? [] };
  return patch;
}

/** Ask the server (never the cache) whether a document is absent. */
async function isMissing(ref) {
  const snapshot = await ref.get();
  if (snapshot.metadata?.fromCache) throw Object.assign(new Error("offline"), { code: "unavailable" });
  return !snapshot.exists;
}

async function writeDocument(id, patch) {
  const ref = collection.doc(id);
  if (existing.has(id)) {
    try {
      await ref.update(patch);
      return;
    } catch (error) {
      if (!(await isMissing(ref))) throw error;
      existing.delete(id);
    }
  } else if (!(await isMissing(ref))) {
    existing.add(id);
    await ref.update(patch);
    return;
  }
  if (!sending[id]) return; // the deck was reset while this write was waiting
  await ref.set(creationDocument(id, patch));
  existing.add(id);
}

const mapValues = (entries, change) =>
  Object.fromEntries(Object.entries(entries).map(([key, value]) => [key, change(value, key)]));

/**
 * A waiting patch with the values this device holds now. They already include
 * what other devices saved, so a patch queued long ago cannot lower a counter
 * or roll a card back.
 */
function currentValues(id, patch) {
  const deckId = deckOf(id);
  if (!deckId) return patch;
  const { cards, days, tracks } = space(deckId);
  const fresh = {};
  if (patch.c) fresh.c = mapValues(patch.c, (packed, cardId) => (cards[cardId] ? packCard(cards[cardId]) : packed));
  if (patch.days) {
    fresh.days = mapValues(patch.days, (entry, day) => mapValues(entry, (value, key) => days[day]?.[key] ?? value));
  }
  if (patch.tracks) {
    fresh.tracks = mapValues(patch.tracks, (entries, track) =>
      mapValues(entries, (value, key) => tracks[track]?.[key] ?? value),
    );
  }
  return fresh;
}

async function flushOne(id) {
  if (!pending[id]) return;
  const patch = currentValues(id, pending[id]);
  pending = omit(pending, (key) => key === id);
  sending = { ...sending, [id]: patch };
  let hasFailed = false;
  try {
    await writeDocument(id, patch);
    syncError = "";
  } catch (error) {
    hasFailed = true;
    syncError = error?.code ?? "unavailable";
    // Put the patch back under anything queued meanwhile, unless a reset dropped it.
    if (sending[id]) pending = { ...pending, [id]: deepMerge(patch, pending[id] ?? {}) };
  } finally {
    sending = omit(sending, (key) => key === id);
    if (hasFailed) blockedUntil = Date.now() + (LASTING_WRITE_ERRORS.includes(syncError) ? REFUSED_RETRY_DELAY_MS : RETRY_DELAY_MS);
    scheduleLocalSave();
    emit();
  }
}

function scheduleFlush() {
  clearTimeout(flushTimer);
  flushTimer = setTimeout(flushNow, FLUSH_DELAY_MS);
}

async function sendWaiting() {
  for (const id of Object.keys(pending)) {
    await flushOne(id);
    if (Date.now() < blockedUntil) break;
  }
  if (Object.keys(pending).length > 0) scheduleFlush();
}

/**
 * Send the waiting patches one after another (the database wants one write at
 * a time). After a failed write the rest waits out the retry delay.
 * @param {{isForced?: boolean}} [how]  forced: try at once, whatever became of the last write
 * @returns {Promise<void>} settled when this send, or the one already under way, is over
 */
export async function flushNow({ isForced = false } = {}) {
  if (!collection || !definitive) return;
  if (flushing) {
    await flushing;
    return;
  }
  const wait = isForced ? 0 : blockedUntil - Date.now();
  if (wait > 0) {
    clearTimeout(flushTimer);
    flushTimer = setTimeout(flushNow, wait);
    return;
  }
  blockedUntil = 0;
  // Cleared by the promise itself: with nothing to send the work is over before it is even stored here.
  flushing = sendWaiting().finally(() => {
    flushing = null;
  });
  await flushing;
}

function queue(id, patch) {
  hasOwnChanges = true;
  pending = { ...pending, [id]: deepMerge(pending[id] ?? {}, patch) };
  scheduleFlush();
}

/** Documents with changes that have not reached the database yet. */
export function pendingCount() {
  return new Set([...Object.keys(pending), ...Object.keys(sending)]).size;
}

function goLocal(error) {
  if (error) syncError = error?.code ?? "unavailable";
  if (state.status === "loading") setState({ ...state, status: "local" });
}

/**
 * @param {{collection: object, localKey: string} | null} account  the signed-in
 *   account's documents and the name of its copy on this device; null when the
 *   app runs inside Claude or with nobody signed in
 */
export async function init(account = null) {
  if (account) localKey = account.localKey;
  loadLocal();
  hasStarted = true;
  emit();
  if (account) {
    hasHost = true;
    collection = account.collection;
    loadTimer = setTimeout(goLocal, LOAD_TIMEOUT_MS);
    listen();
    return;
  }
  const claude = globalThis.window?.claude;
  if (!claude?.use) {
    goLocal();
    return;
  }
  hasHost = true;
  loadTimer = setTimeout(goLocal, LOAD_TIMEOUT_MS);
  try {
    const [db, user] = await Promise.all([claude.use("db"), claude.use("user")]);
    const uid = await user?.id?.();
    if (!db || !uid) {
      clearTimeout(loadTimer);
      goLocal();
      return;
    }
    collection = db.collection(`data/users/${uid}`);
    listen();
  } catch (error) {
    clearTimeout(loadTimer);
    goLocal(error);
  }
}

/**
 * Follow the database. A listener that ends with an error is dead, so a long
 * running page (the menu-bar app) starts a new one, waiting longer each time.
 */
function listen() {
  collection.onSnapshot(
    (snapshot) => {
      clearTimeout(loadTimer);
      onSnapshot(snapshot);
    },
    (error) => {
      clearTimeout(loadTimer);
      syncError = error?.code ?? "unavailable";
      setState({ ...state, status: definitive ? state.status : "local" });
      if (FINAL_LISTENER_ERRORS.includes(syncError)) return;
      setTimeout(listen, listenDelay);
      listenDelay = Math.min(listenDelay * 2, MAX_LISTEN_DELAY_MS);
    },
  );
}

// ---- changes --------------------------------------------------------------

export function saveCard(deckId, bucket, id, card) {
  setState(withSpace(deckId, (current) => ({ ...current, cards: { ...current.cards, [id]: card } })));
  queue(`${deckId}_c${bucket}`, { c: { [id]: packCard(card) } });
}

export function patchDay(deckId, day, patch) {
  const merged = { ...(space(deckId).days[day] ?? {}), ...patch };
  setState(withSpace(deckId, (current) => ({ ...current, days: { ...current.days, [day]: merged } })));
  queue(`${deckId}_meta`, { days: { [day]: patch } });
}

export function saveTrack(deckId, track, key, value) {
  setState(
    withSpace(deckId, (current) => ({
      ...current,
      tracks: { ...current.tracks, [track]: { ...(current.tracks[track] ?? {}), [key]: value } },
    })),
  );
  queue(`${deckId}_meta`, { tracks: { [track]: { [key]: value } } });
}

export function savePrefs(patch) {
  setState({ ...state, prefs: { ...state.prefs, ...patch } });
  queue("prefs", { prefs: patch });
}

export function saveDeck(deckId, meta, items) {
  setState({
    ...state,
    decks: { ...state.decks, [deckId]: meta },
    deckItems: { ...state.deckItems, [deckId]: items },
  });
  queue("prefs", { decks: { [deckId]: meta } });
  queue(`items_${deckId}`, { items });
}

/**
 * Forget all progress of one deck on every device. The timestamp is what makes
 * it stick: deleting the documents only tidies the database. On its own, with
 * no other devices, the app keeps no timestamp, so a backup file can still
 * bring the progress back.
 */
export async function resetSpace(deckId, now = Date.now()) {
  const isOfDeck = (id) => deckOf(id) === deckId;
  pending = omit(pending, isOfDeck);
  sending = omit(sending, isOfDeck);
  setState({
    ...state,
    spaces: omit(state.spaces, (id) => id === deckId),
    resets: hasHost ? { ...state.resets, [deckId]: now } : state.resets,
  });
  if (!hasHost) return;
  if (collection && definitive) {
    const ids = [...existing].filter(isOfDeck);
    await Promise.allSettled(
      ids.map(async (id) => {
        await collection.doc(id).delete();
        existing.delete(id);
      }),
    );
  }
  queue("prefs", { resets: { [deckId]: now } });
}

// ---- restoring from a backup file ------------------------------------------

const differing = (now, before) =>
  Object.fromEntries(Object.entries(now).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key])));

/**
 * Fold progress read from a backup file into one deck, by the rules used for
 * progress arriving from another device: the newer answer wins, counters only
 * grow, finished lessons add up. Nothing this device has is lost. Where a
 * deck was reset on the account, progress older than the reset stays out.
 * @param {string} deckId
 * @param {{c?: object, days?: object, tracks?: object}} incoming  cards packed as in the database
 * @param {(cardId: string) => string | null} bucketOf  card document of a card; null for a word this deck does not have
 * @returns {number} how many cards changed
 */
export function mergeSpace(deckId, incoming, bucketOf) {
  const { seconds, day } = resetPoint(deckId);
  const before = space(deckId);
  const ownCards = Object.fromEntries(Object.entries(incoming.c ?? {}).filter(([id]) => bucketOf(id) !== null));
  const after = {
    cards: mergeCards(before.cards, ownCards, seconds),
    days: mergeDays(before.days, incoming.days, day),
    tracks: mergeTracks(before.tracks, incoming.tracks, day),
  };
  const cards = differing(after.cards, before.cards);
  const days = differing(after.days, before.days);
  const tracks = differing(after.tracks, before.tracks);
  setState(withSpace(deckId, () => after));

  const documentIds = new Set(Object.keys(cards).map((id) => `${deckId}_c${bucketOf(id)}`));
  for (const documentId of documentIds) {
    const own = Object.entries(cards).filter(([id]) => `${deckId}_c${bucketOf(id)}` === documentId);
    queue(documentId, { c: Object.fromEntries(own.map(([id, card]) => [id, packCard(card)])) });
  }
  if (Object.keys(days).length + Object.keys(tracks).length > 0) queue(`${deckId}_meta`, { days, tracks });
  return Object.keys(cards).length;
}
