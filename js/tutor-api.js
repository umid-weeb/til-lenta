// Asking the AI teacher: one request per turn, answered as lines of JSON that
// arrive while the teacher is still thinking and speaking.

import { withToken } from "./account.js";
import { ApiError } from "./api.js";
import { BACKEND_KEY, BACKEND_URL } from "./config.js";

const PATH = "/functions/v1/ustoz";
/** The longest silence between two lines before the teacher is given up on: longer than the server's own patience. */
const QUIET_MS = 35_000;

/** The JSON lines of a response, as they arrive. */
export async function* readLines(body) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      rest += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = rest.split("\n");
      rest = done ? "" : lines.pop();
      for (const line of lines) if (line.trim() !== "") yield JSON.parse(line);
      if (done) return;
    }
  } finally {
    reader.cancel().catch(() => {}); // already over, or cut off with the network
  }
}

async function refusalOf(response) {
  try {
    const { error } = await response.json();
    return typeof error === "string" ? error : "unavailable";
  } catch {
    return "unavailable"; // the function is not there, or the host answered for it
  }
}

async function open(body, token, signal) {
  const response = await fetch(`${BACKEND_URL}${PATH}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(BACKEND_KEY ? { apikey: BACKEND_KEY, Authorization: `Bearer ${BACKEND_KEY}` } : {}) },
    body: JSON.stringify({ ...body, token }),
    cache: "no-store",
    signal,
  });
  if (!response.ok || !response.body) throw new ApiError(await refusalOf(response));
  return response;
}

const DESK_MS = 25_000;

/**
 * What the superadmin does with the keys the teacher works with; see backend/tutor/keydesk.js.
 * @param {{ do: string, id?: number, on?: boolean, label?: string, key?: string }} keys
 * @returns {Promise<object>} the keys as they stand
 * @throws {ApiError}
 */
export async function askAboutKeys(keys) {
  const quiet = new AbortController();
  const timer = setTimeout(() => quiet.abort(), DESK_MS);
  try {
    const response = await withToken((token) => open({ keys }, token, quiet.signal));
    const { data } = await response.json();
    return data;
  } catch (error) {
    throw error instanceof ApiError ? error : new ApiError("unavailable");
  } finally {
    clearTimeout(timer);
  }
}

/**
 * One turn of the talk.
 * @param {object} body            see backend/tutor/server.js, readRequest
 * @param {(event: object) => void} onEvent
 * @param {AbortSignal} signal     ends the turn when the learner leaves
 * @throws {ApiError}
 */
export async function askTutor(body, onEvent, signal) {
  if (signal.aborted) return;
  const quiet = new AbortController();
  const both = AbortSignal.any ? AbortSignal.any([signal, quiet.signal]) : quiet.signal;
  if (!AbortSignal.any) signal.addEventListener("abort", () => quiet.abort(), { once: true });
  let timer = 0;
  const wait = () => {
    clearTimeout(timer);
    timer = setTimeout(() => quiet.abort(), QUIET_MS);
  };
  wait();
  let isWhole = false;
  try {
    const response = await withToken((token) => open(body, token, both));
    for await (const event of readLines(response.body)) {
      wait();
      if (event.type === "error") throw new ApiError(event.code);
      isWhole ||= event.type === "end";
      onEvent(event);
    }
    if (!isWhole) throw new ApiError("unavailable"); // the network broke off in the middle
  } catch (error) {
    if (signal.aborted) return; // the learner has left; nobody is waiting for an answer
    if (error instanceof ApiError) throw error;
    throw new ApiError(quiet.signal.aborted ? "timeout" : "unavailable");
  } finally {
    clearTimeout(timer);
  }
}
