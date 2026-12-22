// A task that must not run twice at once, but must run again when it was asked
// for while running: what it was fetching may have changed in the meantime.

/**
 * @param {() => Promise<void>} task
 * @returns {() => Promise<void>} starts the task, or, while it runs, books one
 *   more run after it. The promise settles when no run is left.
 */
export function rerunnable(task) {
  let running = null;
  let isAgainWanted = false;
  const runAll = async () => {
    do {
      isAgainWanted = false;
      await task();
    } while (isAgainWanted);
  };
  return () => {
    if (running) {
      isAgainWanted = true;
      return running;
    }
    running = runAll().finally(() => {
      running = null;
    });
    return running;
  };
}
