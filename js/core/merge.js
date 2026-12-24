// Merging progress that arrives from another device with what this device has.
// Pure functions; the store uses them for every remote snapshot.

/** Cards are stored as [stage, dueDay, lapses, updatedAtSeconds]. */
export function packCard(card) {
  return [card.s, card.d, card.l, card.u];
}

export function unpackCard(value) {
  if (!Array.isArray(value) || value.length < 4 || value.some((n) => typeof n !== "number")) return null;
  const [s, d, l, u] = value;
  return { s, d, l, u };
}

/**
 * The newer answer wins; ties go to the remote copy so devices converge.
 * Remote cards last touched before `minUpdated` (a reset) are ignored.
 */
export function mergeCards(local, remote, minUpdated = 0) {
  const merged = { ...local };
  for (const [id, packed] of Object.entries(remote ?? {})) {
    const card = unpackCard(packed);
    if (!card || card.u < minUpdated) continue;
    const mine = merged[id];
    if (!mine || card.u >= mine.u) merged[id] = card;
  }
  return merged;
}

/** Daily counters only ever grow, so the larger number is the truth. */
export function mergeDay(local = {}, remote = {}) {
  const merged = { ...local };
  for (const [key, value] of Object.entries(remote)) {
    if (typeof value !== "number") continue;
    merged[key] = Math.max(merged[key] ?? 0, value);
  }
  return merged;
}

export function mergeDays(local = {}, remote = {}, minDay = 0) {
  const merged = { ...local };
  for (const [day, entry] of Object.entries(remote ?? {})) {
    if (Number(day) < minDay) continue;
    if (entry && typeof entry === "object") merged[day] = mergeDay(merged[day], entry);
  }
  return merged;
}

/** Words answered wrong, each with the day of its last miss: the one track whose entries move on. */
export const MISS_TRACK = "miss";

function laterOf(local, remote) {
  return Object.fromEntries(Object.keys({ ...local, ...remote }).map((key) => [key, Math.max(local[key] ?? 0, remote[key] ?? 0)]));
}

/** Track entries (finished lessons, dialogues) are written once, so the union is kept; of two misses the later. */
export function mergeTracks(local = {}, remote = {}, minDay = 0) {
  const merged = { ...local };
  for (const [track, entries] of Object.entries(remote ?? {})) {
    if (!entries || typeof entries !== "object") continue;
    const recent = pick(entries, ([, day]) => day >= minDay);
    const mine = merged[track] ?? {};
    merged[track] = track === MISS_TRACK ? laterOf(mine, recent) : { ...recent, ...mine };
  }
  return merged;
}

const pick = (entries, test) => Object.fromEntries(Object.entries(entries ?? {}).filter(test));

/**
 * What a device keeps of its own copy when it learns that the deck was reset
 * elsewhere at `resetSeconds` (on study day `resetDay`): only later progress.
 */
export function spaceSince(space, resetSeconds, resetDay) {
  return {
    cards: pick(space.cards, ([, card]) => card.u >= resetSeconds),
    days: pick(space.days, ([day]) => Number(day) > resetDay),
    tracks: Object.fromEntries(
      Object.entries(space.tracks ?? {}).map(([track, entries]) => [track, pick(entries, ([, day]) => day > resetDay)]),
    ),
  };
}

/** The same rule for a not-yet-sent database patch; null when nothing of it survives. */
export function patchSince(patch, resetSeconds, resetDay) {
  const kept = {};
  if (patch.c) kept.c = pick(patch.c, ([, packed]) => Array.isArray(packed) && packed[3] >= resetSeconds);
  if (patch.days) kept.days = pick(patch.days, ([day]) => Number(day) > resetDay);
  if (patch.tracks) kept.tracks = spaceSince({ tracks: patch.tracks }, resetSeconds, resetDay).tracks;
  const isEmpty = (value) => Object.values(value ?? {}).every((entry) => Object.keys(entry ?? {}).length === 0);
  const hasCards = Object.keys(kept.c ?? {}).length > 0;
  const hasDays = Object.keys(kept.days ?? {}).length > 0;
  return hasCards || hasDays || !isEmpty(kept.tracks) ? kept : null;
}

/** Recursive merge of plain objects; arrays and scalars are replaced. */
export function deepMerge(base, patch) {
  if (!isPlainObject(base) || !isPlainObject(patch)) return patch;
  const merged = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    merged[key] = isPlainObject(value) && isPlainObject(merged[key]) ? deepMerge(merged[key], value) : value;
  }
  return merged;
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
