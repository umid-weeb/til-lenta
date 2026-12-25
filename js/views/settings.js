// "Sozlama": pace, voice, reminders, word lists, sync state, reset.

import { signedIn, usesAccounts } from "../account.js";
import { currentDay, currentDeck, currentDays } from "../app.js";
import { audioStatus, speak } from "../audio.js";
import { isStandalone } from "../host.js";
import { h, mount, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { getState, getSyncError, pendingCount, resetSpace, savePrefs } from "../store.js";
import { accountCard } from "./accountcard.js";
import { backupCard } from "./backupcard.js";
import { cardHead } from "./cardhead.js";
import { deckCard } from "./deckcard.js";
import { pageHead } from "./pagehead.js";
import { remindersCard } from "./reminders.js";
import { teachersCard } from "./teacherscard.js";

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
const TEST_PHRASE = "Привет! Как дела?";
const CLAUDE_VOICE = "claude";
// Why the last attempt to save to the account failed, in words; other codes are shown as they are.
const SYNC_ERROR_TEXT = Object.freeze({
  unavailable: "serverga ulanib bo'lmadi",
  server_error: "serverda xato chiqdi",
  quota: "akkauntdagi joy to'ldi (ustozingga ayt)",
  too_large: "bitta to'plam juda kattalashib ketdi",
});

/** What the last try of the voice came to: kept, as the page is drawn anew whenever something is saved. */
let triedVoice = "";
const VOICE_LINE_ID = "tried-voice";

function sayTried(text) {
  triedVoice = text;
  const line = document.getElementById(VOICE_LINE_ID);
  if (line) line.textContent = text;
}

/** Whether the reset button has been pressed once and waits for confirmation. */
let isResetArmed = false;

function segments(name, options, active, onPick) {
  return h("div", { class: "segments", role: "group", "aria-label": name }, options.map((option) => h("button", { type: "button", "aria-pressed": String(option.id === active), onclick: () => onPick(option.id) }, option.label)));
}

/** A switch: the words on the left, the switch at the right. */
function toggle(text, key, prefs) {
  return h("label", { class: "toggle" }, h("span", { class: "grow" }, text), h("input", { type: "checkbox", role: "switch", checked: prefs[key], onchange: (event) => savePrefs({ [key]: event.target.checked }) }));
}

function paceCard(prefs) {
  const pace = PACES.find((option) => option.id === prefs.pace) ?? PACES[1];
  return h(
    "section",
    { class: "card stack" },
    cardHead({ mark: "gauge", dye: "orange", title: "Sur'at", badge: h("span", { class: "pill" }, pace.label) }),
    segments("Sur'at", PACES, pace.id, (id) => savePrefs({ pace: id })),
    h("p", { class: "small" }, pace.note),
    h("p", { class: "muted small" }, "Sur'at faqat yangi so'zlar soniga ta'sir qiladi; takrorlar har doim o'z kunida keladi. Bugun boshlab qo'ygan bo'lsang, o'zgarish ertadan kuchga kiradi."),
  );
}

function voiceCard(prefs) {
  const test = async () => {
    sayTried("Tinglab ko'r…");
    const spoken = await speak(TEST_PHRASE, { lang: "ru" });
    const status = audioStatus();
    sayTried(spoken
      ? `Ishladi: ${VOICE_NAMES[status.working] ?? "ovoz"}. Eshitilmagan bo'lsa, telefonning ovozsiz rejimini tekshir${isStandalone() ? "" : " yoki «Claude ovozi»ni tanla"}.`
      : `Ovoz chiqmadi. ${VOICE_ERRORS[status.lastError] ?? ""} Ilova matn bilan ham to'liq ishlaydi.`);
  };
  return h(
    "section",
    { class: "card stack" },
    cardHead({ mark: "speaker", dye: "pink", title: "Ovoz" }),
    segments("Ovoz", isStandalone() ? VOICES.filter((voice) => voice.id !== CLAUDE_VOICE) : VOICES, prefs.voice, (id) => savePrefs({ voice: id })),
    h("div", null, toggle("So'z chiqqanda avtomatik o'qisin", "autoSpeak", prefs), toggle("So'z va gap yig'ishda tovush chiqsin", "sounds", prefs)),
    h("button", { class: "btn block deep", type: "button", onclick: test }, icon("speaker"), h("span", null, "Sinash: ", h("span", { lang: "ru" }, TEST_PHRASE))),
    h("p", { class: "muted small", id: VOICE_LINE_ID, role: "status" }, triedVoice),
  );
}

/** Progress that belongs to this device alone: the app on its own address with no accounts. */
const isDeviceOnly = () => isStandalone() && !usesAccounts();

/** What the account holds, in numbers that can be compared with the other device. */
function savedText() {
  const { learnedCount } = currentDay();
  if (!usesAccounts() || learnedCount === 0) return "Hammasi saqlangan. Mac va iPhone'da bir xil ko'rinadi.";
  const studied = Object.values(currentDays()).filter((day) => (day.a ?? 0) > 0).length;
  return `Akkauntingda: ${learnedCount} so'z, ${studied} kun dars. @${signedIn().username} bilan kirilgan har bir qurilmada shu sonlar chiqadi.`;
}

function syncCard(state) {
  const waiting = pendingCount();
  const offline = usesAccounts()
    ? "Hozir serverga ulanib bo'lmadi: javoblaring shu qurilmada turibdi va internet kelganda o'zi yuboriladi."
    : "Hozir faqat shu qurilmada saqlanyapti. Claude ichida ochilganda hisobingga bog'lanadi.";
  const text = state.status === "synced"
    ? waiting > 0 ? "Saqlanmoqda…" : savedText()
    : state.status === "loading"
      ? "Ulanmoqda…"
      : offline;
  const isSaved = state.status === "synced" && waiting === 0;
  const error = getSyncError();
  return h(
    "section",
    { class: "card stack" },
    cardHead({ mark: "cloud", dye: "green", title: "Saqlash", note: text, badge: isSaved ? h("span", { class: "pill good" }, icon("check"), "Saqlangan") : null }),
    error ? h("p", { class: "muted small" }, `So'nggi urinish xatosi: ${SYNC_ERROR_TEXT[error] ?? error}. Ilova o'zi qayta urinadi.`) : null,
  );
}

function resetCard(view) {
  const deck = currentDeck();
  const arm = () => {
    isResetArmed = true;
    renderSettings(view);
  };
  const reset = async () => {
    isResetArmed = false;
    await resetSpace(deck.id).catch(() => toast("O'chirishda xato. Qayta urinib ko'r."));
    toast("Natijalar o'chirildi");
  };
  return h(
    "section",
    { class: "card stack danger-zone" },
    cardHead({ mark: "alert", dye: "red", title: "Noldan boshlash", note: `«${deck.name}» bo'yicha barcha natija o'chiriladi` }),
    h("p", { class: "small" }, `«${deck.name}» bo'yicha barcha natija, ketma-ketlik va takrorlash jadvali o'chadi. ${isDeviceOnly() ? "Faqat oldin olingan zaxira faylidan qaytarish mumkin." : "Barcha qurilmalaringda o'chadi. Buni qaytarib bo'lmaydi."}`),
    isResetArmed
      ? h("div", { class: "row" }, h("button", { class: "btn grow", onclick: reset }, icon("alert"), "Ha, o'chirilsin"), h("button", { class: "btn grow ghost", onclick: () => { isResetArmed = false; renderSettings(view); } }, "Bekor"))
      : h("button", { class: "btn block line danger", onclick: arm }, icon("trash"), "Natijalarni o'chirish"),
  );
}

export function renderSettings(view) {
  const state = getState();
  // An answer may come from the server when the learner has long gone to another page.
  const redraw = () => { if (view.dataset.route === ROUTE) renderSettings(view); };
  // With no account to save to, a backup file takes that place.
  const storage = isDeviceOnly() ? backupCard(redraw) : syncCard(state);
  mount(
    view,
    pageHead({ title: "Sozlama", note: "Hisob, ovoz va eslatmalar sozlamalari" }, accountCard(redraw) ?? paceCard(state.prefs)),
    usesAccounts() ? paceCard(state.prefs) : null,
    voiceCard(state.prefs),
    usesAccounts() ? teachersCard() : null,
    storage,
    remindersCard(),
    deckCard(),
    resetCard(view),
  );
}
