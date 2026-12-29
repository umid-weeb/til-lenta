// How this device is talked to: freely, or with the button held down. Kept on
// the device and not with the account: a phone in a noisy class and a computer
// at home may want different things.

import { isAppleBrowser } from "../core/micstate.js";

export const WAY = Object.freeze({ free: "free", press: "press" });
const WAY_KEY = "til-lenta:talk-way";
const OVER_KEY = "til-lenta:talk-over";
const YES = "yes";
const NO = "no";

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage closed to the page
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not remembered: it is chosen once more the next time.
  }
}

/** @returns {string} one of WAY; freely until somebody chooses otherwise */
export const savedWay = () => (read(WAY_KEY) === WAY.press ? WAY.press : WAY.free);
/** @param {string} way  one of WAY */
export const saveWay = (way) => write(WAY_KEY, way);

/** A phone plays quietly while a page holds its microphone, and Safari does so on a computer as well. */
const staysLoud = () => !isAppleBrowser(navigator.userAgent ?? "") && !globalThis.matchMedia?.("(pointer: coarse)").matches;

/** Whether the microphone stays open while the teacher speaks, so that they can be interrupted by speaking. */
export function talksOver() {
  const saved = read(OVER_KEY);
  return saved === null ? staysLoud() : saved === YES;
}
/** @param {boolean} isOn */
export const saveTalksOver = (isOn) => write(OVER_KEY, isOn ? YES : NO);
