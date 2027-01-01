// "1 daqiqa gapir": one topic told three times, a minute each time, with less
// to hold on to every time. The time stays the same: whoever is hurried on
// speaks faster, but no more rightly. Between the rounds the learner puts their
// own mistakes right. Pure functions; the topics are in data/en/minute.js.

export const ROUNDS = 3;
export const ROUND_SECONDS = 60;
/** On these days since the first one the first topic comes back, to be compared with itself. */
const MEASURING_DAYS = Object.freeze([10, 20, 30]);

/**
 * @typedef {{ id: string, title: string, after: number, cues: string[], words: { en: string, uz: string }[] }} Topic  after: the lesson it needs
 * @typedef {{ topics: Topic[], finished?: Record<string, number>, done?: Record<string, number>, days: Record<string, object>, today: number }} MinuteState
 *   finished: the days lessons were finished on (tracks.g); done: the days topics were first told on (tracks.mg);
 *   days: the day entries; there `mg` is a day on which a topic was told to the end, `mm` the words of the first round about the first topic
 */

/** The topics whose lesson has been learned. @param {MinuteState} state @returns {Topic[]} */
export const openTopics = ({ topics, finished = {} }) => topics.filter(({ after }) => finished[after] !== undefined);

/** Is it the topic by which growth is told? */
export const isMeasuring = (topics, id) => topics[0]?.id === id;

const measuredOn = (days) => Object.keys(days).map(Number).filter((day) => days[day]?.mm > 0).sort((a, b) => a - b);

/** Has one of the days come on which the first topic is told once more? */
function isDueAgain({ days, today }) {
  const measured = measuredOn(days);
  if (measured.length === 0) return false;
  const [first] = measured;
  const reached = MEASURING_DAYS.filter((day) => today >= first + day - 1);
  return reached.length > 0 && measured.at(-1) < first + reached.at(-1) - 1;
}

/**
 * The topic to tell now.
 * @param {MinuteState} state
 * @param {string} [beside]  the learner wants another one than this
 * @returns {Topic | null}  null while no lesson has opened one
 */
export function nextTopic(state, beside = "") {
  const open = openTopics(state);
  if (open.length === 0) return null;
  if (beside !== "") return open[(open.findIndex(({ id }) => id === beside) + 1) % open.length];
  if (isDueAgain(state) && isMeasuring(state.topics, open[0].id)) return open[0];
  const { done = {}, days } = state;
  const told = Object.values(days).filter((entry) => entry?.mg).length;
  return open.find(({ id }) => done[id] === undefined) ?? open[told % open.length];
}

/** What stands before the learner's eyes in a round: all, then the questions alone, then nothing. @param {Topic} topic @param {number} round  from 1 */
export const cuesFor = ({ cues, words }, round) => ({ cues: round < ROUNDS ? cues : [], words: round === 1 ? words : [] });

/** The first minute about the first topic, and the latest one. @returns {{ day: number, words: number }[]}  day: counted from the first, which is 1 */
export function growthOf(days) {
  const measured = measuredOn(days);
  const [first] = measured;
  const ends = measured.length > 1 ? [first, measured.at(-1)] : measured;
  return ends.map((day) => ({ day: day - first + 1, words: days[day].mm }));
}
