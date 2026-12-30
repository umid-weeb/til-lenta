// What Mehribon feels, and when it gives way to the next feeling: the scenes she
// knows, and which of them goes with the face that the server sent or with the
// words she says (core/cues.js). core/acting.js plays them; core/emotions.js says
// how each feeling looks.

import { scene } from "./acting.js";

/** Every scene is a handful of feelings that say the same thing, so that she does not answer two lines with one look. */
export const SCENES = Object.freeze({
  // While she says nothing.
  rests: scene(8_000, ["calm", "smiles", "wonders"]),
  waits: scene(7_500, ["bored", "misses", "yawns"]), // nobody has said a word to her for a long time
  listens: scene(5_200, ["listens", "agrees", "wonders"]),
  thinks: scene(4_600, ["thinks", "recalls"]),
  // By the face that came with the answer.
  talks: scene(2_800, ["explains", "smiles", "wonders", "beams", "agrees"]),
  asks: scene(2_800, ["asks", "wonders"]),
  explains: scene(3_600, ["explains", "listens"]),
  laughs: scene(2_600, ["laughs", "giggles", "bursts", "teases"]),
  cares: scene(9_000, ["cares"]),
  celebrates: scene(2_400, ["rejoices", "praises", "proud"]),
  gasps: scene(2_300, ["surprised", "stunned", "wonders"]),
  pouts: scene(4_200, ["pouts", "hurt"]),
  sulks: scene(5_000, ["pouts", "sulks"], "sulks"), // the words are said, and she waits to be made up with: turned away after a while
  forgives: scene(2_400, ["forgives"]),
  // By the words.
  greets: scene(1_700, ["greets"]),
  leaves: scene(2_600, ["leaves"]),
  fond: scene(9_000, ["loves"]), // the talk is over
  halts: scene(1_600, ["refuses"]),
  insists: scene(2_400, ["strict"]),
  angers: scene(2_600, ["angry", "furious"]),
  scolds: scene(2_600, ["scolds"]),
  sighs: scene(2_600, ["annoyed", "bored"]),
  doubts: scene(2_400, ["doubts"]),
  worries: scene(2_600, ["worries"]),
  grieves: scene(2_800, ["sad", "hurt"]),
  longs: scene(2_800, ["misses"]),
  loves: scene(2_400, ["loves", "dotes"]),
  dotes: scene(2_400, ["dotes", "coos"]),
  thanks: scene(2_200, ["thanks"]),
  shies: scene(2_600, ["shy"]),
  boasts: scene(2_200, ["boasts"]),
  teases: scene(2_400, ["teases", "giggles"]),
  whispers: scene(2_200, ["whispers"]),
  recalls: scene(2_200, ["recalls"]),
  yawns: scene(3_000, ["yawns"]),
  // Only for the face that the server sends to those the superadmin has marked as grown up.
  flirts: scene(2_200, ["flirts", "winks", "kisses", "teases"]),
});

/** The scene of every face that the server sends with an answer (backend/tutor/mood.js); a face that is not here is met as an ordinary smile. */
export const BY_FACE = Object.freeze({
  smile: "talks", caring: "cares", proud: "celebrates", laugh: "laughs", serious: "explains", surprised: "gasps", pout: "pouts", offended: "pouts", coy: "flirts",
});

/** @type {import("./acting.js").Script} */
export const MEHRIBON_SCRIPT = Object.freeze({
  scenes: SCENES,
  byFace: BY_FACE,
  usual: "talks",
  serious: "explains",
  // Whoever is comforted, sulked at or flirted with sees that and nothing else, whatever the words are.
  steady: Object.freeze(["cares", "pouts", "flirts"]),
  // Comfort and sulking outlast the words they came with.
  lasting: Object.freeze({ cares: "cares", pouts: "sulks" }),
  grudge: "pouts",
  // What has no place in an answer that is meant seriously.
  light: Object.freeze(["laughs", "teases", "boasts", "sighs", "angers", "scolds", "shies", "dotes", "yawns", "gasps"]),
});
