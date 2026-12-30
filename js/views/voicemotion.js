// What moves with a voice, once a frame: the threads beside the microphone,
// the ring around it while the learner speaks, the teacher's mouth while the
// teacher does. Runs only while somebody is speaking, and touches only the
// parts that move: a value set on the whole drawing would make the browser
// work out every part of it again.

import { PHASE } from "../core/talk.js";
import { createEnvelope, loudness } from "../core/wave.js";
import { reducedMotion } from "../lib/motion.js";
import { livingOf } from "./tutorface.js";

const LONGEST_FRAME_MS = 100;
const RING_SWELL = 0.16;
const LIFT_PX = 7;
/** A man who hopped as high as a teapot would look like a puppet. */
const MAN_LIFT_PX = 2;
/** A mouth drawn in fewer steps looks the same and costs half. */
const MOUTH_STEP = 0.08;

/** The parts that speak: the lips, and Yovuz's whole head, which nods with them. */
function mouthOf(face) {
  const lips = face.querySelectorAll(".mouth .open, .mouth .laugh, .skull");
  const pose = face.querySelector(".pose");
  const lift = face.classList.contains("strict") ? MAN_LIFT_PX : LIFT_PX;
  let shown = 0;
  return (value) => {
    const step = Math.round(value / MOUTH_STEP) * MOUTH_STEP;
    if (step === shown) return;
    shown = step;
    for (const lip of lips) lip.style.setProperty("--say", step.toFixed(2));
    pose.style.translate = step === 0 ? "" : `0 ${(-step * lift).toFixed(1)}px`;
  };
}

/**
 * @param {{ face: HTMLElement, ring: HTMLElement, wave: ReturnType<typeof import("./silkwave.js").silkWave>, level: () => number, mouth: () => import("../core/liveliness.js").Shape }} parts
 *   mouth: the lips that the teacher's voice asks for at this moment
 * @returns {{ follow: (phase: string) => void, stop: () => void }}
 */
export function voiceMotion({ face, ring, wave, level, mouth }) {
  const isStill = reducedMotion();
  const smooth = createEnvelope();
  const living = livingOf(face);
  const moveMouth = living ? living.utter : mouthOf(face);
  let phase = "";
  let frame = 0;
  let last = 0;

  function draw(value, ms) {
    const isMoving = wave.move(value, ms);
    if (phase === PHASE.listening) {
      ring.style.transform = `scale(${(1 + value * RING_SWELL).toFixed(3)})`;
      living?.hear(value);
    } else if (phase === PHASE.speaking) moveMouth(value, mouth());
    else moveMouth(0);
    return isMoving;
  }

  function step(now) {
    const ms = Math.min(LONGEST_FRAME_MS, now - last);
    last = now;
    const isVoice = phase === PHASE.listening || phase === PHASE.speaking;
    const sound = isVoice ? level() : 0; // asked for even when nothing may move: a recording learns from it whether anybody spoke
    const isMoving = !isStill && draw(smooth(loudness(sound), ms), ms);
    frame = isVoice || isMoving ? requestAnimationFrame(step) : 0;
  }

  return {
    follow(next) {
      if (phase === next) return;
      phase = next;
      if (phase !== PHASE.listening) ring.style.transform = "";
      if (phase !== PHASE.speaking) moveMouth(0);
      if (frame !== 0) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = -1; // whoever still follows starts nothing
    },
  };
}
