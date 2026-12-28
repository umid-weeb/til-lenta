// The build exercises: a word from its letters, a sentence from its words.
// Pure functions; the screens are in views/build.js.

import { bare, normalizeRu, pieceKey, scramble, shuffle, sprinkle } from "./session.js";

/** A shorter example is no puzzle; its word is built from letters instead. */
export const MIN_SENTENCE_WORDS = 3;
/** Checks the learner gets before a sentence counts as missed. */
export const SENTENCE_TRIES = 2;
/** From this many pieces on, one slip while building a word is forgiven. */
const LONG_BUILD_PIECES = 5;
const FIRST_SENTENCE_STAGE = 4;
const MAX_SENTENCE_DECOYS = 3;
const DEFAULT_DECOYS = 2;
const DRILL_SIZE = 6;
const ACCENT = "\u0301";
// A letter with the stress mark that may follow it.
const LETTER_UNIT = /.\u0301?/gu;

/** The words of a sentence without punctuation; "по-русски" and "don't" stay whole. */
export function sentenceWords(text) {
  return text
    .split(/\s+/)
    .map(bare)
    .filter(Boolean);
}

/** "I", "I'm", "I'll": written with a capital wherever they stand. */
const ALWAYS_CAPITAL = /^I(?:'|$)/;

function lowerFirst(word) {
  if (ALWAYS_CAPITAL.test(word)) return word;
  const [first, ...rest] = [...word];
  return first.toLowerCase() + rest.join("");
}

/**
 * The pieces an item's example is built from. The first word loses its capital,
 * which would give its place away, unless the example starts with a name (`cap`).
 */
export function sentencePieces(item) {
  const words = sentenceWords(item.ex ?? "");
  if (words.length === 0 || item.cap) return words;
  return [lowerFirst(words[0]), ...words.slice(1)];
}

export function canBuildSentence(item) {
  return sentencePieces(item).length >= MIN_SENTENCE_WORDS;
}

/** The stronger the word, the more foreign words sit among the tiles. */
export function decoysForStage(stage) {
  return Math.min(MAX_SENTENCE_DECOYS, Math.max(1, stage - FIRST_SENTENCE_STAGE + 1));
}

/**
 * Tiles for the build-the-sentence step: the words of the example, out of
 * order, with up to `decoyCount` words from the examples of `others` among them.
 * @returns {{ answer: string[], tiles: { id: number, text: string }[] }}
 */
export function sentenceTiles(item, others, rng = Math.random, decoyCount = DEFAULT_DECOYS) {
  const answer = sentencePieces(item);
  const taken = new Set(answer.map(normalizeRu));
  const decoys = shuffle(others, rng)
    .flatMap(sentencePieces)
    .reduce((picked, word) => {
      const key = normalizeRu(word);
      const clash = taken.has(key) || picked.some((other) => normalizeRu(other) === key);
      return clash || picked.length >= decoyCount ? picked : [...picked, word];
    }, []);
  const tiles = sprinkle(scramble(answer, rng), decoys, rng).map((text, id) => ({ id, text }));
  return { answer, tiles };
}

/** How a piece is spelled, apart from case and the punctuation around it. Here ё and е stay two letters. */
function spelling(text) {
  return bare(text).toLowerCase();
}

/** Whether `text` can stand where `piece` belongs: the same text, or one that differs only by case or punctuation. */
function fits(text, piece) {
  return text === piece || (spelling(text) !== "" && spelling(text) === spelling(piece));
}

/** The free tile that stands for `piece`: the very same text if there is one, else its look-alike. */
export function tileFor(freeTexts, piece) {
  if (freeTexts.includes(piece)) return piece;
  return freeTexts.find((text) => fits(text, piece)) ?? null;
}

/**
 * Which free tile a pressed key means. Only a single character counts ("Tab"
 * is not a tile), and the next right piece wins over a look-alike.
 */
export function tileForKey(freeTexts, nextPiece, key) {
  if ([...key].length !== 1) return null;
  if (nextPiece !== undefined && fits(key, nextPiece)) return tileFor(freeTexts, nextPiece);
  return freeTexts.find((text) => fits(key, text)) ?? null;
}

/**
 * One tap while a word is built piece by piece: only the next right piece
 * goes in, anything else is a slip.
 * @param {{ answer: string[], placed: number, slips: number }} state
 */
export function tapPiece(state, text) {
  if (state.placed >= state.answer.length) return state;
  if (fits(text, state.answer[state.placed])) return { ...state, placed: state.placed + 1 };
  return { ...state, slips: state.slips + 1 };
}

/**
 * The pieces of a word with its stress marks put back, taken from the stressed
 * spelling `st` ("хоте́ть"). A spelling that does not match leaves them as they are.
 */
export function stressedPieces(pieces, st = "") {
  const units = st.replaceAll(" ", "").match(LETTER_UNIT) ?? [];
  const plain = units.map((unit) => unit.replace(ACCENT, "")).join("");
  if (plain !== pieces.join("")) return pieces;
  return pieces.reduce(
    ({ marked, at }, piece) => {
      const size = [...piece].length;
      return { marked: [...marked, units.slice(at, at + size).join("")], at: at + size };
    },
    { marked: [], at: 0 },
  ).marked;
}

/** Whether the word build in `state` counts as known. */
export function buildPasses(state, gaveUp = false) {
  return spellPasses({ slips: state.slips, pieces: state.answer.length, gaveUp });
}

/** Whether a finished word build counts as known. */
export function spellPasses({ slips, pieces, gaveUp }) {
  if (gaveUp) return false;
  return slips <= (pieces >= LONG_BUILD_PIECES ? 1 : 0);
}

/**
 * Compare the learner's line with the answer, place by place. Case and ё/е
 * do not matter, so either copy of a repeated word fits either of its places.
 * @returns {{ right: boolean, marks: boolean[] }}
 */
export function checkLine(answer, line) {
  const marks = line.map((text, at) => at < answer.length && normalizeRu(text) === normalizeRu(answer[at]));
  return { right: line.length === answer.length && marks.every(Boolean), marks };
}

/** How many words from the start of the line are already in their place. */
export function lockedPrefix(answer, line) {
  const firstWrong = checkLine(answer, line).marks.indexOf(false);
  return firstWrong === -1 ? line.length : firstWrong;
}

/**
 * A sentence being laid. `line` holds tile ids in order, `locked` how many of
 * them a check has confirmed from the start, `phase` is "open", "busy" (a
 * wrong check is being shown) or "over".
 */
export function newLine() {
  return { line: [], locked: 0, checks: 0, phase: "open" };
}

/** Lay a tile at the end of the line. The same state comes back when the move is not allowed. */
export function layTile(state, id, size) {
  if (state.phase !== "open" || state.line.includes(id) || state.line.length >= size) return state;
  return { ...state, line: [...state.line, id] };
}

/** Take a tile off the line, unless it is locked. The same state comes back when the move is not allowed. */
export function liftTile(state, id) {
  if (state.phase !== "open" || state.line.indexOf(id) < state.locked) return state;
  return { ...state, line: state.line.filter((other) => other !== id) };
}

export function canCheck(state, size) {
  return state.phase === "open" && state.line.length === size;
}

/**
 * Check the line; `texts` are the words on it. The step is over when the line
 * is right or the checks are used up; otherwise it pauses to show the miss.
 * @returns {{ state: object, right: boolean, marks: boolean[] }}
 */
export function judgeLine(state, answer, texts) {
  const { right, marks } = checkLine(answer, texts);
  const checks = state.checks + 1;
  const phase = right || checks >= SENTENCE_TRIES ? "over" : "busy";
  return { state: { ...state, checks, phase }, right, marks };
}

/** After a wrong check was shown: lock what stands right from the start, open the rest again. */
export function reopenLine(state, answer, texts) {
  if (state.phase !== "busy") return state;
  return { ...state, locked: lockedPrefix(answer, texts), phase: "open" };
}

/** Whether a sentence build counts as known: solved, within the allowed checks, not given up. */
export function sentencePasses({ checks, solved, gaveUp }) {
  return solved && !gaveUp && checks <= SENTENCE_TRIES;
}

/**
 * Words for the sentence drill: learned ones first, in random order; a
 * beginner's drill is filled from the start of the list.
 */
export function pickBuildItems(words, cards, rng = Math.random, count = DRILL_SIZE) {
  const usable = words.filter(canBuildSentence);
  const learned = shuffle(usable.filter((word) => cards[word.id]), rng).slice(0, count);
  const starters = usable.filter((word) => !cards[word.id]).slice(0, count - learned.length);
  return [...learned, ...starters];
}

/** The sentence drill at its start: every item waits, nothing answered yet. */
export function newDrill(items) {
  return { queue: items, missed: [], firstTry: 0, combo: 0 };
}

/**
 * The drill after its first sentence was answered: a built one leaves, a
 * missed one goes to the end and no longer counts as built at the first try.
 */
export function drillStep(run, passed) {
  const [item, ...rest] = run.queue;
  if (!item) return run;
  const wasMissed = run.missed.includes(item.id);
  return {
    queue: passed ? rest : [...rest, item],
    missed: passed || wasMissed ? run.missed : [...run.missed, item.id],
    firstTry: run.firstTry + (passed && !wasMissed ? 1 : 0),
    combo: passed ? run.combo + 1 : 0,
  };
}
