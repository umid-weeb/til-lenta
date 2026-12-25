// The time for talking with a teacher: read from the server, counted down on
// the screen and put into words. The server alone decides when it is over.

/** After a pause as long as this the learner is taken to be away, and the clock waits (tl.talk_step in backend/schema.sql). */
const LONGEST_PAUSE = 60;
const MINUTES_IN_HOUR = 60;

/** Minutes the superadmin can choose from; the bounds are those of tl.talk_limit. */
export const TALK_CHOICES = Object.freeze([3, 5, 10, 15, 20, 30, 45, 60]);
export const REST_CHOICES = Object.freeze([5, 10, 15, 30, 60, 120, 180, 360, 720, 1440]);
export const DEFAULT_REST = 60;
/** The rule of whoever may talk for as long as the diamonds last. */
export const NO_LIMIT = Object.freeze({ talk: 0, rest: 0 });

/** The choices with the value that is set among them, even one set elsewhere. */
export const choicesWith = (choices, value) => (choices.includes(value) ? choices : [...choices, value].sort((a, b) => a - b));

const SECOND = 1000;
const isSeconds = (value) => Number.isFinite(value) && value >= 0;

/**
 * @param {number} at  when the server was asked, in milliseconds
 * @returns {{ limit: number, rest: number, left: number, opensIn: number, at: number } | null}  in seconds; null for no limit
 */
export function readTime(sent, at) {
  const { limit, rest, left, opens_in: opensIn } = sent ?? {};
  return [limit, rest, left, opensIn].every(isSeconds) ? { limit, rest, left, opensIn, at } : null;
}

export const isUp = (time) => time !== null && time.left === 0;

/**
 * What ends a talk first, the diamonds or the time of a sitting, as the clock counts it down.
 * @param {ReturnType<typeof readTime>} time
 * @param {{ seconds: number, at: number } | null} wallet
 * @returns {{ left: number, at: number } | null}  null when neither is known
 */
export function runningOut(time, wallet) {
  const sitting = time && { left: time.left, at: time.at };
  const diamonds = wallet && { left: wallet.seconds, at: wallet.at };
  if (!sitting || !diamonds) return sitting ?? diamonds;
  return diamonds.left <= sitting.left ? diamonds : sitting;
}

const passedSince = (at, now) => Math.max(0, now - at) / SECOND;
/** What is left while they talk. */
export const secondsLeft = ({ left, at }, now) => Math.max(0, Math.floor(left - Math.min(passedSince(at, now), LONGEST_PAUSE)));
/** How long until the talk opens again. */
export const secondsToWait = ({ opensIn, at }, now) => Math.max(0, Math.ceil(opensIn - passedSince(at, now)));
/** The same time later on: once the rest is over, all of it is there again. */
export const timeAt = (time, now) => (time !== null && isUp(time) && secondsToWait(time, now) === 0 ? { ...time, left: time.limit, opensIn: 0, at: now } : time);

/** "4:05" */
export const clockText = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** "45 daqiqa", "1 soat", "1 soat 30 daqiqa" */
export function minutesText(minutes) {
  const hours = Math.floor(minutes / MINUTES_IN_HOUR);
  const rest = minutes % MINUTES_IN_HOUR;
  return [hours > 0 ? `${hours} soat` : "", rest > 0 ? `${rest} daqiqa` : ""].filter(Boolean).join(" ");
}

export const waitText = (seconds) => minutesText(Math.max(1, Math.ceil(seconds / 60)));

/**
 * A rule as the lists carry it.
 * @param {{ talk_minutes: number | null, rest_minutes: number | null } | null | undefined} sent
 * @returns {{ talk: number, rest: number } | null}  in minutes; null for none
 */
export const readRule = (sent) => (sent?.talk_minutes > 0 && sent.rest_minutes > 0 ? { talk: sent.talk_minutes, rest: sent.rest_minutes } : null);

/** @param {{ talk: number, rest: number }} rule  in minutes */
export const ruleText = ({ talk, rest }) => (talk === 0 ? "cheklovsiz, olmosi yetguncha" : `${minutesText(talk)}, keyin ${minutesText(rest)} dam`);
