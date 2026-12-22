// Entry point: load content and progress, then keep the screen in step with them.

import { refreshStatus } from "./actions.js";
import { currentDay, currentDeck, isReady, loadContent } from "./app.js";
import { setVoiceMode, warmUp } from "./audio.js";
import { APP_NAME } from "./config.js";
import { refreshReminders, startReminders } from "./desktop.js";
import { isStandalone } from "./host.js";
import { h, mount } from "./lib/dom.js";
import { applyUpdate, hasUpdateReady, prepareOffline } from "./offline.js";
import { flushNow, getState, init, saveLocalNow, subscribe } from "./store.js";
import { renderChat } from "./views/chat.js";
import { renderHome } from "./views/home.js";
import { renderLessons } from "./views/lessons.js";
import { renderProgress } from "./views/progress.js";
import { renderSettings } from "./views/settings.js";
import { STAGE_CLOSED_EVENT, isStageOpen } from "./views/stage.js";

const ALL_ROUTES = Object.freeze({
  bugun: { label: "Bugun", icon: "🔥", render: renderHome },
  darslar: { label: "Darslar", icon: "🧩", render: renderLessons },
  suhbat: { label: "Suhbat", icon: "💬", render: renderChat },
  natija: { label: "Natija", icon: "📈", render: renderProgress },
  sozlama: { label: "Sozlama", icon: "⚙️", render: renderSettings },
});
// The AI conversation partner is a Claude service; on its own the app has no such tab.
const CLAUDE_ONLY_ROUTES = Object.freeze(["suhbat"]);
const ROUTES = isStandalone()
  ? Object.freeze(Object.fromEntries(Object.entries(ALL_ROUTES).filter(([name]) => !CLAUDE_ONLY_ROUTES.includes(name))))
  : ALL_ROUTES;
const DEFAULT_ROUTE = "bugun";
const SYNC_LABELS = Object.freeze({ synced: "Saqlangan", local: "Faqat shu qurilmada", loading: "Ulanmoqda" });
const TYPING_TAGS = Object.freeze(["INPUT", "TEXTAREA", "SELECT"]);

let loadError = "";
let isRenderQueued = false;

const byId = (id) => document.getElementById(id);

function route() {
  const name = location.hash.slice(1);
  return ROUTES[name] ? name : DEFAULT_ROUTE;
}

function isTyping() {
  const active = document.activeElement;
  return Boolean(active) && byId("view").contains(active) && TYPING_TAGS.includes(active.tagName) && active.type !== "checkbox";
}

function renderTopbar() {
  const state = getState();
  const chips = [];
  if (isReady() && state.status !== "loading") {
    const { streak } = currentDay();
    const deck = currentDeck();
    if (!deck.builtin) chips.push(h("span", { class: "chip" }, deck.name));
    if (streak.freezes > 0) chips.push(h("span", { class: "chip", title: "Zaxira kunlar: o'tkazib yuborilgan kunni qoplaydi" }, `❄️ ${streak.freezes}`));
    chips.push(h("span", { class: "chip hot", title: "Ketma-ket kunlar" }, `🔥 ${streak.streak}`));
  }
  mount(
    byId("topbar"),
    h("span", { class: "brand" }, APP_NAME),
    h("span", { class: "spacer" }),
    chips,
    isStandalone() ? null : h("span", { class: `sync ${state.status}`, role: "img", "aria-label": SYNC_LABELS[state.status], title: SYNC_LABELS[state.status] }),
  );
}

function renderTabs() {
  const current = route();
  mount(
    byId("tabs"),
    Object.entries(ROUTES).map(([name, tab]) =>
      h(
        "button",
        { "aria-current": name === current ? "page" : null, onclick: () => { location.hash = name; } },
        h("span", { class: "ico", "aria-hidden": "true" }, tab.icon),
        tab.label,
      ),
    ),
  );
}

function renderView() {
  const view = byId("view");
  const name = route();
  view.dataset.route = name;
  if (loadError) {
    mount(view, h("div", { class: "banner" }, `Kontent yuklanmadi (${loadError}). Sahifani qayta och.`));
    return;
  }
  if (!isReady() || getState().status === "loading") {
    mount(view, h("div", { class: "card" }, h("p", { class: "muted" }, "Natijalaring yuklanmoqda…")));
    return;
  }
  ROUTES[name].render(view);
}

function render() {
  const state = getState();
  setVoiceMode(state.prefs.voice);
  if (isReady() && state.status !== "loading") refreshStatus();
  renderTopbar();
  renderTabs();
  if (isStageOpen() || isTyping()) return;
  if (hasUpdateReady()) {
    // A new release arrived while the app was open: load it now, between two activities.
    saveLocalNow();
    applyUpdate();
    return;
  }
  renderView();
}

function requestRender() {
  if (isRenderQueued) return;
  isRenderQueued = true;
  requestAnimationFrame(() => {
    isRenderQueued = false;
    render();
  });
}

/** What the Mac reminders need to know; null while nothing is loaded yet. */
function reminderSnapshot() {
  const state = getState();
  if (!isReady() || state.status === "loading") return null;
  const day = currentDay();
  return {
    today: day.today,
    due: day.due.length,
    newLeft: day.newLeft,
    isFull: day.isFull || day.nothingToDo,
    streak: day.streak.streak,
    nagHours: state.prefs.nagHours,
  };
}

async function boot() {
  // First of all: the offline copy must come to be even if something below fails.
  prepareOffline(requestRender);
  subscribe(requestRender);
  window.addEventListener("hashchange", () => {
    byId("view").scrollTop = 0;
    render();
  });
  document.addEventListener(STAGE_CLOSED_EVENT, () => {
    render();
    refreshReminders(reminderSnapshot);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      requestRender();
      return;
    }
    saveLocalNow();
    flushNow();
  });
  window.addEventListener("pagehide", saveLocalNow);
  warmUp();
  render();
  const content = loadContent().catch((error) => {
    loadError = error instanceof Error ? error.message : "noma'lum xato";
  });
  await Promise.all([content, init()]);
  render();
  // Reminders are an extra of the installed app; the lessons never depend on them.
  startReminders(reminderSnapshot).catch(() => {});
}

boot();
