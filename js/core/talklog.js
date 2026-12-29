// The talks as the superadmin reads them: day by day, both sides, with what
// the teacher made of each line. Also how long they are kept, as the learner is told.

import { MONTHS } from "./calendar.js";
import { TEACHER_NAMES } from "./cast.js";
import { dayToDate } from "./srs.js";

/** As in backend/schema.sql: tl.talk_text_days and tl.talk_voice_days. */
export const TEXT_DAYS = 60;
export const VOICE_DAYS = 30;

export const TONE = Object.freeze({ good: "good", bad: "bad", plain: "plain" });
/** What kind of a line it is; as in backend/tutor/diary.js. */
const KIND = Object.freeze({ silent: "silent", failed: "failed", hidden: "hidden" });
const MOVES = Object.freeze({
  answer: "savolga javob", fix: "xatosini tuzatdi", check: "iborani tekshirdi", recall: "o'tilganini so'radi", live: "yangi ibora", figures: "son yoki soat",
  teach: "grammatika", practise: "mashq", chat: "suhbat", play: "hazil", bait: "ayyor savol",
});
const REFUSALS = Object.freeze({
  empty: "javob bo'sh keldi", forbidden: "aytib bo'lmaydigan gap", number: "o'ylab topilgan son", alphabet: "o'zbekcha so'z kirillda", leak: "javobni aytib qo'ydi", drill: "mashqqa o'xshab qoldi", secrecy: "sir saqlashga va'da berdi",
});

const textOf = (value) => (typeof value === "string" ? value.trim() : "");
const listOf = (value) => (Array.isArray(value) ? value : []);

/** @param {number} day  a study day @param {number} today @returns {string} "Bugun", "Kecha" or "22-dekabr" */
export function dayName(day, today) {
  if (day === today) return "Bugun";
  if (day === today - 1) return "Kecha";
  const date = dayToDate(day);
  return `${date.getUTCDate()}-${MONTHS[date.getUTCMonth()]}`;
}

/** @param {object} sent  the answer of "talk_days" @returns {{ days: { day: number, lines: number, failed: number, voices: number }[], keepsVoice: boolean }} */
export function readDays(sent) {
  const count = (value) => (Number.isInteger(value) ? value : 0);
  const days = listOf(sent?.days).filter(({ day }) => Number.isInteger(day)).map(({ day, lines, failed, voices }) => ({ day, lines: count(lines), failed: count(failed), voices: count(voices) }));
  return { days, keepsVoice: sent?.keeps_voice === true };
}

const twoDigits = (number) => String(number).padStart(2, "0");
const clockOf = (seconds) => {
  const at = new Date(seconds * 1000);
  return `${twoDigits(at.getHours())}:${twoDigits(at.getMinutes())}`;
};

/** What was made of the learner's words. */
function verdictOf({ verdict, own, result }) {
  if (verdict === "right" || own === "right" || result === "right") return { tone: TONE.good, text: "To'g'ri deb topdi" };
  if (verdict === "close" || own === "wrong") return { tone: TONE.bad, text: "Xato deb topdi" };
  return null;
}

const fixText = ({ ru, uz, why }) => [`To'g'risi: ${textOf(ru)}`, textOf(uz), textOf(why)].filter(Boolean).join(" · ");

/** What the owner needs to tell whose mistake it was: the listener's, the model's or the app's own. */
function notesOf(about) {
  const refused = listOf(about.refused).map((code) => REFUSALS[code] ?? textOf(code)).filter(Boolean);
  return [
    textOf(about.other) && `Ikkinchi eshituvchi boshqacha yozdi: «${textOf(about.other)}»`,
    textOf(about.raw) && `Modelning asl gapi (ilova o'zgartirgan): «${textOf(about.raw)}»`,
    refused.length > 0 && `Modelning ${refused.length} ta javobi qaytarildi: ${refused.join(", ")}`,
    about.canned === true && "Model yaroqli javob bermadi, tayyor gap aytildi",
    textOf(about.fault) && `Sababi: ${textOf(about.fault)}`,
  ].filter(Boolean);
}

/** What stands where words would be. */
const INSTEAD = Object.freeze({
  [KIND.silent]: "Hech narsa eshitilmadi",
  [KIND.hidden]: "Og'ir gap yoki undan keyingi suhbat. Bunday gapning matni ham, ovozi ham saqlanmaydi.",
  [KIND.failed]: "Javob kelmadi",
});

function readLine({ id, at, mode, heard, say, about, voice }) {
  const known = about && typeof about === "object" ? about : {};
  const kind = textOf(known.kind);
  const isPhraseTold = textOf(known.phrase?.ru) !== "";
  return {
    id, time: Number.isFinite(at) ? clockOf(at) : "", teacher: TEACHER_NAMES[mode] ?? "", heard: textOf(heard), say: textOf(say),
    instead: INSTEAD[kind] ?? "", isTyped: known.typed === true, hasVoice: voice === true,
    move: MOVES[known.move] ?? "", isDeep: known.deep === true,
    verdict: verdictOf(known), fix: textOf(known.fix?.ru) ? fixText(known.fix) : "",
    phrase: isPhraseTold ? `${textOf(known.phrase.ru)} (${textOf(known.phrase.uz)})` : "",
    notes: notesOf(known),
  };
}

/** @param {object} sent  the answer of "talk_lines" @returns {ReturnType<typeof readLine>[]} */
export const readLines = (sent) => listOf(sent?.lines).filter((line) => Number.isInteger(line?.id)).map(readLine);
