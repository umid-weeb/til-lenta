// One round of "1 daqiqa gapir" in the browser: its life is in
// core/minutetalk.js, here are the microphone, the sound and the server.

import { noteTalk } from "../actions.js";
import { courseDeck, courseNow } from "../app.js";
import { createMinuteTalk } from "../core/minutetalk.js";
import { SHUT } from "../core/mouthshape.js";
import { createAwake } from "../lib/awake.js";
import { micPermission } from "../lib/micpermission.js";
import { RecordError, startRecording } from "../lib/recorder.js";
import { askTutor } from "../tutor-api.js";
import { followWallet } from "../wallet.js";

const recordProblem = (error) => (error instanceof RecordError ? error.code : "missing");

/** A microphone for the whole round. */
function record(sound) {
  return startRecording(sound.context).then((recording) => {
    micPermission.noteOpened();
    return recording;
  }, (error) => {
    if (recordProblem(error) === "denied") micPermission.noteRefused();
    throw error;
  });
}

/**
 * @param {{
 *   sound: ReturnType<typeof import("./talkturns.js").talkSound>,
 *   request: () => object,
 *   paint: (talk: object) => void,
 *   onReply: (reply: { words: number, text: string, say: string, isOff: boolean }) => void,
 *   onFixes: (found: { fixes: object[], isChecked: boolean }) => void,
 *   onSignedOut: () => void,
 * }} setup  as of createMinuteTalk
 */
export function minuteRound({ sound, request, paint, onReply, onFixes, onSignedOut }) {
  const awake = createAwake(); // or the phone goes dark in the middle of a minute
  const talk = createMinuteTalk({
    record: () => record(sound),
    ask: askTutor,
    request: () => ({ course: courseNow().id, ...request() }),
    sound,
    keepAwake: (isOn) => awake.keep(isOn),
    isSeen: () => !document.hidden,
    isOnline: () => navigator.onLine !== false,
    problemIn: recordProblem,
    paint,
    onReply(reply, { wallet }) {
      followWallet(wallet);
      if (reply.words > 0 && !reply.isOff) noteTalk(courseDeck());
      onReply(reply);
    },
    onFixes,
    onSignedOut,
  });
  return {
    ...talk,
    level: () => talk.level() ?? sound.player?.level() ?? 0,
    mouth: () => sound.player?.lipsNow() ?? SHUT,
  };
}
