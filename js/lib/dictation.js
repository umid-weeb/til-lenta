// One short phrase said aloud, turned into text by the browser itself.

const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;

/** Does this browser turn speech into text? */
export const canDictate = () => typeof Recognition === "function";

/**
 * Listen to one phrase.
 * @param {object} options
 * @param {string} options.locale  "ru-RU"
 * @param {() => void} [options.onStart]  the microphone is on; before that the browser may still be asking for leave
 * @param {(text: string) => void} options.onText  what has been heard so far, then the whole of it
 * @param {(reason: "" | "denied" | "failed") => void} options.onEnd  called once, whatever happened
 * @returns {(isAtOnce?: boolean) => void} stops listening; at once: without waiting for what was said last
 */
export function dictate({ locale, onStart, onText, onEnd }) {
  const session = new Recognition();
  let reason = "";
  session.lang = locale;
  session.interimResults = true;
  session.maxAlternatives = 1;
  session.onstart = () => onStart?.();
  session.onresult = ({ results }) => onText(Array.from(results, ([best]) => best.transcript).join(" ").trim());
  session.onerror = ({ error }) => {
    if (error === "not-allowed" || error === "service-not-allowed") reason = "denied";
    else if (error !== "no-speech" && error !== "aborted") reason = "failed";
  };
  session.onend = () => onEnd(reason);
  session.start();
  return (isAtOnce = false) => (isAtOnce ? session.abort() : session.stop());
}
