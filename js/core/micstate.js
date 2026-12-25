// Whether the browser has to ask for the microphone before a talk. Worked out
// without a page, from what the browser says of itself.

/**
 * @param {{ state: string, hasWorked: boolean, isApple: boolean }} known
 *   state: what the browser says of the permission ("granted", "denied", "prompt"), "" from one that does not tell;
 *   hasWorked: a microphone has opened on this device before
 * @returns {boolean}
 */
export function hasToAsk({ state, hasWorked, isApple }) {
  if (state === "granted") return false;
  if (state === "denied") return true; // it says no at once, before a talk is paid for
  // Safari puts its question anew at every visit, whatever was answered before, and learners know it by then.
  return !(hasWorked && (isApple || state === ""));
}

/** @param {string} userAgent */
export const isAppleBrowser = (userAgent) => /iPhone|iPad|iPod|Macintosh/.test(userAgent) && !/Chrome\//.test(userAgent);
