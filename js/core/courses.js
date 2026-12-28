// The courses of the app, and what the screens call each: one language is
// learned at a time, and the account says which (backend: tl.accounts.course).
// Pure data; the lessons themselves are loaded by app.js.

/**
 * @typedef {object} Course
 * @property {string} id       also the id of its word list and the start of its progress documents
 * @property {string} name     "Rus tili"
 * @property {string} lang     for the voice and for lang="…"
 * @property {string} adverb   "ruscha": in that language
 * @property {string} natives  who speaks it
 * @property {string} hello    said to try the voice
 * @property {string} sorry    what an offended teacher wants to hear
 * @property {string} teacher  the full name of the AI teacher, as in backend/tutor/characters.js
 * @property {boolean} isMarked  written in the letters of Uzbek, so that its words are marked «so» in a line of Uzbek (views/parts.js, mixedText)
 * @property {{ title: string, detail: string, open: string }} forms  the drill of word forms
 */

/** @type {Readonly<Record<string, Course>>} */
export const COURSES = Object.freeze({
  ru: Object.freeze({
    id: "ru",
    name: "Rus tili",
    lang: "ru",
    adverb: "ruscha",
    natives: "ruslar",
    hello: "Привет! Как дела?",
    sorry: "Извини",
    teacher: "Ruskiy Puskiy",
    isMarked: false,
    forms: Object.freeze({ title: "Jins mashqi", detail: "он / она / оно, мой / моя / моё: 10 ta savol", open: "Jins mashqi: он / она, мой / моя" }),
  }),
  en: Object.freeze({
    id: "en",
    name: "Ingliz tili",
    lang: "en",
    adverb: "inglizcha",
    natives: "amerikaliklar",
    hello: "Hi! How are you?",
    sorry: "I'm sorry",
    teacher: "Inglish Pinglish",
    isMarked: true,
    forms: Object.freeze({ title: "Fe'l shakllari", detail: "go / went, buy / bought: 10 ta savol", open: "Fe'l shakllari: go / went, buy / bought" }),
  }),
});
export const DEFAULT_COURSE = COURSES.ru;

/** Whether an id names a course, not a word list of the learner's own. @param {unknown} id @returns {boolean} */
export const isCourseId = (id) => typeof id === "string" && Object.hasOwn(COURSES, id);

/** @param {unknown} id @returns {Course} the Russian one for whatever is not a course */
export const courseById = (id) => (isCourseId(id) ? COURSES[id] : DEFAULT_COURSE);

/** The other languages a list of the learner's own may be in (views/deckcard.js). */
const ADVERBS = Object.freeze({ tr: "turkcha", de: "nemischa", fr: "fransuzcha", es: "ispancha", ar: "arabcha", ko: "koreyscha", zh: "xitoycha" });

/** "ruscha", "turkcha": in the language of a word list. @param {string} lang @returns {string} */
export const adverbOf = (lang) => (isCourseId(lang) ? COURSES[lang].adverb : Object.hasOwn(ADVERBS, lang) ? ADVERBS[lang] : "asl");

/** "ruscha" at the beginning of a sentence. @param {string} text @returns {string} */
export const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
