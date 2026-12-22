// The full-screen "stage" every activity runs on: close button, progress bar,
// a scrolling body and a fixed foot for the buttons.

import { stopSpeaking } from "../audio.js";
import { h, mount } from "../lib/dom.js";

export const STAGE_CLOSED_EVENT = "stage:closed";
const COMBO_VISIBLE_FROM = 3;

let closeCurrent = null;

function overlay() {
  return document.getElementById("overlay");
}

export function isStageOpen() {
  return !overlay().hidden;
}

export function closeStage() {
  closeCurrent?.();
}

/**
 * Open the stage. Returns handles to fill it.
 * @param {{ dark?: boolean, onClose?: () => void }} options
 */
export function openStage({ dark = false, onClose } = {}) {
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
    overlay().hidden = true;
    overlay().classList.remove("night");
    mount(overlay());
    onClose?.();
    document.dispatchEvent(new CustomEvent(STAGE_CLOSED_EVENT));
  };
  const onKey = (event) => {
    if (event.key === "Escape") close();
  };

  const root = h(
    "div",
    { class: "stage", role: "dialog", "aria-modal": "true" },
    h(
      "div",
      { class: "stage-top" },
      h("button", { class: "x", "aria-label": "Yopish", onclick: close }, "✕"),
      h("div", { class: "bar" }, fill),
      combo,
    ),
    body,
    foot,
  );
  mount(overlay(), root);
  overlay().classList.toggle("night", dark);
  overlay().hidden = false;
  document.addEventListener("keydown", onKey);
  closeCurrent = close;

  return {
    close,
    isOpen: () => closeCurrent === close,
    setProgress(fraction) {
      fill.style.width = `${Math.round(Math.min(1, Math.max(0, fraction)) * 100)}%`;
    },
    setCombo(value) {
      combo.textContent = value >= COMBO_VISIBLE_FROM ? `🔥 ${value}` : "";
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
