// Nobody is listened to, and no clock runs, while the page is out of sight:
// what was going on is called off, and taken up again when the page is back.

/**
 * @param {{ cancel: () => boolean, resume: () => void }} round  cancel: says whether there was something to call off
 * @returns {() => void} ends the watch
 */
export function pauseOutOfSight({ cancel, resume }) {
  let isPaused = false;
  const onChange = () => {
    if (document.hidden) isPaused = cancel() || isPaused;
    else if (isPaused) {
      isPaused = false;
      resume();
    }
  };
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}
