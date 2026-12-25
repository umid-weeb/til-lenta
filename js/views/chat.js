// "Suhbat": a patient Russian-speaking partner for practising street talk.
// Claude answers through the page's `sample` capability; nothing is stored.

import { currentDeck } from "../app.js";
import { speak } from "../audio.js";
import { h, mount } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { getState, space } from "../store.js";
import { pageHead } from "./pagehead.js";

const HISTORY_TURNS = 12;
const KNOWN_WORDS_SENT = 60;
const MAX_MESSAGE_LENGTH = 300;
const SAMPLE_WAIT_MS = 8000;
const SCENES = Object.freeze([
  { id: "meet", label: "Tanishuv", role: "a friendly stranger who has just met the learner in a park" },
  { id: "shop", label: "Do'konda", role: "a seller in a small grocery shop; the learner is the customer" },
  { id: "taxi", label: "Taksi", role: "a taxi driver; the learner is the passenger" },
  { id: "cafe", label: "Kafe", role: "a waiter in a cafe; the learner is the guest" },
  { id: "way", label: "Yo'l so'rash", role: "a passer-by on the street; the learner asks you for directions" },
  { id: "free", label: "Erkin", role: "a friendly acquaintance making small talk about the day" },
]);
const ERRORS = Object.freeze({
  rate_limited: "Limit tugadi. Birozdan keyin urinib ko'r.",
  not_granted: "Suhbat uchun Claude'dan foydalanishga ruxsat berilmagan.",
});

/** The conversation on screen; replaced by a new object on every change. */
let chat = { scene: null, turns: [], isBusy: false, error: "", isAvailable: null };
let requestCount = 0; // a reply is used only if no newer request or scene change came after it

function instructions(scene, knownWords) {
  return [
    `You are ${scene.role}. You speak Russian with an Uzbek adult who is an absolute beginner (A1) and wants to practise everyday street conversation.`,
    "Rules: reply with ONE short, simple, natural Russian sentence, then ask ONE short question to keep the talk going. Use only very common words. Stay in the scene. Never switch to another language in the RU line.",
    "The learner may write in Russian with mistakes, in Latin transliteration, or in Uzbek when stuck; in every case answer as the partner in simple Russian.",
    knownWords ? `Words the learner already knows (prefer them): ${knownWords}.` : "",
    "Answer in exactly this format, four lines, nothing else:",
    "RU: <your Russian reply>",
    "UZ: <Uzbek (Latin script) translation of your reply>",
    "FIX: <if the learner's last message had a mistake or was not in Russian: the correct Russian sentence they should have said, then a dash and a five-word Uzbek explanation; otherwise a single hyphen>",
    "HINT: <two short Russian sentences the learner could say next, separated by | >",
  ].filter(Boolean).join("\n");
}

function knownWords() {
  const deck = currentDeck();
  const cards = space(deck.id).cards;
  return deck.words.filter((word) => cards[word.id]).slice(-KNOWN_WORDS_SENT).map((word) => word.ru).join(", ");
}

function field(text, name) {
  const match = new RegExp(`^${name}:\\s*(.*)$`, "m").exec(text);
  return match ? match[1].trim() : "";
}

function parseReply(text) {
  const ru = field(text, "RU") || text.trim();
  const fix = field(text, "FIX");
  return {
    ru,
    uz: field(text, "UZ"),
    fix: fix === "-" || fix === "—" ? "" : fix,
    hints: field(text, "HINT").split("|").map((hint) => hint.trim()).filter(Boolean),
  };
}

function messagesFor(scene, turns) {
  const recent = turns.slice(-HISTORY_TURNS);
  const history = recent.map((turn) => ({ role: turn.who === "me" ? "user" : "assistant", content: turn.who === "me" ? turn.text : `RU: ${turn.ru}` }));
  const opening = { role: "user", content: `${instructions(scene, knownWords())}\n\nStart the conversation now with your first line.` };
  const needsBridge = history.length > 0 && history[0].role === "user";
  return [opening, ...(needsBridge ? [{ role: "assistant", content: "RU: Здравствуйте!" }] : []), ...history];
}

function sampler() {
  const tooSlow = new Promise((resolve) => setTimeout(() => resolve(null), SAMPLE_WAIT_MS));
  return Promise.race([window.claude?.use?.("sample") ?? null, tooSlow]);
}

async function ask(view) {
  requestCount += 1;
  const request = requestCount;
  let next;
  try {
    const sample = await sampler();
    if (!sample) {
      next = { scene: null, turns: [], isBusy: false, error: "", isAvailable: false };
    } else {
      const { text } = await sample(messagesFor(chat.scene, chat.turns), { cache: false });
      const reply = parseReply(text);
      const turns = chat.turns.map((turn, index) => (index === chat.turns.length - 1 && turn.who === "me" ? { ...turn, fix: reply.fix } : turn));
      next = { turns: [...turns, { who: "partner", ...reply }], isBusy: false, error: "", isAvailable: true };
    }
  } catch (error) {
    next = { isBusy: false, error: ERRORS[error?.code] ?? "Javob kelmadi. Yana bir bor urinib ko'r." };
  }
  if (request !== requestCount) return;
  chat = { ...chat, ...next };
  const last = chat.turns[chat.turns.length - 1];
  if (next.isAvailable && last?.who === "partner" && getState().prefs.autoSpeak) speak(last.ru, { lang: "ru" });
  draw(view);
}

function leaveScene(view) {
  requestCount += 1;
  chat = { ...chat, scene: null, turns: [], isBusy: false, error: "" };
  draw(view);
}

function send(view, text) {
  const clean = text.trim().slice(0, MAX_MESSAGE_LENGTH);
  if (!clean || chat.isBusy) return;
  chat = { ...chat, turns: [...chat.turns, { who: "me", text: clean }], isBusy: true, error: "" };
  draw(view);
  ask(view);
}

function start(view, scene) {
  chat = { scene, turns: [], isBusy: true, error: "", isAvailable: chat.isAvailable };
  draw(view);
  ask(view);
}

function partnerBubble(turn) {
  const meaning = h("div", { class: "muted small", hidden: true }, turn.uz);
  return h(
    "div",
    { class: "bubble" },
    h("div", { class: "ru", lang: "ru" }, turn.ru),
    meaning,
    h(
      "div",
      { class: "row bubble-actions" },
      h("button", { class: "reveal", onclick: () => speak(turn.ru, { lang: "ru" }) }, icon("speaker", { size: "sm" }), "tinglash"),
      turn.uz ? h("button", { class: "reveal", onclick: () => { meaning.hidden = !meaning.hidden; } }, "tarjima") : null,
    ),
  );
}

function myBubble(turn) {
  return [
    h("div", { class: "bubble me" }, turn.text),
    turn.fix ? h("div", { class: "banner small fix" }, h("b", null, "To'g'risi: "), turn.fix) : null,
  ];
}

function scenePicker(view) {
  return pageHead({ title: "Suhbat" }, h(
    "section",
    { class: "card stack" },
    h("h2", { class: "title" }, "Rus bilan suhbat"),
    h("p", { class: "muted" }, "Vaziyatni tanla. Suhbatdosh sodda ruscha gapiradi, xatongni tuzatadi va nima deyishni bilmasang, tayyor javoblar beradi. Yozganlaring javob olish uchun Claude'ga yuboriladi."),
    h("div", { class: "chips" }, SCENES.map((scene) => h("button", { onclick: () => start(view, scene) }, scene.label))),
    chat.isAvailable === false ? h("div", { class: "banner" }, "Suhbat faqat Claude ilovasi ichida ishlaydi.") : null,
  ));
}

function conversation(view) {
  const last = chat.turns[chat.turns.length - 1];
  const hints = !chat.isBusy && last?.who === "partner" ? last.hints : [];
  const input = h("input", { class: "input", type: "text", lang: "ru", maxLength: MAX_MESSAGE_LENGTH, placeholder: "Ruscha yoz (yoki pastdagi tayyor javobni bos)", "aria-label": "Xabar" });
  const form = h(
    "form",
    { class: "chat-form", onsubmit: (event) => { event.preventDefault(); send(view, input.value); } },
    input,
    h("button", { class: "btn peek", type: "submit", disabled: chat.isBusy, "aria-label": "Yuborish" }, icon("send")),
  );
  return [
    h("div", { class: "row" }, h("h2", { class: "title grow" }, chat.scene.label), h("button", { class: "btn sm ghost", onclick: () => leaveScene(view) }, "Boshqa vaziyat")),
    h("div", { class: "chat-log" }, chat.turns.map((turn) => (turn.who === "me" ? myBubble(turn) : partnerBubble(turn))), chat.isBusy ? h("div", { class: "bubble muted", role: "status" }, "Yozyapti…") : null),
    chat.error ? h("div", { class: "banner" }, chat.error) : null,
    hints.length > 0 ? h("div", { class: "chips", lang: "ru" }, hints.map((hint) => h("button", { onclick: () => send(view, hint) }, hint))) : null,
    form,
  ];
}

function draw(view) {
  if (view.dataset.route !== "suhbat") return;
  mount(view, chat.scene ? conversation(view) : scenePicker(view));
  view.scrollTop = view.scrollHeight;
}

export function renderChat(view) {
  draw(view);
}
