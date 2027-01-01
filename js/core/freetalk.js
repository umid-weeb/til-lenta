// A talk without a button: the learner speaks when they like, is answered when
// they fall silent, and is listened to again as soon as the teacher has
// finished. Knows nothing of the browser: the microphone and the turns are
// handed in. Only a line in which a voice was heard is ever sent.

import { createMicDoor } from "./micdoor.js";
import { isSaidAgain } from "./problems.js";
import { IN_USE, PHASE, endOf } from "./talk.js";
import { runningOut } from "./talktime.js";
import { createTape } from "./tape.js";
import { HEARD, createVoiceSense, featuresOf } from "./voicesense.js";

/** What there is to say besides whose turn it is. */
export const NOTE = Object.freeze({
  none: "",
  unheard: "unheard", // the last line was not understood
  noisy: "noisy", // several were not: it is too loud there
  nobody: "nobody", // nobody has spoken for long
  phrase: "phrase", // a phrase is being read aloud
});

/** Kept before the first sound of a line, which is often a breath or a soft consonant. */
const LEAD_MS = 220;
/** Kept after its last. */
const TAIL_MS = 260;
/** As long as the longest line of the other way of talking. */
const LONGEST_LINE_MS = 20_000;
/** A line longer than this is not gone on with after a pause: both parts together would be too much for the server. */
const GOES_ON_MS = 12_000;
/** Each time a line is gone on with, the whole of it is asked and paid for again. */
const GOES_ON_TIMES = 3;
/** With less time than this left, in seconds, the line on its way may be the last that is answered: it is not taken back. */
const LAST_S = 75;
/** So many lines in a row that had to be cut off are no learner: a television, or others talking. */
const CUT_OFF_TIMES = 3;
/** Nobody has said anything: the microphone's light goes out, and the phone may sleep. */
const NOBODY_MS = 60_000;
const NOISY_AFTER = 3;
/** The teacher's last sound is still in the room. */
const ECHO_TAIL_MS = 600;
/** What is left of that when the microphone had to be opened first. */
const LATE_TAIL_MS = 250;
/** The teacher's own voice, taken for the learner's, ends the moment they are silenced by it. */
const OWN_VOICE_MS = 450;
const OWN_VOICE_TIMES = 2;

const TEACHER_SPEAKS = Object.freeze([PHASE.reacting, PHASE.speaking]);

/** Where nobody writes down what is said while it is being said. */
const NOBODY_WRITES = Object.freeze({ begin() {}, push() {}, end() {}, goOn() {}, drop() {}, written: () => "", isSettled: () => false });

/**
 * @param {{
 *   turns: {
 *     now: () => object, toPhase: (phase: string) => void, settle: () => void, fail: (problem: string) => void,
 *     ask: (said: { audio: object, written?: string }) => void, interrupt: () => void, withdraw: () => void, isByPhone: () => boolean, showWords: (text: string) => void,
 *   },
 *   device: {
 *     open: (handlers: { onSound: (samples: Float32Array) => void, onLost: () => void }) => Promise<{ rate: number, close: () => void }>,
 *     toLine: (samples: Float32Array, rate: number) => object, played: () => number, duck: (isOn: boolean) => void,
 *     canTalkOver: () => boolean, isSeen: () => boolean, onReleased: () => void, keepAwake: (isOn: boolean) => void,
 *   },
 *   live?: Pick<ReturnType<typeof import("../lib/liveear.js").createLiveEar>, "begin" | "push" | "end" | "goOn" | "drop" | "written" | "isSettled">,
 *   onView: () => void,
 * }} setup
 *   withdraw: takes the last question back (the server has counted it all the same); showWords: what has been written down of the line so far; isByPhone: the phone's own voice is speaking, which no microphone can tell from the learner's;
 *   canTalkOver: whether the microphone may stay open while the teacher speaks, for as long as they do not interrupt themselves; live: writes the learner's words down while they speak; onView: view() has changed while the talk itself has not
 */
export function createFreeTalk({ turns, device, live = NOBODY_WRITES, onView }) {
  const sense = createVoiceSense();
  let tape = null;
  const door = createMicDoor({ open: device.open, onOpened: ({ rate }) => { tape = createTape({ rate }); }, onReleased: device.onReleased });
  let isOn = false;
  let isDucked = false;
  let goesOnAfterPhrase = false;
  let note = NOTE.none;
  let level = 0;
  let silentMs = 0;
  let sinceTeacherMs = Infinity;
  let unheardInRow = 0;
  let cutOffInRow = 0;
  let goneOn = 0; // how often the line on its way has been gone on with
  let overAt = -1; // how long the line was when it silenced the teacher; -1 when it did not
  let ownVoiceInRow = 0;
  let hearsTeacher = false; // the loudspeaker comes back as loud as a learner: only the button interrupts them for the rest of the talk
  let isPressed = false; // the button is down, and the learner was being listened to already
  let latest = null; // the phrase that is being read aloud

  const phase = () => turns.now().phase;
  const canTalkOver = () => device.canTalkOver() && !hearsTeacher;

  function duck(next) {
    if (isDucked === next) return;
    isDucked = next;
    device.duck(next);
  }

  /** The line has been answered, or was none. */
  function endLine() {
    tape?.end();
    live.drop();
  }

  /** Rest: nothing is heard until the button is pressed. */
  function pause(why = NOTE.none) {
    const wasOn = isOn;
    isOn = false;
    note = why;
    sense.reset();
    live.drop();
    duck(false);
    door.close();
    if (wasOn) device.keepAwake(false);
    if (IN_USE.includes(phase())) turns.settle();
    else onView();
  }

  /** The learner's turn. */
  async function arm() {
    if (!device.isSeen()) {
      pause();
      return;
    }
    silentMs = 0;
    device.keepAwake(true);
    if (door.ear()) { // what has begun in the teacher's last moments goes on
      turns.toPhase(PHASE.listening);
      return;
    }
    sense.reset();
    turns.toPhase(PHASE.opening);
    const isWaiting = () => isOn && phase() === PHASE.opening;
    try {
      const isOpen = await door.open(handlers);
      if (isOpen && isWaiting()) turns.toPhase(PHASE.listening);
    } catch ({ code = "missing" }) {
      if (isWaiting()) turns.fail(code);
    }
  }

  function wakeUp() {
    isOn = true;
    note = NOTE.none;
  }

  /** Somebody is speaking. */
  function begin() {
    const before = phase();
    duck(false);
    if (before === PHASE.thinking) { // they had only paused
      turns.withdraw();
      live.goOn();
      sense.waitLonger();
      goneOn += 1;
    } else {
      tape.begin(sense.sinceStart() + LEAD_MS);
      live.begin(tape.line(), door.ear().rate);
      goneOn = 0;
      overAt = TEACHER_SPEAKS.includes(before) ? tape.lineMs() : -1;
      if (before !== PHASE.listening) turns.interrupt();
    }
    note = NOTE.none;
    if (endOf(turns.now())) turns.settle(); // over the teacher's last words
    else turns.toPhase(PHASE.listening);
  }

  /** Was it the teacher whom the microphone heard? A learner goes on after the teacher has fallen silent. */
  function noteOwnVoice() {
    const isOwnVoice = overAt >= 0 && tape.lineMs() - overAt - sense.quietFor() < OWN_VOICE_MS;
    ownVoiceInRow = isOwnVoice ? ownVoiceInRow + 1 : 0;
    hearsTeacher ||= ownVoiceInRow >= OWN_VOICE_TIMES;
    overAt = -1;
  }

  function send() {
    noteOwnVoice();
    if (hearsTeacher && ownVoiceInRow > 0) { // the teacher's own words are no question to them
      ownVoiceInRow = 0;
      endLine();
      turns.showWords("");
      sense.reset();
      note = NOTE.unheard;
      turns.toPhase(PHASE.listening);
      return;
    }
    const line = tape.line(Math.max(0, sense.quietFor() - TAIL_MS));
    sense.reset();
    const written = live.written();
    live.end();
    turns.ask({ audio: device.toLine(line, door.ear().rate), ...(written ? { written } : {}) }); // the tape runs on: they may go on speaking
  }

  /** They do not stop. */
  function cutOff() {
    cutOffInRow += 1;
    if (cutOffInRow < CUT_OFF_TIMES) {
      send();
      return;
    }
    cutOffInRow = 0;
    endLine();
    pause(NOTE.noisy);
  }

  function wait(ms) {
    if (sense.isHearing()) {
      if (tape.lineMs() >= LONGEST_LINE_MS) cutOff();
      return;
    }
    if (phase() !== PHASE.listening) return;
    silentMs += ms;
    if (silentMs >= NOBODY_MS) pause(NOTE.nobody);
  }

  /** How loud the teacher is; null once their voice has left the room. */
  function playedNow(ms) {
    if (TEACHER_SPEAKS.includes(phase())) {
      sinceTeacherMs = 0;
      return device.played();
    }
    sinceTeacherMs += ms;
    return sinceTeacherMs < ECHO_TAIL_MS ? 0 : null;
  }

  /** Whether the line may still be gone on with once it is on its way. */
  function canGoOn() {
    const { time, wallet } = turns.now();
    const left = runningOut(time, wallet)?.left ?? Infinity;
    return tape.isOpen() && tape.lineMs() <= GOES_ON_MS && goneOn < GOES_ON_TIMES && left > LAST_S;
  }

  function isDeaf() {
    if (phase() === PHASE.thinking) return !canGoOn();
    return phase() === PHASE.opening || phase() === PHASE.idle || turns.isByPhone();
  }

  function onSound(samples) {
    const ear = door.ear();
    if (!ear) return;
    const ms = (samples.length / ear.rate) * 1000;
    const features = featuresOf(samples, ear.rate);
    level = features.level;
    tape.push(samples);
    live.push(samples);
    if (isDeaf()) {
      sense.reset();
      return;
    }
    switch (sense.hear({ ...features, ms, played: playedNow(ms), isGoingOn: phase() === PHASE.thinking, isSettled: live.isSettled(), isLast: sense.isHearing() && !canGoOn() })) {
      case HEARD.maybe: duck(TEACHER_SPEAKS.includes(phase())); break;
      case HEARD.dropped: duck(false); break;
      case HEARD.speech: begin(); break;
      case HEARD.end:
        cutOffInRow = 0;
        send();
        break;
      default: wait(ms);
    }
  }

  const handlers = Object.freeze({ onSound, onLost: () => pause() });

  /** The teacher has begun to answer. */
  function whileTeacherSpeaks() {
    if (canTalkOver()) {
      door.open(handlers).catch(() => {}); // told when it is the learner's turn
      return;
    }
    door.close();
    sinceTeacherMs = ECHO_TAIL_MS - LATE_TAIL_MS;
  }

  /** To be told of every change of the talk. */
  function follow({ phase: now, problem, isOver }) {
    if (!isOn) return;
    if (isOver) {
      pause();
      return;
    }
    if (now === PHASE.reacting) {
      endLine(); // answered: what comes next is a line of its own
      sense.reset();
      sense.waitLess();
      unheardInRow = 0;
    }
    if (problem === "quiet") { // of a line recorded with the button, which is another way of talking
      note = NOTE.unheard;
      arm();
    } else if (problem) {
      door.close();
      device.keepAwake(false);
    } else if (now === PHASE.idle) arm();
    else if (TEACHER_SPEAKS.includes(now)) whileTeacherSpeaks();
  }

  /** Listen from the learner's next turn on. */
  function start() {
    wakeUp();
    const talk = turns.now();
    if (isSaidAgain(talk.problem)) arm(); // "press and speak up" means nothing any more
    else follow(talk);
  }

  /** The big button goes down. While the learner is listened to, only letting go tells what was meant. */
  function press() {
    const { phase: now, isOver } = turns.now();
    isPressed = !isOver && IN_USE.includes(now);
    if (isPressed || isOver || now === PHASE.thinking) return;
    turns.interrupt();
    duck(false);
    wakeUp();
    if (endOf(turns.now())) turns.settle(); // pressed during the teacher's last words
    else arm();
  }

  /**
   * It is let go. Somebody used to holding it speaks meanwhile, and has finished now.
   * @param {boolean} isTap  let go at once
   */
  function release(isTap) {
    const wasListening = isPressed;
    isPressed = false;
    if (!IN_USE.includes(phase())) return;
    if (sense.isHearing() && (wasListening || !isTap)) send();
    else if (wasListening && isTap) pause();
  }

  return {
    start,
    /** The microphone is closed, and stays so. */
    stop: () => pause(),
    /** The page is out of sight, or the learner has gone. */
    leave: () => pause(),

    follow,
    press,
    release,
    tap() {
      press();
      release(true);
    },

    /**
     * Nothing was understood of the last line. @returns {boolean} whether that has been dealt with here, without the teacher's words
     */
    unheard() {
      if (!isOn) return false;
      unheardInRow += 1;
      turns.withdraw();
      endLine();
      if (unheardInRow < NOISY_AFTER) {
        note = NOTE.unheard;
        turns.settle();
        return true;
      }
      unheardInRow = 0;
      turns.toPhase(PHASE.listening);
      pause(NOTE.noisy);
      return true;
    },

    /** Read a phrase aloud, with the microphone closed meanwhile. @param {() => Promise<unknown>} say */
    async repeat(say) {
      if (sense.isHearing() || [PHASE.opening, PHASE.thinking, PHASE.reacting].includes(phase())) return;
      if (note !== NOTE.phrase) goesOnAfterPhrase = isOn;
      const wasSpeaking = phase() === PHASE.speaking;
      pause(NOTE.phrase);
      turns.interrupt();
      if (wasSpeaking) turns.settle();
      const saying = Symbol("phrase");
      latest = saying;
      await say();
      if (latest !== saying || note !== NOTE.phrase) return; // another phrase, or the button
      note = NOTE.none;
      if (goesOnAfterPhrase) start();
      else onView();
    },

    /** How loud the learner is, 0 to 1. */
    level: () => level,
    view: () => ({ isHearing: sense.isHearing(), isPaused: !isOn, canTalkOver: canTalkOver(), note }),
  };
}
