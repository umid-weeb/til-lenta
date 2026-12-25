// Settings block: how the app reminds the learner, on the Mac and the iPhone.

import { usesAccounts } from "../account.js";
import { APP_NAME, APP_URL } from "../config.js";
import { desktopStatus, enableReminders, installApp, openInstalledApp } from "../desktop.js";
import { isStandalone } from "../host.js";
import { h, mount, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { getState, savePrefs } from "../store.js";
import { cardHead, fold } from "./cardhead.js";

const HOUR_CHOICES = Object.freeze([8, 9, 11, 13, 15, 17, 19, 21, 22, 23]);
const MIN_HOURS = 1;

function hourChips() {
  const { nagHours } = getState().prefs;
  const toggle = (hour) => {
    const next = nagHours.includes(hour) ? nagHours.filter((value) => value !== hour) : [...nagHours, hour].sort((a, b) => a - b);
    if (next.length >= MIN_HOURS) savePrefs({ nagHours: next });
  };
  return h(
    "div",
    { class: "chips" },
    HOUR_CHOICES.map((hour) => h("button", { "aria-pressed": String(nagHours.includes(hour)), onclick: () => toggle(hour) }, `${hour}:00`)),
  );
}

function macBlock(status, refresh) {
  if (status.kind === "app") {
    const isOn = status.notifications === "granted" && status.menuBar === "granted";
    const isDenied = status.notifications === "denied" || status.menuBar === "denied";
    return [
      h("p", { class: "small" }, isOn
        ? "Yoqilgan. Menyu qatorida «Я 12» ko'rinishida nechta vazifa qolgani turadi; tanlangan soatlarda reja bajarilmagan bo'lsa bildirishnoma keladi, kechki ikkita eslatmada oyna o'zi ochiladi."
        : "Bu oyna Mac ilovasi sifatida ochilgan. Eslatmalar uchun bir marta ruxsat ber."),
      isOn ? null : h("button", { class: "btn block line", onclick: async () => { await enableReminders().catch(() => toast("Ruxsat so'rab bo'lmadi")); refresh(); } }, "Eslatmalarni yoqish"),
      isDenied ? h("p", { class: "muted small" }, "Ruxsat rad etilgan. Ilova menyusi → Permissions orqali qayta yoqish mumkin.") : null,
      h("p", { class: "muted small" }, "Ilova ochiq turgandagina eslatadi (oynani yopsang ham menyu qatorida qoladi). Mac yonganda o'zi ochilishi uchun: System Settings → General → Login Items ga qo'sh."),
    ];
  }
  if (status.kind === "installable") {
    return [
      h("p", { class: "small" }, "Mac'da alohida ilova qilib o'rnatsang: Dock'da belgi, menyu qatorida hisoblagich va bildirishnomalar bo'ladi."),
      h("button", { class: "btn block line", onclick: async () => { const result = await installApp().catch(() => "failed"); toast(result === "installed" ? "O'rnatilmoqda" : "O'rnatilmadi"); refresh(); } }, "Mac ilovasi qilib o'rnatish"),
    ];
  }
  if (status.kind === "installed") {
    return [
      h("p", { class: "small" }, "Mac ilovasi o'rnatilgan. Eslatmalar o'sha ilova oynasida yoqiladi."),
      h("button", { class: "btn block ghost", onclick: () => openInstalledApp().catch(() => toast("Ochib bo'lmadi")) }, "Ilovani ochish"),
    ];
  }
  return [h("p", { class: "muted small" }, "Mac eslatmalari uchun bu sahifani Mac'dagi Claude ilovasida och va artifact menyusidan «Install as app» ni tanla.")];
}

function phoneBlock() {
  return [
    h("p", { class: "small" }, "iPhone'da sahifa o'zi bildirishnoma yubora olmaydi. Buning o'rniga telefon belgilangan vaqtda ilovani o'zi ochadigan qilib qo'yiladi (bir marta, 2 daqiqa):"),
    h(
      "ol",
      { class: "steps small" },
      h("li", null, "Shortcuts (Команды) ilovasi → Automation → «+» → Time of Day."),
      h("li", null, "Vaqtni tanla (masalan 19:00), Daily, «Run Immediately» ni yoq."),
      h("li", null, "Amal qo'sh: «Open URLs» va pastdagi havolani joyla."),
      h("li", null, "Xuddi shuni 22:00 uchun ham takrorla. Xohlasang 3-qadamdan oldin «Show Notification» amali bilan matn qo'sh."),
    ),
    APP_URL ? h("div", { class: "code" }, APP_URL) : h("p", { class: "muted small" }, `Havola: Claude → Artifacts → ${APP_NAME} → Share → Copy link.`),
    h("p", { class: "muted small" }, "Halol ogohlantirish: telefon vazifa bajarilgan-bajarilmaganini bilmaydi, har safar ochadi. Shuning uchun vaqtni odatda bo'sh bo'ladigan paytingga qo'y."),
  ];
}

const step = (title, note) => h("li", null, h("b", null, title), note ? h("span", { class: "muted small" }, note) : null);
const infoBox = (text) => h("p", { class: "info-box small" }, icon("info", { size: "sm" }), h("span", null, text));

function onPhone() {
  return fold(
    "phone-reminders",
    { mark: "phone", title: "iPhone'da", note: "Shortcuts orqali 2 daqiqada sozlash", isOpen: true },
    h("p", { class: "small" }, "Ilova o'zi bildirishnoma yubora olmaydi, shuning uchun eslatishni telefonning o'ziga topshir (bir marta, 2 daqiqa):"),
    h(
      "ol",
      { class: "steps linked" },
      step("Shortcuts Automation Time of Day", "Shortcuts (Команды) ilovasini oching → Automation → «+» → Time of Day."),
      step("Vaqtni tanla 19:00 Daily Run Immediately", "Vaqt sifatida 19:00 ni tanlang, «Daily» va «Run Immediately» yoqilgan bo'lsin."),
      step(`Show Notification ${APP_NAME} bugungi so'zlar kutyapti`, `«Show Notification» amali, bildirishnoma matni: «${APP_NAME}: bugungi so'zlar kutyapti».`),
      step("Xuddi shuni 13:00 va 22:00 uchun takrorla", "Yana ikkita avtomatlashtirish qo'shing: 13:00 va 22:00."),
    ),
    h("p", { class: "muted small" }, `Bildirishnoma kelganda bosh ekrandagi ${APP_NAME} belgisini bos. ${usesAccounts() ? "Har doim shu belgidan kir." : "Har doim shu belgidan kir: Safari'da ochilgan sahifa natijalarni alohida saqlaydi."}`),
  );
}

function onMac() {
  return fold(
    "mac-reminders",
    { mark: "laptop", title: "Mac'da", note: "Safari'dan Dock'ga qo'shish" },
    h("p", { class: "small" }, "Shu manzilni Mac'dagi Safari'da och va ", h("b", null, "File > Add to Dock"), " ni tanla: Dock'da alohida ilova bo'ladi."),
    h("ol", { class: "steps" }, step("Mac'da Safari ilovasini oching"), step("Ushbu sahifani Safari'da oching"), step("Menyudan File > Add to Dock ni tanlang")),
    // With an account the results are the same everywhere; without one each device keeps its own.
    infoBox(usesAccounts() ? "Mac'da ham shu username bilan kir: natijalaring iPhone'dagi bilan bir xil bo'ladi." : "Mac va iPhone natijalari alohida turadi. Zaxira nusxa orqali tenglashtirasan."),
  );
}

/** The standalone app cannot notify by itself, so the phone is asked to. */
function standaloneCard() {
  return h("section", { class: "card stack" }, cardHead({ mark: "bell", dye: "yellow", title: "Eslatmalar", note: "Kunlik eslatmalarni sozlang" }), onPhone(), onMac());
}

export function remindersCard() {
  if (isStandalone()) return standaloneCard();
  const mac = h("div", { class: "stack" }, h("p", { class: "muted small" }, "Tekshirilmoqda…"));
  const refresh = () => desktopStatus().then((status) => mount(mac, macBlock(status, refresh))).catch(() => mount(mac, macBlock({ kind: "none" }, refresh)));
  refresh();
  return h(
    "section",
    { class: "card stack" },
    cardHead({ mark: "bell", dye: "yellow", title: "Eslatmalar", note: "Kunlik eslatmalarni sozlang" }),
    h("div", { class: "field" }, h("label", null, "Qaysi soatlarda eslatsin"), hourChips()),
    fold("mac-reminders", { mark: "laptop", title: "Mac'da", isOpen: true }, mac),
    fold("phone-reminders", { mark: "phone", title: "iPhone'da" }, phoneBlock()),
  );
}
