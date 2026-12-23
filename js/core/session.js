// One study round as a queue of small steps. Pure functions: every call
// returns a new queue, nothing is mutated.
//
// A new word: intro (meet it) -> r (read Russian, pick the meaning)
//   -> p (see the meaning, pick the Russian) -> s (build it from its own letters).
// k = quick check for "I know it". Reviews: r, then t (build the word from
// letters among decoys), l (listen only), g (build its example sentence).

import { stepForStage } from "./srs.js";

const GAP_AFTER_INTRO = 2;
const GAP_AFTER_FIRST_CHECK = 3;
const GAP_AFTER_MISS = 2;
const GAP_AFTER_REVIEW_MISS = 3;
const SHORT_WORD_LETTERS = 8;
const CHUNK_SIZE = 3;
const TILE_DISTRACTORS = 2;
const SCRAMBLE_TRIES = 8;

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
  if (head.step === "p") {
    return outcome === "ok" ? again("s", GAP_AFTER_FIRST_CHECK) : again("p", GAP_AFTER_MISS);
  }
  return outcome === "ok" ? finish(RESULT.graduated) : again("s", GAP_AFTER_MISS);
}

/** The step actually shown: one that needs a voice or an example falls back to an easier relative. */
export function stepToShow(step, { voiceOff, hasSentence }) {
  if (step === "l" && voiceOff) return "r";
  if (step === "g" && (voiceOff || !hasSentence)) return "t";
  return step;
}

/** Steps still ahead, counting the follow-ups each new word will need. */
export function stepsLeft(queue) {
  const followUps = { intro: 3, r: 2, p: 1 };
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
 * A thorough shuffle for puzzle pieces: the best of a few shuffles, judged by
 * how few pieces stay where they belong, and never the solved order itself
 * (when another order exists).
 */
export function scramble(list, rng = Math.random) {
  const inPlace = (mixed) => mixed.filter((piece, at) => piece === list[at]).length;
  const best = Array.from({ length: SCRAMBLE_TRIES }, () => shuffle(list, rng)).reduce((kept, mixed) =>
    inPlace(mixed) < inPlace(kept) ? mixed : kept,
  );
  const solved = inPlace(best) === list.length && new Set(list).size > 1;
  return solved ? [...best.slice(1), best[0]] : best;
}

/** Mix `extra` into `list` at random places; the pieces of `list` keep their order. */
export function sprinkle(list, extra, rng = Math.random) {
  return extra.reduce((mixed, piece) => insertAt(mixed, Math.floor(rng() * (mixed.length + 1)), piece), list);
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

/**
 * Tiles for the build-the-word step: the answer pieces, out of order, with a
 * couple of decoys from `others` among them (none when `others` is empty).
 */
export function makeTiles(ru, others, rng = Math.random) {
  const answer = splitTiles(ru);
  const multiWord = ru.includes(" ");
  const decoyPool = shuffle(others, rng)
    .filter((other) => other.includes(" ") === multiWord)
    .flatMap((other) => splitTiles(other));
  // A decoy that is a real piece in another case, or bare punctuation, would be a trap and not a choice.
  const real = new Set(answer.map(pieceKey));
  const byKey = new Map(decoyPool.filter((tile) => pieceKey(tile) !== "" && !real.has(pieceKey(tile))).map((tile) => [pieceKey(tile), tile]));
  // A decoy of another size than the real pieces gives itself away, so those come last.
  const sameKind = (tile) => [...tile].length > 1 === [...answer[0]].length > 1;
  const pool = [...byKey.values()];
  const decoys = [...pool.filter(sameKind), ...pool.filter((tile) => !sameKind(tile))].slice(0, TILE_DISTRACTORS);
  return { answer, tiles: sprinkle(scramble(answer, rng), decoys, rng) };
}

/** Typed-answer comparison: case, ё/е and extra spaces do not matter. */
export function normalizeRu(text) {
  return text.toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
}

// Punctuation around a word, in any language: "«кровать" -> "кровать", "дела?" -> "дела".
const EDGE_MARKS = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;

/** A word without the punctuation around it; "по-русски" and "don't" stay whole. */
export function bare(text) {
  return text.replace(EDGE_MARKS, "");
}

/** How two pieces are compared: "Очень", "очень" and "очень!" are one piece. Bare punctuation has no key. */
export function pieceKey(text) {
  return normalizeRu(bare(text));
}
