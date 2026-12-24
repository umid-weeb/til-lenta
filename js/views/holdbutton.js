// The big microphone button, for a finger, a mouse, a key and a screen reader.
// What a press means is decided in core/listening.js.

import { createPress } from "../core/listening.js";
import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

/** Space belongs to these when they are focused: it types in them, or presses them. */
const OWNS_SPACE = "button, a, summary, input, textarea, select";

/** The space bar works as the button does, wherever nothing else is waiting for it. */
function spaceKey(node, press) {
  return (event) => {
    const focused = document.activeElement;
    if (event.code !== "Space" || (focused !== node && focused?.matches(OWNS_SPACE))) return;
    event.preventDefault();
    if (event.repeat) return;
    if (event.type === "keydown") press.down();
    else press.up();
  };
}

/**
 * @param {Parameters<typeof createPress>[0]} actions
 * @returns {{ node: HTMLElement, onKey: (event: KeyboardEvent) => void }}
 */
export function holdButton(actions) {
  const press = createPress(actions);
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
    h("span", { class: "mic-ring", "aria-hidden": "true" }),
    h("span", { class: "mic-face" }, icon("mic", { size: "lg" })),
  );
  return { node, onKey: spaceKey(node, press) };
}
