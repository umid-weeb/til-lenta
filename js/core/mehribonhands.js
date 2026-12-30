// What Mehribon does with her hands: which movement goes with what she feels,
// and for how long. core/handacting.js plays it, core/handfilms.js knows the films.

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
export const STAYS_MS = Object.freeze({
  explains: [4_000, 8_500], heart: [3_300, 4_200], fingers: [3_000, 3_900], hello: [2_200, 2_900], scarf: [2_000, 2_700], cheers: [2_800, 3_700], halts: [2_600, 3_600], hips: [4_000, 6_500],
});

/** @type {import("./handacting.js").Manners} */
export const MEHRIBON_HANDS = Object.freeze({ handsOf: HANDS_OF, talking: TALKING, staysMs: STAYS_MS });
