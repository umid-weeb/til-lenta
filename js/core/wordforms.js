// The drill of irregular English forms ("go / went", "child / children"),
// made from the forms in the word list. Pure functions; its Russian
// counterpart, about gender, is gender.js.

import { shuffle } from "./session.js";

const DEFAULT_COUNT = 10;
const OPTIONS = 4;
/** "I was" but "you were": its past is a lesson of its own, also in "be back". */
const startsWithBe = ({ ru }) => ru.split(" ")[0] === "be";
const ES_ENDING = /(?:s|x|z|ch|sh)$/;

/** @returns {string[]} "went, gone" as two forms; none for a regular word */
const formsOf = (word) => (word.f ?? "").split(",").map((form) => form.trim()).filter(Boolean);

/** @param {object[]} words @returns {object[]} those with a form that has to be learned by heart */
export const drillWords = (words) => words.filter((word) => ["v", "n"].includes(word.pos) && formsOf(word).length > 0 && !startsWithBe(word));

/** The form a learner makes up by the rule: "goed", "getted up". */
function regularPast(verb) {
  const [first, ...rest] = verb.split(" ");
  const doubled = /^[^aeiou]*[aeiou][^aeiouwxy]$/.test(first) ? first + first.at(-1) : first;
  return [first.endsWith("e") ? `${first}d` : `${doubled}ed`, ...rest].join(" ");
}

const regularPlural = (noun) => (ES_ENDING.test(noun) ? `${noun}es` : `${noun}s`);

/** Wrong answers: the likely mistakes first, then the same forms of other words. */
function optionsFor(right, mistakes, others, rng) {
  const wrong = [...new Set([...mistakes, ...shuffle(others, rng)])].filter((form) => form !== right);
  return wrong.length < OPTIONS - 1 ? null : shuffle([right, ...wrong.slice(0, OPTIONS - 1)], rng);
}

function askPast(verb, words, rng) {
  const [past, participle = ""] = formsOf(verb);
  const others = words.filter(({ pos, id }) => pos === "v" && id !== verb.id).map((other) => formsOf(other)[0]);
  const opts = optionsFor(past, [regularPast(verb.ru), participle, verb.ru].filter(Boolean), others, rng);
  return opts && {
    q: `Every day I ${verb.ru}. Yesterday I ___.  (${verb.uz})`,
    opts,
    a: opts.indexOf(past),
    why: `«${[verb.ru, past, participle].filter(Boolean).join(" · ")}»: qoidaga bo'ysunmaydi, yodlab olinadi.`,
    say: `Yesterday I ${past}.`,
  };
}

function askPlural(noun, words, rng) {
  const [plural] = formsOf(noun);
  const regular = regularPlural(noun.ru);
  const opts = optionsFor(plural, [regular, `${plural}s`, noun.ru], [`${noun.ru}en`, `${noun.ru}'s`], rng);
  return opts && {
    q: `One ${noun.ru}, two ___.  (${noun.uz})`,
    opts,
    a: opts.indexOf(plural),
    why: `Bitta «${noun.ru}», ikkita «${plural}»: «${regular}» deyilmaydi.`,
    say: `One ${noun.ru}, two ${plural}.`,
  };
}

/**
 * `count` questions over the irregular words, each coming back only after all the others.
 * @param {object[]} words
 * @returns {{ q: string, opts: string[], a: number, why: string, say: string }[]}
 */
export function formQuestions(words, rng = Math.random, count = DEFAULT_COUNT) {
  const pool = drillWords(words);
  const asked = shuffle(pool, rng).map((word) => (word.pos === "v" ? askPast : askPlural)(word, pool, rng)).filter(Boolean);
  return asked.length === 0 ? [] : Array.from({ length: count }, (_, at) => asked[at % asked.length]);
}
