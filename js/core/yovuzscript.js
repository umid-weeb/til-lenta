// What Yovuz feels, and when it gives way to the next feeling: the scenes he
// knows, and which of them goes with the face that the server sent or with the
// words he says (core/cues.js). core/acting.js plays them; core/yovuzemotions.js
// says how each feeling looks.

import { scene } from "./acting.js";

/** Every scene is a handful of feelings that say the same thing, so that he does not answer two lines with one look. */
export const YOVUZ_SCENES = Object.freeze({
  // While he says nothing.
  rests: scene(8_000, ["calm", "smirks", "strict"]),
  waits: scene(7_500, ["bored", "impatient", "yawns", "sighs"]), // nobody has said a word to him for a long time
  listens: scene(5_200, ["listens", "nods", "doubts"]),
  thinks: scene(4_600, ["thinks", "recalls"]),
  // By the face that came with the answer.
  talks: scene(2_800, ["smirks", "mocks", "explains", "sneers", "chuckles"]),
  asks: scene(2_800, ["asks", "curious"]),
  explains: scene(3_600, ["lectures", "explains"]),
  laughs: scene(2_600, ["laughs", "roars", "chuckles"]),
  cares: scene(9_000, ["cares"]),
  celebrates: scene(2_600, ["admits", "pleased", "proud", "cheers"]),
  gasps: scene(2_300, ["surprised", "stunned"]),
  crosses: scene(2_600, ["cross", "scolds", "glares", "impatient"]),
  simmers: scene(5_000, ["glares", "impatient", "cross"]), // the words are said, the anger is still there
  rages: scene(2_400, ["shouts", "furious", "seethes"]),
  boils: scene(4_600, ["seethes", "glares"]),
  offends: scene(4_200, ["offended"]),
  snubs: scene(5_000, ["offended", "snubs"], "snubs"), // he waits to be asked for pardon: turned away after a while
  forgives: scene(2_400, ["softens"]),
  // By the words.
  greets: scene(1_700, ["greets"]),
  leaves: scene(2_600, ["leaves"]),
  fond: scene(9_000, ["fond"]), // the talk is over
  halts: scene(1_600, ["refuses"]),
  insists: scene(2_400, ["strict", "lectures"]),
  angers: scene(2_600, ["cross", "glares"]),
  scolds: scene(2_600, ["scolds"]),
  sighs: scene(2_600, ["sighs", "annoyed", "despairs"]),
  doubts: scene(2_400, ["doubts"]),
  worries: scene(2_600, ["worries"]),
  grieves: scene(2_800, ["sad"]),
  longs: scene(2_800, ["fond", "blushes"]),
  loves: scene(2_400, ["blushes", "fond"]),
  dotes: scene(2_400, ["mocks", "plots"]),
  thanks: scene(2_200, ["thanks"]),
  shies: scene(2_600, ["blushes"]),
  boasts: scene(2_200, ["boasts"]),
  teases: scene(2_400, ["plots", "mocks", "chuckles"]),
  whispers: scene(2_200, ["whispers"]),
  recalls: scene(2_200, ["recalls"]),
  yawns: scene(3_000, ["yawns"]),
});

/** The scene of every face that the server sends with an answer (backend/tutor/mood.js); a face that is not here is met with a smirk. */
export const YOVUZ_BY_FACE = Object.freeze({
  smirk: "talks", pleased: "celebrates", cross: "crosses", furious: "rages", offended: "offends", caring: "cares", laugh: "laughs", serious: "explains", surprised: "gasps",
});

/** @type {import("./acting.js").Script} */
export const YOVUZ_SCRIPT = Object.freeze({
  scenes: YOVUZ_SCENES,
  byFace: YOVUZ_BY_FACE,
  usual: "talks",
  serious: "explains",
  // Anger stays anger, whatever the words are: his praise is bitter then, and his greeting too.
  steady: Object.freeze(["cares", "crosses", "rages", "offends"]),
  lasting: Object.freeze({ cares: "cares", crosses: "simmers", rages: "boils", offends: "snubs" }),
  grudge: "offends",
  light: Object.freeze(["laughs", "teases", "boasts", "sighs", "angers", "scolds", "shies", "dotes", "yawns", "gasps"]),
});
