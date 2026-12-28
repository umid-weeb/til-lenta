// On its own address the app has to open with no network at all, like an
// installed app. A service worker keeps a copy of every file for that, and
// swaps the whole copy when a new release is out.

import { isStandalone } from "./host.js";

const WORKER_PATH = "sw.js";
const UPDATE_CHECK_EVERY_MS = 30 * 60_000;

let isUpdateReady = false;
let lastCheck = 0;

/** True once a newer release has taken over behind the page that is on screen. */
export function hasUpdateReady() {
  return isUpdateReady;
}

/** Load the new release. Call it only when nothing is being typed or studied. */
export function applyUpdate() {
  if (isUpdateReady) location.reload();
}

function watchForRelease(onReady) {
  // On the very first visit the worker takes control too; that is not a new release.
  let hasController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hasController) {
      isUpdateReady = true;
      onReady();
    }
    hasController = true;
  });
}

/** An installed app can stay open for days: look for a release whenever it comes back to the screen. */
function checkWhenShown(registration) {
  document.addEventListener("visibilitychange", () => {
    const now = Date.now();
    if (document.visibilityState !== "visible" || now - lastCheck < UPDATE_CHECK_EVERY_MS) return;
    lastCheck = now;
    registration.update().catch(() => {
      // Offline or the host is unreachable: the next look will do.
    });
  });
}

/** Have the lessons of a course kept for the times without a network. @param {string} courseId */
export async function keepCourse(courseId) {
  if (!isStandalone() || !("serviceWorker" in navigator)) return;
  try {
    (await navigator.serviceWorker.ready).active?.postMessage({ keepCourse: courseId });
  } catch {
    // No worker here: see prepareOffline.
  }
}

/** @param {() => void} onUpdateReady  called when a new release is ready to be loaded */
export async function prepareOffline(onUpdateReady) {
  if (!isStandalone() || !("serviceWorker" in navigator)) return;
  try {
    watchForRelease(onUpdateReady);
    const registration = await navigator.serviceWorker.register(WORKER_PATH, { updateViaCache: "none" });
    lastCheck = Date.now();
    checkWhenShown(registration);
    // Ask the system not to clear this app's saved progress when space runs low.
    await navigator.storage?.persist?.();
  } catch {
    // No worker here (local preview, private window): the app still runs while online.
  }
}
