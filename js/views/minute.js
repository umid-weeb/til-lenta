// "1 daqiqa gapir": one topic told to Mehribon three times, for at most a
// minute each. After the first two the learner first puts their own mistakes
// right (minutefix.js). The rounds are paid for as a talk is, in diamonds.

import { usesAccounts } from "../account.js";
import { finishActivity, noteMinute } from "../actions.js";
import { course, currentDay, currentDeck, hasCourse, minuteState } from "../app.js";
import { placeOf } from "../core/day.js";
import { keepsOf } from "../core/keeps.js";
import { ROUNDS, isMeasuring, nextTopic, openTopics } from "../core/minute.js";
import { historyOf, newRun, withFixes, withReply } from "../core/minuterun.js";
import { problemOf } from "../core/problems.js";
import { SPENT, TIME_UP, endOf } from "../core/talk.js";
import { h, toast } from "../lib/dom.js";
import { pastDoubleTap } from "../lib/doubletap.js";
import { icon } from "../lib/icons.js";
import { micPermission } from "../lib/micpermission.js";
import { pauseOutOfSight } from "../lib/outofsight.js";
import { setAudioSession } from "../lib/recorder.js";
import { askWhatTheyKnow, closedBy, teachersKnow } from "../teachers-know.js";
import { minuteResult } from "./minuteend.js";
import { putRight } from "./minutefix.js";
import { minuteRound } from "./minuteround.js";
import { minuteScene } from "./minutescene.js";
import { button } from "./parts.js";
import { spentText } from "./spent.js";
import { openStage } from "./stage.js";
import { talkSound } from "./talkturns.js";

const MINUTES = 5;
const TITLE = "1 daqiqa gapir";

/** The topics are there, and somebody to tell them to. */
export const hasMinute = () => usesAccounts() && hasCourse() && course().minute.length > 0;

/** Which lesson opens the first topic. */
function lockedText() {
  const { grammar, minute } = course();
  return `${placeOf(grammar, minute[0].after)}-darsdan keyin ochiladi`;
}

const wordsFor = (code) => (code === SPENT ? spentText() : problemOf(code).text);
const CLOSED = Object.freeze({ spent: SPENT, day: "day_limit", rest: TIME_UP });

/** The button that was pressed is gone: a screen reader goes on from the title. */
function readResult() {
  const title = document.querySelector("#overlay .summary h2");
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
}

/**
 * The three rounds about one topic.
 * @param stage  handles from openStage()
 * @param {{ topic: import("../core/minute.js").Topic, sound: ReturnType<typeof talkSound>, onOther: (() => void) | null }} setup  onOther: takes another topic
 * @returns {{ tell: (round: number) => void, leave: () => void }}
 */
function topicRounds(stage, { topic, sound, onOther }) {
  const deck = currentDeck();
  const isMeasured = isMeasuring(minuteState().topics, topic.id);
  let run = newRun();
  let leaveScreen = () => {};

  function showEnd(problem = "") {
    leaveScreen();
    leaveScreen = () => {};
    stage.setProgress(1);
    const tap = pastDoubleTap();
    stage.show(minuteResult({ run, topic, days: minuteState(currentDay(new Date(), deck)).days, isMeasured, problem }), [
      button("Tayyor", tap(stage.close)),
      problem === "" && onOther ? button("Boshqa mavzu", tap(onOther), "ghost") : null,
    ]);
    readResult();
  }

  function correct(round) {
    leaveScreen();
    setAudioSession("auto"); // an iPhone does not listen for the browser while the page only plays
    let cancel = () => false;
    let resume = () => {};
    const unwatch = pauseOutOfSight({ cancel: () => cancel(), resume: () => resume() });
    leaveScreen = () => {
      unwatch();
      cancel();
    };
    resume = putRight(stage, run.rounds[round - 1].fixes, { onDone: () => tell(round + 1), setCancel: (callOff) => { cancel = callOff; } });
  }

  function noteReply(round, reply) {
    run = withReply(run, round, reply);
    if (reply.isOff || reply.words === 0) return;
    stage.setProgress(round / ROUNDS);
    if (round === 1 && isMeasured) noteMinute(reply.words, deck);
    if (round === ROUNDS) finishActivity("mg", topic.id, "mg", deck);
  }

  /** @param {boolean} [isAtOnce]  the learner has just asked for it: the microphone opens without another tap */
  function tell(round, isAtOnce = false) {
    leaveScreen();
    const draw = () => scene.paint(talking.now(), run);
    const talking = minuteRound({
      sound,
      request: () => ({ keeps: keepsOf(teachersKnow().keepsVoice), minute: { topic: topic.title, cues: topic.cues, round }, history: historyOf(run) }),
      paint: draw,
      onReply: (reply) => noteReply(round, reply),
      onFixes(found) {
        run = withFixes(run, round, found);
        draw();
      },
      onSignedOut: stage.close,
    });
    /** On to the next thing, unless nothing is left to talk with. */
    const unlessOver = (go) => () => {
      const over = endOf(talking.now());
      if (over) showEnd(wordsFor(over));
      else go();
    };
    const scene = minuteScene({
      topic, round, stage, level: talking.level, mouth: talking.mouth,
      actions: {
        onBegin: talking.begin, onOther: round === 1 ? onOther : null, onFinish: talking.finish, onSend: talking.sendAgain,
        onAgain: unlessOver(talking.begin), onRound: unlessOver(() => tell(round + 1, true)), onFix: unlessOver(() => correct(round)), onEnd: () => showEnd(), onClose: stage.close,
      },
    });
    const onHidden = () => { if (document.hidden) talking.rest(); };
    document.addEventListener("visibilitychange", onHidden);
    leaveScreen = () => {
      document.removeEventListener("visibilitychange", onHidden);
      talking.leave();
      scene.close();
    };
    stage.show([scene.body]);
    if (isAtOnce) talking.begin();
    else draw();
  }

  return { tell, leave: () => leaveScreen() };
}

/** @param {string} [beside]  another topic than this one is wanted. To be called inside a tap: a phone keeps a page silent otherwise */
export function openMinute(beside = "") {
  const state = minuteState();
  const topic = nextTopic(state, beside);
  const why = closedBy();
  if (!topic || why) {
    toast(topic ? wordsFor(CLOSED[why]) : lockedText());
    return;
  }
  askWhatTheyKnow(); // whether a voice is kept, and what is left to talk with
  micPermission.follow();
  const sound = talkSound();
  const stage = openStage({
    onClose() {
      rounds.leave();
      sound.close();
    },
  });
  const rounds = topicRounds(stage, { topic, sound, onOther: openTopics(state).length > 1 ? () => openMinute(topic.id) : null });
  rounds.tell(1);
}

/** The exercise on the home page. @param day  result of currentDay */
export function minuteRow(day) {
  if (!hasMinute()) return null;
  const topic = nextTopic(minuteState(day));
  const isDone = Boolean(day.entry.mg);
  const detail = topic === null ? lockedText() : isDone ? "Xohlasang, yana bir mavzu" : `${topic.title} (har safar 1 olmosgacha)`;
  return h(
    "button",
    { class: topic ? "reward" : "reward locked", type: "button", onclick: () => openMinute() },
    h("img", { class: "pic", src: "img/task-minute.svg", alt: "" }),
    h("span", { class: "grow" }, h("span", { class: "task-name" }, TITLE), h("span", { class: "task-detail" }, detail)),
    isDone ? h("span", { class: "task-check" }, icon("check"), h("span", { class: "sr-only" }, " (bajarildi)")) : topic ? h("span", { class: "say-time" }, `${MINUTES} daq`) : icon("lock", { size: "sm" }),
  );
}
