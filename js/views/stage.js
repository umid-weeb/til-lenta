// The full-screen "stage" every activity runs on: close button, progress bar,
// a scrolling body and a fixed foot for the buttons.

import { stopSpeaking } from "../audio.js";
import { h, mount } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { isSheetOpen } from "../lib/sheet.js";

export const STAGE_CLOSED_EVENT = "stage:closed";
const COMBO_VISIBLE_FROM = 3;
/** Number keys pick an answer; Enter presses the main button. */
const ANSWER_KEYS = Object.freeze(["1", "2", "3", "4"]);
const TYPING_TAGS = Object.freeze(["INPUT", "TEXTAREA", "SELECT"]);
const PRESSABLE_TAGS = Object.freeze(["BUTTON", "A", "SUMMARY", ...TYPING_TAGS]);
/** The solid button of the foot. A way out such as "Bilmayman" is never pressed by Enter. */
const MAIN_BUTTON = ".btn:not(.ghost):not(.line)";

let closeCurrent = null;

function overlay() {
  return document.getElementById("overlay");
}

/** The page under a stage is out of reach for a finger, a key and a screen reader. */
function setBehind(isOutOfReach) {
  const page = document.getElementById("app");
  if (page) page.inert = isOutOfReach;
}

export function isStageOpen() {
  return !overlay().hidden;
}

/**
 * The keyboard on a stage: Escape closes it, 1-4 pick an answer, Enter goes on.
 * @param {{ root: HTMLElement, foot: HTMLElement, close: () => void }} stage
 */
function stageKeys({ root, foot, close }) {
  return (event) => {
    // A held key must not answer the next screen as well.
    if (event.repeat || isSheetOpen()) return; // a panel over the stage has the keys to itself
    if (event.key === "Escape") {
      close();
      return;
    }
    const focused = document.activeElement?.tagName ?? "";
    if (event.metaKey || event.ctrlKey || event.altKey || TYPING_TAGS.includes(focused)) return;
    const answerAt = ANSWER_KEYS.indexOf(event.key);
    if (answerAt >= 0) {
      root.querySelectorAll(".opt")[answerAt]?.click();
      return;
    }
    // A focused control answers Enter by itself; elsewhere Enter means "go on".
    if (event.key === "Enter" && !PRESSABLE_TAGS.includes(focused)) {
      event.preventDefault();
      [...foot.querySelectorAll(MAIN_BUTTON)].find((button) => !button.closest("[hidden]"))?.click();
    }
  };
}

/** What an activity gets back to fill its stage. */
function stageHandles({ close, isOpen, fill, combo, body, foot }) {
  return {
    close,
    isOpen,
    setProgress(fraction) {
      const done = Math.min(1, Math.max(0, fraction));
      fill.style.transform = `scaleX(${done.toFixed(3)})`;
      fill.parentElement.setAttribute("aria-valuenow", String(Math.round(done * 100)));
    },
    setCombo(value) {
      mount(combo, value >= COMBO_VISIBLE_FROM ? [icon("flame"), h("span", { class: "sr-only" }, "Ketma-ket to'g'ri: "), String(value)] : []);
    },
    show(bodyNodes, footNodes = []) {
      mount(body, bodyNodes);
      mount(foot, footNodes);
      body.scrollTop = 0;
    },
    setFoot(...nodes) {
      mount(foot, nodes);
    },
  };
}

/**
 * Open the stage. Returns handles to fill it.
 * @param {{ dark?: boolean, name?: string, aside?: Node, onClose?: () => void }} options
 *   name: a class for a stage laid out in its own way; aside: what stands beside the progress
 */
export function openStage({ dark = false, name = "", aside = null, onClose } = {}) {
  closeCurrent?.();
  const fill = h("i");
  const combo = h("span", { class: "combo", "aria-live": "polite" });
  const body = h("div", { class: "stage-body" });
  const foot = h("div", { class: "stage-foot" });

  const close = () => {
    if (closeCurrent !== close) return;
    closeCurrent = null;
    stopSpeaking();
    document.removeEventListener("keydown", onKey);
    setBehind(false);
    overlay().hidden = true;
    overlay().classList.remove("night");
    mount(overlay());
    onClose?.();
    document.dispatchEvent(new CustomEvent(STAGE_CLOSED_EVENT));
  };
  const root = h(
    "div",
    { class: `stage ${name}`.trim(), role: "dialog", "aria-modal": "true", "aria-label": "Mashq", tabIndex: -1 },
    h(
      "div",
      { class: "stage-top" },
      h("button", { class: "x", "aria-label": "Yopish", onclick: close }, icon("close")),
      h("div", { class: "bar", role: "progressbar", "aria-label": "Bajarildi", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": "0" }, fill),
      combo,
      aside,
    ),
    body,
    foot,
  );
  const onKey = stageKeys({ root, foot, close });
  mount(overlay(), root);
  overlay().classList.toggle("night", dark);
  overlay().hidden = false;
  setBehind(true);
  document.addEventListener("keydown", onKey);
  closeCurrent = close;
  root.focus({ preventScroll: true });

  return stageHandles({ close, isOpen: () => closeCurrent === close, fill, combo, body, foot });
}
