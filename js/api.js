// Calls to the accounts backend: one function behind one address.

import { BACKEND_KEY, BACKEND_URL } from "./config.js";

const PATH = "/rest/v1/rpc/til_lenta";
const TIMEOUT_MS = 15_000;
// The browser finishes a "keepalive" request even if the app is closed right
// after the last answer, but only accepts small ones.
const KEEPALIVE_MAX_CHARS = 20_000;
const SERVER_FAULT = 500;

/** A refusal from the backend, or no answer at all ("unavailable"). `code` says which. */
export class ApiError extends Error {
  constructor(code) {
    super(code);
    this.name = "ApiError";
    this.code = code;
  }
}

/** True when this build of the app has a backend to sign in to. */
export function hasBackend() {
  return BACKEND_URL !== "";
}

function headers() {
  const base = { "Content-Type": "application/json" };
  return BACKEND_KEY ? { ...base, apikey: BACKEND_KEY, Authorization: `Bearer ${BACKEND_KEY}` } : base;
}

async function post(body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${BACKEND_URL}${PATH}`, {
      method: "POST",
      headers: headers(),
      body,
      cache: "no-store",
      keepalive: body.length <= KEEPALIVE_MAX_CHARS,
      signal: controller.signal,
    });
    if (!response.ok) throw new ApiError(response.status >= SERVER_FAULT ? "unavailable" : "server_error");
    return await response.json();
  } catch (error) {
    // No network, a timeout or an answer that is not JSON: all mean "try again later".
    throw error instanceof ApiError ? error : new ApiError("unavailable");
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @param {string} action
 * @param {object} params
 * @param {string | null} token  the session token; null for the calls that need none
 * @returns {Promise<any>} the answer's data
 * @throws {ApiError}
 */
export async function callApi(action, params = {}, token = null) {
  const payload = token ? { ...params, action, token } : { ...params, action };
  const answer = await post(JSON.stringify({ payload }));
  if (answer?.ok !== true) throw new ApiError(typeof answer?.error === "string" ? answer.error : "server_error");
  return answer.data;
}
