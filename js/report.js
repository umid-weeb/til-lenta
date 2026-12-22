// Leaves the learner's short report for their teacher whenever their progress
// changed, and once more when the app is put away.

import { ROLE, api, signedIn } from "./account.js";
import { currentDeck, isReady } from "./app.js";
import { buildSummary } from "./core/summary.js";
import { getState, space, subscribe } from "./store.js";

const QUIET_MS = 4_000;
const SENT_KEY = "til-lenta:report:";

let timer = 0;
let isSending = false;

function lastSent(accountId) {
  try {
    return localStorage.getItem(SENT_KEY + accountId);
  } catch {
    return null; // not remembered: the report is simply sent again
  }
}

function remember(accountId, text) {
  try {
    localStorage.setItem(SENT_KEY + accountId, text);
  } catch {
    // See lastSent.
  }
}

async function send() {
  clearTimeout(timer);
  const account = signedIn();
  // Before the first answer from the server this device may be behind another one.
  if (!account || !isReady() || getState().status !== "synced" || isSending) return;
  const deck = currentDeck();
  const text = JSON.stringify(buildSummary(deck, space(deck.id)));
  if (text === lastSent(account.id)) return;
  isSending = true;
  try {
    await api("summary_put", { data: JSON.parse(text) });
    remember(account.id, text);
  } catch {
    // Offline or refused: the next change, or the next start, sends it.
  } finally {
    isSending = false;
  }
}

/** Only students report; nobody watches a teacher's own study. */
export function startReports() {
  if (signedIn()?.role !== ROLE.student) return;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(send, QUIET_MS);
  };
  subscribe(later);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") send();
  });
  later();
}
