// What a teacher or the superadmin works with: groups, students and their
// reports. Held in memory and fetched again after every change.

import { api } from "./account.js";
import { rerunnable } from "./lib/rerun.js";

const STALE_MS = 60_000;

let state = Object.freeze({ overview: null, error: "", isLoading: false, loadedAt: 0, detail: null });
const listeners = new Set();

function set(next) {
  state = Object.freeze(next);
  for (const listener of listeners) listener(state);
}

/**
 * @returns {{
 *   overview: {groups: object[], loose: object[], teachers: object[]} | null,
 *   error: string, isLoading: boolean, loadedAt: number,
 *   detail: {id: string, docs: object[] | null, error: string} | null,
 * }}  `detail` is the student being looked at; its `docs` are null while they load
 */
export function staffState() {
  return state;
}

export function onStaffChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function fetchOverview() {
  set({ ...state, isLoading: true });
  try {
    const overview = await api("overview");
    set({ ...state, overview, error: "", isLoading: false, loadedAt: Date.now() });
  } catch (error) {
    set({ ...state, error: error?.code ?? "unavailable", isLoading: false });
  }
}

/**
 * Fetch the lists. Asked for while a fetch is under way, it fetches once more
 * after that one: the lists already on their way may be from before a change.
 */
export const loadOverview = rerunnable(fetchOverview);

/** Fetch again when what is shown is older than a minute: reports change while students study. */
export function refreshIfStale(now = Date.now()) {
  if (now - state.loadedAt > STALE_MS) loadOverview();
}

/**
 * Change something on the backend, then fetch the lists again.
 * @throws {import("./api.js").ApiError}
 */
export async function change(action, params) {
  const result = await api(action, params);
  await loadOverview();
  return result;
}

/** Fetch one student's saved documents for the detailed view; they land in staffState().detail. */
export async function loadStudent(id) {
  set({ ...state, detail: { id, docs: null, error: "" } });
  const isStillWanted = () => state.detail?.id === id;
  try {
    const { docs } = await api("student_docs", { id });
    if (isStillWanted()) set({ ...state, detail: { id, docs, error: "" } });
  } catch (error) {
    if (isStillWanted()) set({ ...state, detail: { id, docs: null, error: error?.code ?? "unavailable" } });
  }
}

/** Leaving a student's page: the next visit fetches their documents afresh. */
export function forgetStudent() {
  if (state.detail) set({ ...state, detail: null });
}

export function findGroup(id) {
  return state.overview?.groups.find((group) => group.id === id) ?? null;
}

/** A student with the group they are in (null for none), or null when not in the lists. */
export function findStudent(id) {
  const { groups = [], loose = [] } = state.overview ?? {};
  for (const group of groups) {
    const student = group.students.find((entry) => entry.id === id);
    if (student) return { student, group };
  }
  const student = loose.find((entry) => entry.id === id);
  return student ? { student, group: null } : null;
}

export function findTeacher(id) {
  return state.overview?.teachers.find((teacher) => teacher.id === id) ?? null;
}
