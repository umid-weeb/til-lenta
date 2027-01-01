// What Mehribon does with her hands: which movement goes with what she feels,
// and for how long. core/handacting.js plays it, core/handfilms.js knows the films.

/**
 * The movements that go with a feeling. What is not named here is felt with the
 * hands at rest: whoever is comforted needs nobody who waves her hands.
 */
export const HANDS_OF = Object.freeze({
  greets: ["hello", "waves"], leaves: ["waves", "hello"],
  explains: ["explains", "beats"], asks: ["explains", "beats"], wonders: ["explains", "beats"], smiles: ["explains", "beats", "hips"], beams: ["explains", "beats", "scarf"], agrees: ["explains", "beats", "hips"],
  laughs: ["laughs"], bursts: ["laughs"], giggles: ["scarf", "laughs"], shy: ["scarf"], bored: ["scarf"],
  rejoices: ["cheers"], praises: ["cheers"], proud: ["cheers"],
  loves: ["heart", "fingers"], thanks: ["heart", "fingers"], forgives: ["fingers", "heart"], dotes: ["fingers", "heart"], coos: ["fingers"],
  recalls: ["thinks"],
  refuses: ["halts"], surprised: ["halts"],
  strict: ["hips"], scolds: ["hips"], angry: ["hips"], furious: ["hips"], pouts: ["hips"], sulks: ["hips"], annoyed: ["hips"], doubts: ["shrugs", "hips"], teases: ["hips"], boasts: ["hips"],
});
/** Movements of somebody who is talking: they come again for as long as she talks, and never while she is silent. */
export const TALKING = Object.freeze(["explains", "beats"]);
/** The finger of somebody who remembers: she thinks before every answer, and there it would soon be tiresome. */
export const ALOUD = Object.freeze(["thinks"]);

/** How long a movement is wanted, from the moment it begins; the raising of the hands alone takes up to a second and a half. */
export const STAYS_MS = Object.freeze({
  beats: [2_700, 3_300], laughs: [1_600, 2_300], explains: [4_000, 8_500], heart: [3_300, 4_200], fingers: [3_000, 3_900], hello: [2_200, 2_900], scarf: [2_000, 2_700], cheers: [2_800, 3_700], waves: [3_000, 3_500], thinks: [2_600, 3_400], shrugs: [2_000, 2_500], halts: [2_600, 3_600], hips: [4_000, 6_500],
});

/** @type {import("./handacting.js").Manners} */
export const MEHRIBON_HANDS = Object.freeze({ handsOf: HANDS_OF, talking: TALKING, aloud: ALOUD, staysMs: STAYS_MS });
