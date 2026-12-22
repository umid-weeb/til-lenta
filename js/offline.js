// On its own address the app has to open with no network at all, like an
// installed app. A service worker keeps a copy of every file for that.

import { isStandalone } from "./host.js";

const WORKER_PATH = "sw.js";

export async function prepareOffline() {
  if (!isStandalone() || !("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register(WORKER_PATH, { updateViaCache: "none" });
    // Ask the system not to clear this app's saved progress when space runs low.
    await navigator.storage?.persist?.();
  } catch {
    // No worker here (local preview, private window): the app still runs while online.
  }
}
