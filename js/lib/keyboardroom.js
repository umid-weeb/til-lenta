// A phone's keyboard lies over a page instead of making it shorter, and the
// phone then pushes the page up: a field at the foot is seen, but what it
// answers is not. This keeps a full-screen element in the part still seen.

/** Less than this is the browser's own bar coming or going. */
const KEYBOARD_FROM = 120;
const PINCHED = 1.05;
const CLASS = "above-keyboard";

/**
 * @param {HTMLElement} node  fixed to the edges of the screen
 * @returns {() => void} stops, and leaves the element as it was
 */
export function keepAboveKeyboard(node, { view = globalThis.visualViewport, fullHeight = () => document.documentElement.clientHeight } = {}) {
  if (!view) return () => {};
  const place = (isCovered) => {
    node.classList.toggle(CLASS, isCovered);
    node.style.top = isCovered ? `${view.offsetTop}px` : "";
    node.style.height = isCovered ? `${view.height}px` : "";
  };
  const fit = () => place(view.scale < PINCHED && fullHeight() - view.height > KEYBOARD_FROM);
  view.addEventListener("resize", fit);
  view.addEventListener("scroll", fit);
  fit();
  return () => {
    view.removeEventListener("resize", fit);
    view.removeEventListener("scroll", fit);
    place(false);
  };
}
