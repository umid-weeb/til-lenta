// Talking without a button: core/freetalk.js with a real microphone, a real
// voice and a real screen that must not go dark.

import { courseNow } from "../app.js";
import { speak } from "../audio.js";
import { createFreeTalk } from "../core/freetalk.js";
import { PHASE } from "../core/talk.js";
import { createAwake } from "../lib/awake.js";
import { canHoldOpen, openEar, prepareEar } from "../lib/ear.js";
import { micPermission } from "../lib/micpermission.js";
import { talksOver } from "../lib/talkway.js";
import { voiceLine } from "../lib/voiceline.js";

/** Whether this browser can listen by itself. @param {{ context: AudioContext | null }} sound */
export const canTalkFreely = ({ context }) => Boolean(context?.audioWorklet) && canHoldOpen();

/** The microphone, with what is learnt of the browser's leave to use it. */
async function open(context, handlers) {
  try {
    const ear = await openEar(context, handlers);
    micPermission.noteOpened();
    return ear;
  } catch (error) {
    if (error.code === "denied") micPermission.noteRefused();
    throw error;
  }
}

/**
 * @param {{
 *   turns: ReturnType<typeof import("./talkturns.js").talkTurns>,
 *   sound: ReturnType<typeof import("./talkturns.js").talkSound>,
 *   live: ReturnType<typeof import("../lib/liveear.js").createLiveEar>,
 *   onView: () => void,
 * }} parts  live: writes the learner's words down while they speak; onView: draw the talk again, it has changed only in how it is listened to
 * @returns {import("./talkways.js").Way}
 */
export function freeTalk({ turns, sound, live, onView }) {
  const canTalkOver = talksOver(); // for the whole talk: it is chosen in the settings
  prepareEar(sound.context);
  const free = createFreeTalk({
    turns,
    live,
    device: {
      open: (handlers) => open(sound.context, handlers),
      toLine: voiceLine,
      played: () => sound.player.level(),
      duck: (isOn) => sound.player.duck(isOn),
      canTalkOver: () => canTalkOver,
      isSeen: () => !document.hidden,
      onReleased: sound.toSpeaker,
      keepAwake: createAwake().keep,
    },
    onView,
  });
  return {
    start: free.start,
    stop: free.stop,
    leave: free.leave,
    close: free.stop,
    follow: free.follow,
    listenAgain: free.tap,
    onStart: free.press,
    onTapped: () => free.release(true),
    onGiveUp: () => free.release(false),
    onFinish: () => {},
    isActive: () => false, // nothing is recorded by the button: held or tapped, it is let go once
    onRepeat: (phrase) => free.repeat(() => speak(phrase.ru, { lang: courseNow().lang })),
    onUnheard: free.unheard,
    level: () => (turns.now().phase === PHASE.listening ? free.level() : sound.player.level()),
    view: () => ({ ...free.view(), isFree: true }),
  };
}
