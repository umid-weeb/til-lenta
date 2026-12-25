// Settings block of the standalone app: save all progress to a file, or fold
// a saved file back in. This is also how a Mac and an iPhone are brought level.

import { daysSinceBackup, restoreBackup, saveBackup } from "../backup.js";
import { APP_NAME } from "../config.js";
import { h, toast } from "../lib/dom.js";
import { cardHead } from "./cardhead.js";

const READ_ERRORS = Object.freeze({
  too_big: "Fayl juda katta: bu zaxira emas.",
  not_json: "Faylni o'qib bo'lmadi: u buzilgan yoki zaxira emas.",
  not_backup: `Bu ${APP_NAME} zaxira fayli emas.`,
  newer_version: "Bu zaxira ilovaning yangiroq versiyasida olingan. Avval ilovani yangila.",
});
const SAVE_MESSAGES = Object.freeze({
  shared: "Zaxira tayyor",
  downloaded: "Zaxira yuklab olindi",
  cancelled: "Saqlanmadi",
  unsure: "Fayl yuklab olishga berildi. Files ilovasida ko'rinmasa, zaxira saqlanmagan.",
});
const LONG_TOAST_MS = 5000;

function lastSavedText() {
  const days = daysSinceBackup();
  if (days === null) return "Bu qurilmadan hali zaxira olinmagan.";
  return days === 0 ? "So'nggi zaxira: bugun." : `So'nggi zaxira: ${days} kun oldin.`;
}

function restoredText({ cards, decks, skipped }) {
  const parts = [
    cards > 0 ? `${cards} ta so'z natijasi qo'shildi` : "",
    decks > 0 ? `${decks} ta so'zlar ro'yxati qo'shildi` : "",
    skipped > 0 ? `${skipped} ta yozuv o'qilmadi` : "",
  ].filter(Boolean);
  return parts.length > 0 ? `${parts.join(", ")}.` : "Yangi narsa yo'q: bu qurilmadagi natijalar zaxiradagidan eski emas.";
}

/** @param {() => void} refresh  redraws the settings screen */
export function backupCard(refresh) {
  const save = async () => {
    const outcome = await saveBackup().catch(() => "failed");
    toast(SAVE_MESSAGES[outcome] ?? "Zaxira olib bo'lmadi", LONG_TOAST_MS);
    refresh();
  };
  const restore = async (event) => {
    const [file] = event.target.files;
    event.target.value = ""; // the same file can be picked again
    if (!file) return;
    const result = await restoreBackup(file).catch(() => ({ ok: false, reason: "not_json" }));
    toast(result.ok ? restoredText(result) : READ_ERRORS[result.reason] ?? READ_ERRORS.not_json, LONG_TOAST_MS);
    refresh();
  };
  return h(
    "section",
    { class: "card stack" },
    cardHead({ mark: "cloud", dye: "green", title: "Zaxira nusxa", note: lastSavedText() }),
    h("p", { class: "small" }, "Natijalaring faqat shu qurilmada turadi. Ilova belgisini o'chirsang, ular ham o'chadi. Shuning uchun haftada bir zaxira ol."),
    h("button", { class: "btn block", onclick: save }, "Zaxira faylini saqlash"),
    h(
      "label",
      { class: "btn block ghost file-pick" },
      "Fayldan tiklash",
      h("input", { type: "file", accept: "application/json,.json", class: "file-input", onchange: restore }),
    ),
    h("p", { class: "muted small" }, "iPhone'da «Save to Files» ni tanlab iCloud Drive'ga saqla. Mac va iPhone'ni tenglashtirish: birida saqla, ikkinchisida shu faylni tikla. Tiklash hech narsani o'chirmaydi: ikkala tomonning natijalari qo'shiladi."),
  );
}
