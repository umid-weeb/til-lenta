// What Mehribon can feel, told as movements of one face. Nothing here is a
// picture: each feeling says how the face is held, what it does now and then,
// and how lively it is; core/liveliness.js makes a movement of it that is
// never twice the same.
//
// The parts of the face (0 is the face at rest, a faint smile):
//   smile  -1.15 a pouting lip … 1.05 a broad smile      smirk  one corner higher than the other
//   open   0 … 1.05 how far the mouth is open            round  0 … 1 lips as for "o"
//   lift   -1 the brows drawn down … 1 raised, skew: one above the other
//   knit   0 … 1 how close they are drawn to each other: down it is anger, up it is grief
//   lids   -1 wide open … 1 shut, wink: one eye          x, y   where she looks: right and up are more
//   yaw, pitch, roll  degrees: the head to the right, up, and hanging to the left
//   lean   pixels to the side    near  0 … 1 towards the learner    sink  pixels the shoulders go down

/** What a movement does: so many of the face's numbers more, for a while. `at` and `lasts` in milliseconds. */
const beat = (at, lasts, face) => Object.freeze({ at, lasts, face: Object.freeze(face) });
/** The head goes down and up again. */
const nod = (at, deep = 4, lasts = 460) => beat(at, lasts, { pitch: -deep });
/** The head goes to the one side and the other: no. */
const shaken = (at, wide = 5) => [beat(at, 380, { yaw: wide }), beat(at + 270, 420, { yaw: -wide }), beat(at + 580, 400, { yaw: wide * 0.8 }), beat(at + 850, 420, { yaw: -wide * 0.6 })];

/** How lively a feeling is where it says nothing else. */
const LIFE = Object.freeze({
  again: 0, // milliseconds until its movements come again; 0: only once
  sway: 1, // how much the head wanders by itself
  gaze: "you", // you, aside (often away), inward (lost in thought) or fixed
  blinks: 1, // how often: 2 is twice as often
  breath: 1, // how deep
  laughs: 0, // how hard she shakes with laughter
  fades: 0, // milliseconds after which it calms down to a trace of itself; 0: it stays
  track: null, // the recorded head it is moved by, with how much of it
  isSided: false, // it may be done to the other side as well
});

const feeling = (uz, face, life = {}) => Object.freeze({ uz, ...LIFE, ...life, face: Object.freeze(face), beats: Object.freeze([life.beats ?? []].flat(2)) });

export const EMOTIONS = Object.freeze({
  // --- quiet
  calm: feeling("Xotirjam", { smile: 0.07, lids: -0.04 }, { beats: [beat(2_600, 1_900, { smile: 0.18, roll: 1.4 })], again: 9_000 }),
  listens: feeling("Tinglaydi", { smile: 0.04, lift: 0.13, roll: 3.2, near: 0.35, lids: -0.09 }, { beats: [nod(1_700, 3), nod(2_150, 1.6)], again: 5_600, isSided: true }),
  agrees: feeling("Bosh irg'aydi", { smile: 0.26, lift: 0.06, lids: -0.03 }, { beats: [nod(200, 4.5), nod(720, 3.4), nod(1_200, 1.8), beat(150, 900, { lids: 0.32 })], again: 4_200 }),
  thinks: feeling("O'ylanadi", { smile: -0.25, smirk: 0.2, lift: 0.15, skew: 0.24, x: 9, y: 9, yaw: 3.5, pitch: 2, roll: -3, knit: 0.15, lids: -0.04 }, { gaze: "inward", beats: [beat(1_500, 1_300, { x: -15, y: -1, yaw: -5 }), beat(3_100, 700, { lids: 0.45, lift: -0.19, knit: 0.16 })], again: 5_200, sway: 1.3, isSided: true }),
  recalls: feeling("Eslamoqchi bo'ladi", { smile: -0.25, lift: -0.14, knit: 0.41, lids: 0.14, x: -8, y: 7, yaw: -3, pitch: 3, round: 0.12 }, { gaze: "inward", beats: [beat(1_900, 900, { lift: 0.36, knit: -0.22, lids: -0.27, smile: 0.48, x: 8, y: -6 })], again: 5_600, isSided: true }),
  doubts: feeling("Shubhalanadi", { smile: -0.43, smirk: 0.23, skew: 0.38, lift: -0.14, knit: 0.22, lids: 0.11, yaw: -4, roll: 3.5, x: 3 }, { gaze: "fixed", beats: [beat(1_300, 1_400, { lids: 0.14, near: 0.5, pitch: -2 })], again: 5_000, sway: 0.7, isSided: true }),
  wonders: feeling("Qiziqadi", { smile: 0.18, lift: 0.2, lids: -0.12, roll: 4.4, near: 0.8, open: 0.08 }, { beats: [beat(1_200, 700, { lift: 0.2, lids: -0.14, pitch: 1.5 })], again: 3_800, isSided: true }),
  asks: feeling("So'raydi", { smile: 0.09, lift: 0.18, skew: 0.13, lids: -0.1, roll: 4, pitch: -1.5, near: 0.55 }, { beats: [beat(200, 750, { lift: 0.2, lids: -0.1, pitch: 2.4 })], again: 4_600, isSided: true }),
  explains: feeling("Tushuntiradi", { smile: 0.04, lift: 0.1, near: 0.3, lids: -0.06 }, { track: ["talking", 0.6], beats: [beat(900, 520, { lift: 0.21 }), nod(1_000, 2.6), beat(2_700, 480, { lift: 0.17 })], again: 4_100 }),
  // --- warm
  smiles: feeling("Jilmayadi", { smile: 0.37, lids: -0.06, roll: 1.8 }, { beats: [beat(1_500, 1_700, { smile: 0.16, lids: 0.07 })], again: 5_400, isSided: true }),
  beams: feeling("Yayraydi", { smile: 0.73, lids: -0.06, lift: 0.1, pitch: 1.5, open: 0.08 }, { beats: [beat(900, 900, { roll: 3, lift: 0.08 })], again: 3_600, isSided: true }),
  giggles: feeling("Qiqirlaydi", { smile: 0.63, open: 0.13, lids: 0.1, roll: 4, pitch: -2.5, sink: -3 }, { laughs: 0.5, beats: [beat(700, 900, { y: -5, yaw: 3.5 })], again: 3_000, isSided: true }),
  laughs: feeling("Kuladi", { smile: 0.74, open: 0.44, lids: 0.14, lift: 0.1, pitch: 2 }, { laughs: 0.85, track: ["laugh", 1.1], beats: [beat(1_300, 1_100, { pitch: -4.5, roll: 3, lids: 0.27 })], again: 3_400, isSided: true }),
  bursts: feeling("Qotib kuladi", { smile: 0.78, open: 0.68, lids: 0.34, lift: 0.04, knit: 0.06, pitch: 4 }, { laughs: 1.25, track: ["laugh", 1.4], beats: [beat(900, 1_300, { pitch: -9.5, roll: 5, lids: 0.25 }), beat(2_500, 700, { pitch: 2.5 })], again: 3_600, isSided: true }),
  dotes: feeling("Erkalaydi", { smile: 0.41, lift: 0.17, knit: 0.45, lids: -0.02, roll: 6, near: 0.9, pitch: -1.2 }, { beats: [beat(900, 1_700, { roll: 1.8, lids: 0.18, smile: 0.15 }), nod(3_000, 2.2, 900)], again: 4_800, sway: 1.2, blinks: 0.8, breath: 1.3, isSided: true }),
  coos: feeling("Voy, shirin!", { smile: 0.07, round: 0.75, open: 0.11, lift: 0.32, knit: 0.64, lids: -0.04, roll: 6.5, near: 1 }, { beats: [beat(1_100, 1_300, { round: -0.75, open: -0.08, smile: 0.48, lids: 0.16 }), beat(1_300, 900, { roll: -4 })], again: 3_600, isSided: true }),
  loves: feeling("Mehr bilan qaraydi", { smile: 0.46, lift: 0.1, knit: 0.26, lids: -0.03, roll: 4.5, near: 0.7 }, { beats: [beat(1_300, 420, { lids: 0.68 }), beat(1_500, 2_000, { smile: 0.18, roll: 1.6 })], again: 5_200, breath: 1.5, sway: 1.2, isSided: true }),
  misses: feeling("Sog'inadi", { smile: -0.25, lift: 0.25, knit: 0.75, lids: 0.05, roll: 4.5, y: -4, x: -5, pitch: -2 }, { gaze: "aside", beats: [beat(1_700, 2_200, { x: 5, y: 5, smile: 0.26, pitch: 1.6 })], again: 6_000, breath: 1.6, isSided: true }),
  cares: feeling("Yupatadi", { smile: 0, lift: 0.21, knit: 0.64, lids: -0.01, roll: 4.4, near: 0.75, pitch: -1.6 }, { beats: [nod(1_100, 2.8, 900), nod(2_100, 1.8, 900), beat(3_500, 500, { lids: 0.63 })], again: 6_000, breath: 1.3, isSided: true }),
  forgives: feeling("Kechiradi", { smile: 0.31, lift: 0.07, knit: 0.22, lids: 0.09, roll: 3.4 }, { beats: [beat(0, 700, { smile: -0.72, lids: 0.41, y: -6, pitch: -2.5 }), beat(350, 900, { sink: 6, lift: 0.17 }), beat(1_900, 1_300, { smile: 0.26 })], breath: 1.4, isSided: true }),
  thanks: feeling("Minnatdor", { smile: 0.44, lift: 0.06, knit: 0.19, lids: 0 }, { beats: [beat(350, 1_150, { pitch: -6, lids: 0.68 }), beat(2_000, 900, { smile: 0.18, roll: 2.5 })], again: 6_400, isSided: true }),
  praises: feeling("Qoyil qoladi", { smile: 0.53, lift: 0.2, lids: -0.1, near: 0.4 }, { beats: [beat(100, 900, { open: 0.19, round: 0.35, lift: 0.13, lids: -0.17 }), nod(1_100, 4.2), nod(1_600, 2.8)], again: 4_600 }),
  proud: feeling("Faxrlanadi", { smile: 0.46, lift: 0.13, lids: -0.02, pitch: 3.6, sink: -4 }, { beats: [nod(1_200, 3.4, 800), beat(2_200, 900, { smile: 0.22 })], again: 5_000, breath: 1.4 }),
  rejoices: feeling("Sevinadi", { smile: 0.74, open: 0.27, lift: 0.24, lids: -0.12, near: 0.4, sink: -4 }, { laughs: 0.3, beats: [beat(300, 620, { roll: 4.5, pitch: 2 }), beat(850, 620, { roll: -4.5, pitch: 1.5 }), beat(1_500, 700, { pitch: -3 })], again: 3_000, isSided: true }),
  greets: feeling("Salomlashadi", { smile: 0.53, lift: 0.1, near: 0.4 }, { beats: [beat(0, 620, { lift: 0.27, pitch: 3, lids: -0.17 }), nod(520, 5, 620), beat(1_300, 1_100, { roll: 3.6 })], isSided: true }),
  leaves: feeling("Xayrlashadi", { smile: 0.41, lift: 0.06, knit: 0.19, roll: 3 }, { beats: [nod(250, 5, 800), beat(1_300, 900, { lids: 0.54, smile: 0.18 }), beat(2_300, 1_000, { roll: 2.6 })], breath: 1.3, isSided: true }),
  // --- startled
  surprised: feeling("Hayratlanadi", { smile: -0.07, open: 0.29, round: 0.5, lift: 0.3, lids: -0.14, pitch: 2, near: -0.3 }, { gaze: "fixed", fades: 2_300, beats: [beat(0, 760, { pitch: 3, sink: -6, lids: -0.24, lift: 0.2 }), beat(1_300, 1_500, { smile: 0.5, round: -0.5 })], sway: 0.6, blinks: 0.7 }),
  stunned: feeling("Hang-u mang", { smile: -0.22, open: 0.4, round: 0.4, lift: 0.32, lids: -0.16, near: -0.7, pitch: 1.5 }, { gaze: "fixed", fades: 3_600, beats: [beat(0, 900, { pitch: 3.5, sink: -8, lids: -0.24, lift: 0.2 }), beat(1_300, 260, { lids: 1.22 }), beat(1_650, 260, { lids: 1.22 })], sway: 0.5, blinks: 0.8, breath: 0.4 }),
  // --- hurt
  pouts: feeling("Arazlaydi", { smile: -0.83, round: 0.2, lift: -0.47, knit: 0.6, lids: 0, pitch: -3.6, yaw: 3.4, roll: -2.4, y: 3, sink: 3 }, { track: ["aggrieved", 1], gaze: "fixed", beats: [beat(1_500, 1_000, { x: 11, y: -4, yaw: 3 }), beat(3_100, 600, { smile: -0.04, sink: -4, lids: 0.23 })], again: 5_200, sway: 0.6, breath: 1.5, isSided: true }),
  sulks: feeling("Teskari qaraydi", { smile: -0.76, lift: -0.29, knit: 0.34, lids: 0.11, yaw: 7.6, roll: -3, pitch: 1.6, x: 9, y: -3, lean: 5, sink: 2 }, { gaze: "fixed", beats: [beat(1_900, 760, { x: -18, y: 4, lids: -0.1 }), beat(3_600, 700, { sink: -5, pitch: 2, smile: -0.07 }), beat(3_900, 800, { sink: 5, lids: 0.27 })], again: 5_600, sway: 0.5, breath: 1.6, isSided: true }),
  hurt: feeling("Xafa bo'ladi", { smile: -0.68, lift: 0.19, knit: 0.75, lids: 0.05, pitch: -4, roll: 3.4, y: -8, sink: 5 }, { gaze: "aside", beats: [beat(2_100, 1_500, { y: 11, lids: -0.15, pitch: 2 }), beat(4_300, 700, { lids: 0.54 })], again: 6_200, sway: 0.7, breath: 1.5, isSided: true }),
  sad: feeling("Ma'yus", { smile: -0.61, lift: 0.34, knit: 0.75, lids: 0.13, pitch: -5, roll: 4, y: -9, x: -3, sink: 7 }, { gaze: "aside", beats: [beat(1_500, 1_500, { sink: -7, lids: 0.11 }), beat(3_200, 1_100, { sink: 4, pitch: -1.4 })], again: 6_400, sway: 0.7, blinks: 0.8, breath: 1.8, isSided: true }),
  worries: feeling("Xavotirlanadi", { smile: -0.5, lift: 0.27, knit: 0.75, lids: -0.08, near: 0.6, roll: 2.6 }, { beats: [beat(1_000, 420, { x: -8 }), beat(1_450, 420, { x: 8 }), beat(2_600, 800, { smile: -0.25, lift: -0.13, knit: 0.11 })], again: 4_400, blinks: 1.7, sway: 1.2, isSided: true }),
  // --- angry
  angry: feeling("Jahli chiqadi", { smile: -0.68, lift: -0.72, knit: 0.56, lids: -0.07, pitch: -4, near: 1 }, { gaze: "fixed", beats: [beat(700, 420, { pitch: -2.4, near: 0.4 }), beat(1_900, 900, { lids: 0.14, sink: -5, open: 0.08 }), beat(2_800, 700, { sink: 4 })], again: 4_200, sway: 0.5, blinks: 0.7, breath: 1.9 }),
  furious: feeling("Qattiq g'azab", { smile: -0.54, lift: -0.72, knit: 0.75, lids: -0.08, open: 0.27, pitch: -2.4, near: 1.2 }, { gaze: "fixed", beats: [beat(300, 330, { pitch: -4.5 }), beat(900, 330, { pitch: -3.4 }), shaken(1_900, 3.4), beat(3_300, 800, { sink: -7, lids: 0.27, open: -0.2 })], again: 4_800, sway: 0.7, blinks: 0.7, breath: 2.2 }),
  scolds: feeling("Koyiydi", { smile: -0.54, lift: -0.54, knit: 0.45, skew: 0.17, lids: -0.09, pitch: -2.2, near: 0.5 }, { track: ["talking", 0.5], gaze: "fixed", beats: [shaken(400, 4), nod(2_200, 3.4)], again: 4_400, sway: 0.6 }),
  strict: feeling("Jiddiy", { smile: -0.47, lift: -0.47, knit: 0.22, lids: -0.06, pitch: -1 }, { gaze: "fixed", beats: [beat(1_500, 900, { skew: 0.39, pitch: 1.2 })], again: 5_200, sway: 0.4, blinks: 0.7 }),
  refuses: feeling("Yo'q deydi", { smile: -0.43, lift: -0.25, knit: 0.22, lids: 0 }, { beats: [shaken(100, 6.5), beat(200, 900, { lids: 0.36 })], again: 3_200, sway: 0.4 }),
  annoyed: feeling("Ensasi qotadi", { smile: -0.54, smirk: 0.2, lids: 0.16, skew: 0.17, roll: -3, lift: -0.22, knit: 0.15 }, { gaze: "fixed", beats: [beat(350, 480, { x: -10, y: 9, lids: -0.26 }), beat(650, 560, { x: 2, y: 13, lids: -0.34, pitch: 2.5 }), beat(1_000, 560, { x: 11, y: 8, lids: -0.17, yaw: 3 }), beat(1_700, 900, { sink: 5, lids: 0.27 })], again: 4_600, sway: 0.6, breath: 1.6, isSided: true }),
  // --- playful
  shy: feeling("Uyaladi", { smile: 0.41, lift: 0.15, knit: 0.3, lids: 0.08, roll: 3, sink: -4 }, { track: ["shy", 1.1], gaze: "aside", beats: [beat(500, 2_000, { y: -9, x: 6, lids: 0.14 }), beat(2_900, 800, { y: 6, x: -3, smile: 0.18 })], again: 4_600, blinks: 1.5, isSided: true }),
  boasts: feeling("Maqtanadi", { smile: 0.3, smirk: 0.26, skew: 0.24, lids: -0.02, pitch: 5, roll: -2.6, sink: -4, lift: 0.15 }, { gaze: "fixed", beats: [beat(1_200, 460, { lift: 0.21 }), beat(1_750, 460, { lift: 0.21 })], again: 4_000, sway: 0.8, breath: 1.4, isSided: true }),
  whispers: feeling("Shivirlaydi", { smile: 0.09, round: 0.2, open: 0.06, lift: 0.21, lids: -0.1, near: 1.6, pitch: -2, roll: 3.6 }, { beats: [beat(150, 520, { x: 12, yaw: 2.6 }), beat(620, 480, { x: -12, yaw: -2.6 }), beat(2_300, 700, { lift: 0.13, smile: 0.3 })], again: 5_000, sway: 0.6, breath: 0.6, isSided: true }),
  teases: feeling("Hazillashadi", { smile: 0.36, smirk: 0.3, skew: 0.28, lids: -0.08, roll: -4, x: 3, yaw: 3, lift: 0.04 }, { beats: [beat(1_100, 420, { lift: 0.23 }), beat(1_600, 420, { lift: 0.23 }), beat(2_600, 900, { smile: 0.3, lids: 0.11 })], again: 4_200, sway: 1.2, isSided: true }),
  bored: feeling("Zerikadi", { smile: -0.47, smirk: 0.16, lids: 0.32, roll: 6, pitch: -1.6, y: 2, sink: 6, lift: -0.07 }, { gaze: "aside", beats: [beat(1_200, 1_100, { x: 11, y: 5, yaw: 3 }), beat(3_000, 900, { sink: -7, open: 0.08 }), beat(3_800, 1_100, { sink: 5, round: 0.35, open: 0.06, lids: 0.18 })], again: 6_000, blinks: 0.7, breath: 1.6, isSided: true }),
  yawns: feeling("Uyqusi keladi", { smile: -0.43, lids: 0.41, roll: 4.5, pitch: -2, sink: 4 }, { gaze: "fixed", beats: [beat(500, 2_100, { open: 0.78, round: 0.42, lids: 0.45, pitch: 5.5, lift: 0.25, sink: -9 }), beat(3_300, 600, { lids: 0.45 })], again: 7_000, blinks: 0.7, breath: 1.7, isSided: true }),
  // --- only under the face that the server sends to those the superadmin has marked as grown up
  flirts: feeling("Noz qiladi", { smile: 0.31, smirk: 0.29, lids: 0.1, yaw: 5.4, roll: -4, x: -7, y: 1 }, { gaze: "fixed", beats: [beat(1_500, 420, { lids: 0.5 }), beat(1_700, 1_500, { smile: 0.22, skew: 0.28 })], again: 4_600, breath: 1.3, isSided: true }),
  winks: feeling("Ko'z qisadi", { smile: 0.41, smirk: 0.26, lids: -0.04, roll: -3 }, { beats: [beat(500, 460, { wink: 1.05, smirk: 0.23, roll: -2.6, lift: -0.14 }), beat(1_300, 1_200, { smile: 0.22 })], again: 4_800 }),
  kisses: feeling("Havoiy bo'sa", { smile: 0.3, lids: 0.16, roll: 3.6, near: 0.6 }, { beats: [beat(350, 950, { round: 1.15, smile: -0.5, lids: 0.45, near: 0.7, pitch: -1.5 }), beat(1_400, 1_600, { smile: 0.26, open: 0.06, lift: 0.1 })], again: 5_000, isSided: true }),
});

/** Never shown to anybody but those marked as grown up. */
export const FOR_GROWN_UPS = Object.freeze(["flirts", "winks", "kisses"]);
