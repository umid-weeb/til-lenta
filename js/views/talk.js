// The live talk with one of the three teachers: hold the microphone, speak, and
// the teacher answers aloud.

import { speak } from "../audio.js";
import { createListener } from "../core/listening.js";
import { PHASE, goalShare } from "../core/talk.js";
import { RecordError, canRecord, startRecording } from "../lib/recorder.js";
import { openStage } from "./stage.js";
import { talkScreen } from "./talkscreen.js";
import { talkSound, talkTurns } from "./talkturns.js";

const MAX_RECORDING_MS = 20_000;
/** The teacher's first words wait for the entrance to finish. */
const ENTRANCE_MS = 700;
const ERRORS = Object.freeze({
  slow_down: "Shoshilma, bir daqiqa nafas ol. Keyin davom etamiz.",
  day_limit: "Bugungi suhbat tugadi. Ertaga yana gaplashamiz.",
  busy: "Hozir ustoz band, gaplashayotganlar ko'p. Bir daqiqadan keyin yana bos.",
  not_ready: "Ustoz hali ulanmagan. Birozdan keyin kirib ko'r.",
  unavailable: "Ustozga ulanib bo'lmadi. Internetni tekshirib, yana bos.",
  denied: "Mikrofonga ruxsat yo'q. Telefon sozlamalaridan ruxsat ber yoki klaviatura tugmasi bilan yozib gaplash.",
  missing: "Bu qurilmada mikrofon ishlamadi. Klaviatura tugmasi bilan yozib gaplashsang bo'ladi.",
  quiet: "Eshitilmadi. Tugmani bosib turib, balandroq gapir.",
});
const errorText = (code) => ERRORS[code] ?? ERRORS.unavailable;
const recordErrorText = (error) => errorText(error instanceof RecordError ? error.code : "missing");

/** What the learner can do on the screen. */
function talkActions({ turns, sound, listener }) {
  const phase = () => turns.now().phase;
  return {
    onStart() {
      if (phase() === PHASE.thinking || listener.giveUp()) return; // pressed again while the microphone was opening
      if (!canRecord() || !sound.context) {
        turns.fail(errorText("missing"));
        return;
      }
      turns.interrupt();
      listener.open();
    },
    onFinish: () => listener.finish(),
    onGiveUp: () => listener.giveUp(),
    isActive: () => listener.isActive(),
    /** @returns {boolean} whether the words were taken */
    onType(text) {
      if (phase() === PHASE.thinking) return false;
      listener.cancel(); // typed instead of spoken: the microphone must not go on listening
      turns.interrupt();
      turns.ask({ text });
      return true;
    },
    onRepeat(phrase) {
      // Not into an open microphone, nor while the teacher is about to speak.
      if (phase() !== PHASE.idle && phase() !== PHASE.speaking) return;
      turns.interrupt();
      turns.toPhase(PHASE.idle);
      speak(phrase.ru, { lang: "ru" });
    },
    level: () => listener.current()?.level() ?? sound.player?.level() ?? 0,
  };
}

/** @param {"kind" | "strict" | "joker"} mode  @param {() => void} onLeave */
export function openTalk(mode, onLeave) {
  const sound = talkSound();
  sound.toSpeaker();
  const turns = talkTurns({
    mode,
    sound,
    isOpen: () => stage.isOpen(),
    paint(talk) {
      screen.paint(talk);
      stage.setProgress(goalShare(talk));
    },
    onFail(error) {
      if (error?.code === "unauthorized") stage.close(); // signed out meanwhile: the sign-in form is behind
      else turns.fail(errorText(error?.code));
    },
  });
  const listener = createListener({
    start: () => startRecording(sound.context),
    maxMs: MAX_RECORDING_MS,
    onPhase: turns.toPhase,
    onRecorded: (audio) => turns.ask({ audio }),
    onProblem: (error) => turns.fail(recordErrorText(error)),
    onReleased: sound.toSpeaker,
  });
  const screen = talkScreen(mode, talkActions({ turns, sound, listener }));
  const stage = openStage({
    onClose() {
      turns.leave();
      listener.cancel();
      sound.close();
      screen.close();
      onLeave();
    },
  });
  stage.show([screen.body], [screen.foot]);
  turns.toPhase(PHASE.thinking);
  setTimeout(() => { if (stage.isOpen()) turns.ask({ start: true }); }, ENTRANCE_MS);
}
