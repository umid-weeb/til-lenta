// The three teachers as the app knows them: the name they share, their moods, the face each comes
// in with, and what each face says in words.

/** One teacher in three moods: the name they give when asked for it, as in backend/tutor/characters.js. */
export const TEACHER_NAME = "Ruskiy Puskiy";
export const TEACHER_NAMES = Object.freeze({ kind: "Mehribon", strict: "Yovuz", joker: "Hazilkash" });
export const FIRST_FACES = Object.freeze({ kind: "smile", strict: "smirk", joker: "grin" });

/** Shown for a moment after the teacher's name: the drawing itself is not read out to somebody who cannot see it. */
export const REACTIONS = Object.freeze({
  smirk: "kinoya qilyapti", cross: "qovog'ini soldi", furious: "jahli chiqdi", offended: "arazladi", pleased: "tan oldi",
  smile: "jilmaydi", grin: "ko'z qisdi", proud: "quvonib ketdi", caring: "seni tushunyapti",
  laugh: "kulib yubordi", serious: "jiddiy tortdi", surprised: "hayron qoldi",
});
