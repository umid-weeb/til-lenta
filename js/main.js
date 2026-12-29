// Entry point: load content and progress, then keep the screen in step with them.

import { MODE, ROLE, api, chooseMode, currentMode, localKey, onCourseChange, refreshAccount, signedIn, usesAccounts } from "./account.js";
import { refreshStatus } from "./actions.js";
import { courseNow, currentDay, isReady, loadContent, wantedCourse } from "./app.js";
import { setVoiceMode, warmUp } from "./audio.js";
import { isCourseId } from "./core/courses.js";
import { refreshReminders, startReminders } from "./desktop.js";
import { isStandalone } from "./host.js";
import { h, mount } from "./lib/dom.js";
import { applyUpdate, hasUpdateReady, keepCourse, prepareOffline } from "./offline.js";
import { remoteCollection } from "./remote.js";
import { startReports } from "./report.js";
import { forgetStudent, loadOverview, onStaffChange, refreshIfStale } from "./staff.js";
import { onTeachersKnow } from "./teachers-know.js";
import { flushNow, getState, init, saveLocalNow, savePrefs, subscribe } from "./store.js";
import { renderAccount } from "./views/accountcard.js";
import { forgetConfirmations } from "./views/forms.js";
import { forgetCredentials } from "./views/handover.js";
import { renderChat } from "./views/chat.js";
import { renderHome } from "./views/home.js";
import { renderLessons } from "./views/lessons.js";
import { renderLogin } from "./views/login.js";
import { renderModePick } from "./views/modepick.js";
import { ownLine, refreshOwnRow } from "./views/ownrow.js";
import { renderPanel } from "./views/panel.js";
import { renderProgress } from "./views/progress.js";
import { renderSettings } from "./views/settings.js";
import { STAGE_CLOSED_EVENT, isStageOpen } from "./views/stage.js";
import { createTabBar } from "./views/tabbar.js";
import { paintTopbar } from "./views/topbar.js";
import { renderTeachers } from "./views/teachers.js";
import { renderTutor } from "./views/tutor.js";
import { onWalletChange, tellDays } from "./wallet.js";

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
/** Which part of the app is on screen: the sign-in form, the mode chooser, the panel, or the lessons. */
const GATE = Object.freeze({ login: "login", pick: "pick", staff: "staff", learner: "learner" });
const ACCOUNT_ASKED_EVERY_MS = 60_000;
const TYPING_TAGS = Object.freeze(["INPUT", "TEXTAREA", "SELECT"]);

let loadError = "";
let contentLoad = null; // the course that is being read or was read last, and when it is there
let isRenderQueued = false;
let storeStart = null; // the one start of the store: whoever needs it waits for the same one
let areLessonsStarted = false;
let accountAskedAt = 0;
/** The part of the app and the address the view was last drawn for. */
let shownGate = "";
let shownHash = "";
/** What the chooser or the panel said of the person's own study when it was last drawn. */
let shownOwnLine = "";

const byId = (id) => document.getElementById(id);
const tabBar = createTabBar(byId("tabs"), (name) => { location.hash = name; });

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

/** The shape of the home screen while the learner's results are on their way. */
function skeleton() {
  const blocks = (...names) => names.map((name) => h("i", { class: `sk ${name}` }));
  return h(
    "div",
    { class: "skeleton", role: "status", "aria-label": "Natijalaring yuklanmoqda" },
    h("div", { class: "sky under-panel" }, blocks("path", "line wide", "line", "ground")),
    h("div", { class: "sk-grid" }, blocks("", "", "", "", "", "")),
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
  shownOwnLine = ownLine();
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
  if (where === GATE.learner && isReady() && state.status !== "loading") {
    refreshStatus();
    // The server counts the diamonds: a day finished here is told to it at once.
    tellDays();
  }
  paintTopbar(byId("topbar"), { isStaff: where === GATE.staff, isLearner: where === GATE.learner, route: route().name });
  tabBar.paint(routes(), route().name);
  // A lesson or a half-typed form is left alone, unless the screen it was on is no longer the right one
  // (somebody has just signed in from the form they typed into, or went back with the form still focused).
  if (where === shownGate && (isStageOpen() || (isTyping() && location.hash === shownHash))) return;
  if (hasUpdateReady()) {
    // A new release arrived while the app was open: load it now, between two activities.
    saveLocalNow();
    applyUpdate();
    return;
  }
  // Another language was chosen, here or by a teacher: the lessons follow, between two activities as well.
  if (contentLoad && where !== GATE.login && wantedCourse() !== courseNow()) followCourse();
  shownGate = where;
  shownHash = location.hash;
  renderView();
}

/** Another language was chosen: its course is opened, also for somebody who was studying a list of their own, unless that list was chosen since then on another device. */
async function openCourse() {
  await storeStart;
  const { deck, deckIn } = getState().prefs;
  if (!isCourseId(deck) && deckIn !== courseNow().id) savePrefs({ deck: courseNow().id });
}

/** Read the lessons of the language the account learns; the screens show them once they are there. */
function followCourse() {
  const isChange = contentLoad !== null && storeStart !== null;
  loadError = "";
  const mine = loadContent().then(
    () => {
      keepCourse(courseNow().id);
      return isChange ? openCourse() : undefined;
    },
    (error) => {
      if (contentLoad === mine) loadError = error instanceof Error ? error.message : "noma'lum xato";
    },
  ).then(requestRender);
  contentLoad = mine;
  return mine;
}

function requestRender() {
  if (isRenderQueued) return;
  isRenderQueued = true;
  requestAnimationFrame(() => {
    isRenderQueued = false;
    render();
  });
}

/** The chooser and the panel show one line of the learner's progress: only a change of it is drawn there. */
function onProgress() {
  const where = gate();
  if (where === GATE.staff && refreshOwnRow()) return;
  const isLineOnly = where === GATE.pick || where === GATE.staff;
  if (!isLineOnly || ownLine() !== shownOwnLine) requestRender();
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

/**
 * Load the learner's progress: the signed-in account's, or this device's when
 * the app has no accounts. For the panel too: a teacher's own results are shown
 * there, and answers still waiting on this device go out from there.
 */
function startStore() {
  storeStart ??= init(signedIn() ? { collection: remoteCollection(api, page), localKey: localKey() } : null);
  return storeStart;
}

async function startLessons() {
  await startStore();
  if (areLessonsStarted) return;
  areLessonsStarted = true;
  startReports();
  render();
  // Reminders are an extra of the installed app; the lessons never depend on them.
  startReminders(reminderSnapshot).catch(() => {});
}

/**
 * A teacher may have renamed the account, moved it to another group or changed its language. Asked again
 * whenever the app comes back to the screen: an installed one can stay open for days.
 */
function askForAccount() {
  if (!signedIn() || Date.now() - accountAskedAt < ACCOUNT_ASKED_EVERY_MS) return;
  accountAskedAt = Date.now();
  refreshAccount().then(requestRender, () => {
    // Offline: what this device remembers is shown. A session that has ended reloads the page by itself.
  });
}

/** Go on from whatever is known now: nobody signed in, a mode to choose, the panel, or the lessons. */
async function enter() {
  render();
  const where = gate();
  if (where === GATE.login) return;
  // Before anybody has signed in it is not known which lessons to read.
  if (!contentLoad || wantedCourse() !== courseNow()) followCourse();
  if (where === GATE.pick) {
    await startStore();
    return;
  }
  askForAccount();
  if (where === GATE.staff) await Promise.all([startStore(), loadOverview()]);
  else await startLessons();
}

async function boot() {
  // First of all: the offline copy must come to be even if something below fails.
  prepareOffline(requestRender);
  subscribe(onProgress);
  onStaffChange(requestRender);
  onCourseChange(requestRender);
  onWalletChange(requestRender);
  onTeachersKnow(requestRender);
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
      askForAccount();
      requestRender();
      return;
    }
    if (!storeStart) return;
    saveLocalNow();
    flushNow();
  });
  window.addEventListener("pagehide", () => {
    if (storeStart) saveLocalNow();
  });
  warmUp();
  render();
  await enter();
  await contentLoad;
  render();
}

boot();
