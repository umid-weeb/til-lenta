// "Suhbat" in the standalone app: choose which of the three teachers to
// talk with, and see what they remember.

import { api, signedIn } from "../account.js";
import { hasCourse } from "../app.js";
import { FIRST_FACES, TEACHER_NAMES } from "../core/cast.js";
import { h, mount, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { openSheet } from "../lib/sheet.js";
import { openTalk } from "./talk.js";
import { lessonNow } from "./talkturns.js";
import { blinking, tutorFace } from "./tutorface.js";

const ROUTE = "suhbat";
const ADULT_KEY = "til-lenta:strict-ok:";
const OFFENDED = 3;
/** A bare name in the list would look like a mistake; the other facts are sentences. */
const FACT_LABELS = Object.freeze({ name: "Isming: " });
const NOTES = Object.freeze({
  kind: "Iliq va sabrli, yutug'ingga quvonadi",
  strict: "Urishadi, arazlaydi, lekin gapirtiradi",
  joker: "Xatoni kuldirib tuzatadi",
});

/** What the server said about this learner; replaced by a new object on every change. */
let card = { status: "unknown", facts: [], level: 0, left: null, accountId: "" };

function hasAgreed() {
  try {
    return localStorage.getItem(ADULT_KEY + signedIn().id) === "yes";
  } catch {
    return false; // storage closed to the page: ask again
  }
}

function agree() {
  try {
    localStorage.setItem(ADULT_KEY + signedIn().id, "yes");
  } catch {
    // Not remembered: the question comes up again next time.
  }
}

async function loadCard(view) {
  if (!signedIn()) return; // the talk ended because the session did
  const accountId = signedIn().id;
  card = { ...card, status: "loading", accountId };
  try {
    const { memory, left } = await api("tutor_open");
    const facts = (Array.isArray(memory?.facts) ? memory.facts : [])
      .filter((fact) => typeof fact?.t === "string" && fact.t !== "")
      .map(({ k, t }) => `${FACT_LABELS[k] ?? ""}${t}`);
    card = { status: "ready", facts, level: memory?.level ?? 0, left, accountId };
  } catch {
    // Offline: the teachers can still be chosen, and the talk itself says what is wrong.
    card = { ...card, status: "failed" };
  }
  draw(view);
}

const enter = (view, mode) => openTalk(mode, () => loadCard(view));

function choose(view, mode) {
  if (mode === "strict" && !hasAgreed()) askAboutStrict(view);
  else enter(view, mode);
}

/** Asked once: the strict teacher really does insult. */
function askAboutStrict(view) {
  openSheet("Yovuz rostdan haqorat qiladi", (close) => [
    h("p", null, "U \"tentak\", \"eshak\" deb urishadi, natijangni yuzingga soladi. Bu o'yin, lekin hammaga ham yoqmaydi. Faqat 18 yoshdan kattalar uchun."),
    h("button", { class: "btn block", type: "button", onclick: () => { close(); agree(); enter(view, "strict"); } }, "18 dan kattaman, boshla"),
    h("button", { class: "btn block line", type: "button", onclick: close }, "Kerak emas"),
  ]);
}

async function forget(view) {
  try {
    await api("tutor_forget");
    card = { ...card, facts: [], level: 0 };
    toast("Ustozlar hammasini unutdi");
  } catch {
    toast("O'chirib bo'lmadi. Internetni tekshirib, yana urinib ko'r.");
  }
  draw(view);
}

/** What the teachers remember, and a way to have it forgotten; asked twice, as it cannot be brought back. */
function showMemory(view) {
  openSheet("Seni eslab qolishgan", (close) => {
    const sure = h("button", { class: "btn block line danger", type: "button", hidden: true, onclick: () => { close(); forget(view); } }, "Ha, hammasi o'chirilsin");
    const first = h("button", { class: "btn block line", type: "button", onclick: () => { first.hidden = true; sure.hidden = false; sure.focus(); } }, icon("trash", { size: "sm" }), "Hammasini unutishsin");
    return [h("ul", { class: "remembered" }, card.facts.map((fact) => h("li", null, fact))), first, sure];
  });
}

function showPrivacy() {
  openSheet("Ovozing qayerga boradi", () => [
    h("p", null, "Javob tayyorlash uchun ovozing, natijalaring va ustoz eslab qolgan narsalar Google'ning Gemini xizmatiga yuboriladi. Google ulardan xizmatini yaxshilashda foydalanishi mumkin."),
    h("p", null, "Ilovaning o'zi ovozingni saqlamaydi."),
    h("p", null, h("b", null, "Parol, telefon raqam va sirlaringni aytma.")),
  ]);
}

function teacher(view, mode) {
  const isOffended = mode === "strict" && card.level === OFFENDED;
  return h(
    "button",
    { class: `teacher-pick ${mode}-talk`, "data-keep": mode, onclick: () => choose(view, mode) },
    tutorFace(mode, isOffended ? "offended" : FIRST_FACES[mode]),
    h("span", { class: "words" }, h("span", { class: "display md" }, TEACHER_NAMES[mode]), h("span", { class: "about" }, isOffended ? "Sendan xafa. Ruscha kechirim so'ramaguningcha gaplashmaydi." : NOTES[mode])),
  );
}

/** The talk belongs to the lessons: what went wrong there comes up again here. */
function missedWords() {
  const { today, yesterday } = lessonNow().progress.slipped;
  const words = today.length > 0 ? today : yesterday;
  if (words.length === 0) return null;
  const list = words.flatMap((word, at) => [at > 0 ? ", " : "", h("b", { lang: "ru" }, word)]);
  return h("p", { class: "missed-words small" }, icon("repeat", { size: "sm" }), h("span", null, today.length > 0 ? "Bugun adashganing: " : "Kecha adashganing: ", list));
}

const focusOn = (view, keep) => view.querySelector(`[data-keep="${keep}"]`)?.focus({ preventScroll: true });

/** One line for each thing worth knowing; the rest of it comes up when asked for. */
function notes(view) {
  const line = (name, text, onclick) => h("button", { class: "note-line small", type: "button", "data-keep": name, onclick }, icon(name, { size: "sm" }), h("span", { class: "grow" }, text), icon("chevronRight", { size: "sm" }));
  return h(
    "div",
    { class: "note-lines" },
    card.status === "ready" && card.facts.length > 0 ? line("users", `Seni eslab qolishgan: ${card.facts.length} ta narsa`, () => showMemory(view)) : null,
    line("shield", "Ovozing Google'ga yuboriladi, sir aytma", showPrivacy),
  );
}

/** Everything is made anew, so whoever goes by keyboard or by ear is put back where they were. */
function draw(view) {
  if (view.dataset.route !== ROUTE) return;
  const held = view.contains(document.activeElement) ? document.activeElement.closest("[data-keep]")?.dataset.keep : null;
  mount(
    view,
    h("h1", { class: "display md" }, "Kim bilan gaplashasan?"),
    missedWords(),
    h("div", { class: "teacher-picks" }, Object.keys(NOTES).map((mode) => teacher(view, mode))),
    hasCourse() ? null : h("p", { class: "muted small" }, "Suhbat rus tili kursi bo'yicha bo'ladi, hozirgi ro'yxating o'zgarmaydi."),
    notes(view),
  );
  view.querySelectorAll(".teacher").forEach(blinking);
  if (held) focusOn(view, held);
}

export function renderTutor(view) {
  if (card.accountId !== signedIn().id || card.status === "unknown") {
    card = { status: "unknown", facts: [], level: 0, left: null, accountId: signedIn().id };
    loadCard(view);
  }
  draw(view);
}

/** The way into the talk from another screen. */
export function goToTutor() {
  location.hash = ROUTE;
}
