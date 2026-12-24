// "Suhbat" in the standalone app: choose which of the three teachers to
// talk with, and see what they remember.

import { api, signedIn } from "../account.js";
import { hasCourse } from "../app.js";
import { FIRST_FACES, TEACHER_NAMES } from "../core/cast.js";
import { h, mount, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { openTalk } from "./talk.js";
import { lessonNow } from "./talkturns.js";
import { tutorFace } from "./tutorface.js";

const ROUTE = "suhbat";
const ADULT_KEY = "til-lenta:strict-ok:";
const OFFENDED = 3;
/** A bare name in the list would look like a mistake; the other facts are sentences. */
const FACT_LABELS = Object.freeze({ name: "Isming: " });
const NOTES = Object.freeze({
  kind: "Yaqin do'stingdek: iliq, sabrli, har yutug'ingga quvonadi.",
  strict: "Talabchan: urishadi, kinoya qiladi, arazlaydi. Lekin gapirtiradi.",
  joker: "Har gapga hazil topadi, xatoni kuldirib tuzatadi, kerak joyda jiddiy tortadi.",
});

/** What the server said about this learner; replaced by a new object on every change. */
let card = { status: "unknown", facts: [], level: 0, left: null, accountId: "" };
let isAsking = false; // the question before the strict teacher is open
let isForgetting = false;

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

function enter(view, mode) {
  isAsking = false;
  openTalk(mode, () => loadCard(view));
}

function choose(view, mode) {
  if (mode === "strict" && !hasAgreed()) {
    isAsking = true;
    draw(view);
    const question = view.querySelector(".ask-strict");
    question?.focus({ preventScroll: true }); // the question itself, not its button: a second Enter must not be the answer
    question?.scrollIntoView({ block: "nearest" });
    return;
  }
  enter(view, mode);
}

async function forget(view) {
  try {
    await api("tutor_forget");
    card = { ...card, facts: [], level: 0 };
    toast("Ustozlar hammasini unutdi");
  } catch {
    toast("O'chirib bo'lmadi. Internetni tekshirib, yana urinib ko'r.");
  }
  isForgetting = false;
  draw(view);
}

function teacher(view, mode) {
  const isOffended = mode === "strict" && card.level === OFFENDED;
  return h(
    "button",
    { class: `teacher-pick ${mode}-talk`, "data-keep": mode, onclick: () => choose(view, mode) },
    tutorFace(mode, isOffended ? "offended" : FIRST_FACES[mode]),
    h("span", { class: "words" }, h("span", { class: "display md" }, TEACHER_NAMES[mode]), h("span", { class: "small" }, isOffended ? "Sendan xafa. Ruscha kechirim so'ramaguningcha gaplashmaydi." : NOTES[mode])),
  );
}

/** The talk belongs to the lessons: what went wrong there comes up again here. */
function missedWords() {
  const { today, yesterday } = lessonNow().progress.slipped;
  const words = today.length > 0 ? today : yesterday;
  if (words.length === 0) return null;
  const list = words.flatMap((word, at) => [at > 0 ? ", " : "", h("b", { lang: "ru" }, word)]);
  return h("p", { class: "missed-words" }, icon("repeat"), h("span", null, today.length > 0 ? "Bugun adashganing: " : "Kecha adashganing: ", list, `. Ustoz ${words.length === 1 ? "shuni" : "shularni"} yana ishlattiradi.`));
}

/** Asked once: the strict teacher really does insult. */
function strictQuestion(view) {
  return h(
    "section",
    { class: "banner ask-strict stack", role: "group", "aria-labelledby": "ask-strict-title", "aria-describedby": "ask-strict-text", tabIndex: -1, "data-keep": "question" },
    h("div", null, h("b", { id: "ask-strict-title" }, "Yovuz rostdan haqorat qiladi"), h("p", { class: "small", id: "ask-strict-text" }, "U \"tentak\", \"eshak\" deb urishadi, natijangni yuzingga soladi. Bu o'yin, lekin hammaga ham yoqmaydi. Faqat 18 yoshdan kattalar uchun.")),
    h(
      "div",
      { class: "row wrap" },
      h("button", { class: "btn sm", onclick: () => { agree(); enter(view, "strict"); } }, "18 dan kattaman, boshla"),
      h("button", { class: "btn sm line", onclick: () => { isAsking = false; draw(view); focusOn(view, "strict"); } }, "Kerak emas"),
    ),
  );
}

function memoryCard(view) {
  if (card.status !== "ready" || card.facts.length === 0) return null;
  return h(
    "details",
    { class: "card" },
    h("summary", null, h("span", { class: "grow" }, h("span", { class: "title sm" }, "Seni eslab qolishgan"), h("span", { class: "muted small" }, `${card.facts.length} ta narsa`))),
    h("ul", { class: "facts" }, card.facts.map((fact) => h("li", null, fact))),
    isForgetting
      ? h("div", { class: "row wrap" }, h("button", { class: "btn sm line danger", onclick: () => forget(view) }, "Ha, o'chirilsin"), h("button", { class: "btn sm ghost", onclick: () => { isForgetting = false; draw(view, true); } }, "Qolsin"))
      : h("button", { class: "btn sm line", onclick: () => { isForgetting = true; draw(view, true); } }, icon("trash", { size: "sm" }), "Hammasini unutishsin"),
  );
}

const focusOn = (view, keep) => view.querySelector(`[data-keep="${keep}"]`)?.focus({ preventScroll: true });

/** Everything is made anew, so whoever goes by keyboard or by ear is put back where they were. */
function draw(view, isMemoryOpen = false) {
  if (view.dataset.route !== ROUTE) return;
  const held = view.contains(document.activeElement) ? document.activeElement.closest("[data-keep]")?.dataset.keep : null;
  const wasOpen = isMemoryOpen || view.querySelector("details.card")?.open === true;
  const memory = memoryCard(view);
  if (memory) memory.open = wasOpen;
  mount(
    view,
    h("section", { class: "stack" }, h("h1", { class: "display" }, "Kim bilan gaplashasan?"), h("p", { class: "muted" }, "Ruscha gapirasan, ustoz ovoz bilan javob beradi, xatoingni o'zbekcha tushuntirib, qayta ayttiradi va seni eslab qoladi.")),
    missedWords(),
    h("div", { class: "teacher-picks" }, Object.keys(NOTES).map((mode) => teacher(view, mode))),
    isAsking ? strictQuestion(view) : null,
    hasCourse() ? null : h("p", { class: "muted small" }, "Suhbat rus tili kursi bo'yicha bo'ladi, hozirgi ro'yxating o'zgarmaydi."),
    memory,
    h("p", { class: "muted small" }, "Javob tayyorlash uchun ovozing, natijalaring va ustoz eslab qolgan narsalar Google'ning Gemini xizmatiga yuboriladi. Google ulardan xizmatini yaxshilashda foydalanishi mumkin. Ilova ovozingni saqlamaydi. Parol, telefon raqam va sirlaringni aytma."),
  );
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
