// The second tap of a double one falls on what has just come up under the
// finger. It is not meant for that.

const DOUBLE_TAP_MS = 350;

/**
 * To be made when a screen comes up.
 * @returns {(act: () => void) => () => void}  what a button does, once the screen has stood for a moment
 */
export function pastDoubleTap() {
  const shownAt = performance.now();
  return (act) => () => {
    if (performance.now() - shownAt >= DOUBLE_TAP_MS) act();
  };
}
