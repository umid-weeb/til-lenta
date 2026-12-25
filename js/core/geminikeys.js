// The keys the AI teacher works with, in words the superadmin understands:
// what each of them is doing and whether anything has to be done about it.
// Pure: the card only draws what is here.

export const TONE_OF = Object.freeze({ good: "good", warn: "warn", bad: "bad", quiet: "quiet" });
/** The key that stands in the project's secrets and not in the app: it cannot be changed from here. */
export const SECRET_ID = 0;
const MINUTE = 60;
const HOUR = 3_600;
const DAY = 86_400;
/** A refusal longer ago than this, with answers since, is history. */
const RECENT = 10 * MINUTE;

const FAULTS = Object.freeze({
  spent: { text: "Limiti tugagan", advice: "Daqiqalik limit bo'lsa, bir necha daqiqada o'zi tiklanadi. Kunlik bo'lsa, ertaga. Kutmaslik uchun boshqa Google loyihadan zaxira kalit qo'sh." },
  unpaid: { text: "To'lov kerak", advice: "Google AI Studio'da shu loyihaning balansi tugagan yoki to'lovi yoqilmagan. Uni to'g'irla yoki boshqa kalit qo'sh." },
  invalid: { text: "Kalit noto'g'ri yoki o'chirilgan", advice: "Uni olib tashlab, yangisini qo'sh." },
  blocked: { text: "Google bu kalitni bloklagan", advice: "Kalit oshkor bo'lgan yoki cheklangan bo'lishi mumkin. Yangisini yarat." },
  unsealed: { text: "Kalitni ochib bo'lmadi", advice: "Supabase'ning maxfiy kaliti almashgan. Bu kalitni olib tashlab, qaytadan qo'sh." },
  busy: { text: "Google javob bermayapti", advice: "Bu Google tomonidagi uzilish. Odatda o'zi tiklanadi." },
  silent: { text: "Google javobi kechikdi", advice: "Tarmoq yoki Google sekin. Birozdan keyin tekshirib ko'r." },
});

const seconds = (value) => (Number.isFinite(value) ? Math.max(0, value) : null);
const count = (value) => (Number.isInteger(value) && value > 0 ? value : 0);

/** The answer of the server, field by field. */
export function readKeys(sent) {
  const keys = (Array.isArray(sent?.keys) ? sent.keys : []).filter((key) => Number.isInteger(key?.id)).map((key) => ({
    id: key.id,
    label: typeof key.label === "string" ? key.label : "",
    tail: typeof key.tail === "string" ? key.tail : "",
    isOn: key.on !== false,
    fault: Object.hasOwn(FAULTS, key.fault) ? key.fault : "",
    okAgo: seconds(key.ok_ago ?? NaN),
    failedAgo: seconds(key.failed_ago ?? NaN),
    asked: count(key.asked),
    refused: count(key.refused),
  }));
  const secret = { id: SECRET_ID, label: "", tail: "", isOn: true, fault: "", okAgo: null, failedAgo: null, asked: 0, refused: 0 };
  const known = sent?.has_secret === true && keys.every(({ id }) => id !== SECRET_ID) ? [secret, ...keys] : keys;
  // One taken out of the secrets is of no use any more, whatever is remembered of it. It is asked last of all.
  const added = known.filter(({ id }) => id !== SECRET_ID);
  const inSecrets = sent?.has_secret === true ? known.filter(({ id }) => id === SECRET_ID) : [];
  return { keys: [...added, ...inSecrets], answers: count(sent?.answers), limit: count(sent?.answers_limit) };
}

export const nameOfKey = ({ id, label, tail }) => (id === SECRET_ID ? "Supabase'dagi kalit" : label || `Kalit …${tail}`);

/** "hozir", "5 daqiqa oldin", "3 soat oldin", "2 kun oldin" */
export function agoText(ago) {
  if (ago < MINUTE) return "hozirgina";
  if (ago < HOUR) return `${Math.floor(ago / MINUTE)} daqiqa oldin`;
  return ago < DAY ? `${Math.floor(ago / HOUR)} soat oldin` : `${Math.floor(ago / DAY)} kun oldin`;
}

const isFailing = ({ fault, okAgo, failedAgo }) => fault !== "" && failedAgo !== null && (okAgo === null || failedAgo < okAgo);

/** @returns {{ tone: string, text: string, advice: string }} */
export function stateOfKey(key) {
  if (!key.isOn) return { tone: TONE_OF.quiet, text: "O'chirib qo'yilgan", advice: "" };
  if (isFailing(key)) return { tone: TONE_OF.bad, ...FAULTS[key.fault] };
  if (key.okAgo === null) return { tone: TONE_OF.quiet, text: "Hali ishlatilmagan", advice: "" };
  if (key.fault !== "" && key.failedAgo !== null && key.failedAgo < RECENT) return { tone: TONE_OF.warn, text: "Qisman ishlayapti", advice: `Ba'zi so'rovlarni Google qaytardi: ${FAULTS[key.fault].text.toLowerCase()}. Zaxira kalit foyda beradi.` };
  return { tone: TONE_OF.good, text: "Ishlayapti", advice: "" };
}

/** @returns {{ tone: string, text: string, advice: string }} how the teacher as a whole is doing */
export function stateOfAll({ keys, answers, limit }) {
  const usable = keys.filter(({ isOn }) => isOn);
  const sound = usable.filter((key) => !isFailing(key));
  if (usable.length === 0) return { tone: TONE_OF.bad, text: "Kalit yo'q", advice: "Ustoz gaplasha olmaydi. Pastdan kalit qo'sh." };
  if (sound.length === 0) return { tone: TONE_OF.bad, text: "To'xtagan", advice: "Birorta kalit ishlamayapti. Yangi kalit qo'sh, ustoz bir daqiqada qaytadi." };
  if (limit > 0 && answers >= limit) return { tone: TONE_OF.warn, text: "Bugungi chegara", advice: "Ilovaning kunlik javoblar chegarasi to'ldi. Ertaga yana ochiladi." };
  if (sound.length < usable.length) return { tone: TONE_OF.warn, text: "Zaxirada", advice: "Kalitlardan biri ishlamayapti, ustoz qolgani bilan gaplashyapti." };
  if (sound.every(({ okAgo }) => okAgo === null)) return { tone: TONE_OF.quiet, text: "Tekshirilmagan", advice: "Kalit hali ishlatilmagan. Tekshirib qo'y." };
  return { tone: TONE_OF.good, text: "Ishlayapti", advice: usable.length === 1 ? "Kalit bitta. U to'xtasa, suhbat ham to'xtaydi: boshqa Google loyihadan zaxira qo'shib qo'y." : "" };
}
