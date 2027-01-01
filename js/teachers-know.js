// What the server last said of this learner and the three teachers: what they
// remember, how long one may still talk at a sitting, the lines left today.
// The talk page and the settings both show parts of it.

import { api, refreshAccount, signedIn } from "./account.js";
import { courseById } from "./core/courses.js";
import { isUp, readTime, timeAt } from "./core/talktime.js";
import { followWallet, walletNow } from "./wallet.js";

/** Asked again after this long: the time for talking comes back by itself, or is made longer. */
const STALE_MS = 30_000;
/** A bare name in the list would look like a mistake; the other facts are sentences. */
const FACT_LABELS = Object.freeze({ name: "Isming: ", age: "Yoshing: ", gender: "Jinsing: " });

const listeners = new Set();

/** @param {() => void} listener  called when the teachers remember something else than before */
export function onTeachersKnow(listener) {
  listeners.add(listener);
}

function tellListeners() {
  for (const listener of listeners) listener();
}

/** Replaced by a new object on every change. */
const unknown = (accountId) => ({ facts: [], level: 0, time: null, turns: null, keepsVoice: null, askedAt: 0, accountId });
let card = unknown("");

const factsOf = (memory) => (Array.isArray(memory?.facts) ? memory.facts : [])
  .filter((fact) => typeof fact?.t === "string" && fact.t !== "")
  .map(({ k, t }) => `${FACT_LABELS[k] ?? ""}${t}`);

/** @returns {{ facts: string[], level: number, time: ReturnType<typeof readTime>, turns: number | null, keepsVoice: boolean | null }}  keepsVoice: a tester, whose voice is kept as well; null while the server has not said */
export function teachersKnow() {
  if (card.accountId !== signedIn().id) card = unknown(signedIn().id);
  card = { ...card, time: timeAt(card.time, Date.now()) };
  return card;
}

/** Why nobody can be talked with now; "" when they can. @returns {"spent" | "day" | "rest" | ""} */
export function closedBy() {
  const { time, turns } = teachersKnow();
  if (walletNow().seconds === 0) return "spent";
  if (turns === 0) return "day";
  return isUp(time) ? "rest" : "";
}

/** @param {object | null} time  what the last answer of a talk said of it, so that nothing older is shown until the server is asked */
export function followTime(time) {
  card = { ...card, time: time ?? card.time };
}

/** Ask the server, unless its last answer is still fresh. @returns {Promise<boolean>} whether there is something new */
export async function askWhatTheyKnow({ isForced = false } = {}) {
  if (!signedIn()) return false; // the talk ended because the session did
  const { askedAt: last } = teachersKnow();
  // Either way: a clock that was set back must not keep the answer for ever.
  if (!isForced && Math.abs(Date.now() - last) <= STALE_MS) return false;
  const accountId = signedIn().id;
  const askedAt = Date.now();
  card = { ...card, askedAt, accountId };
  try {
    const { memory, time, left, wallet, keeps_voice: keepsVoice, course } = await api("tutor_open");
    if (signedIn()?.id !== accountId) return false; // somebody else has signed in meanwhile
    card = { facts: factsOf(memory), level: memory?.level ?? 0, time: readTime(time, askedAt), turns: left ?? null, keepsVoice: keepsVoice === true, askedAt, accountId };
    followWallet(wallet);
    // Somebody was given another language while the app was open: the page follows once the account says so.
    if (courseById(course) !== courseById(signedIn().course)) await refreshAccount();
    tellListeners();
    return true;
  } catch {
    return false; // offline: the teachers can still be chosen, and the talk itself says what is wrong
  }
}

/** Have everything forgotten. @throws {Error} when the server was not reached */
export async function forgetEverything() {
  await api("tutor_forget");
  card = { ...card, facts: [], level: 0 };
  tellListeners();
}
