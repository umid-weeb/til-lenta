// The microphone held open for a talk without a button: everything it hears is
// handed over piece by piece, and stays on the device until somebody is found
// to be speaking (core/freetalk.js).

import { RecordError, openMicrophone } from "./recorder.js";

const WORKLET = new URL("./earworklet.js", import.meta.url).href;
/** The browser's sound thread works in blocks of so many samples. */
const BLOCK = 128;
/** Long enough for the pitch of a deep voice, short enough to be quick. */
const PIECE_S = 0.04;
/** With no sound at all for so long, not even silence, the phone has put the page's sound to sleep. */
const ASLEEP_MS = 2_500;
const CHECK_MS = 500;
/** Told to the part in the sound thread, which works on for ever otherwise. */
const CLOSE = "close";

export const canHoldOpen = () => typeof AudioWorkletNode !== "undefined" && Boolean(globalThis.navigator?.mediaDevices?.getUserMedia);

const loaded = new WeakMap(); // by context
/** Once for a talk, and once more after a failure. */
function loadWorklet(context) {
  const known = loaded.get(context);
  if (known) return known;
  const loading = context.audioWorklet.addModule(WORKLET);
  loaded.set(context, loading);
  loading.catch(() => loaded.delete(context));
  return loading;
}

/** Have it loaded before it is needed. @param {AudioContext} context */
export function prepareEar(context) {
  loadWorklet(context).catch(() => {}); // tried once more when the microphone is opened
}

/** Calls back once, when the microphone has gone silent for a reason of the phone's: a call, another app, sleep. */
function watchLoss({ track, isAlive, onLost }) {
  let isOver = false;
  const lost = () => {
    if (isOver) return;
    stop();
    onLost();
  };
  const timer = setInterval(() => { if (!isAlive()) lost(); }, CHECK_MS);
  track?.addEventListener("ended", lost);
  track?.addEventListener("mute", lost);
  function stop() {
    isOver = true;
    clearInterval(timer);
    track?.removeEventListener("ended", lost);
    track?.removeEventListener("mute", lost);
  }
  return stop;
}

/**
 * @param {AudioContext} context  already woken by a tap
 * @param {{ onSound: (samples: Float32Array) => void, onLost: () => void }} handlers  onLost: the microphone was taken away
 * @returns {Promise<{ rate: number, close: () => void }>}  rate: samples in a second
 * @throws {RecordError}
 */
export async function openEar(context, { onSound, onLost }) {
  // First of all: a microphone that waits for a slow network stays open, and nobody could close it.
  await loadWorklet(context).catch(() => { throw new RecordError("missing"); });
  const stream = await openMicrophone();
  try {
    context.resume().catch(() => {}); // opening a microphone can put a phone's sound to sleep; if it stays so, the loss is noticed
    return earOf(context, stream, { onSound, onLost });
  } catch {
    stream.getTracks().forEach((track) => track.stop());
    throw new RecordError("missing");
  }
}

function earOf(context, stream, { onSound, onLost }) {
  const source = context.createMediaStreamSource(stream);
  const size = Math.max(1, Math.round((context.sampleRate * PIECE_S) / BLOCK)) * BLOCK;
  const node = new AudioWorkletNode(context, "ear", { numberOfInputs: 1, numberOfOutputs: 1, processorOptions: { size } });
  let lastAt = performance.now();
  node.port.onmessage = ({ data }) => {
    lastAt = performance.now();
    onSound(data);
  };
  source.connect(node);
  node.connect(context.destination); // it plays silence; unconnected, some browsers do not run it
  const stopWatching = watchLoss({ track: stream.getTracks()[0], isAlive: () => performance.now() - lastAt < ASLEEP_MS, onLost });
  return {
    rate: context.sampleRate,
    close() {
      stopWatching();
      node.port.onmessage = null;
      node.port.postMessage(CLOSE);
      source.disconnect();
      node.disconnect();
      stream.getTracks().forEach((track) => track.stop());
    },
  };
}
