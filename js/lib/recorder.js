// Recording one spoken line with the device's microphone, which is let go
// straight after: while a page holds it, a phone plays every sound quietly and
// shows a warning light. Between two lines it may be kept ready (microphone.js).

const BITS_PER_SECOND = 32_000;
/** Chrome and Firefox record the first, Safari the second. */
const TYPES = Object.freeze(["audio/webm;codecs=opus", "audio/mp4"]);
const FFT_SIZE = 512;
/** Quieter than this at its loudest moment, a recording holds no speech. */
const SPEECH_LEVEL = 0.012;
const MIN_SPEECH_MS = 350;
/** The button is let go together with the last sound, not after it. */
const TAIL_MS = 220;
const BASE64_CHUNK = 0x8000;

/** The microphone is there, but could not be had as it was wished for, or is in use. */
const UNREADABLE = Object.freeze(["NotReadableError", "OverconstrainedError", "AbortError", "TrackStartError"]);
const REFUSED = Object.freeze(["NotAllowedError", "SecurityError"]);
const WISHES = Object.freeze({ channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true });

/** Why nothing was recorded: "denied", "taken" (in use by another app), "missing" (no microphone or no way to record) or "quiet". */
export class RecordError extends Error {
  /** @param {boolean} isSystem  refused by the phone itself, which has not given the browser its microphone */
  constructor(code, { isSystem = false } = {}) {
    super(code);
    this.name = "RecordError";
    this.code = code;
    this.isSystem = isSystem;
  }
}

function refusalOf({ name, message = "" }) {
  if (REFUSED.includes(name)) return new RecordError("denied", { isSystem: /system/i.test(message) });
  return new RecordError(UNREADABLE.includes(name) ? "taken" : "missing");
}

export function canRecord() {
  return Boolean(globalThis.navigator?.mediaDevices?.getUserMedia) && typeof MediaRecorder !== "undefined";
}

function recordingType() {
  return TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

/** iPhones route sound by what the page says it is doing. Others do not know the setting. */
export function setAudioSession(type) {
  try {
    if (navigator.audioSession) navigator.audioSession.type = type;
  } catch {
    // Refused while the microphone is still closing: the phone picks a route by itself.
  }
}

/** @throws {RecordError} */
export async function openMicrophone() {
  if (!canRecord()) throw new RecordError("missing");
  setAudioSession("play-and-record");
  const ask = (audio) => navigator.mediaDevices.getUserMedia({ audio });
  try {
    // Some phones have a microphone that takes none of the wishes: then as it is.
    return await ask(WISHES).catch((error) => (UNREADABLE.includes(error?.name) ? ask(true) : Promise.reject(error)));
  } catch (error) {
    throw refusalOf(error ?? {});
  }
}

const NO_METER = Object.freeze({ isBlind: true, level: () => 0, close: () => {} });

/** The voice matters more than its picture: a browser that cannot measure it still records it. */
function meterOrNone(context, stream) {
  try {
    return meterFor(context, stream);
  } catch {
    return NO_METER;
  }
}

/** How loud the microphone is right now, 0 to 1. */
function meterFor(context, stream) {
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = FFT_SIZE;
  source.connect(analyser);
  const samples = new Uint8Array(analyser.fftSize);
  const level = () => {
    analyser.getByteTimeDomainData(samples);
    return Math.sqrt(samples.reduce((sum, sample) => sum + ((sample - 128) / 128) ** 2, 0) / samples.length);
  };
  return { level, close: () => source.disconnect() };
}

async function toBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = "";
  for (let at = 0; at < bytes.length; at += BASE64_CHUNK) text += String.fromCharCode(...bytes.subarray(at, at + BASE64_CHUNK));
  return btoa(text);
}

/**
 * Start recording. Resolves once the microphone really listens.
 * @param {AudioContext} context  for the level meter
 * @param {() => Promise<MediaStream>} open  where the microphone comes from
 * @returns {Promise<{ level: () => number, stop: () => Promise<{type: string, data: string}>, cancel: () => void }>}
 * @throws {RecordError}
 */
export async function startRecording(context, open = openMicrophone) {
  const stream = await open();
  try {
    context.resume().catch(() => {}); // opening a microphone can put a phone's sound to sleep; without it only the meter is lost
    return recordingOf(stream, context);
  } catch {
    // The browser has a microphone but cannot record from it, or the talk was closed meanwhile.
    stream.getTracks().forEach((track) => track.stop());
    throw new RecordError("missing");
  }
}

function recordingOf(stream, context) {
  const type = recordingType();
  const recorder = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: BITS_PER_SECOND });
  const meter = meterOrNone(context, stream);
  const pieces = [];
  let loudest = 0;
  let isMeasured = false; // while the page's sound sleeps, the meter shows silence whatever is said
  const startedAt = performance.now();
  recorder.addEventListener("dataavailable", (event) => { if (event.data.size > 0) pieces.push(event.data); });
  const release = () => {
    meter.close();
    stream.getTracks().forEach((track) => track.stop());
  };
  recorder.start();
  return {
    level() {
      const now = meter.level();
      loudest = Math.max(loudest, now);
      isMeasured ||= context.state === "running" && !meter.isBlind;
      return now;
    },
    async stop() {
      const isTooShort = performance.now() - startedAt < MIN_SPEECH_MS;
      // Already inactive when the phone took the microphone away, as a call does.
      if (recorder.state !== "inactive") {
        await new Promise((resolve) => { setTimeout(resolve, TAIL_MS); });
      }
      if (recorder.state !== "inactive") {
        const ended = new Promise((resolve) => { recorder.addEventListener("stop", resolve, { once: true }); });
        recorder.stop();
        await ended;
      }
      release();
      const isSilent = isMeasured && loudest < SPEECH_LEVEL;
      if (isTooShort || isSilent || pieces.length === 0) throw new RecordError("quiet");
      const blob = new Blob(pieces, { type: recorder.mimeType || type });
      return { type: blob.type, data: await toBase64(blob) };
    },
    cancel() {
      if (recorder.state !== "inactive") recorder.stop();
      release();
    },
  };
}
