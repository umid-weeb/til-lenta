// The line to Google's streaming listener, which writes down what the learner
// says while they are saying it. The server gives the page a pass for it, see
// backend/tutor/earpass.js. Only a line in which a voice was heard is sent, and
// the words are only for the eye: without a pass, on a slow network or when
// anything goes wrong the talk goes on as if there were no such listener.

import { NO_WORDS, isSentence, textOf, withMessage } from "../core/livewords.js";
import { base64Of } from "./base64.js";
import { createResampler } from "./resample.js";

const RATE = 16_000;
/** So many samples are sent at once: 80 ms, about as much as Google recommends. */
const PIECE = 1_280;
const LOUDEST_16 = 32_767;
/** Where a pass may lead: to Google, or for a page on a developer's own computer to the stand-in there. */
const LISTENER = /^wss:\/\/generativelanguage\.googleapis\.com\//;
const STAND_IN = /^ws:\/\/(?:localhost|127\.0\.0\.1):\d+\//;
const HERE = Object.freeze(["localhost", "127.0.0.1"]);
const isListener = (url, host) => LISTENER.test(url) || (HERE.includes(host) && STAND_IN.test(url));
/** With less time than this left on a pass the next one is asked for: it comes with an answer, and answers may be a minute apart. */
const RENEW_MS = 100_000;
/** A listener that never got as far as listening so many times in a row is out of reach. */
const FAILS_AT_MOST = 2;
/** So much sound waiting to leave the device is some two seconds of it: the network is too slow. */
const BEHIND = 90_000;
/** A sentence that has stood for so long is not going to be changed. */
const STANDS_MS = 250;
/** The last words of a line that was given up come within this time, or not at all. */
const LAST_WORDS_MS = 1_500;
const LINE = Object.freeze({ none: "none", open: "open", over: "over" });

/** @param {Float32Array} samples  one channel, from -1 to 1 @returns {string} the same as plain 16-bit sound */
function soundText(samples) {
  const view = new DataView(new ArrayBuffer(samples.length * 2));
  samples.forEach((sample, at) => view.setInt16(at * 2, Math.round(Math.max(-1, Math.min(1, sample)) * LOUDEST_16), true));
  return base64Of(new Uint8Array(view.buffer));
}

function joinedSound(first, second) {
  const both = new Float32Array(first.length + second.length);
  both.set(first);
  both.set(second, first.length);
  return both;
}

function readMessage(data) {
  try {
    return JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data));
  } catch {
    return null; // not for us
  }
}

/** Is this the certain text of a piece of speech, and no guess at it? */
const isCertain = (message) => typeof message.serverContent?.inputTranscription?.text === "string";

/**
 * One line to the listener, from its pass to its end.
 * @param {{ pass: { url: string, setup: object, seconds: number }, connect: (url: string) => WebSocket, now: () => number, onReady: () => void, onMessage: (message: object) => void, onGone: (wasReady: boolean) => void }} setup
 */
function openWire({ pass, connect, now, onReady, onMessage, onGone }) {
  let isReady = false;
  let isGone = false;
  let until = now() + pass.seconds * 1000;
  const socket = connect(pass.url);
  socket.binaryType = "arraybuffer";
  const go = () => {
    if (isGone) return;
    isGone = true;
    onGone(isReady);
  };
  socket.addEventListener("open", () => socket.send(JSON.stringify({ setup: pass.setup })));
  socket.addEventListener("message", ({ data }) => {
    const message = readMessage(data);
    if (isGone || message === null) return;
    if (message.goAway) until = now();
    if (message.setupComplete && !isReady) {
      isReady = true;
      onReady();
    }
    onMessage(message);
  });
  socket.addEventListener("close", go);
  socket.addEventListener("error", go);
  return {
    isReady: () => isReady,
    leftMs: () => until - now(),
    isBehind: () => socket.bufferedAmount > BEHIND,
    tell: (input) => socket.send(JSON.stringify({ realtimeInput: input })),
    close() {
      isGone = true;
      socket.close();
    },
  };
}

/**
 * @param {{ onWords: (text: string) => void, connect?: (url: string) => WebSocket, now?: () => number, host?: string }} setup
 *   onWords: told of all the words of the line so far, each time they change; host: where the page itself comes from
 */
export function createLiveEar({ onWords, connect = (url) => new WebSocket(url), now = () => performance.now(), host = globalThis.location?.hostname ?? "" }) {
  let wire = null; // the one in use, which may still be opening
  let next = null; // the one that takes its place as soon as no line is being sent
  let fails = 0;
  let isClosed = false;

  let line = LINE.none;
  let isWhole = false; // nothing of the line was left out: half a line is worse than none
  let resampler = null;
  let soundType = "";
  let isUnended = false; // sound was sent, and the listener does not know yet that the line is over
  let isOwed = false; // it does, and has not said what the last words were
  let deafUntil = 0; // whatever comes until then is about a line that is not looked at any more
  let waiting = new Float32Array(0); // sound that has not been sent yet
  let after = []; // what was heard since the line was over
  let words = NO_WORDS;
  let changedAt = 0;

  /** Between two lines of the learner: the last words of one are still on their way when it is over. */
  function takeOver() {
    if (!next?.isReady() || line !== LINE.none) return;
    wire?.close();
    [wire, next] = [next, null];
    knowNothing();
  }

  /** The wire is a new one. */
  function knowNothing() {
    isUnended = false;
    isOwed = false;
    deafUntil = 0;
  }

  function hear(message, from) {
    if (from !== wire) return;
    const isOfLineBefore = now() < deafUntil;
    if (isCertain(message)) {
      isOwed = false;
      deafUntil = 0;
    }
    if (isOfLineBefore || line === LINE.none) return;
    const changed = withMessage(words, message);
    if (changed === words) return;
    const before = textOf(words);
    words = changed;
    if (textOf(words) === before) return;
    changedAt = now();
    onWords(textOf(words));
  }

  function lose(lost, wasReady) {
    fails = wasReady ? 0 : fails + 1;
    if (lost === next) next = null;
    if (lost !== wire) return;
    wire = null;
    knowNothing();
    isWhole = false; // a line under way ends without its last words
    takeOver();
  }

  const stands = () => now() - changedAt >= STANDS_MS;

  /** @param {boolean} [isAll]  also what is less than a piece */
  function send(isAll = false) {
    if (!isWhole || !wire?.isReady()) return;
    if (wire.isBehind()) {
      isWhole = false;
      return;
    }
    while (waiting.length >= PIECE || (isAll && waiting.length > 0)) {
      wire.tell({ audio: { data: soundText(waiting.subarray(0, PIECE)), mimeType: soundType } });
      isUnended = true;
      waiting = waiting.slice(PIECE);
    }
  }

  function add(samples) {
    if (!isWhole) return;
    waiting = joinedSound(waiting, resampler.push(samples));
    send();
  }

  /** Google need not wait for silence to be sure of the last words, and does not take the next line for more of this one. */
  function tellOver() {
    if (!isUnended || !wire?.isReady()) return;
    wire.tell({ audioStreamEnd: true });
    isUnended = false;
    isOwed = true;
  }

  function sendAll() {
    send(true);
    tellOver();
  }

  function whenReady() {
    takeOver();
    if (line === LINE.none) return;
    if (line === LINE.over) sendAll();
    else send();
  }

  return {
    /** Whether the next question should ask for a pass as well. */
    wantsPass() {
      if (isClosed || next !== null || fails >= FAILS_AT_MOST) return false;
      return wire === null || wire.leftMs() < RENEW_MS;
    },
    /** @param {{ url: string, setup: object, seconds: number }} pass  as the server gives it */
    accept(pass) {
      if (isClosed || !isListener(pass?.url ?? "", host)) return;
      let fresh;
      try {
        fresh = openWire({
          pass, connect, now,
          onReady: () => whenReady(),
          onMessage: (message) => hear(message, fresh),
          onGone: (wasReady) => lose(fresh, wasReady),
        });
      } catch {
        fails += 1; // forbidden by the browser or whoever looks after it
        return;
      }
      if (wire === null) {
        wire = fresh;
      } else {
        next?.close();
        next = fresh;
      }
    },

    /** Somebody has begun to speak. @param {Float32Array} samples  the line so far @param {number} rate  samples in a second */
    begin(samples, rate) {
      line = LINE.none;
      takeOver();
      line = LINE.open;
      isWhole = wire !== null;
      const sentRate = Math.min(rate, RATE);
      resampler = createResampler(rate, sentRate);
      soundType = `audio/pcm;rate=${sentRate}`;
      waiting = new Float32Array(0);
      after = [];
      words = NO_WORDS;
      add(samples);
    },
    /** The next piece of it, or what is heard after its end. */
    push(samples) {
      if (line === LINE.open) add(samples);
      else if (line === LINE.over) after = [...after, samples];
    },
    /** They have fallen silent. */
    end() {
      if (line !== LINE.open) return;
      sendAll();
      line = LINE.over;
    },
    /** It was only a pause. */
    goOn() {
      if (line !== LINE.over) return;
      line = LINE.open;
      const missed = after;
      after = [];
      missed.forEach(add);
    },
    /** The line has been answered, or was none. */
    drop() {
      line = LINE.none;
      after = [];
      waiting = new Float32Array(0);
      words = NO_WORDS;
      takeOver();
      tellOver();
      if (isOwed) deafUntil = now() + LAST_WORDS_MS;
    },

    /** The words of the line so far; "" when there are none. */
    text: () => textOf(words),
    /** The same, to go with the question: only what was written of the whole line, and is not changing at this moment. */
    written: () => (isWhole && stands() ? textOf(words) : ""),
    /** Whether the line reads like a whole sentence that will not change any more. */
    isSettled: () => isWhole && line === LINE.open && isSentence(textOf(words)) && stands(),

    close() {
      isClosed = true;
      line = LINE.none;
      wire?.close();
      next?.close();
      wire = null;
      next = null;
    },
  };
}
