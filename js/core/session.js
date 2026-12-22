// One study round as a queue of small steps. Pure functions: every call
// returns a new queue, nothing is mutated.
//
// Steps: intro (meet the word) -> r (read Russian, pick meaning)
//        -> p (see meaning, pick Russian); k = quick check for "I know it";
//        l = listen only; t = build the word from tiles.

import { stepForStage } from "./srs.js";

const GAP_AFTER_INTRO = 2;
const GAP_AFTER_FIRST_CHECK = 3;
const GAP_AFTER_MISS = 2;
const GAP_AFTER_REVIEW_MISS = 3;
const SHORT_WORD_LETTERS = 8;
const CHUNK_SIZE = 3;
const TILE_DISTRACTORS = 2;

export const RESULT = Object.freeze({
  graduated: "graduated",
  known: "known",
  reviewedOk: "reviewed_ok",
  reviewedMiss: "reviewed_miss",
});

export function learnQueue(ids) {
  return ids.map((id) => ({ id, step: "intro", isNew: true, failed: false }));
}

export function reviewQueue(cards) {
  return cards.map(({ id, s }) => ({ id, step: stepForStage(s), isNew: false, failed: false }));
}

function insertAt(queue, offset, item) {
  const index = Math.min(offset, queue.length);
  return [...queue.slice(0, index), item, ...queue.slice(index)];
}

/**
 * Apply the learner's outcome ("ok" | "miss" | "known") to the head of the queue.
 * Returns the next queue and, when the head word is finished, its result.
 */
export function advance(queue, outcome) {
  const [head, ...rest] = queue;
  if (!head) return { queue, done: null };
  const again = (step, gap, extra = {}) => ({
    queue: insertAt(rest, gap, { ...head, step, ...extra }),
    done: null,
  });
  const finish = (result) => ({ queue: rest, done: { id: head.id, result } });

  if (!head.isNew) {
    if (outcome === "ok") return finish(head.failed ? RESULT.reviewedMiss : RESULT.reviewedOk);
    return again(head.step, GAP_AFTER_REVIEW_MISS, { failed: true });
  }
  if (head.step === "intro") {
    return outcome === "known" ? again("k", 0) : again("r", GAP_AFTER_INTRO);
  }
  if (head.step === "k") {
    return outcome === "ok" ? finish(RESULT.known) : again("r", GAP_AFTER_INTRO);
  }
  if (head.step === "r") {
    return outcome === "ok" ? again("p", GAP_AFTER_FIRST_CHECK) : again("r", GAP_AFTER_MISS);
  }
  return outcome === "ok" ? finish(RESULT.graduated) : again("p", GAP_AFTER_MISS);
}

/** Steps still ahead, counting the follow-ups each new word will need. */
export function stepsLeft(queue) {
  const followUps = { intro: 2, r: 1 };
  return queue.reduce((sum, item) => sum + 1 + (item.isNew ? followUps[item.step] ?? 0 : 0), 0);
}

/** The separate meanings of a translation, without bracketed remarks. */
export function meaningKeys(text) {
  return text
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .split(/[,;]/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function sharesMeaning(a, b) {
  const keys = new Set(meaningKeys(a.uz));
  return meaningKeys(b.uz).some((key) => keys.has(key));
}

export function shuffle(list, rng = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Four answer options for `word` (the right one plus three others from `pool`).
 * Words that share a meaning are never offered together, so there is always
 * exactly one right answer.
 */
export function pickOptions(word, pool, rng = Math.random, count = 4) {
  const usable = pool.filter(
    (other) => other.id !== word.id && other.ru !== word.ru && !sharesMeaning(word, other),
  );
  const sameKind = usable.filter((other) => other.k === word.k);
  const ordered = [...shuffle(sameKind, rng), ...shuffle(usable.filter((o) => o.k !== word.k), rng)];
  const chosen = ordered.reduce((picked, candidate) => {
    if (picked.length >= count - 1) return picked;
    const clash = picked.some((p) => p.ru === candidate.ru || sharesMeaning(p, candidate));
    return clash ? picked : [...picked, candidate];
  }, []);
  return shuffle([word, ...chosen], rng);
}

function chunk(text) {
  const letters = [...text];
  if (letters.length <= SHORT_WORD_LETTERS) return letters;
  const parts = Math.ceil(letters.length / CHUNK_SIZE);
  const size = Math.ceil(letters.length / parts);
  return Array.from({ length: parts }, (_, i) => letters.slice(i * size, (i + 1) * size).join("")).filter(Boolean);
}

/** The pieces a Russian headword is built from: words of a phrase, or letters / syllable-sized chunks. */
export function splitTiles(ru) {
  const words = ru.split(" ").filter(Boolean);
  return words.length > 1 ? words : chunk(ru);
}

/** Tiles for the build-the-word step: the answer pieces plus a couple of decoys, shuffled. */
export function makeTiles(ru, others, rng = Math.random) {
  const answer = splitTiles(ru);
  const multiWord = ru.includes(" ");
  const decoyPool = shuffle(others, rng)
    .filter((other) => other.includes(" ") === multiWord)
    .flatMap((other) => splitTiles(other))
    .filter((tile) => !answer.includes(tile));
  const decoys = [...new Set(decoyPool)].slice(0, TILE_DISTRACTORS);
  return { answer, tiles: shuffle([...answer, ...decoys], rng) };
}

/** Typed-answer comparison: case, ё/е and extra spaces do not matter. */
export function normalizeRu(text) {
  return text.toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
}
