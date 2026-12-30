// What Mehribon does with her hands, and when: a feeling calls for a movement,
// it stays a while, and she stands at rest again before the next one. Nobody
// moves their hands all the time, nor twice in the same way. Pure:
// lib/handplayer.js plays the films, core/handfilms.js knows them.

/**
 * The movements that go with a feeling. What is not named here is felt with the
 * hands at rest: whoever is comforted needs nobody who waves her hands.
 */
export const HANDS_OF = Object.freeze({
  greets: ["hello"], leaves: ["hello"],
  explains: ["explains"], asks: ["explains"], wonders: ["explains"], smiles: ["explains", "hips"], beams: ["explains", "scarf"], agrees: ["explains", "hips"],
  giggles: ["scarf"], shy: ["scarf"], bored: ["scarf"],
  rejoices: ["cheers"], praises: ["cheers"], proud: ["cheers"],
  loves: ["heart", "fingers"], thanks: ["heart", "fingers"], forgives: ["fingers", "heart"], dotes: ["fingers", "heart"], coos: ["fingers"],
  refuses: ["halts"], surprised: ["halts"],
  strict: ["hips"], scolds: ["hips"], angry: ["hips"], furious: ["hips"], pouts: ["hips"], sulks: ["hips"], annoyed: ["hips"], doubts: ["hips"], teases: ["hips"], boasts: ["hips"],
});
/** Movements of somebody who is talking: they come again for as long as she talks, and never while she is silent. */
export const TALKING = Object.freeze(["explains"]);

/** How long a movement is wanted, from the moment it begins; the raising of the hands alone takes a second and a half. */
const STAYS_MS = Object.freeze({
  explains: [4_000, 8_500], heart: [3_300, 4_200], fingers: [3_000, 3_900], hello: [2_200, 2_900], scarf: [2_000, 2_700], cheers: [2_800, 3_700], halts: [2_600, 3_600], hips: [4_000, 6_500],
});
/** A feeling has passed: its movement may still be finished. */
const PASSED_MS = 350;
const FIRST_REST_MS = Object.freeze([60, 380]);
const NEXT_REST_MS = Object.freeze([1_400, 4_200]);

const between = ([least, most], random) => least + (most - least) * random();

/**
 * @param {{ random?: () => number }} [chance]
 * @returns {{ feel: (mood: string) => void, step: (ms: number, now: { isSpeaking: boolean, canPlay: (name: string) => boolean }) => string | null, isOver: () => void }}
 *   feel: she feels something else now; step: the movement that is wanted at this moment, or null; isOver: it has been played to its end
 */
export function createHands({ random = Math.random } = {}) {
  let mood = "calm";
  let wish = null;
  let restMs = 0;
  let last = "";
  /** Movements that say one thing are made once for one feeling. */
  let isSaid = false;
  /** Her hands have not done anything yet for what she feels now. */
  let isNew = false;

  function choice({ isSpeaking, canPlay }) {
    const fitting = (HANDS_OF[mood] ?? []).filter((name) => canPlay(name) && (TALKING.includes(name) ? isSpeaking : !isSaid));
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
    isSaid = isSaid || !TALKING.includes(name);
    wish = { name, leftMs: between(STAYS_MS[name], random) };
  }

  return {
    feel(next) {
      if (next === mood) return;
      mood = next;
      const goesOn = Boolean(wish && HANDS_OF[mood]?.includes(wish.name));
      isNew = !goesOn;
      isSaid = goesOn && !TALKING.includes(wish.name);
      if (wish && !goesOn) wish = { ...wish, leftMs: Math.min(wish.leftMs, PASSED_MS) };
      if (!wish) restMs = Math.min(restMs, between(FIRST_REST_MS, random));
    },
    step(ms, now) {
      if (wish) {
        const isMute = TALKING.includes(wish.name) && !now.isSpeaking;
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

/** @typedef {{ held: number | null, again: number | null, ends: number }} Times  in seconds, see HAND_FILMS */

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
