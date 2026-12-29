// The screen kept on while nobody touches it: a phone would go dark in the
// middle of a talk without a button, and a page in the dark hears nothing.

/** @returns {{ keep: (isOn: boolean) => void }} */
export function createAwake() {
  let isWanted = false;
  let lock = null;

  async function take() {
    try {
      const taken = await navigator.wakeLock.request("screen");
      if (isWanted && !lock) lock = taken;
      else taken.release().catch(() => {}); // let go already
    } catch {
      // Not known to this browser, or refused with a low battery: the phone sleeps when it likes, and the talk rests.
    }
  }

  return {
    keep(isOn) {
      if (isWanted === isOn) return;
      isWanted = isOn;
      if (isOn) {
        take();
        return;
      }
      lock?.release().catch(() => {}); // the phone has taken it back itself
      lock = null;
    },
  };
}
