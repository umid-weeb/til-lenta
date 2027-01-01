// The words in which a figure's feelings are written (core/emotions.js,
// core/yovuzemotions.js). A feeling is no picture: it says how the face is held,
// what it does now and then, and how lively it is; core/liveliness.js makes a
// movement of it that is never twice the same.
//
// The parts of the face (0 is the face at rest):
//   smile  below nothing the corners go down … above it a smile      smirk  one corner higher than the other
//   open   0 … 1.05 how far the mouth is open            round  0 … 1 lips as for "o"
//   lift   -1 the brows drawn down … 1 raised, skew: one above the other
//   knit   0 … 1 how close they are drawn to each other: down it is anger, up it is grief
//   lids   -1 wide open … 1 shut, wink: one eye          x, y   where the eyes look: right and up are more
//   yaw, pitch, roll  degrees: the head to the right, up, and hanging to the left
//   lean   pixels to the side    near  0 … 2 towards the learner, below nothing away    sink  pixels the shoulders go down
//          (tilt, how far the shoulders lean over, follows the head by itself: core/liveliness.js)
//   heat   0 … 1 how red the face is, for those who redden

/** What a movement does: so many of the face's numbers more, for a while. `at` and `lasts` in milliseconds. */
export const beat = (at, lasts, face) => Object.freeze({ at, lasts, face: Object.freeze(face) });
/** The head goes down and up again. */
export const nod = (at, deep = 4, lasts = 460) => beat(at, lasts, { pitch: -deep });
/** The head goes to the one side and the other: no. */
export const shaken = (at, wide = 5) => [beat(at, 380, { yaw: wide }), beat(at + 270, 420, { yaw: -wide }), beat(at + 580, 400, { yaw: wide * 0.8 }), beat(at + 850, 420, { yaw: -wide * 0.6 })];

/** How lively a feeling is where it says nothing else. */
const LIFE = Object.freeze({
  again: 0, // milliseconds until its movements come again; 0: only once
  sway: 1, // how much the head wanders by itself
  gaze: "you", // you, aside (often away), inward (lost in thought) or fixed
  blinks: 1, // how often: 2 is twice as often
  breath: 1, // how deep
  laughs: 0, // how hard the shoulders shake with laughter
  fades: 0, // milliseconds after which it calms down to a trace of itself; 0: it stays
  track: null, // the recorded head it is moved by, with how much of it
  isSided: false, // it may be done to the other side as well
});

/**
 * @param {string} uz  what it is called
 * @param {Record<string, number>} face  how the face is held
 * @param {object} [life]  what differs from LIFE, and `beats`: the movements
 */
export const feeling = (uz, face, life = {}) => Object.freeze({ uz, ...LIFE, ...life, face: Object.freeze(face), beats: Object.freeze([life.beats ?? []].flat(2)) });
