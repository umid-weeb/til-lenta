// The microphone of a talk without a button: opened once however often it is
// asked for, and closed even if it opens too late.

/**
 * @template Ear
 * @param {{ open: (handlers: object) => Promise<Ear & { close: () => void }>, onOpened: (ear: Ear) => void, onReleased: () => void }} setup
 */
export function createMicDoor({ open, onOpened, onReleased }) {
  let ear = null;
  let opening = null;
  let turn = 0; // an opening that was given up belongs to an earlier one

  async function begin(handlers) {
    const mine = turn;
    try {
      const opened = await open(handlers);
      if (mine !== turn) {
        opened.close();
        return false;
      }
      ear = opened;
      onOpened(opened);
      return true;
    } catch (error) {
      if (mine !== turn) return false; // nobody waits for it any more
      throw error;
    } finally {
      if (mine === turn) opening = null;
    }
  }

  return {
    ear: () => ear,
    /** @param {object} handlers @returns {Promise<boolean>} false when it was closed meanwhile */
    async open(handlers) {
      if (ear) return true;
      opening ??= begin(handlers);
      return opening;
    },
    close() {
      if (!ear && !opening) return;
      turn += 1;
      opening = null;
      ear?.close();
      ear = null;
      onReleased();
    },
  };
}
