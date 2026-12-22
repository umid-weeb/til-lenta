// Where the page runs: inside Claude (account storage, Claude voice, AI partner)
// or on its own address as a home-screen app, where everything stays on the device.

/** True when the page was opened on its own address, outside Claude. */
export function isStandalone() {
  return !globalThis.window?.claude?.use;
}

/** True when it runs as an installed app (home-screen icon, Dock), not in a browser tab. */
export function isInstalled() {
  const isPhoneApp = globalThis.navigator?.standalone === true;
  return isPhoneApp || Boolean(globalThis.matchMedia?.("(display-mode: standalone)").matches);
}
