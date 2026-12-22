// Home-screen notices of the standalone app: how to install it, and a nudge
// to save a backup, because the device holds the only copy of the progress.

import { daysSinceBackup, progressCount, saveBackup } from "../backup.js";
import { isInstalled, isStandalone } from "../host.js";
import { h, toast } from "../lib/dom.js";
import { hasLocalSaveFailed } from "../store.js";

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
  return h(
    "div",
    { class: "card stack" },
    h("h2", { class: "title" }, "Avval ilova qilib o'rnat"),
    isPhone
      ? h(
          "ol",
          { class: "steps small" },
          h("li", null, "Safari'da pastdagi Ulashish tugmasini bos (kvadrat ichidan chiqqan strelka)."),
          h("li", null, "«Add to Home Screen» (На экран «Домой») ni tanla, keyin Add."),
          h("li", null, "Bosh ekranda paydo bo'lgan Til Lenta belgisidan kir."),
        )
      : h("p", { class: "small" }, "Safari'da: File → Add to Dock. Keyin Dock'dagi Til Lenta belgisidan kir."),
    h("p", { class: "muted small" }, "O'rganishni ilovada boshla: brauzerda to'plangan natijalar ilovaga o'tmaydi."),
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
    { class: "card stack" },
    h("p", { class: "small" }, days === null ? "Natijalaring faqat shu qurilmada turibdi. Yo'qolmasligi uchun zaxira ol." : `Zaxira olmaganingga ${days} kun bo'ldi. Natijalaring faqat shu qurilmada turibdi.`),
    h("button", { class: "btn block ghost", onclick: save }, "Zaxira olish"),
  );
}

/** The device refused to store the progress: say so, because here there is no other copy. */
function storageWarning() {
  return h(
    "div",
    { class: "banner", role: "alert" },
    "Natijalarni qurilmaga saqlab bo'lmayapti (xotira to'lgan bo'lishi mumkin). Ilovani yopmasdan Sozlama → Zaxira nusxa orqali faylga saqlab ol.",
  );
}

/** @param {() => void} redraw  redraws the home screen */
export function webAppNotice(redraw) {
  if (!isStandalone()) return null;
  return [hasLocalSaveFailed() ? storageWarning() : null, isInstalled() ? backupNudge(redraw) : installHint()];
}
