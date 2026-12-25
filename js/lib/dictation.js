// One short phrase said aloud, turned into text by the browser itself.

const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;

/** Does this browser turn speech into text? */
export const canDictate = () => typeof Recognition === "function";

/**
 * Listen to one phrase.
 * @param {object} options
 * @param {string} options.locale  "ru-RU"
 * @param {(text: string) => void} options.onText  what has been heard so far, then the whole of it
 * @param {(reason: "" | "denied" | "failed") => void} options.onEnd  called once, whatever happened
 * @returns {() => void} stops listening
 */
export function dictate({ locale, onText, onEnd }) {
  const session = new Recognition();
  let reason = "";
  session.lang = locale;
  session.interimResults = true;
  session.maxAlternatives = 1;
  session.onresult = ({ results }) => onText(Array.from(results, ([best]) => best.transcript).join(" ").trim());
  session.onerror = ({ error }) => {
    if (error === "not-allowed" || error === "service-not-allowed") reason = "denied";
    else if (error !== "no-speech" && error !== "aborted") reason = "failed";
  };
  session.onend = () => onEnd(reason);
  session.start();
  return () => session.stop();
}
