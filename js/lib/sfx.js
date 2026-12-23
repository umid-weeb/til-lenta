// Small synthesized sounds for the build exercises: a rising note for every
// piece that lands, a low knock for a slip, a short figure when the line is
// whole. A device without Web Audio simply stays silent.

const BASE_HZ = 392;
const SEMITONES_PER_OCTAVE = 12;
/** A pentatonic climb: each piece that lands sounds one step higher. */
const CLIMB = Object.freeze([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]);
const WOVEN_FIGURE = Object.freeze([0, 7, 12]);
const WOVEN_STEP_S = 0.07;
const SLIP_SEMITONES = -17;
const VOLUME = 0.07;
const ATTACK_S = 0.008;
const SILENT = 0.0001;

let context = null;

function audio() {
  const AudioCtor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!AudioCtor) return null;
  context ??= new AudioCtor();
  // A browser keeps the context asleep until a tap, and a phone call puts it to sleep
  // again; every sound here follows a tap. If it refuses to wake, the exercise goes on without sound.
  if (context.state !== "running") context.resume().catch(() => {});
  return context;
}

function note(semitones, { delay = 0, length = 0.12, type = "triangle", volume = VOLUME } = {}) {
  const output = audio();
  if (!output) return;
  const start = output.currentTime + delay;
  const voice = output.createOscillator();
  const level = output.createGain();
  voice.type = type;
  voice.frequency.value = BASE_HZ * 2 ** (semitones / SEMITONES_PER_OCTAVE);
  level.gain.setValueAtTime(0, start);
  level.gain.linearRampToValueAtTime(volume, start + ATTACK_S);
  level.gain.exponentialRampToValueAtTime(SILENT, start + length);
  // Two calls, not a chain: older Safari's connect() returns nothing.
  voice.connect(level);
  level.connect(output.destination);
  voice.start(start);
  voice.stop(start + length + ATTACK_S);
}

/** @param {number} step  how many pieces were already in place */
export function playPlace(step) {
  note(CLIMB[Math.min(step, CLIMB.length - 1)]);
}

export function playSlip() {
  note(SLIP_SEMITONES, { length: 0.16, type: "sine", volume: VOLUME * 1.5 });
}

export function playWoven() {
  WOVEN_FIGURE.forEach((semitones, at) => note(semitones, { delay: at * WOVEN_STEP_S, length: 0.24 }));
}
