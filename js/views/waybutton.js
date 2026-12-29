// The small button beside the microphone: from talking freely to holding the
// button down, and back. It shows the way that is not in use.

import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

const OTHERS = Object.freeze({
  press: { mark: "press", word: "Bosib", name: "Tugmani bosib gapirish" },
  free: { mark: "waves", word: "Erkin", name: "Tugmasiz, erkin gaplashish" },
});

/** @param {() => void} onChange @returns {{ node: HTMLElement, paint: (view: { isFree: boolean }) => void }} */
export function wayButton(onChange) {
  const face = h("span", { class: "way-face" });
  const word = h("span", { class: "way-word", "aria-hidden": "true" });
  const change = ({ detail }) => {
    if (detail > 0) node.blur(); // clicked with a mouse: the space bar goes on being the microphone's
    onChange();
  };
  const node = h("button", { class: "way", type: "button", onclick: change }, face, word);
  let shown = null;
  return {
    node,
    paint({ isFree }) {
      const other = isFree ? OTHERS.press : OTHERS.free;
      if (shown === other) return;
      shown = other;
      face.replaceChildren(icon(other.mark));
      word.textContent = other.word;
      node.setAttribute("aria-label", other.name);
    },
  };
}
