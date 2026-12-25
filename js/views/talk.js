// The live talk with one of the three teachers: hold the microphone, speak, and
// the teacher answers aloud.

import { speak } from "../audio.js";
import { createListener } from "../core/listening.js";
import { RETRY, problemOf } from "../core/problems.js";
import { PHASE, endOf, goalShare } from "../core/talk.js";
import { runningOut } from "../core/talktime.js";
import { RecordError, canRecord, startRecording } from "../lib/recorder.js";
import { openStage } from "./stage.js";
import { talkClock } from "./talkclock.js";
import { talkScreen } from "./talkscreen.js";
import { talkSound, talkTurns } from "./talkturns.js";

const MAX_RECORDING_MS = 20_000;
/** The teacher's first words wait for the entrance to finish. */
const ENTRANCE_MS = 700;

const recordProblem = (error) => (error instanceof RecordError ? error.code : "missing");
/** Lost words are lost for another reason when the device itself has no network, and that one ends by itself. */
const askProblem = ({ code }) => (navigator.onLine === false && problemOf(code).retry === RETRY.send ? "offline" : code);

/** What the learner can do on the screen. */
function talkActions({ turns, sound, listener, leave }) {
  const phase = () => turns.now().phase;
  const listen = () => {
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
  };
  return {
    onStart() {
      if (turns.now().isOver || phase() === PHASE.thinking || listener.giveUp()) return; // pressed again while the microphone was opening
      listen();
    },
    onFinish: () => listener.finish(),
    onGiveUp: () => listener.giveUp(),
    isActive: () => listener.isActive(),
    onSend: () => turns.askAgain(),
    onListenAgain: listen,
    onLeave: leave,
    onRepeat(phrase) {
      // Not into an open microphone, nor while the teacher is about to speak.
      if (phase() !== PHASE.idle && phase() !== PHASE.speaking) return;
      turns.interrupt();
      if (phase() === PHASE.speaking) turns.settle(); // a problem waiting for its answer stays
      speak(phrase.ru, { lang: "ru" });
    },
    level: () => listener.current()?.level() ?? sound.player?.level() ?? 0,
  };
}

/** What a lost network can look like: a device does not always know at once that it is offline. */
const LOST = Object.freeze(["offline", "unavailable", "timeout"]);

/** The network coming back, and the page going out of sight. @returns {() => void} stops watching */
function watchDevice({ turns, listener, screen }) {
  const onOnline = () => { if (LOST.includes(turns.now().problem)) turns.askAgain(); };
  const onHidden = () => {
    if (!document.hidden) return;
    screen.forgetPress();
    // An answer on its way is waited for, and read when the learner is back (see isHeard).
    if (turns.now().phase === PHASE.thinking) return;
    // Nobody is there: the microphone is let go and the teacher falls silent.
    listener.cancel();
    turns.interrupt();
    if (turns.now().phase !== PHASE.idle) turns.settle();
  };
  window.addEventListener("online", onOnline);
  document.addEventListener("visibilitychange", onHidden);
  return () => {
    window.removeEventListener("online", onOnline);
    document.removeEventListener("visibilitychange", onHidden);
  };
}

/**
 * @param {"kind" | "strict" | "joker"} mode
 * @param {{ time: ReturnType<typeof import("../core/talktime.js").readTime>, wallet: { seconds: number, at: number }, onLeave: (time: object | null) => void }} setup
 *   time, wallet: what is known of them before the first answer; onLeave: told what the last answer said of it
 */
export function openTalk(mode, { time, wallet, onLeave }) {
  const sound = talkSound();
  const clock = talkClock(runningOut(time, wallet));
  sound.toSpeaker();
  const turns = talkTurns({
    mode,
    sound,
    isOpen: () => stage.isOpen(),
    isHeard: () => !document.hidden,
    paint(talk) {
      screen.paint(talk);
      clock.follow(talk);
      stage.setProgress(goalShare(talk));
    },
    onFail(error) {
      if (error?.code === "unauthorized") stage.close(); // signed out meanwhile: the sign-in form is behind
      else turns.fail(askProblem(error));
    },
  });
  const listener = createListener({
    start: () => startRecording(sound.context),
    maxMs: MAX_RECORDING_MS,
    onPhase: turns.toPhase,
    onRecorded: (audio) => turns.ask({ audio }),
    onProblem: (error) => turns.fail(recordProblem(error)),
    onReleased: sound.toSpeaker,
  });
  const screen = talkScreen(mode, talkActions({ turns, sound, listener, leave: () => stage.close() }));
  const stopWatching = watchDevice({ turns, listener, screen });
  const stage = openStage({
    name: "talk-stage",
    aside: clock.node,
    onClose() {
      stopWatching();
      turns.leave();
      listener.cancel();
      sound.close();
      screen.close();
      onLeave(turns.now().time);
    },
  });
  stage.show([screen.body], [screen.foot]);
  turns.toPhase(PHASE.thinking);
  setTimeout(() => { if (stage.isOpen()) turns.ask({ start: true }); }, ENTRANCE_MS);
}
