// Entry point: load content and progress, then keep the screen in step with them.

import { MODE, ROLE, api, chooseMode, currentMode, localKey, refreshAccount, signedIn, usesAccounts } from "./account.js";
import { refreshStatus } from "./actions.js";
import { currentDay, currentDeck, isReady, loadContent } from "./app.js";
import { setVoiceMode, warmUp } from "./audio.js";
import { refreshReminders, startReminders } from "./desktop.js";
import { isStandalone } from "./host.js";
import { h, mount } from "./lib/dom.js";
import { icon } from "./lib/icons.js";
import { applyUpdate, hasUpdateReady, prepareOffline } from "./offline.js";
import { remoteCollection } from "./remote.js";
import { startReports } from "./report.js";
import { forgetStudent, loadOverview, onStaffChange, refreshIfStale } from "./staff.js";
import { flushNow, getState, init, saveLocalNow, subscribe } from "./store.js";
import { renderAccount } from "./views/accountcard.js";
import { forgetConfirmations } from "./views/forms.js";
import { forgetCredentials } from "./views/handover.js";
import { renderChat } from "./views/chat.js";
import { renderHome } from "./views/home.js";
import { renderLessons } from "./views/lessons.js";
import { renderLogin } from "./views/login.js";
import { brandName } from "./views/logo.js";
import { renderModePick } from "./views/modepick.js";
import { renderPanel } from "./views/panel.js";
import { renderProgress } from "./views/progress.js";
import { renderSettings } from "./views/settings.js";
import { STAGE_CLOSED_EVENT, isStageOpen } from "./views/stage.js";
import { renderTeachers } from "./views/teachers.js";
import { renderTutor } from "./views/tutor.js";

const ALL_ROUTES = Object.freeze({
  bugun: { label: "Bugun", icon: "sun", render: renderHome },
  darslar: { label: "Darslar", icon: "book", render: renderLessons },
  suhbat: { label: "Suhbat", icon: "chat", render: usesAccounts() ? renderTutor : renderChat },
  natija: { label: "Natija", icon: "bars", render: renderProgress },
  sozlama: { label: "Sozlama", icon: "sliders", render: renderSettings },
});
// Somebody has to answer in a conversation: Claude inside Claude, the accounts backend's teachers in the
// standalone app. A standalone app without that backend has no such tab.
const CONVERSATION_ROUTES = Object.freeze(["suhbat"]);
const LEARNER_ROUTES = isStandalone() && !usesAccounts()
  ? Object.freeze(Object.fromEntries(Object.entries(ALL_ROUTES).filter(([name]) => !CONVERSATION_ROUTES.includes(name))))
  : ALL_ROUTES;
// What a teacher or the superadmin sees in the management panel.
const STAFF_ROUTES = Object.freeze({
  guruhlar: { label: "Guruhlar", icon: "users", render: renderPanel },
  ustozlar: { label: "Ustozlar", icon: "cap", render: renderTeachers },
  akkaunt: { label: "Akkaunt", icon: "user", render: renderAccount },
});
const SUPERADMIN_ONLY_ROUTES = Object.freeze(["ustozlar"]);
const TEACHER_ROUTES = Object.freeze(Object.fromEntries(Object.entries(STAFF_ROUTES).filter(([name]) => !SUPERADMIN_ONLY_ROUTES.includes(name))));
const STAFF_CHIPS = Object.freeze({ [ROLE.superadmin]: "Superadmin", [ROLE.teacher]: "Ustoz" });
/** Which part of the app is on screen: the sign-in form, the mode chooser, the panel, or the lessons. */
const GATE = Object.freeze({ login: "login", pick: "pick", staff: "staff", learner: "learner" });
const SYNC_LABELS = Object.freeze({ synced: "Saqlangan", local: "Faqat shu qurilmada", loading: "Ulanmoqda" });
const TYPING_TAGS = Object.freeze(["INPUT", "TEXTAREA", "SELECT"]);

let loadError = "";
let isRenderQueued = false;
let isStoreStarted = false;
/** The part of the app and the address the view was last drawn for. */
let shownGate = "";
let shownHash = "";

const byId = (id) => document.getElementById(id);

function gate() {
  if (!usesAccounts()) return GATE.learner;
  if (!signedIn()) return GATE.login;
  const mode = currentMode();
  if (mode === null) return GATE.pick;
  return mode === MODE.staff ? GATE.staff : GATE.learner;
}

/** The tabs of the part of the app that is on screen; none while signing in. */
function routes() {
  const where = gate();
  if (where === GATE.learner) return LEARNER_ROUTES;
  if (where !== GATE.staff) return {};
  return signedIn().role === ROLE.superadmin ? STAFF_ROUTES : TEACHER_ROUTES;
}

/** The screen the address names: a tab, and for the panel what was opened inside it. */
function route() {
  const [name, ...path] = location.hash.slice(1).split("/");
  const tabs = routes();
  // Own names only: an address like "#constructor" names no tab.
  const isTab = Object.prototype.hasOwnProperty.call(tabs, name);
  return isTab ? { name, path } : { name: Object.keys(tabs)[0] ?? "", path: [] };
}

function isTyping() {
  const active = document.activeElement;
  return Boolean(active) && byId("view").contains(active) && TYPING_TAGS.includes(active.tagName) && active.type !== "checkbox";
}

/** A figure with its icon; the words are for a screen reader and for hovering. */
function chip(iconName, text, meaning, className = "chip") {
  return h("span", { class: className, title: meaning }, icon(iconName), h("span", { "aria-hidden": "true" }, text), h("span", { class: "sr-only" }, meaning));
}

function renderTopbar() {
  const state = getState();
  const where = gate();
  const chips = [];
  if (where === GATE.staff) chips.push(h("span", { class: "chip" }, STAFF_CHIPS[signedIn().role]));
  if (where === GATE.learner && isReady() && state.status !== "loading") {
    const { streak } = currentDay();
    const deck = currentDeck();
    if (!deck.builtin) chips.push(h("span", { class: "chip" }, deck.name));
    if (streak.freezes > 0) chips.push(chip("snowflake", String(streak.freezes), `Zaxira kunlar: ${streak.freezes}. O'tkazib yuborilgan kunni qoplaydi`));
    chips.push(chip("flame", `${streak.streak} kun`, `Ketma-ket ${streak.streak} kun`, "chip hot"));
  }
  mount(
    byId("topbar"),
    brandName(),
    h("span", { class: "spacer" }),
    chips,
    // The dot says whether answers reach the account; on its own the app has nowhere to send them.
    where !== GATE.learner || (isStandalone() && !usesAccounts())
      ? null
      : h("span", { class: `sync ${state.status}`, role: "img", "aria-label": SYNC_LABELS[state.status], title: SYNC_LABELS[state.status] }),
  );
}

function renderTabs() {
  const current = route().name;
  const tabs = byId("tabs");
  tabs.hidden = current === "";
  mount(
    tabs,
    // On a wide screen the bar is a rail down the side and carries the name.
    brandName("rail-brand", { "aria-hidden": "true" }),
    Object.entries(routes()).map(([name, tab]) =>
      h("button", { "aria-current": name === current ? "page" : null, onclick: () => { location.hash = name; } }, icon(tab.icon), tab.label),
    ),
  );
}

/** The shape of the home screen while the learner's results are on their way. */
function skeleton() {
  return h(
    "div",
    { class: "skeleton", role: "status", "aria-label": "Natijalaring yuklanmoqda" },
    h("i", { class: "sk band-like" }),
    h("i", { class: "sk line wide" }),
    h("i", { class: "sk line" }),
    h("i", { class: "sk button" }),
    h("i", { class: "sk row" }),
    h("i", { class: "sk row" }),
  );
}

function renderView() {
  const view = byId("view");
  const where = gate();
  const { name, path } = route();
  view.dataset.route = name;
  if (where === GATE.login) {
    renderLogin(view, enter);
    return;
  }
  if (where === GATE.pick) {
    renderModePick(view, (mode) => {
      chooseMode(mode);
      enter();
    });
    return;
  }
  if (where === GATE.staff) {
    routes()[name].render(view, path);
    return;
  }
  if (loadError) {
    mount(view, h("div", { class: "banner bad", role: "alert" }, h("b", {}, "Darslar yuklanmadi"), h("p", { class: "small" }, `Sababi: ${loadError}. Internetni tekshirib, sahifani qayta och.`)));
    return;
  }
  if (!isReady() || getState().status === "loading") {
    mount(view, skeleton());
    return;
  }
  routes()[name].render(view);
}

function render() {
  const state = getState();
  const where = gate();
  document.body.dataset.gate = where;
  setVoiceMode(state.prefs.voice);
  if (where === GATE.learner && isReady() && state.status !== "loading") refreshStatus();
  renderTopbar();
  renderTabs();
  // A lesson or a half-typed form is left alone, unless the screen it was on is no longer the right one
  // (somebody has just signed in from the form they typed into, or went back with the form still focused).
  if (where === shownGate && (isStageOpen() || (isTyping() && location.hash === shownHash))) return;
  if (hasUpdateReady()) {
    // A new release arrived while the app was open: load it now, between two activities.
    saveLocalNow();
    applyUpdate();
    return;
  }
  shownGate = where;
  shownHash = location.hash;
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
  if (gate() !== GATE.learner || !isReady() || state.status === "loading") return null;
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

/** When the app is on screen, for the account's documents: they are fetched again on coming back. */
const page = Object.freeze({
  isVisible: () => document.visibilityState === "visible",
  onVisible(listener) {
    const onChange = () => {
      if (document.visibilityState === "visible") listener();
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  },
});

/** Load the learner's progress: the signed-in account's, or this device's when the app has no accounts. */
async function startStore() {
  if (isStoreStarted) return;
  isStoreStarted = true;
  await init(signedIn() ? { collection: remoteCollection(api, page), localKey: localKey() } : null);
  startReports();
  render();
  // Reminders are an extra of the installed app; the lessons never depend on them.
  startReminders(reminderSnapshot).catch(() => {});
}

/** Go on from whatever is known now: nobody signed in, a mode to choose, the panel, or the lessons. */
async function enter() {
  render();
  const where = gate();
  if (where === GATE.login || where === GATE.pick) return;
  if (signedIn()) {
    // A teacher may have renamed the account or moved it to another group.
    refreshAccount().then(requestRender, () => {
      // Offline: what this device remembers is shown. A session that has ended reloads the page by itself.
    });
  }
  if (where === GATE.staff) await loadOverview();
  else await startStore();
}

async function boot() {
  // First of all: the offline copy must come to be even if something below fails.
  prepareOffline(requestRender);
  subscribe(requestRender);
  onStaffChange(requestRender);
  window.addEventListener("hashchange", () => {
    byId("view").scrollTop = 0;
    forgetConfirmations();
    forgetCredentials();
    if (gate() === GATE.staff) {
      forgetStudent();
      refreshIfStale();
    }
    render();
  });
  document.addEventListener(STAGE_CLOSED_EVENT, () => {
    render();
    refreshReminders(reminderSnapshot);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      if (gate() === GATE.staff) refreshIfStale();
      requestRender();
      return;
    }
    if (!isStoreStarted) return;
    saveLocalNow();
    flushNow();
  });
  window.addEventListener("pagehide", () => {
    if (isStoreStarted) saveLocalNow();
  });
  warmUp();
  render();
  const content = loadContent().catch((error) => {
    loadError = error instanceof Error ? error.message : "noma'lum xato";
  });
  await Promise.all([content, enter()]);
  render();
}

boot();
