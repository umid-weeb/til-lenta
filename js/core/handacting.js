// What a living figure does with its hands, and when: a feeling calls for a
// movement, it stays a while, and the figure stands at rest again before the
// next one. Nobody moves their hands all the time, nor twice in the same way.
// Pure: whose hands they are is told by core/mehribonhands.js, and
// lib/handplayer.js plays the films.

/** A feeling has passed: its movement may still be finished. */
const PASSED_MS = 350;
const FIRST_REST_MS = Object.freeze([60, 380]);
const NEXT_REST_MS = Object.freeze([1_400, 4_200]);

const between = ([least, most], random) => least + (most - least) * random();

/**
 * @typedef {{ handsOf: Record<string, readonly string[]>, talking: readonly string[], aloud?: readonly string[], staysMs: Record<string, readonly [number, number]> }} Manners
 *   handsOf: the movements that go with a feeling; talking: those that come again while the figure talks, and never while it is silent; aloud: those that go with words as well, but once for one feeling; staysMs: how long each is wanted
 * @param {Manners} manners
 * @param {{ random?: () => number }} [chance]
 * @returns {{ feel: (mood: string) => void, step: (ms: number, now: { isSpeaking: boolean, canPlay: (name: string) => boolean }) => string | null, isOver: () => void }}
 *   feel: something else is felt now; step: the movement that is wanted at this moment, or null; isOver: it has been played to its end
 */
export function createHands({ handsOf, talking, aloud = [], staysMs }, { random = Math.random } = {}) {
  let mood = "calm";
  let wish = null;
  let restMs = 0;
  let last = "";
  /** Movements that say one thing are made once for one feeling. */
  let isSaid = false;
  /** The hands have not done anything yet for what is felt now. */
  let isNew = false;

  function choice({ isSpeaking, canPlay }) {
    const isTime = (name) => (talking.includes(name) ? isSpeaking : !isSaid && (isSpeaking || !aloud.includes(name)));
    const fitting = (handsOf[mood] ?? []).filter((name) => canPlay(name) && isTime(name));
    const fresh = fitting.filter((name) => name !== last);
    const among = fresh.length > 0 ? fresh : fitting;
    return among[Math.floor(random() * among.length)] ?? null;
  }

  function rest() {
    wish = null;
    restMs = between(isNew ? FIRST_REST_MS : NEXT_REST_MS, random);
  }

  function begin(name) {
    last = name;
    isNew = false;
    isSaid = isSaid || !talking.includes(name);
    wish = { name, leftMs: between(staysMs[name], random) };
  }

  return {
    feel(next) {
      if (next === mood) return;
      mood = next;
      const goesOn = Boolean(wish && handsOf[mood]?.includes(wish.name));
      isNew = !goesOn;
      isSaid = goesOn && !talking.includes(wish.name);
      if (wish && !goesOn) wish = { ...wish, leftMs: Math.min(wish.leftMs, PASSED_MS) };
      if (!wish) restMs = Math.min(restMs, between(FIRST_REST_MS, random));
    },
    step(ms, now) {
      if (wish) {
        const isMute = talking.includes(wish.name) && !now.isSpeaking;
        wish = { ...wish, leftMs: Math.min(wish.leftMs - ms, isMute ? PASSED_MS : Infinity) };
        if (wish.leftMs <= 0) rest();
        return wish?.name ?? null;
      }
      restMs = Math.max(0, restMs - ms);
      const name = restMs === 0 ? choice(now) : null;
      if (name) begin(name);
      return name;
    },
    isOver() {
      if (wish) rest();
    },
  };
}

/** @typedef {{ held: number | null, again: number | null, ends: number }} Times  in seconds, see core/handfilms.js */

/** For so long nothing moves in a film after `held`: time enough to stop it there. */
export const HELD_S = 0.3;

/**
 * What a film has to do that is at `at`.
 * @param {Times} times
 * @param {number} at  seconds
 * @param {boolean} isWanted  whether the hands are still to be up
 * @returns {"on" | "hold" | "again" | "over"}
 */
export function nextOf({ held, again, ends }, at, isWanted) {
  if (at >= ends - 0.03) return "over";
  const isHeld = held !== null && at >= held && at < held + HELD_S;
  if (!isHeld || !isWanted) return "on";
  return again === null ? "hold" : "again";
}
