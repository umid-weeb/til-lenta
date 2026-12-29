// Saying a word aloud. The device's own voice is tried first (instant, works
// offline); the Claude voice is the fallback; with neither, the app stays
// usable as text only.

const VOICE_WAIT_MS = 1200;
const START_TIMEOUT_MS = 1500;
const MS_PER_CHARACTER = 140;
const DEFAULT_RATE = 0.9;
const CLAUDE_RATE_MIN = 0.7;
const CLAUDE_RATE_MAX = 1.5;
const CLAUDE_VOICE_WAIT_MS = 4000;
const LOCALES = Object.freeze({
  ru: "ru-RU", en: "en-US", tr: "tr-TR", de: "de-DE", fr: "fr-FR", es: "es-ES", ar: "ar-SA", ko: "ko-KR", zh: "zh-CN",
});
/** The language of a word list as the browser names it. */
export const localeOf = (lang) => LOCALES[lang] ?? lang;
const GOOD_VOICE_NAMES = Object.freeze(["enhanced", "premium", "milena", "yuri", "katya", "google"]);

let mode = "auto";
let working = "";
let lastError = "";
let ttsPromise = null;
let stops = 0;

export function setVoiceMode(next) {
  if (next === mode) return;
  mode = next;
  working = "";
}

export function audioStatus() {
  return { mode, working, lastError };
}

/**
 * Whether the last attempt to speak found no voice. Steps that depend on
 * hearing are then swapped for ones that do not, until a voice speaks again.
 */
export function voiceFailed() {
  return working === "" && lastError !== "";
}

function engine() {
  return typeof speechSynthesis === "undefined" ? null : speechSynthesis;
}

function voicesReady() {
  const synth = engine();
  if (!synth) return Promise.resolve([]);
  const voices = synth.getVoices();
  if (voices.length > 0) return Promise.resolve(voices);
  return new Promise((resolve) => {
    const finish = () => resolve(synth.getVoices());
    synth.addEventListener("voiceschanged", finish, { once: true });
    setTimeout(finish, VOICE_WAIT_MS);
  });
}

function pickVoice(voices, lang) {
  const matching = voices.filter((voice) => voice.lang.replace("_", "-").toLowerCase().startsWith(lang));
  if (matching.length === 0) return null;
  const byName = GOOD_VOICE_NAMES.map((name) => matching.find((voice) => voice.name.toLowerCase().includes(name)));
  return byName.find(Boolean) ?? matching.find((voice) => voice.localService) ?? matching[0];
}

/** Resolves true once the device has finished speaking, false if it could not start. */
async function deviceSpeak(text, lang, rate) {
  const synth = engine();
  if (!synth) return false;
  const stopsBefore = stops;
  const voices = await voicesReady();
  const voice = pickVoice(voices, lang);
  if (voices.length > 0 && !voice) {
    lastError = "no_device_voice";
    return false;
  }
  if (stops !== stopsBefore) return true; // stopped before the voices had loaded: over, but not for want of a voice
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = localeOf(lang);
  utterance.rate = rate;
  if (voice) utterance.voice = voice;
  return new Promise((resolve) => {
    let started = false;
    let settled = false;
    const settle = (ok) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };
    utterance.onstart = () => { started = true; };
    utterance.onend = () => settle(true);
    utterance.onerror = () => settle(started);
    synth.speak(utterance);
    setTimeout(() => {
      if (started || synth.speaking) return;
      synth.cancel();
      lastError = "device_silent";
      settle(false);
    }, START_TIMEOUT_MS);
    setTimeout(() => settle(true), START_TIMEOUT_MS + text.length * MS_PER_CHARACTER);
  });
}

/** The Claude voice, or null when it is absent, failed to load or is slow to answer. */
function claudeVoice() {
  ttsPromise ??= window.claude.use("tts").catch(() => {
    ttsPromise = null;
    return null;
  });
  const tooSlow = new Promise((resolve) => setTimeout(() => resolve(null), CLAUDE_VOICE_WAIT_MS));
  return Promise.race([ttsPromise, tooSlow]);
}

async function claudeSpeak(text, lang, rate) {
  if (!window.claude?.use) return false;
  const tts = await claudeVoice();
  if (!tts) {
    lastError = "no_claude_voice";
    return false;
  }
  try {
    await tts.speak(text, { language: lang, rate: Math.min(CLAUDE_RATE_MAX, Math.max(CLAUDE_RATE_MIN, rate)) });
    return true;
  } catch (error) {
    lastError = error?.code ?? "claude_voice_failed";
    return false;
  }
}

const SPEAKERS = Object.freeze({ device: deviceSpeak, claude: claudeSpeak });

/**
 * Say `text` in `lang`. Resolves true when it was spoken, false when no voice
 * is available; never rejects.
 */
export async function speak(text, { lang = "ru", rate = DEFAULT_RATE } = {}) {
  if (mode === "off" || !text) return false;
  const order = mode === "auto" ? (working ? [working] : ["device", "claude"]) : [mode];
  for (const name of order) {
    if (await SPEAKERS[name](text, lang, rate)) {
      working = name;
      lastError = "";
      return true;
    }
  }
  if (mode === "auto") working = "";
  return false;
}

export function stopSpeaking() {
  stops += 1;
  engine()?.cancel();
  ttsPromise?.then((tts) => tts?.stop?.()).catch(() => {});
}

/** Load the voice list early so the first tap answers without a pause. */
export function warmUp() {
  voicesReady();
}
