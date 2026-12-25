// The browser's leave to use the microphone: whether it is there, asking for
// it, and noticing when it is given in the settings. A browser puts its question
// only over the page and closes it as it likes, so it is asked for before a
// talk, by a press of its own, and not while the talk button is held down.

import { NEED, isAppleBrowser, needOf } from "../core/micstate.js";
import { canRecord, openMicrophone, setAudioSession } from "./recorder.js";

const WORKED_KEY = "til-lenta:mic-ok";
const MAY_ASK_AGAIN = Object.freeze([NEED.ask, NEED.nothing]);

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
  const listeners = new Set();
  const tell = () => { for (const listener of [...listeners]) listener(); };

  const need = () => (isProven ? NEED.nothing : needOf({
    canRecord: canRecord(), state: status?.state ?? (isRefused ? "denied" : ""),
    hasWorked: readWorked(), isApple: isAppleBrowser(navigator.userAgent ?? ""),
  }));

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

  return {
    need,
    noteOpened,
    noteRefused,
    /** Whether the browser may put its question when a microphone is opened now. */
    mayBeAsked: () => !isProven && status?.state !== "granted",

    /** Look at the permission and go on looking. Done ahead of time: at the press itself there is no time to wait for the answer. */
    async follow() {
      if (status) return;
      try {
        status = await navigator.permissions.query({ name: "microphone" });
        status.addEventListener("change", () => {
          isProven = false;
          tell();
        });
      } catch {
        status = null; // an older browser: what is known is what has happened here
      }
    },

    /** @returns {() => void} stops telling */
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /**
     * Have the browser put its question; to be called inside a press.
     * @returns {Promise<{ code: string, isSystem: boolean, canAskAgain: boolean } | null>} what went wrong, null for nothing
     */
    async ask() {
      try {
        const stream = await openMicrophone();
        stream.getTracks().forEach((track) => track.stop());
        noteOpened();
        return null;
      } catch (error) {
        const { code = "missing", isSystem = false } = error;
        if (code === "denied") noteRefused();
        return { code, isSystem, canAskAgain: code === "denied" && !isSystem && status !== null && MAY_ASK_AGAIN.includes(need()) };
      } finally {
        setAudioSession("auto");
      }
    },
  };
}

export const micPermission = createMicPermission();
