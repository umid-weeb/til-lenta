// How a living face moves from one moment to the next. A feeling (core/feeling.js)
// says how the face is held; here it is given a body: the eyes arrive first,
// then the brows and the lips, the head last; they never stand quite still,
// they stay with whoever is looked at while the head turns, and they blink.
// Numbers in, numbers out; lib/livingstage.js draws them.

import { TRACKS, TRACK_FPS } from "./headtracks.js";

const TURN = Math.PI * 2;
/** How quickly each part goes where it is wanted, and whether it swings a little beyond (less than 1). */
const PACE = Object.freeze({
  x: [62, 1], y: [62, 1], open: [30, 1], round: [22, 1], smile: [11, 0.95], smirk: [9, 1], lift: [14, 0.92], knit: [11, 1], skew: [10, 1], lids: [20, 1], wink: [26, 1],
  yaw: [7.5, 0.82], pitch: [8.5, 0.8], roll: [6, 0.84], lean: [3.6, 0.9], tilt: [4.4, 0.88], near: [4, 0.95], sink: [5.5, 0.9], heat: [1.7, 1],
});
const PARTS = Object.freeze(Object.keys(PACE));
/** How far a face may go, unless a figure says otherwise: less than the drawn positions allow. Beyond it nobody looks like themself any more, but like a mask. */
const BOUNDS = Object.freeze({
  smile: [-0.85, 0.82], smirk: [-0.5, 0.5], open: [0, 1.05], round: [0, 1], lift: [-0.78, 0.58], knit: [0, 0.85], skew: [-0.45, 0.45], lids: [-0.42, 1], wink: [0, 2],
  x: [-13, 13], y: [-12, 12], yaw: [-10, 10], pitch: [-8, 7.5], roll: [-9, 9], lean: [-14, 14], tilt: [-2.2, 2.2], near: [-1, 2], sink: [-13, 13], heat: [0, 1],
});
const SIDED = Object.freeze(["yaw", "roll", "x", "skew", "smirk", "lean"]);
const LONGEST_STEP_MS = 12;
/** Nobody's head moves alone: for every degree of it the shoulders tilt so many degrees, and go so many pixels to the side and down. */
const FOLLOWS = Object.freeze({ tilt: 0.21, lean: 0.55, sink: -0.35 });

/** The lids close faster than they open. */
const CLOSING_MS = 80;
const SHUT_MS = 30;
const OPENING_MS = 170;
const BLINK_MS = CLOSING_MS + SHUT_MS + OPENING_MS;
const BETWEEN_BLINKS = Object.freeze({ least: 1_700, more: 3_600 });
const TWICE = 0.14;

/** While the head turns the eyes stay where they were looking: so much for every degree. */
const HELD_GAZE = Object.freeze({ x: 0.62, y: 0.5 });
const GAZES = Object.freeze({
  you: { least: 500, more: 1_500, wide: [1.5, 0.9], away: 0.1, far: [8, 4] },
  aside: { least: 700, more: 1_600, wide: [2, 1.2], away: 0.3, far: [7, 5] },
  inward: { least: 350, more: 1_000, wide: [3.4, 2.4], away: 0, far: [0, 0] },
  fixed: { least: 700, more: 1_700, wide: [0.9, 0.5], away: 0, far: [0, 0] },
});

const LAUGH_HZ = 4.7;
const LAUGH_MS = 1_500;
const CATCHES_BREATH_MS = 520;
const BREATH = Object.freeze({ awake: { ms: 3_700, px: 3.4 }, asleep: { ms: 5_600, px: 5.5 } });
const ASLEEP = Object.freeze({ smile: 0.1, pitch: -5, roll: 5, sink: 5 });
/** How much of a feeling is left once it has faded. */
const TRACE = 0.4;
const VOICE = 0.1;
/** Lips that nobody speaks with and the depth of the breath change slowly, in milliseconds. */
const SETTLES = Object.freeze({ lips: 110, breath: 1_100 });
/** Between two flashes of the brows or two nods that a stressed word brings. */
const STRESS = Object.freeze({ least: 620, over: 0.17, lasts: 380 });

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const smooth = (part) => { const p = clamp(part, 0, 1); return p * p * (3 - 2 * p); };
const eased = (value, goal, ms, slowness) => goal + (value - goal) * Math.exp(-ms / slowness);
/** Waves that never fall into one rhythm. */
const wander = (now, ms, phase) => (Math.sin((now / ms) * TURN + phase) + 0.6 * Math.sin((now / (ms * 0.618)) * TURN + phase * 2.3) + 0.3 * Math.sin((now / (ms * 0.27)) * TURN + phase * 5.1)) / 1.9;
/** A movement grows, stays and goes: 0 before and after, 1 in its middle. */
export const swell = (part) => (part <= 0 || part >= 1 ? 0 : smooth(part / 0.38) * (1 - smooth((part - 0.55) / 0.45)));

/** The body of whoever holds the head so. Its springs are slower than those of the head: it comes after. */
const withShoulders = (face) => ({ ...face, tilt: (face.roll ?? 0) * FOLLOWS.tilt, lean: (face.lean ?? 0) + (face.yaw ?? 0) * FOLLOWS.lean, sink: (face.sink ?? 0) + (face.pitch ?? 0) * FOLLOWS.sink });

/** How far the lids are down, so many milliseconds after a blink began. */
export function lidsAt(ms) {
  if (ms < 0 || ms >= BLINK_MS) return 0;
  if (ms < CLOSING_MS) return smooth(ms / CLOSING_MS);
  if (ms < CLOSING_MS + SHUT_MS) return 1;
  return 1 - smooth((ms - CLOSING_MS - SHUT_MS) / OPENING_MS);
}

/** Where a recorded head was at a moment; a recording that is too short is played there and back. */
export function trackAt(name, part, ms) {
  const values = TRACKS[name][part];
  const last = values.length - 1;
  const place = Math.abs((((ms / 1000) * TRACK_FPS + last) % (2 * last)) - last);
  const low = Math.min(last - 1, Math.floor(place));
  return values[low] + (values[low + 1] - values[low]) * (place - low);
}
const middleOf = Object.fromEntries(Object.entries(TRACKS).map(([name, parts]) => [name, Object.fromEntries(Object.entries(parts).map(([part, values]) => [part, values.reduce((sum, value) => sum + value, 0) / values.length]))]));

/** Parts of a face added up. */
function plus(face, more, share = 1) {
  const sum = { ...face };
  for (const [part, value] of Object.entries(more)) sum[part] = (sum[part] ?? 0) + value * share;
  return sum;
}

/** A spring for every part: it is pulled to its place and has a weight, so nothing starts or stops at once. */
function createSprings(bounds) {
  const at = Object.fromEntries(PARTS.map((part) => [part, 0]));
  const speed = Object.fromEntries(PARTS.map((part) => [part, 0]));
  function pull(part, goal, seconds) {
    const [quick, damped] = PACE[part];
    speed[part] += (quick * quick * (goal - at[part]) - 2 * damped * quick * speed[part]) * seconds;
    at[part] += speed[part] * seconds;
  }
  return (goals, ms) => {
    const steps = Math.max(1, Math.ceil(ms / LONGEST_STEP_MS));
    for (let step = 0; step < steps; step += 1) for (const part of PARTS) pull(part, clamp(goals[part] ?? 0, ...bounds[part]), ms / steps / 1000);
    return { ...at };
  };
}

/** Eyes that rest on something, leap a little, and now and then look away. */
function createGaze(random) {
  let until = 0;
  let at = { x: 0, y: 0 };
  return (now, kind, isStill) => {
    if (now < until) return at;
    const { least, more, wide, away, far } = GAZES[kind];
    const isAway = !isStill && random() < away;
    until = now + (isAway ? 420 + random() * 700 : least + random() * more);
    const some = () => random() * 2 - 1;
    at = isAway ? { x: Math.sign(some()) * far[0] * (0.6 + random() * 0.4), y: some() * far[1] } : { x: some() * wide[0], y: some() * wide[1] };
    return at;
  };
}

function createBlinks(random) {
  let begins = 700 + random() * BETWEEN_BLINKS.more;
  return {
    now(now, often) {
      if (often === 0) begins = Math.max(begins, now + 300);
      const since = now - begins;
      if (since >= BLINK_MS) begins = now + (random() < TWICE ? 90 : (BETWEEN_BLINKS.least + random() * BETWEEN_BLINKS.more) / Math.max(0.2, often));
      return lidsAt(since);
    },
    /** People blink when something changes, and when they look elsewhere. */
    soon(now) {
      if (now < begins) begins = Math.min(begins, now + 60);
    },
  };
}

const STILL = Object.freeze({ shake: 0, isCatchingBreath: false });
/** Laughter comes in bursts, each weaker towards its end, with a breath between them. 0 to 1. */
function laughterAt(ms) {
  const round = ms % (LAUGH_MS + CATCHES_BREATH_MS);
  if (round > LAUGH_MS) return { shake: 0, isCatchingBreath: true };
  const strength = smooth(round / 160) * (1 - 0.65 * (round / LAUGH_MS));
  return { shake: strength * (0.5 - 0.5 * Math.cos((ms / 1000) * LAUGH_HZ * TURN)), isCatchingBreath: false };
}

/** What the voice does to the face: the lips take its shapes, the head goes with it, a stressed word lifts the brows. */
function createSpeaking(random) {
  let active = 0;
  let slow = 0;
  let last = 0;
  let stress = { at: -Infinity, share: 0, isNod: false };
  return (now, ms, { open, round, wide }) => {
    active = eased(active, open > VOICE ? 1 : 0, ms, open > VOICE ? 90 : 340);
    slow = eased(slow, open, ms, 260);
    const isStressed = open - slow > STRESS.over && open > last && now - stress.at > STRESS.least;
    if (isStressed) stress = { at: now, share: 0.45 + random() * 0.55, isNod: random() < 0.62 };
    last = open;
    const accent = swell((now - stress.at) / STRESS.lasts) * stress.share;
    return { active, open, round, wide, brows: stress.isNod ? accent * 0.12 : accent * 0.5, dip: stress.isNod ? accent * 3.6 : accent * -1 };
  };
}

/**
 * @typedef {{ open: number, round: number, wide: number }} Shape  the mouth a sound asks for, each 0 to 1 (core/mouthshape.js)
 * @typedef {Record<string, number>} Face  the numbers that core/feeling.js explains, and `breath` in pixels
 * @typedef {{ feelings: Record<string, object>, bounds?: Record<string, [number, number]> }} Nature  what a figure can feel ("calm" among them), and how far each part of its face may go where that differs from others
 * @param {Nature} nature
 * @param {{ random?: () => number }} [chance]
 */
export function createBody({ feelings, bounds }, { random = Math.random } = {}) {
  const limits = { ...BOUNDS, ...bounds };
  const phases = Array.from({ length: 8 }, () => random() * TURN);
  const springs = createSprings(limits);
  const gaze = createGaze(random);
  const blinks = createBlinks(random);
  const speaking = createSpeaking(random);
  let now = 0;
  let name = "calm";
  let mood = { began: 0, side: 1, strength: 1, pace: 1 };
  let nodAt = -Infinity;
  let depth = 1;
  let lips = { open: 0, round: 0 };

  function become(next) {
    if (next === name) return;
    name = next;
    mood = { began: now, side: feelings[next].isSided && random() < 0.5 ? -1 : 1, strength: 0.88 + random() * 0.24, pace: 0.9 + random() * 0.22 };
    if (feelings[next].blinks > 0 && random() < 0.6) blinks.soon(now);
  }

  /** How the feeling is held now, with what it does at this moment. */
  function held(emotion) {
    const since = now - mood.began;
    const isFading = emotion.fades > 0;
    const left = isFading ? 1 - (1 - TRACE) * smooth((since - emotion.fades) / 1_400) : 1 + 0.12 * Math.exp(-since / 900);
    const time = since / mood.pace;
    const round = emotion.again > 0 ? time % emotion.again : time;
    const face = emotion.beats.reduce((sum, { at, lasts, face: more }) => plus(sum, more, swell((round - at) / lasts) * mood.strength * (isFading ? left : 1)), plus({}, emotion.face, left));
    return Object.fromEntries(Object.entries(face).map(([part, value]) => [part, SIDED.includes(part) ? value * mood.side : value]));
  }

  /** A head that nobody moves on purpose still wanders, and one that speaks goes with the words. */
  function carried(emotion, speech) {
    const sway = emotion.sway;
    const drift = { yaw: wander(now, 6_900, phases[0]) * 1.3 * sway, pitch: wander(now, 5_300, phases[1]) * 0.9 * sway, roll: wander(now, 8_700, phases[2]) * 1.5 * sway, lean: wander(now, 9_800, phases[3]) * 5 * sway, near: wander(now, 11_000, phases[4]) * 0.18 * sway };
    const [track, share] = emotion.track ?? ["talking", 0.55];
    const isTalk = track === "talking";
    const much = share * (isTalk ? speech.active * 0.62 : 1) * mood.strength;
    const ms = isTalk ? now : now - mood.began;
    const way = (part) => (trackAt(track, part, ms) - (isTalk ? middleOf[track][part] : 0)) * much;
    return plus(drift, { yaw: way("yaw") * mood.side, pitch: way("pitch") * (isTalk ? 0.6 : 1), roll: way("roll") * mood.side * (isTalk ? 0.7 : 1) });
  }

  /** "Mhm": two small dips while the learner is speaking. */
  function agreeing(heard) {
    if (heard > 0.18 && now - nodAt > 2_400 && random() < 0.02) nodAt = now;
    return -(swell((now - nodAt) / 430) * 3.2 + swell((now - nodAt - 380) / 400) * 1.8);
  }

  /** The lips belong to the words while there are any, and to the feeling otherwise. */
  function mouthOf(face, speech, laughter, ms) {
    const own = 1 - speech.active;
    const smile = face.smile ?? 0;
    const wanted = (face.open ?? 0) * (1 - 0.45 * laughter.shake) - (laughter.isCatchingBreath ? 0.2 : 0);
    lips = { open: eased(lips.open, wanted, ms, SETTLES.lips), round: eased(lips.round, face.round ?? 0, ms, SETTLES.lips) };
    return {
      open: speech.open * 0.86 * speech.active + lips.open * own,
      round: speech.round * speech.active + lips.round * own,
      smile: smile * (own + 0.62 * speech.active) + speech.active * (-0.16 + 0.32 * speech.wide - 0.3 * speech.round),
    };
  }

  function awake(emotion, voice, heard, ms) {
    const speech = speaking(now, ms, voice);
    const laughs = emotion.laughs * (1 - 0.6 * speech.active);
    const laughter = laughs > 0 ? laughterAt(now - mood.began) : STILL;
    depth = eased(depth, emotion.breath * (1 - 0.35 * speech.active), ms, SETTLES.breath);
    const shake = laughter.shake * laughs;
    const face = plus(held(emotion), carried(emotion, speech));
    const look = gaze(now, emotion.gaze, speech.active < 0.3 && heard > 0);
    const squint = 0.12 * clamp((face.smile ?? 0) - 0.4, 0, 1);
    return {
      goals: withShoulders({
        ...face, ...mouthOf(face, speech, laughter, ms),
        lift: (face.lift ?? 0) + speech.brows, lids: (face.lids ?? 0) + squint,
        x: (face.x ?? 0) + look.x - HELD_GAZE.x * (face.yaw ?? 0), y: (face.y ?? 0) + look.y - HELD_GAZE.y * (face.pitch ?? 0),
        pitch: (face.pitch ?? 0) - speech.dip + agreeing(heard) + shake * 1.8, sink: (face.sink ?? 0) - shake * 5,
      }),
      blink: blinks.now(now, emotion.blinks),
    };
  }

  /** In and out, the way in shorter than the way out. */
  function breathing({ ms, px }) {
    const part = (now % ms) / ms;
    return (part < 0.42 ? smooth(part / 0.42) : 1 - smooth((part - 0.42) / 0.58)) * px * (0.6 + 0.4 * depth);
  }

  return {
    /** What is felt from now on. @param {string} next  a name among the feelings */
    become,
    /**
     * @param {number} ms  since the last step
     * @param {{ voice: Shape, heard: number, isAsleep: boolean }} seen  heard: how loud the learner is, 0 to 1
     * @returns {Face}
     */
    step(ms, { voice, heard, isAsleep }) {
      now += ms;
      if (isAsleep) {
        depth = eased(depth, 1, ms, SETTLES.breath);
        return { ...springs(withShoulders(ASLEEP), ms), lids: 1, open: 0, breath: breathing(BREATH.asleep) };
      }
      const { goals, blink } = awake(feelings[name], voice, heard, ms);
      const face = springs(goals, ms);
      return { ...face, lids: clamp(face.lids + (1 - face.lids) * blink, ...limits.lids), wink: clamp(face.wink, ...limits.wink), breath: breathing(BREATH.awake) };
    },
  };
}

/**
 * A feeling at its height, without any movement: for those who asked their device for stillness.
 * @param {Nature} nature
 * @param {string} name
 * @returns {Face}
 */
export function stillFace({ feelings, bounds }, name) {
  const limits = { ...BOUNDS, ...bounds };
  const face = withShoulders(feelings[name].face);
  const held = Object.fromEntries(PARTS.map((part) => [part, clamp(face[part] ?? 0, ...limits[part])]));
  return { ...held, breath: 0 };
}

/**
 * Somebody who sleeps, without any movement.
 * @param {Nature} nature
 * @returns {Face}
 */
export function sleepingFace(nature) {
  return { ...stillFace(nature, "calm"), ...withShoulders(ASLEEP), lids: 1, open: 0 };
}
