// Home-screen notices of the standalone app: how to install it; with no
// account, a nudge to save a backup, because the device then holds the only
// copy of the progress; with one, an offer to add progress made on this device
// before accounts existed.

import { usesAccounts } from "../account.js";
import { daysSinceBackup, progressCount, saveBackup } from "../backup.js";
import { APP_NAME } from "../config.js";
import { isInstalled, isStandalone } from "../host.js";
import { adoptLegacy, legacyCards, skipLegacy } from "../legacy.js";
import { h, toast } from "../lib/dom.js";
import { getState, hasLocalSaveFailed } from "../store.js";
import { keptOpen } from "./cardhead.js";

const BACKUP_EVERY_DAYS = 7;
const CARDS_WORTH_SAVING = 20;
const SAVE_RESULTS = Object.freeze({
  shared: "Zaxira tayyor",
  downloaded: "Zaxira yuklab olindi",
  cancelled: "Saqlanmadi",
  unsure: "Files ilovasida fayl ko'rinmasa, zaxira saqlanmagan",
});

function installHint() {
  const isPhone = navigator.maxTouchPoints > 0;
  const hasAccount = usesAccounts();
  // Folded: one line says what and why, the steps wait behind it.
  return h(
    "details",
    { class: "note", ...keptOpen("install") },
    h(
      "summary",
      null,
      h(
        "span",
        { class: "grow" },
        h("span", { class: "title sm" }, hasAccount ? "Ilova qilib o'rnat" : "Avval ilova qilib o'rnat"),
        h("span", { class: "muted small" }, hasAccount ? "Natijalaring akkauntingda: ilovada ham shu username bilan kirasan." : "Brauzerda to'plangan natijalar ilovaga o'tmaydi."),
      ),
    ),
    isPhone
      ? h(
          "ol",
          { class: "steps small" },
          h("li", null, "Safari'da pastdagi Ulashish tugmasini bos (kvadrat ichidan chiqqan strelka)."),
          h("li", null, "«Add to Home Screen» (На экран «Домой») ni tanla, keyin Add."),
          h("li", null, `Bosh ekranda paydo bo'lgan ${APP_NAME} belgisidan kir.`),
        )
      : h("p", { class: "small" }, `Safari'da: File → Add to Dock. Keyin Dock'dagi ${APP_NAME} belgisidan kir.`),
  );
}

/** Progress from before accounts sits on this device: ask whose it is. */
function legacyOffer(redraw) {
  // Folded into an account that has not loaded yet, the old settings would replace the account's own.
  if (getState().status !== "synced") return null;
  const cards = legacyCards();
  if (cards === 0) return null;
  const adopt = async () => {
    try {
      const added = await adoptLegacy();
      toast(`${added} ta so'z natijasi akkauntingga qo'shildi`);
    } catch {
      toast("Hozir qo'shib bo'lmadi. Internetni tekshirib, qayta bos.");
    }
    redraw();
  };
  const skip = () => {
    skipLegacy();
    redraw();
  };
  return h(
    "div",
    { class: "note stack" },
    h("h2", { class: "title sm" }, "Bu qurilmada eski natija bor"),
    h("p", { class: "small" }, `Akkauntlar chiqmasidan oldin shu qurilmada ${cards} ta so'z o'rganilgan. Ular seniki bo'lsa, akkauntingga qo'shib ol.`),
    h("div", { class: "row" }, h("button", { class: "btn grow line", onclick: adopt }, "Ha, meniki"), h("button", { class: "btn grow ghost", onclick: skip }, "Meniki emas")),
  );
}

function backupNudge(redraw) {
  const days = daysSinceBackup();
  const isDue = days === null ? progressCount() >= CARDS_WORTH_SAVING : days >= BACKUP_EVERY_DAYS;
  if (!isDue) return null;
  const save = async () => {
    const outcome = await saveBackup().catch(() => "failed");
    toast(SAVE_RESULTS[outcome] ?? "Zaxira olib bo'lmadi");
    redraw();
  };
  return h(
    "div",
    { class: "note stack" },
    h("p", { class: "small" }, days === null ? "Natijalaring faqat shu qurilmada turibdi. Yo'qolmasligi uchun zaxira ol." : `Zaxira olmaganingga ${days} kun bo'ldi. Natijalaring faqat shu qurilmada turibdi.`),
    h("button", { class: "btn block ghost", onclick: save }, "Zaxira olish"),
  );
}

/** The device refused to store the progress: say so, because here there is no other copy. */
function storageWarning() {
  return h(
    "div",
    { class: "banner bad", role: "alert" },
    "Natijalarni qurilmaga saqlab bo'lmayapti (xotira to'lgan bo'lishi mumkin). Ilovani yopmasdan Sozlama → Zaxira nusxa orqali faylga saqlab ol.",
  );
}

/**
 * What has to be seen before today's tasks: a save that failed, old progress
 * waiting for its owner and, with no account, installing the app first,
 * because what is learned in the browser stays in the browser.
 * @param {() => void} redraw  redraws the home screen
 */
export function webAppAlerts(redraw) {
  if (!isStandalone()) return null;
  if (usesAccounts()) return legacyOffer(redraw);
  return [hasLocalSaveFailed() ? storageWarning() : null, isInstalled() ? null : installHint()];
}

/**
 * What can wait until today's tasks have been seen: installing the app when
 * the progress is safe in an account, and saving a backup.
 * @param {() => void} redraw  redraws the home screen
 */
export function webAppOffers(redraw) {
  if (!isStandalone()) return null;
  if (usesAccounts()) return isInstalled() ? null : installHint();
  return isInstalled() ? backupNudge(redraw) : null;
}
