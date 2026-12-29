// How Mehribon moves from one moment to the next: she breathes, blinks, nods,
// and speaks. Numbers in, numbers out; lib/livingstage.js bends the picture by
// them. Lengths are pixels of the pose's frame, turns are radians.

/** The lids close faster than they open. */
const CLOSING_MS = 75;
const SHUT_MS = 35;
const OPENING_MS = 150;
const BLINK_MS = CLOSING_MS + SHUT_MS + OPENING_MS;
const BETWEEN_BLINKS = Object.freeze({ least: 2_000, more: 3_400 });
const TWICE = 0.16;

const WIDEST_MOUTH = 13;
const QUIET = 0.07;
const LIPS = Object.freeze({ full: 1, soft: 0.55, none: 0 });
const BREATH = Object.freeze({ awake: { ms: 3_800, px: 3.4 }, asleep: { ms: 5_600, px: 5.5 } });
const ASLEEP_HEAD = Object.freeze({ tilt: 0.09, x: 0, y: 9 });
const TURN = Math.PI * 2;

/** What each mood does to the head: how far it hangs to a side, and how it is held. */
const BEARING = Object.freeze({
  talking: { tilt: 0, y: 0 }, thinking: { tilt: 0.035, y: 0 }, pouting: { tilt: -0.05, y: 5 }, caring: { tilt: 0.03, y: 3 }, laughing: { tilt: 0, y: -3 },
});

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
/** Towards a goal by the same share every so many milliseconds, whatever the frame rate. */
const eased = (value, goal, ms, slowness) => goal + (value - goal) * Math.exp(-ms / slowness);

/** How far the lids are down, so many milliseconds after a blink began. */
export function lidsAt(ms) {
  if (ms < 0 || ms >= BLINK_MS) return 0;
  if (ms < CLOSING_MS) return ms / CLOSING_MS;
  if (ms < CLOSING_MS + SHUT_MS) return 1;
  const open = (ms - CLOSING_MS - SHUT_MS) / OPENING_MS;
  return 1 - open * open * (3 - 2 * open);
}

/** Waves that never fall into one rhythm. */
const wander = (now, ms, phase) => (Math.sin((now / ms) * TURN + phase) + 0.6 * Math.sin((now / (ms * 1.618)) * TURN + phase * 2.3)) / 1.6;

/**
 * @typedef {{ lids: number, open: number, narrow: number, tilt: number, x: number, y: number, breath: number, lean: number, hands: [number, number] }} Motion
 * @param {{ random?: () => number }} [chance]
 */
export function createBody({ random = Math.random } = {}) {
  const phases = [random() * TURN, random() * TURN, random() * TURN];
  let now = 0;
  let blinkAt = 900 + random() * BETWEEN_BLINKS.more;
  let voice = 0;
  let stress = 0; // the voice, slower: what the head and the hands follow
  let wasQuiet = true;
  let side = 1;
  let narrow = 0;
  let narrowGoal = 0;
  let bearing = { tilt: 0, y: 0 };
  let nodAt = -Infinity;
  let waveUntil = 0;

  function speak(ms, level) {
    voice = eased(voice, level, ms, level > voice ? 18 : 42);
    stress = eased(stress, level, ms, 170);
    const isQuiet = voice < QUIET * 2;
    if (wasQuiet && !isQuiet) { // a new syllable: another shape of the lips, and now and then the head goes to the other side
      narrowGoal = random() * 0.17 - 0.03;
      if (random() < 0.3) side = -side;
    }
    wasQuiet = isQuiet;
    narrow = eased(narrow, isQuiet ? 0 : narrowGoal, ms, 60);
  }

  function lids(isAsleep) {
    if (isAsleep) return 1;
    const since = now - blinkAt;
    if (since >= BLINK_MS) blinkAt = now + (random() < TWICE ? 120 : BETWEEN_BLINKS.least + random() * BETWEEN_BLINKS.more);
    return lidsAt(since);
  }

  /** "Mhm": two small dips while the learner is speaking. */
  function nod(heard) {
    if (heard > 0.18 && now - nodAt > 2_600 && random() < 0.02) nodAt = now;
    const part = (now - nodAt) / 900;
    return part < 1 ? Math.sin(part * TURN) ** 2 * 6 * (1 - part * 0.5) : 0;
  }

  return {
    /** The lids come down now: a change of the picture hides behind them. */
    blink() {
      if (now - blinkAt < 0 || now - blinkAt >= BLINK_MS) blinkAt = now;
    },
    /** The free hand waves for a moment. */
    wave(ms) {
      waveUntil = now + ms;
    },
    /**
     * @param {number} ms  since the last step
     * @param {{ mood: string, lips: string, voice: number, heard: number, isAsleep: boolean }} seen  voice, heard: 0 to 1
     * @returns {Motion}
     */
    step(ms, { mood, lips, voice: level, heard, isAsleep }) {
      now += ms;
      speak(ms, clamp(level, 0, 1));
      const goal = isAsleep ? ASLEEP_HEAD : BEARING[mood] ?? BEARING.talking;
      bearing = { tilt: eased(bearing.tilt, goal.tilt, ms, 260), y: eased(bearing.y, goal.y, ms, 260) };
      const breathing = isAsleep ? BREATH.asleep : BREATH.awake;
      const shake = mood === "laughing" ? Math.sin((now / 190) * TURN) * Math.min(1, stress * 2.2) : 0;
      const waving = now < waveUntil ? Math.sin((now / 420) * TURN) * 0.07 : 0;
      const gesture = stress * 0.075 * side;
      return {
        lids: lids(isAsleep),
        open: clamp((voice - QUIET) / (1 - QUIET), 0, 1) ** 0.85 * WIDEST_MOUTH * LIPS[lips],
        narrow,
        tilt: bearing.tilt + (isAsleep ? 0 : wander(now, 5_200, phases[0]) * 0.014) + stress * 0.03 * side,
        x: isAsleep ? 0 : wander(now, 7_100, phases[1]) * 3 + stress * 3 * side,
        y: bearing.y + stress * 5 + shake * 2.2 + (isAsleep ? 0 : nod(heard)),
        breath: (0.5 - 0.5 * Math.cos((now / breathing.ms) * TURN)) * breathing.px + shake * 1.6,
        lean: isAsleep ? 0 : wander(now, 8_300, phases[2]) * 6,
        hands: [waving + gesture + wander(now, 4_300, phases[1]) * 0.012, -gesture * 0.9 + wander(now, 4_900, phases[2]) * 0.012],
      };
    },
  };
}
