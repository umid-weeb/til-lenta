// The live talk with one of the three teachers: hold the microphone, speak, and
// the teacher answers aloud.

import { refreshAccount } from "../account.js";
import { courseNow } from "../app.js";
import { speak } from "../audio.js";
import { createListener } from "../core/listening.js";
import { RETRY, problemOf } from "../core/problems.js";
import { PHASE, endOf, goalShare } from "../core/talk.js";
import { runningOut } from "../core/talktime.js";
import { micPermission } from "../lib/micpermission.js";
import { createMicrophone } from "../lib/microphone.js";
import { RecordError, canRecord, openMicrophone, startRecording } from "../lib/recorder.js";
import { openStage } from "./stage.js";
import { talkClock } from "./talkclock.js";
import { talkScreen } from "./talkscreen.js";
import { talkSound, talkTurns } from "./talkturns.js";

const MAX_RECORDING_MS = 20_000;
/** The teacher's first words wait for the entrance to finish. */
const ENTRANCE_MS = 700;

const entrance = () => new Promise((resolve) => { setTimeout(resolve, ENTRANCE_MS); });
const recordProblem = (error) => (error instanceof RecordError ? error.code : "missing");
/** Lost words are lost for another reason when the device itself has no network, and that one ends by itself. */
const askProblem = ({ code }) => (navigator.onLine === false && problemOf(code).retry === RETRY.send ? "offline" : code);

/** What the learner can do on the screen. @param {{ greet: () => boolean }} parts  greet: have the talk begin; false when it has begun already */
function talkActions({ turns, sound, listener, microphone, leave, greet }) {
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
    // The browser may be asking its question just now, and the finger leaves the button to answer it.
    onGiveUp: () => { if (!micPermission.mayBeAsked()) listener.giveUp(); },
    isActive: () => listener.isActive(),
    onSend: () => turns.askAgain(),
    onListenAgain: () => { if (!greet()) listen(); },
    onLeave: leave,
    onRepeat(phrase) {
      // Not into an open microphone, nor while the teacher is about to speak.
      if (phase() !== PHASE.idle && phase() !== PHASE.speaking) return;
      turns.interrupt();
      if (phase() === PHASE.speaking) turns.settle(); // a problem waiting for its answer stays
      microphone.release();
      speak(phrase.ru, { lang: courseNow().lang });
    },
    level: () => listener.current()?.level() ?? sound.player?.level() ?? 0,
  };
}

/** The microphone is being opened or recorded from: hands off. */
const IN_USE = Object.freeze([PHASE.opening, PHASE.listening]);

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

/** What a lost network can look like: a device does not always know at once that it is offline. */
const LOST = Object.freeze(["offline", "unavailable", "timeout"]);

/** The network coming back, and the page going out of sight. @returns {() => void} stops watching */
function watchDevice({ turns, listener, microphone, screen }) {
  const onOnline = () => { if (LOST.includes(turns.now().problem)) turns.askAgain(); };
  const onHidden = () => {
    if (!document.hidden) return;
    screen.forgetPress();
    // An answer on its way is waited for, and read when the learner is back (see isHeard).
    if (turns.now().phase === PHASE.thinking) return;
    // Nobody is there: the microphone is let go and the teacher falls silent.
    listener.cancel();
    microphone.release();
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

/** The teacher's first words, once the browser has had its answer about the microphone. @returns {() => boolean} false when the talk is under way */
function greeter({ turns, sound, isOpen }) {
  return () => {
    if (turns.now().history.length > 0) return false;
    turns.toPhase(PHASE.thinking);
    const answered = micPermission.beforeTalk({ onReleased: () => { if (isOpen()) sound.toSpeaker(); } });
    Promise.all([answered, entrance()]).then(([problem]) => {
      if (!isOpen()) return;
      if (problem) turns.fail(problem);
      else turns.ask({ start: true });
    });
    return true;
  };
}

/**
 * @param {"kind" | "strict" | "joker"} mode
 * @param {{ keeps: "" | "text" | "voice", time: ReturnType<typeof import("../core/talktime.js").readTime>, wallet: { seconds: number, at: number }, onLeave: (time: object | null) => void }} setup
 *   keeps: what of the talk the learner knows is kept; time, wallet: what is known of them before the first answer; onLeave: told what the last answer said of it
 */
export function openTalk(mode, { keeps, time, wallet, onLeave }) {
  const sound = talkSound();
  const clock = talkClock(runningOut(time, wallet));
  sound.toSpeaker();
  const microphone = talkMicrophone(sound);
  const turns = talkTurns({
    mode,
    keeps,
    sound,
    isOpen: () => stage.isOpen(),
    isHeard: () => !document.hidden,
    paint(talk) {
      screen.paint(talk);
      microphone.follow(talk);
      clock.follow(talk);
      stage.setProgress(goalShare(talk));
    },
    onFail(error) {
      if (error?.code === "unauthorized") stage.close(); // signed out meanwhile: the sign-in form is behind
      else turns.fail(askProblem(error));
      // The lessons follow the account's language once the talk is closed.
      if (error?.code === "other_course") refreshAccount().catch(() => {}); // it is asked again when the app is opened
    },
  });
  const greet = greeter({ turns, sound, isOpen: () => stage.isOpen() });
  const listener = createListener({
    start: microphone.record,
    maxMs: MAX_RECORDING_MS,
    onPhase: turns.toPhase,
    onRecorded: (audio) => turns.ask({ audio }),
    onProblem: (error) => turns.fail(recordProblem(error)),
    onReleased: sound.toSpeaker,
  });
  const screen = talkScreen(mode, talkActions({ turns, sound, listener, microphone, leave: () => stage.close(), greet }));
  const stopWatching = watchDevice({ turns, listener, microphone, screen });
  const stage = openStage({
    name: "talk-stage",
    aside: clock.node,
    onClose() {
      stopWatching();
      turns.leave();
      listener.cancel();
      microphone.release();
      sound.close();
      screen.close();
      onLeave(turns.now().time);
    },
  });
  stage.show([screen.body], [screen.foot]);
  greet();
}
