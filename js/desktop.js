// The Mac app side: when this page is installed as a desktop app it keeps a
// counter in the menu bar and nags with notifications until today's plan is
// done. In a browser or on a phone only the "install" offer exists.

import { APP_NAME } from "./config.js";
import { MARK } from "./core/brand.js";

const TICK_MS = 60_000;
const NAG_KEY = "til-lenta:last-nag";
const ICON_SIZE = 256;
const ICON_RADIUS = 56;
/** The logo on indigo: its height as a share of the icon's, and the dyes it has there. */
const ICON_MARK_SHARE = 0.7;
const ICON_DYES = Object.freeze({ ground: "#232a6b", letter: "#ffffff", ruby: "#cf2a50", saffron: "#f0b323" });
const PERMISSIONS = Object.freeze(["notifications", "menu-bar"]);
const EVENING_SLOTS = 2;

let apiPromise = null;
let timer = 0;

function api() {
  apiPromise ??= window.claude?.use ? window.claude.use("desktop").catch(() => null) : Promise.resolve(null);
  return apiPromise;
}

/** @returns {Promise<{kind: "app"|"installable"|"installed"|"none", notifications?: string, menuBar?: string}>} */
export async function desktopStatus() {
  const desktop = await api();
  if (desktop?.notification && desktop?.tray) {
    const states = await desktop.permissions.state().catch(() => ({}));
    return { kind: "app", notifications: states.notifications ?? "unavailable", menuBar: states["menu-bar"] ?? "unavailable" };
  }
  const state = await desktop?.install?.state().catch(() => "unavailable");
  if (state === "available") return { kind: "installable" };
  if (state === "installed") return { kind: "installed" };
  return { kind: "none" };
}

/** Must be called from a click. */
export async function installApp() {
  const desktop = await api();
  return desktop?.install ? desktop.install.request() : "unavailable";
}

/** Must be called from a click. */
export async function openInstalledApp() {
  const desktop = await api();
  return desktop?.install?.open ? desktop.install.open() : "unavailable";
}

/** Ask for the notification and menu-bar permissions. Must be called from a click. */
export async function enableReminders() {
  const desktop = await api();
  if (!desktop?.permissions) return null;
  const states = await desktop.permissions.request([...PERMISSIONS]);
  if (states.notifications === "granted") {
    await desktop.notification.show({ body: "Eslatmalar yoqildi. Reja bajarilmaguncha eslatib turaman." });
  }
  return states;
}

function drawIcon() {
  const canvas = document.createElement("canvas");
  canvas.width = ICON_SIZE;
  canvas.height = ICON_SIZE;
  const context = canvas.getContext("2d");
  context.beginPath();
  context.roundRect(0, 0, ICON_SIZE, ICON_SIZE, ICON_RADIUS);
  context.fillStyle = ICON_DYES.ground;
  context.fill();
  const scale = (ICON_SIZE * ICON_MARK_SHARE) / MARK.height;
  context.translate((ICON_SIZE - MARK.width * scale) / 2, (ICON_SIZE - MARK.height * scale) / 2);
  context.scale(scale, scale);
  context.fillStyle = ICON_DYES.letter;
  context.fill(new Path2D(MARK.letter), "evenodd");
  context.lineWidth = MARK.threadWidth;
  for (const { dye, path } of MARK.threads) {
    context.strokeStyle = ICON_DYES[dye];
    context.stroke(new Path2D(path));
  }
  return canvas.toDataURL("image/png");
}

function nagText(slotIndex, snapshot) {
  const left = [
    snapshot.newLeft > 0 ? `${snapshot.newLeft} ta yangi so'z` : "",
    snapshot.due > 0 ? `${snapshot.due} ta takror` : "",
  ].filter(Boolean).join(" va ");
  const lines = [
    `Bugungi reja: ${left}. Bitta raunddan boshla, 3 daqiqa.`,
    `Hali boshlanmadi: ${left}. Hozir 5 ta so'z, qolgani keyin.`,
    `Ketma-ket ${snapshot.streak} kun xavf ostida. ${left} qoldi, 10 ta javob ham kunni saqlaydi.`,
    `Kun tugayapti. ${left} qoldi. Ikki daqiqa, keyin uxlaysan.`,
  ];
  return lines[Math.min(slotIndex, lines.length - 1)];
}

/** The latest reminder hour that has already passed today, or -1. */
export function dueSlot(nagHours, hour) {
  const sorted = [...nagHours].sort((a, b) => a - b);
  return sorted.reduce((latest, slot, index) => (slot <= hour ? index : latest), -1);
}

async function tick(desktop, getSnapshot) {
  const snapshot = getSnapshot();
  if (!snapshot) return;
  const states = await desktop.permissions.state().catch(() => ({}));
  const remaining = snapshot.due + snapshot.newLeft;
  desktop.app.dock.setBadge(snapshot.isFull || remaining === 0 ? "" : String(remaining)).catch(() => {});
  if (states["menu-bar"] === "granted") {
    const title = snapshot.isFull || remaining === 0 ? "Я ✓" : `Я ${remaining}`;
    desktop.tray.set({ title, toolTip: `${APP_NAME}: bugungi reja`, click: () => desktop.window.show().catch(() => {}) }).catch(() => {});
  }
  if (snapshot.isFull || remaining === 0 || states.notifications !== "granted") return;

  const slot = dueSlot(snapshot.nagHours, new Date().getHours());
  if (slot < 0) return;
  const key = `${snapshot.today}:${slot}`;
  if (localStorage.getItem(NAG_KEY) === key) return;
  localStorage.setItem(NAG_KEY, key);
  await desktop.notification.show({ body: nagText(slot, snapshot) }).catch(() => {});
  if (slot >= snapshot.nagHours.length - EVENING_SLOTS) desktop.window.show().catch(() => {});
}

/**
 * Start the menu-bar counter and reminders if this is the installed app.
 * @param getSnapshot () => { today, due, newLeft, isFull, streak, nagHours } | null
 */
export async function startReminders(getSnapshot) {
  const desktop = await api();
  if (!desktop?.notification || !desktop?.tray) return false;
  // The dock icon is decoration and exists on macOS only; reminders work without it.
  Promise.resolve(desktop.app?.dock?.setIcon?.(drawIcon())).catch(() => {});
  const run = () => tick(desktop, getSnapshot).catch(() => {});
  clearInterval(timer);
  timer = setInterval(run, TICK_MS);
  run();
  return true;
}

/** Refresh the menu-bar counter right away (after a round, or after permissions change). */
export async function refreshReminders(getSnapshot) {
  const desktop = await api();
  if (desktop?.notification && desktop?.tray) tick(desktop, getSnapshot).catch(() => {});
}
