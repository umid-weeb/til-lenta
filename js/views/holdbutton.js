// The big microphone button, for a finger, a mouse, a key and a screen reader.
// What a press means is decided in core/listening.js.

import { createPress } from "../core/listening.js";
import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { isSheetOpen } from "../lib/sheet.js";

/** Space belongs to these when they are focused: it types in them, or presses them. */
const OWNS_SPACE = "button, a, summary, input, textarea, select";

/** The space bar works as the button does, wherever nothing else is waiting for it. */
function spaceKey(node, press) {
  return (event) => {
    const focused = document.activeElement;
    if (event.code !== "Space") return;
    if (isSheetOpen()) { // the key belongs to the panel, but a press that began before it ends here
      if (event.type === "keyup") press.up();
      return;
    }
    if (focused !== node && focused?.matches(OWNS_SPACE)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (event.type === "keydown") press.down();
    else press.up();
  };
}

/**
 * @param {Parameters<typeof createPress>[0]} actions
 * @returns {{ node: HTMLElement, ring: HTMLElement, onKey: (event: KeyboardEvent) => void, forget: () => void }}  ring: what swells with a voice
 */
export function holdButton(actions) {
  const press = createPress(actions);
  const ring = h("span", { class: "mic-ring", "aria-hidden": "true" });
  const node = h(
    "button",
    {
      class: "mic",
      type: "button",
      onpointerdown: (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        // The finger may slide off the button; lifting it must still count.
        node.setPointerCapture?.(event.pointerId);
        press.down();
      },
      onpointerup: () => press.up(),
      onpointercancel: () => press.up(),
      oncontextmenu: (event) => event.preventDefault(),
      // Enter on the focused button, or a screen reader's double tap: a click with no pointer before it.
      onclick: (event) => { if (event.detail === 0) press.tap(); },
    },
    ring,
    h("span", { class: "mic-face" }, icon("mic", { size: "lg" })),
  );
  return { node, ring, onKey: spaceKey(node, press), forget: () => press.forget() };
}
