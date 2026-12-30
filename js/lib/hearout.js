// One sentence heard out: until it is right, until the time is up, or until
// the browser gives up. The clock is for beginning to speak: whoever has begun
// in time may finish.

import { dictate } from "./dictation.js";

export const OUTCOME = Object.freeze({ right: "right", wrong: "wrong", silent: "silent", denied: "denied", failed: "failed" });

const MS_PER_SECOND = 1000;
/** The words may be the beginning of a longer, wrong sentence: so long the listening goes on after they are right. */
const TO_SETTLE_MS = 500;
/** For the end of a sentence that was begun in time. */
const TO_FINISH_MS = 4000;
/** A browser that was asked to stop and says nothing is not waited for any longer. */
const TO_STOP_MS = 1500;

/**
 * @param {object} options
 * @param {typeof dictate} [options.listen]
 * @param {string} options.locale  "en-US"
 * @param {number} options.seconds  to begin in, counted from when the microphone is on
 * @param {number} options.secondsToStart  for the browser to switch the microphone on; the first time people are asked for leave meanwhile
 * @param {(text: string) => boolean} options.isRight
 * @param {() => void} options.onStart  the microphone is on
 * @param {(text: string) => void} options.onHeard  what has been heard so far
 * @param {(told: { outcome: string, heard: string }) => void} options.onDone  called once at most
 * @returns {() => void} calls it off
 */
export function hearOut({ listen = dictate, locale, seconds, secondsToStart, isRight, onStart, onHeard, onDone }) {
  let heard = "";
  let isOn = false;
  let isOver = false;
  let timer = 0;
  let settling = 0;
  let stop = () => {};

  const letGo = () => {
    isOver = true;
    clearTimeout(timer);
    clearTimeout(settling);
  };
  const finish = (outcome) => {
    if (isOver) return;
    letGo(); // first: a browser that says "ended" at once must not be heard a second time
    stop(true); // the next sentence needs the microphone
    onDone({ outcome, heard });
  };
  const finishAsHeard = () => finish(heard === "" ? OUTCOME.silent : isRight(heard) ? OUTCOME.right : OUTCOME.wrong);
  const wait = (next, ms) => {
    clearTimeout(timer);
    timer = setTimeout(next, ms);
  };
  const askToStop = () => {
    wait(finishAsHeard, TO_STOP_MS);
    stop();
  };
  const timeUp = () => (heard === "" ? askToStop() : wait(askToStop, TO_FINISH_MS));
  const begin = () => {
    if (isOver || isOn) return;
    isOn = true;
    wait(timeUp, seconds * MS_PER_SECOND);
    onStart();
  };
  const take = (text) => {
    if (isOver || text === "") return;
    begin(); // some browsers never say that they have started
    heard = text;
    onHeard(text);
    clearTimeout(settling);
    if (isRight(text)) settling = setTimeout(finishAsHeard, TO_SETTLE_MS);
  };

  wait(() => finish(OUTCOME.failed), secondsToStart * MS_PER_SECOND);
  try {
    stop = listen({ locale, onStart: begin, onText: take, onEnd: (reason) => (reason ? finish(OUTCOME[reason]) : finishAsHeard()) });
  } catch {
    queueMicrotask(() => finish(OUTCOME.failed)); // the browser has the name of the thing, but does not let the page start it
  }
  return () => {
    if (isOver) return;
    letGo();
    stop(true);
  };
}
