// Who is signed in on this device, when the app runs on its own address with
// the accounts backend. The session is kept in localStorage, so the app still
// opens with no network.

import { ApiError, callApi, hasBackend } from "./api.js";
import { isStandalone } from "./host.js";
import { DEVICE_KEY } from "./store.js";

const SESSION_KEY = "til-lenta:session";
const TOKEN_PATTERN = /^[0-9a-f]{64}$/;

export const ROLE = Object.freeze({ superadmin: "superadmin", teacher: "teacher", student: "student" });
/** What a teacher or the superadmin is using the app as right now. */
export const MODE = Object.freeze({ staff: "staff", learner: "learner" });
const STAFF_ROLES = Object.freeze([ROLE.superadmin, ROLE.teacher]);

function isSession(value) {
  const account = value?.account;
  return (
    typeof value?.token === "string" && TOKEN_PATTERN.test(value.token) &&
    typeof account?.id === "string" && typeof account.username === "string" && Object.values(ROLE).includes(account.role)
  );
}

function readSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null");
    return isSession(saved) ? saved : null;
  } catch {
    return null; // storage closed to the page or not JSON: nobody is signed in
  }
}

// A build without accounts may follow one with them on the same address: the
// session it left behind means nothing here.
let current = usesAccounts() ? readSession() : null;

function keep(next) {
  current = next;
  try {
    if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // Not remembered: the session lasts until the page is closed.
  }
}

/** True when this app signs people in: on its own address, built with a backend. */
export function usesAccounts() {
  return isStandalone() && hasBackend();
}

/** The signed-in account ({id, username, name, role, groupId, course}), or null. */
export function signedIn() {
  return current?.account ?? null;
}

/** The name of the signed-in student's group, if they are in one. */
export function groupName() {
  return current?.group ?? "";
}

export function isStaff() {
  return STAFF_ROLES.includes(current?.account.role);
}

/** MODE.staff or MODE.learner; null while a teacher or the superadmin has not chosen yet. */
export function currentMode() {
  if (!current) return null;
  return isStaff() ? current.mode ?? null : MODE.learner;
}

export function chooseMode(mode) {
  if (current && isStaff()) keep({ ...current, mode });
}

/** Where the signed-in account's progress is kept on this device. */
export function localKey() {
  return `${DEVICE_KEY}:${current.account.id}`;
}

/** The session is over (signed out elsewhere, blocked, password changed): back to the sign-in screen. */
function endSession() {
  keep(null);
  globalThis.location?.reload();
}

/**
 * Make a call that needs the session token; a refused token ends the session.
 * @template T
 * @param {(token: string) => Promise<T>} call
 * @returns {Promise<T>}
 * @throws {ApiError}
 */
export async function withToken(call) {
  if (!current) throw new ApiError("unauthorized");
  try {
    return await call(current.token);
  } catch (error) {
    if (error instanceof ApiError && error.code === "unauthorized") endSession();
    throw error;
  }
}

/**
 * A backend call as the signed-in account.
 * @throws {ApiError}
 */
export async function api(action, params = {}) {
  return withToken((token) => callApi(action, params, token));
}

/**
 * @param {string | null} code  the one-time setup code of an account that has
 *   no password yet; with it, `password` becomes the account's password
 * @throws {ApiError}
 */
export async function signIn(username, password, code = null) {
  const { token, account } = code === null
    ? await callApi("login", { username, password })
    : await callApi("claim", { username, password, code });
  keep({ token, account });
}

/**
 * Forget the session here at once: on a shared phone the next person must
 * never find it, however slow the network is. The backend is told in the
 * background (the request outlives the page) when it can be reached.
 */
export function signOut() {
  if (!current) return;
  const { token } = current;
  keep(null);
  callApi("logout", {}, token).catch(() => {
    // Offline: the token is gone from this device anyway.
  });
}

/** Pick up changes made by a teacher: a new name, another group. */
export async function refreshAccount() {
  const { account, group } = await api("me");
  if (current) keep({ ...current, account, group: group ?? "" });
}

/** Learn another language: teachers and the superadmin choose their own. @param {string} course @throws {ApiError} */
export async function chooseCourse(course) {
  await api("course_own", { course });
  if (current) keep({ ...current, account: { ...current.account, course } });
}

/** @throws {ApiError} */
export function changePassword(oldPassword, newPassword) {
  return api("password_change", { old: oldPassword, new: newPassword });
}
