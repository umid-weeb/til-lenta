// Two versions of a sentence, word by word: which words of the first were
// wrong, and which of the second stand in their place.

/** Of a longer sentence only the wrong part is put right (EXAM in backend/tutor/correct.js). */
const WHOLE_UP_TO = 8;
/** How many more words than its correction the wrong part may have. */
const EXTRA_WORDS = 2;
const CYRILLIC = /\p{Script=Cyrillic}/u;
/** A hyphen is written, not heard: both sides of it are words of their own. */
const PIECES = /[^-–—]+[-–—]?|[-–—]/g;

const bare = (word) => word.toLowerCase().replaceAll("ё", "е").replace(/[^\p{L}\p{N}]/gu, "");
const wordsOf = (sentence) => sentence.split(/\s+/).flatMap((word) => word.match(PIECES) ?? []).filter((word) => bare(word) !== "");
const unmarked = (words) => words.map((text) => ({ text, isOff: false }));

/** lengths[a][b]: how many words the rests of both, from a and from b on, have in common and in order. */
function commonLengths(first, second) {
  return first.reduceRight((rows, word) => {
    const below = rows[0];
    const row = second.reduceRight((line, other, at) => [bare(word) === bare(other) ? 1 + below[at + 1] : Math.max(below[at], line[0]), ...line], [0]);
    return [row, ...rows];
  }, [new Array(second.length + 1).fill(0)]);
}

/** How many letters have to change to make one text of the other. */
function lettersApart(first, second) {
  return [...first].reduce((above, letter, at) => [...second].reduce((row, other, to) => [...row, Math.min(row[to] + 1, above[to + 1] + 1, above[to] + (letter === other ? 0 : 1))], [at + 1]), Array.from({ length: second.length + 1 }, (_, at) => at)).at(-1);
}

/** Where in a long sentence the part stands that `right` corrects. @returns {[number, number]}  from, to */
function partOf(said, right) {
  if (said.length <= WHOLE_UP_TO || right.length >= said.length) return [0, said.length];
  const target = right.map(bare).join(" ");
  let best = { apart: Infinity, from: 0, to: said.length };
  for (let from = 0; from < said.length; from += 1) {
    for (let to = from + 1; to <= Math.min(said.length, from + right.length + EXTRA_WORDS); to += 1) {
      const apart = lettersApart(said.slice(from, to).map(bare).join(" "), target);
      if (apart < best.apart) best = { apart, from, to };
    }
  }
  return [best.from, best.to];
}

function compareAll(first, second) {
  const lengths = commonLengths(first, second);
  const kept = { first: new Set(), second: new Set() };
  for (let a = 0, b = 0; a < first.length && b < second.length;) {
    if (bare(first[a]) === bare(second[b])) {
      kept.first.add(a);
      kept.second.add(b);
      a += 1;
      b += 1;
    } else if (lengths[a + 1][b] >= lengths[a][b + 1]) a += 1;
    else b += 1;
  }
  const marked = (words, same) => words.map((text, at) => ({ text, isOff: !same.has(at) }));
  return { said: marked(first, kept.first), right: marked(second, kept.second) };
}

/**
 * @param {string} said
 * @param {string} right
 * @returns {{ said: { text: string, isOff: boolean }[], right: { text: string, isOff: boolean }[] }}
 */
export function compareWords(said, right) {
  const first = wordsOf(said);
  const second = wordsOf(right);
  // Russian written down in Latin letters: letter by letter all of it would be wrong.
  if (!CYRILLIC.test(said) && CYRILLIC.test(right)) return { said: unmarked(first), right: unmarked(second) };
  const [from, to] = partOf(first, second);
  const part = compareAll(first.slice(from, to), second);
  return { said: [...unmarked(first.slice(0, from)), ...part.said, ...unmarked(first.slice(to))], right: part.right };
}

/** The words with the spaces that belong between them: none after a hyphen. */
export function inOneLine(words) {
  return words.flatMap((word, at) => (at === 0 || /[-–—]$/.test(words[at - 1].text) ? [word] : [{ text: " ", isOff: false }, word]));
}
