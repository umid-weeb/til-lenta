// The browser's leave to use the microphone. The question is the browser's own;
// it is brought up by the tap that begins a talk, and not while the talk button
// is held down, where the finger that goes to answer it would end the recording.

import { hasToAsk, isAppleBrowser } from "../core/micstate.js";
import { openMicrophone } from "./recorder.js";

const WORKED_KEY = "til-lenta:mic-ok";
/** The teacher does not wait longer than this for an answer to the question. */
const ANSWER_MS = 8_000;

function readWorked() {
  try {
    return localStorage.getItem(WORKED_KEY) === "yes";
  } catch {
    return false; // storage closed to the page
  }
}

function saveWorked() {
  try {
    localStorage.setItem(WORKED_KEY, "yes");
  } catch {
    // Not remembered: it is asked about once more at the next visit.
  }
}

/** One for the page, made by a function so that a test can have its own. */
export function createMicPermission() {
  let status = null; // the browser's own, which changes by itself
  let isProven = false; // one has opened, and nothing has changed since: that is believed before what the browser says of itself
  let isRefused = false; // where the browser does not tell

  /** A microphone has opened: nobody has to be asked any more. */
  function noteOpened() {
    if (!isProven) saveWorked();
    isProven = true;
    isRefused = false;
  }

  function noteRefused() {
    isProven = false;
    isRefused = !status;
  }

  /** @returns {Promise<string>} what went wrong, "" for nothing */
  async function ask(onReleased) {
    try {
      const stream = await openMicrophone();
      stream.getTracks().forEach((track) => track.stop());
      noteOpened();
      return "";
    } catch ({ code = "missing" }) {
      if (code === "denied") noteRefused();
      return code;
    } finally {
      onReleased();
    }
  }

  return {
    noteOpened,
    noteRefused,
    /** Whether the browser may put its question when a microphone is opened now. */
    mayBeAsked: () => !isProven && status?.state !== "granted",

    /** Look at the permission and go on looking. Done ahead of time: at the press itself there is no time to wait for the answer. */
    async follow() {
      if (status) return;
      try {
        status = await navigator.permissions.query({ name: "microphone" });
        status.addEventListener("change", () => { isProven = false; });
      } catch {
        status = null; // an older browser: what is known is what has happened here
      }
    },

    /**
     * Have the browser put its question, if it has one; to be called inside a press.
     * @param {{ onReleased?: () => void, waitMs?: number }} [setup]  onReleased: the microphone has been let go, maybe after the wait
     * @returns {Promise<string>} a code of core/problems.js, "" when there is nothing to wait for
     */
    async beforeTalk({ onReleased = () => {}, waitMs = ANSWER_MS } = {}) {
      const state = status?.state ?? (isRefused ? "denied" : "");
      if (isProven || !hasToAsk({ state, hasWorked: readWorked(), isApple: isAppleBrowser(navigator.userAgent ?? "") })) return "";
      const late = new Promise((resolve) => { setTimeout(resolve, waitMs, ""); });
      return Promise.race([ask(onReleased), late]);
    },
  };
}

export const micPermission = createMicPermission();
