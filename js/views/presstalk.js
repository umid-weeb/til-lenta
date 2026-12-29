// Talking with the button held down, for a noisy place or somebody who wants
// time to think: hold it, speak, let go.

import { courseNow } from "../app.js";
import { speak } from "../audio.js";
import { createListener } from "../core/listening.js";
import { IN_USE, PHASE, endOf } from "../core/talk.js";
import { PRESSED } from "../core/talkhints.js";
import { micPermission } from "../lib/micpermission.js";
import { createMicrophone } from "../lib/microphone.js";
import { RecordError, canRecord, openMicrophone, startRecording } from "../lib/recorder.js";

const MAX_RECORDING_MS = 20_000;

const recordProblem = (error) => (error instanceof RecordError ? error.code : "missing");

/** The microphone of a talk, kept ready on the learner's turn once they have spoken: nobody is asked for it before they press the button. */
function talkMicrophone(sound) {
  const microphone = createMicrophone({ open: openMicrophone, onReleased: sound.toSpeaker });
  let isAllowed = false;
  return {
    release: microphone.release,
    async record() {
      isAllowed = false;
      const recording = await startRecording(sound.context, microphone.take).catch((error) => {
        if (recordProblem(error) === "denied") micPermission.noteRefused();
        throw error;
      });
      isAllowed = true;
      micPermission.noteOpened();
      return recording;
    },
    follow({ phase, isOver }) {
      if (IN_USE.includes(phase)) return;
      if (phase === PHASE.idle && isAllowed && !isOver && !document.hidden) microphone.keepReady();
      else microphone.release();
    },
  };
}

/**
 * @param {{ turns: ReturnType<typeof import("./talkturns.js").talkTurns>, sound: ReturnType<typeof import("./talkturns.js").talkSound> }} parts
 * @returns {import("./talkways.js").Way}
 */
export function pressTalk({ turns, sound }) {
  const phase = () => turns.now().phase;
  const microphone = talkMicrophone(sound);
  const listener = createListener({
    start: microphone.record,
    maxMs: MAX_RECORDING_MS,
    onPhase: turns.toPhase,
    onRecorded: (audio) => turns.ask({ audio }),
    onProblem: (error) => turns.fail(recordProblem(error)),
    onReleased: sound.toSpeaker,
  });

  function listen() {
    turns.interrupt();
    const end = endOf(turns.now());
    if (end) { // pressed during the teacher's last words
      turns.fail(end);
      return;
    }
    if (!canRecord() || !sound.context) {
      turns.fail("missing");
      return;
    }
    listener.open();
  }

  /** Nobody is there, or talks in another way: the microphone is let go. */
  function stop() {
    listener.cancel();
    microphone.release();
  }

  return {
    start: () => microphone.follow(turns.now()),
    stop() {
      if (phase() === PHASE.thinking) return; // what was said is on its way
      stop();
      if (IN_USE.includes(phase())) turns.settle();
    },
    leave: () => { if (phase() !== PHASE.thinking) stop(); },
    close: stop,
    follow: microphone.follow,
    listenAgain: listen,
    onStart() {
      if (turns.now().isOver || phase() === PHASE.thinking || listener.giveUp()) return; // pressed again while the microphone was opening
      listen();
    },
    onFinish: () => listener.finish(),
    onTapped: () => {}, // it goes on until the next one
    // The browser may be asking its question just now, and the finger leaves the button to answer it.
    onGiveUp: () => { if (!micPermission.mayBeAsked()) listener.giveUp(); },
    isActive: () => listener.isActive(),
    onRepeat(phrase) {
      // Not into an open microphone, nor while the teacher is about to speak.
      if (phase() !== PHASE.idle && phase() !== PHASE.speaking) return;
      turns.interrupt();
      if (phase() === PHASE.speaking) turns.settle(); // a problem waiting for its answer stays
      microphone.release();
      speak(phrase.ru, { lang: courseNow().lang });
    },
    onUnheard: () => false,
    level: () => listener.current()?.level() ?? sound.player?.level() ?? 0,
    view: () => PRESSED,
  };
}
