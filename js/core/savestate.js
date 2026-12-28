// What the profile says of the learner's results: saved, on their way to the
// account, or on this device alone. Pure text; views/profilecard.js shows it.

export const SAVE_TONE = Object.freeze({ good: "good", busy: "busy", warn: "warn" });

// Why the last attempt to save to the account failed, in words; other codes are shown as they are.
const UNREACHED = "unavailable";
const ERROR_TEXT = Object.freeze({
  [UNREACHED]: "serverga ulanib bo'lmadi",
  server_error: "serverda xato chiqdi",
  quota: "akkauntdagi joy to'ldi (ustozingga ayt)",
  too_large: "bitta to'plam juda kattalashib ketdi",
});
const OFFLINE = "Javoblaring shu qurilmada turibdi, internet kelganda o'zi yuboriladi.";
const NO_ACCOUNT = "Natijalar hozir faqat shu qurilmada saqlanyapti. Claude ichida ochilganda hisobingga bog'lanadi.";

const errorNote = (error) => (error ? `So'nggi urinish xatosi: ${ERROR_TEXT[error] ?? error}. Ilova o'zi qayta urinadi.` : "");

/**
 * @param {{ status: string, waiting: number, error: string, hasAccount: boolean }} now
 *   status: the store's own word for it; waiting: answers that have not been sent; error: the code of the last failure
 * @returns {{ tone: string, text: string, note: string }}  note: what else has to be known; "" when all is well
 */
export function saveStateOf({ status, waiting, error, hasAccount }) {
  const note = errorNote(error);
  const cutOff = { tone: SAVE_TONE.warn, text: "Ulanmagan" };
  if (status === "loading") return { tone: SAVE_TONE.busy, text: "Ulanmoqda", note };
  if (status !== "synced") return { ...cutOff, note: [hasAccount ? OFFLINE : NO_ACCOUNT, error === UNREACHED ? "" : note].filter(Boolean).join(" ") };
  if (waiting === 0) return { tone: SAVE_TONE.good, text: "Saqlangan", note };
  if (error === UNREACHED) return { ...cutOff, note: OFFLINE };
  return error ? { tone: SAVE_TONE.warn, text: "Saqlanmadi", note } : { tone: SAVE_TONE.busy, text: "Saqlanmoqda", note };
}
