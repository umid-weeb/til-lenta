// "Sozlama": pace, voice, reminders, word lists, sync state, reset.

import { usesAccounts } from "../account.js";
import { currentDeck } from "../app.js";
import { audioStatus, speak } from "../audio.js";
import { isStandalone } from "../host.js";
import { h, mount, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { getState, getSyncError, pendingCount, resetSpace, savePrefs } from "../store.js";
import { accountCard } from "./accountcard.js";
import { backupCard } from "./backupcard.js";
import { deckCard } from "./deckcard.js";
import { remindersCard } from "./reminders.js";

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

/** Whether the reset button has been pressed once and waits for confirmation. */
let isResetArmed = false;

function chips(options, active, onPick) {
  return h("div", { class: "chips" }, options.map((option) => h("button", { "aria-pressed": String(option.id === active), onclick: () => onPick(option.id) }, option.label)));
}

function paceCard(prefs) {
  const pace = PACES.find((option) => option.id === prefs.pace) ?? PACES[1];
  return h(
    "section",
    { class: "card stack" },
    h("h2", { class: "display md" }, "Sur'at"),
    chips(PACES, pace.id, (id) => savePrefs({ pace: id })),
    h("p", { class: "muted small" }, pace.note),
    h("p", { class: "muted small" }, "Sur'at faqat yangi so'zlar soniga ta'sir qiladi; takrorlar har doim o'z kunida keladi. Bugun boshlab qo'ygan bo'lsang, o'zgarish ertadan kuchga kiradi."),
  );
}

function voiceCard(prefs) {
  const result = h("p", { class: "muted small", role: "status" });
  const test = async () => {
    result.textContent = "Tinglab ko'r…";
    const spoken = await speak(TEST_PHRASE, { lang: "ru" });
    const status = audioStatus();
    result.textContent = spoken
      ? `Ishladi: ${VOICE_NAMES[status.working] ?? "ovoz"}. Eshitilmagan bo'lsa, telefonning ovozsiz rejimini tekshir${isStandalone() ? "" : " yoki «Claude ovozi»ni tanla"}.`
      : `Ovoz chiqmadi. ${VOICE_ERRORS[status.lastError] ?? ""} Ilova matn bilan ham to'liq ishlaydi.`;
  };
  return h(
    "section",
    { class: "card stack" },
    h("h2", { class: "display md" }, "Ovoz"),
    chips(isStandalone() ? VOICES.filter((voice) => voice.id !== CLAUDE_VOICE) : VOICES, prefs.voice, (id) => savePrefs({ voice: id })),
    h(
      "label",
      { class: "row small" },
      h("input", { type: "checkbox", checked: prefs.autoSpeak, onchange: (event) => savePrefs({ autoSpeak: event.target.checked }) }),
      "So'z chiqqanda avtomatik o'qisin",
    ),
    h(
      "label",
      { class: "row small" },
      h("input", { type: "checkbox", checked: prefs.sounds, onchange: (event) => savePrefs({ sounds: event.target.checked }) }),
      "So'z va gap yig'ishda tovush chiqsin",
    ),
    h("button", { class: "btn block ghost", onclick: test }, icon("speaker"), h("span", null, "Sinash: ", h("span", { lang: "ru" }, TEST_PHRASE))),
    result,
  );
}

/** Progress that belongs to this device alone: the app on its own address with no accounts. */
const isDeviceOnly = () => isStandalone() && !usesAccounts();

function syncCard(state) {
  const waiting = pendingCount();
  const offline = usesAccounts()
    ? "Hozir serverga ulanib bo'lmadi: javoblaring shu qurilmada turibdi va internet kelganda o'zi yuboriladi."
    : "Hozir faqat shu qurilmada saqlanyapti. Claude ichida ochilganda hisobingga bog'lanadi.";
  const text = state.status === "synced"
    ? waiting > 0 ? "Saqlanmoqda…" : "Hammasi saqlangan. Mac va iPhone'da bir xil ko'rinadi."
    : state.status === "loading"
      ? "Ulanmoqda…"
      : offline;
  const error = getSyncError();
  return h(
    "section",
    { class: "card stack" },
    h("h2", { class: "display md" }, "Saqlash"),
    h("p", { class: "small" }, text),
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
    { class: "card stack" },
    h("h2", { class: "display md" }, "Noldan boshlash"),
    h("p", { class: "muted small" }, `«${deck.name}» bo'yicha barcha natija, ketma-ketlik va takrorlash jadvali o'chadi. ${isDeviceOnly() ? "Faqat oldin olingan zaxira faylidan qaytarish mumkin." : "Barcha qurilmalaringda o'chadi. Buni qaytarib bo'lmaydi."}`),
    isResetArmed
      ? h("div", { class: "row" }, h("button", { class: "btn grow", onclick: reset }, icon("alert"), "Ha, o'chirilsin"), h("button", { class: "btn grow ghost", onclick: () => { isResetArmed = false; renderSettings(view); } }, "Bekor"))
      : h("button", { class: "btn block line danger", onclick: arm }, icon("trash"), "Natijalarni o'chirish"),
  );
}

export function renderSettings(view) {
  const state = getState();
  const redraw = () => renderSettings(view);
  // With no account to save to, a backup file takes that place.
  const storage = isDeviceOnly() ? backupCard(redraw) : syncCard(state);
  mount(view, accountCard(redraw), paceCard(state.prefs), voiceCard(state.prefs), storage, remindersCard(), deckCard(), resetCard(view));
}
