// Which of Mehribon's poses is shown, and when it gives way to the next: by what
// the talk is doing, by the face the server sent with the answer, and by the
// words themselves. Pure: views/mascots/mehribon.js moves her.

import { PHASE } from "./talk.js";

/**
 * Every scene is a handful of poses that say the same thing, so that she does
 * not answer two lines with one gesture. `hold`: how long a pose stays at least
 * before a pause in the voice may change it. `settles`: the pose it ends in.
 */
export const SCENES = Object.freeze({
  rests: { poses: ["caring_01", "listening_01", "smiling_01", "confident_01"], hold: 9_000 },
  listens: { poses: ["listening_01", "caring_01"], hold: 7_000 },
  misses: { poses: ["pouting_02"], hold: 8_000 }, // nobody has said a word to her for a long time
  thinks: { poses: ["thinking_01"], hold: 9_000 },
  greets: { poses: ["greeting_02", "peace_01", "greeting_01"], hold: 1_500 },
  talks: { poses: ["explaining_01", "smiling_01", "caring_01", "smiling_02", "listening_01", "pointing_01"], hold: 2_600 },
  explains: { poses: ["explaining_01", "wait_01", "listening_01"], hold: 3_400 },
  asks: { poses: ["listening_01", "greeting_02"], hold: 2_600 },
  halts: { poses: ["wait_01"], hold: 1_700 },
  laughs: { poses: ["laughing_01", "laughing_02", "greeting_01", "smiling_02"], hold: 2_400 },
  cares: { poses: ["caring_01"], hold: 9_000 },
  celebrates: { poses: ["thrilled_01", "heart_01", "peace_01"], hold: 2_200 },
  wonders: { poses: ["explaining_01", "thrilled_01"], hold: 2_200 },
  boasts: { poses: ["pointing_01", "confident_01"], hold: 2_000 },
  whispers: { poses: ["secret_01", "whispering_01"], hold: 1_300 },
  loves: { poses: ["heart_02", "heart_01", "caring_01"], hold: 1_900 },
  pouts: { poses: ["pouting_01"], hold: 4_200 },
  sulks: { poses: ["pouting_01", "pouting_02"], hold: 5_000, settles: "pouting_02" }, // the words are said, and she waits to be made up with: arms crossed after a while
  forgives: { poses: ["caring_01"], hold: 1_800 },
  leaves: { poses: ["heart_01", "peace_01"], hold: 2_400 },
  // Only for the face that the server sends to those the superadmin has marked as grown up.
  flirts: { poses: ["sunglasses_01", "winking_01", "kiss_01", "confident_01"], hold: 1_900 },
});

/** The scene of every face that the server sends with an answer (backend/tutor/mood.js); a face that is not here is met as an ordinary smile. */
export const BY_FACE = Object.freeze({
  smile: "talks", caring: "cares", proud: "celebrates", laugh: "laughs", serious: "explains", surprised: "wonders", pout: "pouts", offended: "pouts", coy: "flirts",
});
/** Whoever is comforted, sulked at or flirted with sees that and nothing else, whatever the words are. */
const STEADY = Object.freeze(["cares", "pouts", "flirts"]);
/** Comfort and sulking outlast the words they came with. */
const LASTING = Object.freeze({ cares: "cares", pouts: "sulks" });
/** At the beginning of a word. An apostrophe is a letter here ("ta'sirim" is no "sirim"), which \b does not know. */
const word = (words) => new RegExp(`(?:^|[^a-z'])(?:${words})`, "i");
const CUES = Object.freeze([
  ["greets", /^(voy[, ]+|hey[, ]+|o'+[, ]+)*(as)?salom(?!at)|^(voy[, ]+)?keldingmi/i],
  ["leaves", word("xayr(?![a-z])|ko'rishguncha|xayrli tun|yaxshi dam ol")],
  ["whispers", word("sirim|sir aytaman|hech kimga aytma|pichirla|oramizda qolsin|quloq sol")],
  ["halts", /^(yo'q|to'xta|shoshma|sabr)(?![a-z'])/i],
  ["loves", word("yaxshi ko'raman|sog'indim|sog'inib|quchoqla|qadrlim")],
  ["celebrates", word("barakalla|ofarin|qoyil|tabriklayman")],
  ["boasts", word("menga ishon|o'zim (?:aytaman|gaplashaman|bilaman)|bilgandim|meni bilasan")],
]);
const plain = (text) => text.replace(/[‘’ʻʼ`´′]/g, "'").trim();
const cueOf = (say) => CUES.find(([, words]) => words.test(plain(say)))?.[0] ?? null;

/** What she does while the answer is said: first what the words call for, then what the face does. */
function scenesOfAnswer({ face, say }, wasPouting) {
  const own = BY_FACE[face] ?? "talks";
  if (STEADY.includes(own)) return [own];
  const cue = wasPouting ? "forgives" : cueOf(say);
  const after = own === "talks" && /\?\s*$/.test(say) ? ["talks", "asks"] : [own];
  return cue && cue !== after[0] ? [cue, ...after] : after;
}

/** @returns {string[]} the scenes in their order; the last one goes on for as long as the phase does */
export function scenesFor(talk, wasPouting = false) {
  const { phase, face, say, heard, isOver } = talk;
  if (isOver) return ["leaves", "cares"];
  const held = LASTING[BY_FACE[face]];
  switch (phase) {
    case PHASE.reacting:
    case PHASE.speaking: return scenesOfAnswer(talk, wasPouting);
    case PHASE.thinking: return held === LASTING.pouts ? [held] : say || heard ? ["thinks"] : ["rests"];
    case PHASE.opening:
    case PHASE.listening: return [held ?? "listens"];
    default: return [held ?? "rests"];
  }
}

/** The order in which the pictures are fetched when a talk begins: she greets first. Those of a flirt are never fetched before they are needed. */
export const FETCHED = Object.freeze([...new Set(Object.entries(SCENES).filter(([scene]) => scene !== "flirts").sort(([a], [b]) => (b === "greets") - (a === "greets")).flatMap(([, { poses }]) => poses))]);

const ANSWERING = Object.freeze([PHASE.reacting, PHASE.speaking]);
const RECENT = 3;
/** So many quiet poses one after another, and she folds her arms. */
const PATIENCE = 4;

/** One of the scene's poses, best one that has not been seen lately. */
function pick(scene, recent, random) {
  const { poses } = SCENES[scene];
  const fresh = poses.filter((pose) => !recent.includes(pose));
  const among = fresh.length > 0 ? fresh : poses.filter((pose) => pose !== recent.at(-1));
  return among[Math.floor(random() * among.length)] ?? poses[0];
}

/**
 * @param {{ random?: () => number }} [chance]
 * @returns {{ follow: (talk: object) => string, pause: (shownMs: number) => string }} each answers with the pose to be shown now
 */
export function createActing({ random = Math.random } = {}) {
  let scenes = ["rests"];
  let key = "";
  let recent = ["caring_01"];
  let isPouting = false;
  let rested = 0;

  function show(scene, pose = pick(scene, recent, random)) {
    if (pose !== recent.at(-1)) recent = [...recent, pose].slice(-RECENT);
    return recent.at(-1);
  }

  return {
    follow(talk) {
      const isAnswering = ANSWERING.includes(talk.phase);
      const next = scenesFor(talk, isPouting);
      const nextKey = isAnswering ? `${talk.face} ${talk.say}` : next.join();
      if (nextKey === key) return recent.at(-1);
      key = nextKey;
      rested = 0;
      if (isAnswering) isPouting = BY_FACE[talk.face] === "pouts";
      scenes = next;
      // Whoever is at rest already stays as they are: only an answer or a new state is worth a movement.
      return SCENES[scenes[0]].poses.includes(recent.at(-1)) && !isAnswering ? recent.at(-1) : show(scenes[0]);
    },
    /** The voice has made a pause, or nothing has been going on: time for another gesture? */
    pause(shownMs) {
      if (shownMs < SCENES[scenes[0]].hold) return recent.at(-1);
      if (scenes.length > 1) scenes = scenes.slice(1);
      if (scenes[0] === "misses") scenes = ["rests"];
      else if (scenes[0] === "rests" && (rested += 1) % PATIENCE === 0) scenes = ["misses"];
      return show(scenes[0], SCENES[scenes[0]].settles);
    },
  };
}
