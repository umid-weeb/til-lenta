// Gender drills ("он / она / оно", "мой / моя / моё / мои" ...) generated from
// the nouns the learner already knows. Pure functions.

import { shuffle } from "./session.js";

const GENDERS = Object.freeze(["m", "f", "n", "pl"]);
const GENDER_NAMES = Object.freeze({ m: "erkak jinsi (он)", f: "ayol jinsi (она)", n: "o'rta jins (оно)", pl: "ko'plik (они)" });
const DEFAULT_COUNT = 10;

/** Each set unlocks after the grammar lesson that teaches it. */
export const FORM_SETS = Object.freeze([
  { lesson: 0, uz: "u", forms: { m: "Он", f: "Она", n: "Оно", pl: "Они" }, pronoun: true },
  { lesson: 3, uz: "mening", forms: { m: "мой", f: "моя", n: "моё", pl: "мои" } },
  { lesson: 4, uz: "sening", forms: { m: "твой", f: "твоя", n: "твоё", pl: "твои" } },
  { lesson: 4, uz: "bizning", forms: { m: "наш", f: "наша", n: "наше", pl: "наши" } },
  { lesson: 4, uz: "sizning", forms: { m: "ваш", f: "ваша", n: "ваше", pl: "ваши" } },
  { lesson: 6, uz: "bu", forms: { m: "этот", f: "эта", n: "это", pl: "эти" } },
  { lesson: 8, uz: "yangi", forms: { m: "новый", f: "новая", n: "новое", pl: "новые" } },
  { lesson: 8, uz: "yaxshi", forms: { m: "хороший", f: "хорошая", n: "хорошее", pl: "хорошие" } },
  { lesson: 8, uz: "katta", forms: { m: "большой", f: "большая", n: "большое", pl: "большие" } },
]);

/** Single-word nouns with a known gender: the only words a drill can be built from. */
export function drillNouns(words) {
  return words.filter((word) => GENDERS.includes(word.g) && !word.ru.includes(" ") && word.pos === "n");
}

export function setsForLesson(lessonsDone) {
  return FORM_SETS.filter((set) => set.lesson <= lessonsDone);
}

/** Why the noun has this gender, as far as its ending tells. */
export function genderHint(noun) {
  const last = noun.ru.slice(-1).toLowerCase();
  if (noun.g === "pl") return "ko'plikdagi so'z";
  if (last === "ь") return "-ь bilan tugaydi: bunday so'zning jinsi yodlab olinadi";
  if (noun.g === "f" && "ая".includes(last)) return "-а / -я bilan tugaydi";
  if (noun.g === "n" && noun.ru.toLowerCase().endsWith("мя")) return "-мя bilan tugaydi";
  if (noun.g === "n" && "оеё".includes(last)) return "-о / -е bilan tugaydi";
  if (noun.g === "m" && "ая".includes(last)) return "erkak kishini bildiradi";
  if (noun.g === "m" && !"аяоеёиыую".includes(last)) return "undosh bilan tugaydi";
  return "istisno: yodlab olinadi";
}

/** Nouns in an order that brings every gender up early: m, f, n, pl, m, f ... */
function balanced(nouns, rng) {
  const groups = GENDERS.map((gender) => shuffle(nouns.filter((noun) => noun.g === gender), rng)).filter((group) => group.length > 0);
  const longest = Math.max(0, ...groups.map((group) => group.length));
  return Array.from({ length: longest }).flatMap((_, row) => groups.map((group) => group[row]).filter(Boolean));
}

function question(noun, set, rng) {
  const options = shuffle(GENDERS.map((gender) => set.forms[gender]), rng);
  const right = set.forms[noun.g];
  const text = set.pronoun ? `Где ${noun.ru}? — ___ здесь.` : `___ ${noun.ru}`;
  return {
    q: `${text}  (${set.pronoun ? noun.uz : `${set.uz} ${noun.uz}`})`,
    opts: options,
    a: options.indexOf(right),
    why: `«${noun.ru}» — ${GENDER_NAMES[noun.g]}; ${genderHint(noun)}. Shuning uchun: ${right}.`,
    say: set.pronoun ? `Где ${noun.ru}? ${right} здесь.` : `${right} ${noun.ru}`,
  };
}

/**
 * `count` questions over the learner's nouns, cycling through the unlocked
 * form sets so every set and every gender keeps coming back.
 */
export function genderQuestions(words, lessonsDone, rng = Math.random, count = DEFAULT_COUNT) {
  const pool = balanced(drillNouns(words), rng);
  const sets = setsForLesson(lessonsDone);
  if (pool.length === 0 || sets.length === 0) return [];
  const nouns = shuffle(pool.slice(0, count), rng);
  const newestFirst = [...sets].reverse();
  return Array.from({ length: count }, (_, i) => question(nouns[i % nouns.length], newestFirst[i % newestFirst.length], rng));
}
