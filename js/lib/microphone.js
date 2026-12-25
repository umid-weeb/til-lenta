// The microphone between two lines. Opening one takes a phone up to half a
// second, and a learner starts to speak the moment the button is pressed: the
// first syllable was lost. So while it is the learner's turn it is kept open,
// recording nothing, and let go again before any sound is played (a phone
// plays quietly while a page holds the microphone) or when it is not used.

/** Nobody is about to speak any more: the phone's warning light goes out. */
const KEPT_MS = 20_000;

const letGo = (stream) => stream.getTracks().forEach((track) => track.stop());
/** A call or another app may have taken it meanwhile. */
const isLive = (stream) => stream.getTracks().every((track) => track.readyState !== "ended" && !track.muted);

/**
 * @param {{ open: () => Promise<MediaStream>, onReleased: () => void, keptMs?: number }} setup
 *   onReleased: a microphone that was kept is free again, sound may go its usual way
 */
export function createMicrophone({ open, onReleased, keptMs = KEPT_MS }) {
  let kept = null; // on its way, or open
  let timer = 0;

  function drop() {
    clearTimeout(timer);
    const last = kept;
    kept = null;
    return last;
  }

  function release() {
    const last = drop();
    if (!last) return;
    last.then(letGo, () => {}); // it did not open: nothing to let go
    onReleased();
  }

  return {
    /** Have it open for the next line. */
    keepReady() {
      if (kept) return;
      const opening = open();
      kept = opening;
      timer = setTimeout(release, keptMs);
      opening.catch(() => { if (kept === opening) release(); }); // the learner is told when they press the button
    },

    /** The microphone for a line: the one kept ready, or a new one. @returns {Promise<MediaStream>} */
    async take() {
      const ready = await drop()?.catch(() => null);
      if (ready && isLive(ready)) return ready;
      if (ready) letGo(ready);
      return open();
    },

    release,
  };
}
