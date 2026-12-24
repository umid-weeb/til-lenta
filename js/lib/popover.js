// A small panel that a button opens and closes. It goes away with a second
// press, a press elsewhere, or Escape, which then closes nothing else.

import { reducedMotion } from "./motion.js";

const LEAVE_MS = 120;
/** Between the panel and the edge of the screen. */
const EDGE_PX = 14;
let lastId = 0;

/**
 * @param {HTMLButtonElement} trigger
 * @param {HTMLElement} panel  after the trigger in the page, so that Tab goes from one into the other
 * @returns {{ close: () => void }}
 */
export function popover(trigger, panel) {
  lastId += 1;
  panel.id ||= `popover-${lastId}`;
  panel.hidden = true;
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-controls", panel.id);

  const onPress = ({ target }) => { if (!panel.contains(target) && !trigger.contains(target)) close(); };
  const onKey = (event) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    close();
    trigger.focus({ preventScroll: true });
  };
  const listen = (isOn) => {
    const change = isOn ? "addEventListener" : "removeEventListener";
    document[change]("pointerdown", onPress, true);
    document[change]("keydown", onKey, true);
  };

  function open() {
    // It opens upwards: no higher than the room above the button, however much it holds.
    panel.style.setProperty("--room", `${Math.floor(trigger.getBoundingClientRect().top - EDGE_PX)}px`);
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    listen(true);
  }
  function close() {
    if (trigger.getAttribute("aria-expanded") === "false") return;
    trigger.setAttribute("aria-expanded", "false");
    listen(false);
    if (reducedMotion() || !panel.isConnected) {
      panel.hidden = true;
      return;
    }
    const leaving = panel.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(0.97)" }], { duration: LEAVE_MS, easing: "ease-in" });
    // Opened again meanwhile: it stays.
    leaving.onfinish = () => { panel.hidden = trigger.getAttribute("aria-expanded") === "false"; };
  }
  trigger.addEventListener("click", () => { if (trigger.getAttribute("aria-expanded") === "true") close(); else open(); });
  return { close };
}
