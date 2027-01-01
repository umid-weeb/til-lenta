// The running app: loaded course content plus the helpers every screen uses
// to read "which deck, which day".

import { signedIn } from "./account.js";
import { courseById, isCourseId } from "./core/courses.js";
import { builtinDeck, customDeck } from "./core/decks.js";
import { buildDay } from "./core/day.js";
import { dayTasks } from "./core/dayplan.js";
import { getState, space } from "./store.js";

/** The files of each course; those of the other one are not fetched. The addresses are written out whole, as whatever packs the page has to find them. */
const FILES = Object.freeze({
  ru: Object.freeze({
    lessons: () => Promise.all([import("../data/words.js"), import("../data/grammar.js"), import("../data/dialogs.js"), import("../data/media.js")]),
    living: () => import("../data/live.js"),
  }),
  en: Object.freeze({
    lessons: () => Promise.all([import("../data/en/words.js"), import("../data/en/grammar.js"), import("../data/en/dialogs.js"), import("../data/en/media.js"), import("../data/en/say.js"), import("../data/en/minute.js")]),
    living: () => import("../data/en/live.js"),
  }),
});

/** What has been read, by course: { content, deck }. A teacher's panel may need both. */
const loaded = new Map();
const customCache = new Map();
/** The course on the screens. It changes only between two activities (js/main.js), whatever the account says meanwhile. */
let inUse = null;

/** The course the signed-in account learns; Russian where nobody signs in. */
export const wantedCourse = () => courseById(signedIn()?.course);

/** The course on the screens now. @returns {import("./core/courses.js").Course} */
export const courseNow = () => inUse ?? wantedCourse();

/** Read a course without putting it on the screens. @param {string} courseId */
export async function readCourse(courseId) {
  const course = courseById(courseId);
  if (loaded.has(course.id)) return;
  // The Russian course has no sentences to say yet, and no topics for a minute.
  const [words, grammar, dialogs, media, say = [], minute = []] = (await FILES[course.id].lessons()).map((file) => file.default);
  loaded.set(course.id, { content: { grammar, dialogs, media, say, minute }, deck: builtinDeck(words, dialogs, course) });
}

/** Put the account's course on the screens. */
export async function loadContent() {
  inUse = wantedCourse();
  await readCourse(inUse.id);
}

/** The living phrases of the talks, read only when somebody is about to talk. */
export const livingPhrases = async () => (await FILES[courseNow().id].living()).default;

const current = () => loaded.get(courseNow().id) ?? null;

export function isReady() {
  return current() !== null;
}

export function course() {
  return current()?.content ?? null;
}

/** The word list of the course on the screens, whatever list is being studied. */
export const courseDeck = () => current()?.deck ?? null;

function custom(deckId) {
  const { decks, deckItems } = getState();
  const meta = decks[deckId];
  const items = deckItems[deckId];
  if (!meta || !items) return null;
  const cached = customCache.get(deckId);
  if (cached?.items === items) return cached.deck;
  const deck = customDeck(deckId, meta, items);
  customCache.set(deckId, { items, deck });
  return deck;
}

/** Any deck by its id; null while its words are not loaded. */
export function deckById(deckId) {
  return isCourseId(deckId) ? loaded.get(deckId)?.deck ?? null : custom(deckId);
}

/** The deck being studied. The id of either course means "the course": a list of the learner's own that is not loaded yet falls back to it too. */
export function currentDeck() {
  const wanted = getState().prefs.deck;
  return (!isCourseId(wanted) && custom(wanted)) || courseDeck();
}

export function deckChoices() {
  const { decks } = getState();
  const { id: courseId, name: courseName, words } = courseDeck();
  return [
    { id: courseId, name: courseName, count: words.length },
    ...Object.entries(decks).map(([id, meta]) => ({ id, name: meta.name, count: meta.count ?? 0 })),
  ];
}

export function currentDay(now = new Date(), deck = currentDeck()) {
  return buildDay(deck, space(deck.id), getState().prefs.pace, now);
}

/** What was done on each day in the word list being studied. */
export const currentDays = () => space(currentDeck().id).days;

/** Lessons, dialogues and media belong to a course, not to a list of the learner's own. */
export function hasCourse() {
  return currentDeck().builtin;
}

/** The lessons to be said aloud, and what is known of them. @param day  result of currentDay @returns {import("./core/say.js").SayState} */
export const sayState = (day = currentDay()) => ({ say: hasCourse() ? course().say : [], finished: day.tracks.g, cards: day.cards, today: day.today });

/** The topics of "1 daqiqa gapir", and which have been told. @param day  result of currentDay @returns {import("./core/minute.js").MinuteState} */
export const minuteState = (day = currentDay()) => ({ topics: hasCourse() ? course().minute : [], finished: day.tracks.g, done: day.tracks.mg, days: space(currentDeck().id).days, today: day.today });

/** What has to be done today for the white diamond. @param day  result of currentDay */
export const todayTasks = (day = currentDay()) => dayTasks(day, hasCourse() ? course() : null);
