// The learner's side of the talk: how a press of the button is read, and what
// happens to the microphone. At most one line is recorded at a time, and the
// microphone is let go whichever way the line ends.

import { PHASE } from "./talk.js";

/** A press shorter than this is a tap: recording goes on until the next one. */
export const TAP_MS = 320;

/**
 * Hold to speak, as with a walkie-talkie; or tap to start and tap to finish.
 * @param {{ onStart: () => void, onFinish: () => void, onGiveUp: () => void, isActive: () => boolean, onTapped?: () => void, now?: () => number }} actions
 *   isActive: whether a recording is going on; onGiveUp: held and let go while there was none; onTapped: let go at once
 */
export function createPress({ onStart, onFinish, onGiveUp, isActive, onTapped = () => {}, now = () => performance.now() }) {
  let pressedAt = 0;
  let isHeld = false;
  return {
    down() {
      if (isHeld) return;
      if (isActive()) {
        onFinish(); // the second tap
        return;
      }
      isHeld = true;
      pressedAt = now();
      onStart();
    },
    up() {
      if (!isHeld) return;
      isHeld = false;
      if (now() - pressedAt < TAP_MS) {
        onTapped();
        return;
      }
      if (isActive()) onFinish();
      else onGiveUp(); // spoken and let go before the microphone had opened
    },
    /** Pressed by a key or a screen reader: there is nothing to hold. */
    tap() {
      this.down();
      if (!isHeld) return;
      isHeld = false;
      onTapped();
    },
    /** The end of this press will not be told: the page went out of sight. */
    forget() {
      isHeld = false;
    },
  };
}

/**
 * @param {{
 *   start: () => Promise<{ stop: () => Promise<object>, cancel: () => void }>,
 *   maxMs: number,
 *   onPhase: (phase: string) => void,
 *   onRecorded: (audio: object) => void,
 *   onProblem: (error: Error) => void,
 *   onReleased: () => void,
 * }} setup  onReleased: the microphone is free, sound may go its usual way
 */
export function createListener({ start, maxMs, onPhase, onRecorded, onProblem, onReleased }) {
  let recording = null;
  let isOpening = false;
  let timer = 0;
  let line = 0; // whatever belongs to an earlier line comes too late and is dropped

  function drop() {
    line += 1;
    isOpening = false;
    clearTimeout(timer);
    const last = recording;
    recording = null;
    return last;
  }

  async function finish() {
    if (!recording) return;
    const last = drop();
    const mine = line;
    onPhase(PHASE.thinking);
    const { audio, error } = await last.stop().then((sound) => ({ audio: sound }), (problem) => ({ error: problem }));
    if (mine !== line) return;
    onReleased();
    if (error) onProblem(error);
    else onRecorded(audio);
  }

  return {
    isActive: () => recording !== null,
    /** What is being recorded now, for the level meter. */
    current: () => recording,
    finish,

    async open() {
      drop()?.cancel();
      const mine = line;
      isOpening = true;
      onPhase(PHASE.opening);
      try {
        const opened = await start();
        if (mine !== line) {
          opened.cancel();
          return;
        }
        isOpening = false;
        recording = opened;
        timer = setTimeout(finish, maxMs);
        onPhase(PHASE.listening);
      } catch (error) {
        if (mine !== line) return;
        isOpening = false;
        onReleased();
        onProblem(error);
      }
    },

    /** Stop waiting for a microphone that has not opened yet. @returns {boolean} whether there was one */
    giveUp() {
      if (!isOpening) return false;
      drop();
      onReleased();
      onPhase(PHASE.idle);
      return true;
    },

    /** Throw away whatever is being recorded or opened. */
    cancel() {
      const wasBusy = isOpening || recording !== null;
      drop()?.cancel();
      if (wasBusy) onReleased();
    },
  };
}
