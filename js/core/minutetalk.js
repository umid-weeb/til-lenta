// The life of one round of "1 daqiqa gapir": the learner is recorded, the
// recording is answered, the answer is heard, and the mistakes come meanwhile.
// What the browser does (microphone, sound, network) is handed in.

import { createListener } from "./listening.js";
import { ROUND_SECONDS } from "./minute.js";
import { fixesOf } from "./minuterun.js";
import { PHASE, newTalk, onEvent, toPhase, withProblem } from "./talk.js";

const MS_PER_SECOND = 1000;
const TEACHER = "kind";
const NOTHING_FOUND = Object.freeze({ fixes: [], isChecked: false });
/** The mistakes are waited for so long after the answer; then the learner goes on without them. */
const FIXES_MS = 25_000;

/**
 * @param {{
 *   record: () => Promise<{ stop: () => Promise<object>, cancel: () => void }>,
 *   ask: (body: object, onEvent: (event: object) => void, signal: AbortSignal) => Promise<void>,
 *   request: () => object,
 *   sound: { toSpeaker: () => void, hush: () => void, player: object | null },
 *   keepAwake: (isOn: boolean) => void,
 *   isSeen: () => boolean,
 *   isOnline: () => boolean,
 *   problemIn: (error: Error) => string,
 *   paint: (talk: object) => void,
 *   onReply: (reply: { words: number, text: string, say: string, isOff: boolean }, event: object) => void,
 *   onFixes: (found: { fixes: object[], isChecked: boolean }) => void,
 *   onSignedOut: () => void,
 *   now?: () => number,
 *   fixesMs?: number,
 * }} setup  request: what is sent beside the recording, asked for when it is sent; problemIn: the code of a recording that failed;
 *   paint: the talk has changed; onReply, onFixes: told once for each recording that is answered
 */
export function createMinuteTalk({ record, ask, request, sound, keepAwake, isSeen, isOnline, problemIn, paint, onReply, onFixes, onSignedOut, now = Date.now, fixesMs = FIXES_MS }) {
  let isOpen = true;
  let talk = toPhase(newTalk(TEACHER, "smile"), PHASE.idle);
  let kept = null; // the recording, until it has been answered
  let answer = null; // the one being waited for or listened to; whatever belongs to an earlier one is dropped
  let patience = 0;

  const set = (next) => {
    talk = next;
    if (isOpen) paint(talk);
  };
  const fail = (code) => set(withProblem(talk, code));

  function dropAnswer() {
    clearTimeout(patience);
    patience = 0;
    const last = answer;
    answer = null;
    last?.abort();
  }

  /** What was found, once: from the server, or nothing when that is given up. */
  function settleFixes(found) {
    if (patience === 0) return;
    clearTimeout(patience);
    patience = 0;
    onFixes(found);
  }

  function answered(event, askedAt) {
    const { words, isOff = false } = event.minute;
    if (words > 0 && !isOff) patience = setTimeout(settleFixes, fixesMs, NOTHING_FOUND);
    onReply({ words, text: talk.heard, say: event.say, isOff }, event);
    set(onEvent(talk, { ...event, at: askedAt }));
  }

  function hearVoice(data) {
    if (!isSeen()) return;
    sound.player?.push(data);
    if (talk.phase !== PHASE.speaking) set(toPhase(talk, PHASE.speaking));
  }

  /** @returns {Promise<string>} the code of what went wrong; "" when it has been answered */
  async function askFor(mine, askedAt) {
    let isAnswered = false;
    let isTooOld = false; // a server that knows nothing of a minute answers as in any talk
    try {
      await ask({ mode: TEACHER, ...request(), audio: kept }, (event) => {
        if (mine !== answer || isTooOld) return;
        if (event.type === "reply" && !event.minute) {
          isTooOld = true;
          mine.abort();
        } else if (event.type === "reply") {
          isAnswered = true;
          answered(event, askedAt);
        } else if (event.type === "fixes") settleFixes(fixesOf(event));
        else if (event.type === "heard") set(onEvent(talk, event));
        else if (event.type === "audio") hearVoice(event.data);
      }, mine.signal);
    } catch (error) {
      // Answered before the network broke off: only the voice is cut short.
      if (!isAnswered) return isOnline() ? error?.code ?? "unavailable" : "offline";
    }
    if (isTooOld) return "not_ready";
    return "";
  }

  async function send() {
    dropAnswer();
    const mine = new AbortController();
    answer = mine;
    set(toPhase(talk, PHASE.thinking));
    const problem = await askFor(mine, now());
    if (mine !== answer) return;
    if (problem === "unauthorized") onSignedOut();
    else if (problem) fail(problem);
    if (problem) return;
    settleFixes(NOTHING_FOUND); // whatever was to come has come
    await sound.player?.finished();
    if (mine === answer) set(toPhase(talk, PHASE.idle));
  }

  const listener = createListener({
    start: record,
    maxMs: ROUND_SECONDS * MS_PER_SECOND,
    onPhase(phase) {
      keepAwake(phase === PHASE.listening);
      set(toPhase(talk, phase));
    },
    onRecorded(audio) {
      kept = audio;
      send();
    },
    onProblem: (error) => fail(problemIn(error)),
    onReleased: sound.toSpeaker,
  });

  return {
    now: () => talk,
    /** Records; also while the teacher is still speaking, who then falls silent. */
    begin() {
      dropAnswer();
      sound.hush();
      talk = { ...newTalk(TEACHER, "smile"), phase: PHASE.idle };
      listener.open();
    },
    finish: () => listener.finish(),
    sendAgain: send,
    /** Nobody is there: what was being recorded is thrown away, and the teacher falls silent. What has been told to the end is answered all the same. */
    rest() {
      if (talk.phase === PHASE.thinking) return;
      const wasTelling = [PHASE.opening, PHASE.listening].includes(talk.phase);
      listener.cancel();
      keepAwake(false);
      sound.hush();
      if (wasTelling) set(toPhase(talk, PHASE.idle));
    },
    leave() {
      isOpen = false;
      dropAnswer();
      listener.cancel();
      keepAwake(false);
      sound.hush();
    },
    level: () => listener.current()?.level() ?? null,
  };
}
