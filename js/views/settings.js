// "Sozlama": who is signed in, then the language, pace, word lists, reminders, voice, the
// account and the reset, each a row that opens in its place.

import { usesAccounts } from "../account.js";
import { courseNow, currentDeck } from "../app.js";
import { audioStatus, speak } from "../audio.js";
import { keptText } from "../core/keeps.js";
import { isStandalone } from "../host.js";
import { h, mount, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { saveTalksOver, talksOver } from "../lib/talkway.js";
import { getState, resetSpace, savePrefs } from "../store.js";
import { teachersKnow } from "../teachers-know.js";
import { accountGroup } from "./accountcard.js";
import { backupCard } from "./backupcard.js";
import { ownCourse } from "./coursepicker.js";
import { deckRowFold } from "./deckcard.js";
import { dangerButton } from "./forms.js";
import { pageHead } from "./pagehead.js";
import { segments } from "./parts.js";
import { profileCard, saveStateNow } from "./profilecard.js";
import { reminderRow } from "./reminders.js";
import { foldRow, rowGroup, switchRow } from "./setlist.js";
import { memoryRow } from "./teacherscard.js";

const ROUTE = "sozlama";
const PACES = Object.freeze([
  { id: "light", label: "Yengil", note: "Kuniga 20 tagacha yangi so'z. 1000 so'z taxminan 2 oyda." },
  { id: "plan", label: "1 oy", note: "5 tadan boshlanib 48 tagacha o'sadi. 1000 so'z 31-34 kunda; oxirgi haftalarda kuniga 50-60 daqiqa." },
  { id: "turbo", label: "Turbo", note: "Kuniga 60 tagacha. Faqat vaqting ko'p bo'lsa." },
]);
const VOICES = Object.freeze([
  { id: "auto", label: "Avto" },
  { id: "device", label: "Qurilma ovozi" },
  { id: "claude", label: "Claude ovozi" },
  { id: "off", label: "Ovozsiz" },
]);
const VOICE_ERRORS = Object.freeze({
  no_device_voice: "Qurilmada bu til uchun ovoz topilmadi.",
  device_silent: "Qurilma ovozi ishga tushmadi.",
  no_claude_voice: "Claude ovozi bu yerda mavjud emas.",
  rate_limited: "Claude ovozi limiti tugadi, birozdan keyin urin.",
  not_granted: "Claude ovozi o'chirib qo'yilgan.",
});
const VOICE_NAMES = Object.freeze({ device: "qurilma ovozi", claude: "Claude ovozi" });
const CLAUDE_VOICE = "claude";

/** What the last try of the voice came to: kept, as the page is drawn anew whenever something is saved. */
let triedVoice = "";
const VOICE_LINE_ID = "tried-voice";

function sayTried(text) {
  triedVoice = text;
  const line = document.getElementById(VOICE_LINE_ID);
  if (line) line.textContent = text;
}

function paceRow(prefs) {
  const pace = PACES.find((option) => option.id === prefs.pace) ?? PACES[1];
  return foldRow(
    "pace",
    { mark: "gauge", title: "Kunlik sur'at", value: pace.label },
    segments("Kunlik sur'at", PACES, pace.id, (id) => savePrefs({ pace: id })),
    h("p", { class: "small" }, pace.note),
    h("p", { class: "muted small" }, "Faqat yangi so'zlar soni o'zgaradi, takrorlar o'z kunida keladi. Bugun boshlagan bo'lsang, ertadan ishlaydi."),
  );
}

function voiceRow(prefs) {
  const choices = isStandalone() ? VOICES.filter((voice) => voice.id !== CLAUDE_VOICE) : VOICES;
  const test = async () => {
    sayTried("Tinglab ko'r…");
    const spoken = await speak(courseNow().hello, { lang: courseNow().lang });
    const status = audioStatus();
    sayTried(spoken
      ? `Ishladi: ${VOICE_NAMES[status.working] ?? "ovoz"}. Eshitilmagan bo'lsa, telefonning ovozsiz rejimini tekshir${isStandalone() ? "" : " yoki «Claude ovozi»ni tanla"}.`
      : `Ovoz chiqmadi. ${VOICE_ERRORS[status.lastError] ?? ""} Ilova matn bilan ham to'liq ishlaydi.`);
  };
  return foldRow(
    "voice",
    { mark: "speaker", title: "Talaffuz ovozi", value: (VOICES.find((voice) => voice.id === prefs.voice) ?? VOICES[0]).label },
    segments("Talaffuz ovozi", choices, prefs.voice, (id) => savePrefs({ voice: id })),
    h("button", { class: "btn block line", type: "button", onclick: test }, icon("play", { size: "sm" }), h("span", null, "Sinab ko'r: ", h("span", { lang: courseNow().lang }, courseNow().hello))),
    h("p", { class: "muted small", id: VOICE_LINE_ID, role: "status" }, triedVoice),
  );
}

const prefSwitch = (head, key, prefs) => switchRow({ ...head, isOn: prefs[key], onChange: (isOn) => savePrefs({ [key]: isOn }) });

/** Kept on this device: whether the teacher stays loud enough with an open microphone depends on it. */
const talkOverRow = () => switchRow({ mark: "mic", title: "Ustoz gapini gapirib bo'lish", note: "Telefonda ustoz ovozi pasayishi mumkin", isOn: talksOver(), onChange: saveTalksOver });

/** Progress that belongs to this device alone: the app on its own address with no accounts. */
const isDeviceOnly = () => isStandalone() && !usesAccounts();

function resetRow(redraw) {
  const deck = currentDeck();
  const reset = async () => {
    try {
      await resetSpace(deck.id);
      toast("Natijalar o'chirildi");
    } catch {
      toast("O'chirishda xato. Qayta urinib ko'r.");
    }
    redraw();
  };
  return foldRow(
    "reset",
    { mark: "trash", title: "Noldan boshlash" },
    h("p", { class: "small" }, `«${deck.name}» bo'yicha barcha natija, ketma-ketlik va takrorlash jadvali o'chadi. ${isDeviceOnly() ? "Faqat oldin olingan zaxira faylidan qaytarish mumkin." : "Barcha qurilmalaringda o'chadi. Buni qaytarib bo'lmaydi."}`),
    dangerButton(`reset:${deck.id}`, "Natijalarni o'chirish", "Ha, o'chirilsin", reset, redraw),
  );
}

/** Without accounts there is no profile to say it on: a backup file, or a line on where the results are. */
function storageBlock(redraw) {
  if (usesAccounts()) return null;
  if (isDeviceOnly()) return backupCard(redraw);
  const { text, note } = saveStateNow();
  return h("p", { class: "set-note" }, [`${text}.`, note].filter(Boolean).join(" "));
}

export function renderSettings(view) {
  const { prefs } = getState();
  // An answer may come from the server when the learner has long gone to another page.
  const redraw = () => { if (view.dataset.route === ROUTE) renderSettings(view); };
  const study = rowGroup({ title: "O'qish", dye: "violet" }, [ownCourse(), paceRow(prefs), deckRowFold(), reminderRow(redraw)]);
  const profile = profileCard({ isLearner: true });
  mount(
    view,
    pageHead({ title: "Sozlama" }, profile ?? study),
    profile ? study : null,
    rowGroup({ title: "Ovoz va suhbat", dye: "orange", note: usesAccounts() ? keptText(teachersKnow().keepsVoice) : "" }, [
      voiceRow(prefs),
      prefSwitch({ mark: "play", title: "So'zni o'zi o'qib bersin" }, "autoSpeak", prefs),
      prefSwitch({ mark: "music", title: "Mashqda tovush chiqsin" }, "sounds", prefs),
      usesAccounts() ? talkOverRow() : null,
      usesAccounts() ? memoryRow(redraw) : null,
    ]),
    storageBlock(redraw),
    accountGroup(redraw, { title: "Akkaunt" }),
    rowGroup({ dye: "red" }, [resetRow(redraw)]),
  );
}
