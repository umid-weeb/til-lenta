// The live talk with one of the three teachers: the learner speaks, freely or
// with the button held down, and the teacher answers aloud.

import { refreshAccount } from "../account.js";
import { RETRY, problemOf } from "../core/problems.js";
import { SHUT } from "../core/mouthshape.js";
import { IN_USE, PHASE, goalShare } from "../core/talk.js";
import { runningOut } from "../core/talktime.js";
import { createLiveEar } from "../lib/liveear.js";
import { micPermission } from "../lib/micpermission.js";
import { canTalkFreely, freeTalk } from "./handsfree.js";
import { pressTalk } from "./presstalk.js";
import { openStage } from "./stage.js";
import { talkClock } from "./talkclock.js";
import { talkScreen } from "./talkscreen.js";
import { talkSound, talkTurns } from "./talkturns.js";
import { talkWays } from "./talkways.js";

/** The teacher's first words wait for the entrance to finish. */
const ENTRANCE_MS = 700;

const entrance = () => new Promise((resolve) => { setTimeout(resolve, ENTRANCE_MS); });
/** Lost words are lost for another reason when the device itself has no network, and that one ends by itself. */
const askProblem = ({ code }) => (navigator.onLine === false && problemOf(code).retry === RETRY.send ? "offline" : code);

/** What a lost network can look like: a device does not always know at once that it is offline. */
const LOST = Object.freeze(["offline", "unavailable", "timeout"]);

/** The network coming back, and the page going out of sight. @returns {() => void} stops watching */
function watchDevice({ turns, ways, screen }) {
  const onOnline = () => { if (LOST.includes(turns.now().problem)) turns.askAgain(); };
  const onHidden = () => {
    if (!document.hidden) return;
    screen.forgetPress();
    // Nobody is there: the microphone is let go and the teacher falls silent.
    ways.now().leave();
    // An answer on its way is waited for, and read when the learner is back (see isHeard).
    if (turns.now().phase === PHASE.thinking) return;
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
    // Answered late, the talk may be listening by then: its sound must not be taken from it.
    const isInUse = () => IN_USE.includes(turns.now().phase);
    const answered = micPermission.beforeTalk({ onReleased: () => { if (isOpen() && !isInUse()) sound.toSpeaker(); } });
    Promise.all([answered, entrance()]).then(([problem]) => {
      if (!isOpen()) return;
      if (problem) turns.fail(problem);
      else turns.ask({ start: true });
    });
    return true;
  };
}

/** What the learner can do on the screen. @param {{ greet: () => boolean }} parts  greet: have the talk begin; false when it has begun already */
const talkActions = ({ turns, ways, sound, leave, greet }) => ({
  onStart: () => ways.now().onStart(),
  onFinish: () => ways.now().onFinish(),
  onTapped: () => ways.now().onTapped(),
  onGiveUp: () => ways.now().onGiveUp(),
  isActive: () => ways.now().isActive(),
  onWay: ways.canChoose ? ways.switchOver : null,
  onSend: () => turns.askAgain(),
  onListenAgain: () => { if (!greet()) ways.now().listenAgain(); },
  onLeave: leave,
  onRepeat: (phrase) => ways.now().onRepeat(phrase),
  level: () => ways.now().level(),
  mouth: () => sound.player?.lipsNow() ?? SHUT,
});

/**
 * @param {"kind" | "strict" | "joker"} mode
 * @param {{ keeps: "" | "text" | "voice", time: ReturnType<typeof import("../core/talktime.js").readTime>, wallet: { seconds: number, at: number }, onLeave: (time: object | null) => void }} setup
 *   keeps: what of the talk the learner knows is kept; time, wallet: what is known of them before the first answer; onLeave: told what the last answer said of it
 */
export function openTalk(mode, { keeps, time, wallet, onLeave }) {
  const sound = talkSound();
  const clock = talkClock(runningOut(time, wallet));
  sound.toSpeaker();
  const live = createLiveEar({ onWords: (text) => turns.showWords(text) });
  const draw = () => screen.paint(turns.now(), ways.now().view());
  const turns = talkTurns({
    mode,
    keeps,
    sound,
    isOpen: () => stage.isOpen(),
    isHeard: () => !document.hidden,
    paint(talk) {
      draw();
      clock.follow(talk);
      stage.setProgress(goalShare(talk));
      ways.now().follow(talk); // the last of all: it may take the talk a step further
    },
    onFail(error) {
      if (error?.code === "unauthorized") stage.close(); // signed out meanwhile: the sign-in form is behind
      else turns.fail(askProblem(error));
      // The lessons follow the account's language once the talk is closed.
      if (error?.code === "other_course") refreshAccount().catch(() => {}); // it is asked again when the app is opened
    },
    onUnheard: () => ways.now().onUnheard(),
    ear: { wantsPass: () => ways.now().view().isFree && live.wantsPass(), accept: live.accept },
  });
  const onView = () => { if (stage.isOpen()) draw(); };
  const ways = talkWays({ press: pressTalk({ turns, sound }), free: canTalkFreely(sound) ? freeTalk({ turns, sound, live, onView }) : null, onView });
  const greet = greeter({ turns, sound, isOpen: () => stage.isOpen() });
  const screen = talkScreen(mode, talkActions({ turns, ways, sound, leave: () => stage.close(), greet }));
  const stopWatching = watchDevice({ turns, ways, screen });
  const stage = openStage({
    name: "talk-stage",
    aside: clock.node,
    onClose() {
      stopWatching();
      turns.leave();
      ways.close();
      live.close();
      sound.close();
      screen.close();
      onLeave(turns.now().time);
    },
  });
  stage.show([screen.body], [screen.foot]);
  ways.now().start();
  greet();
}
