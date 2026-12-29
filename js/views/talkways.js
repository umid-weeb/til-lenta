// The two ways of talking, one of them in use: freely, or with the button held
// down.

import { WAY, saveWay, savedWay } from "../lib/talkway.js";

/**
 * What the button and the microphone do in one of them.
 * @typedef {{
 *   start: () => void, stop: () => void, leave: () => void, close: () => void, follow: (talk: object) => void, listenAgain: () => void,
 *   onStart: () => void, onFinish: () => void, onTapped: () => void, onGiveUp: () => void, isActive: () => boolean, onRepeat: (phrase: { ru: string }) => void,
 *   onUnheard: () => boolean, level: () => number, view: () => import("../core/talkhints.js").View,
 * }} Way
 *   start, stop: it is chosen, or another one is; leave: the page goes out of sight; close: the talk is over; follow: told of every change of the talk
 */

/**
 * @param {{ press: Way, free: Way | null, onView: () => void }} setup
 *   free: null in a browser that cannot listen by itself, which has only the button; onView: another way is in use
 */
export function talkWays({ press, free, onView }) {
  const both = { [WAY.press]: press, [WAY.free]: free };
  let chosen = free ? savedWay() : WAY.press;
  return {
    /** @returns {Way} */
    now: () => both[chosen],
    canChoose: free !== null,
    switchOver() {
      const last = both[chosen];
      chosen = chosen === WAY.free ? WAY.press : WAY.free;
      saveWay(chosen);
      last.stop(); // told of nothing any more, or it would open its microphone for the next line
      both[chosen].start();
      onView();
    },
    close() {
      press.close();
      free?.close();
    },
  };
}
