// Settings block: switch between word lists and add a new one (any language).

import { deckChoices } from "../app.js";
import { MAX_CUSTOM_ITEMS, parseDeckText } from "../core/decks.js";
import { h, toast } from "../lib/dom.js";
import { getState, saveDeck, savePrefs } from "../store.js";

const LANGUAGES = Object.freeze([
  ["en", "Ingliz"], ["ru", "Rus"], ["tr", "Turk"], ["de", "Nemis"], ["fr", "Fransuz"], ["es", "Ispan"], ["ar", "Arab"], ["ko", "Koreys"], ["zh", "Xitoy"],
]);
const MIN_ITEMS = 5;
const MAX_NAME_LENGTH = 40;
const MAX_DECK_BYTES = 200_000;
const ID_RADIX = 36;

/** What is typed in the form; kept across re-renders. */
let draft = { name: "", lang: "en", text: "" };

function create() {
  const name = draft.name.trim().slice(0, MAX_NAME_LENGTH);
  const { items, badLines } = parseDeckText(draft.text);
  if (!name) return toast("Ro'yxatga nom ber");
  if (items.length < MIN_ITEMS) return toast(`Kamida ${MIN_ITEMS} ta qator kerak: so'z - tarjima`);
  if (JSON.stringify(items).length > MAX_DECK_BYTES) return toast("Ro'yxat juda katta, ikkiga bo'lib qo'sh");
  const deckId = `d${Date.now().toString(ID_RADIX)}`;
  saveDeck(deckId, { name, lang: draft.lang, count: items.length }, items);
  savePrefs({ deck: deckId });
  draft = { name: "", lang: draft.lang, text: "" };
  return toast(badLines.length > 0 ? `${items.length} ta so'z qo'shildi, ${badLines.length} ta qator o'qilmadi` : `${items.length} ta so'z qo'shildi`);
}

export function deckCard() {
  const current = getState().prefs.deck;
  const choices = deckChoices();
  const active = choices.some((choice) => choice.id === current) ? current : choices[0].id;
  return h(
    "section",
    { class: "card stack" },
    h("h2", { class: "title" }, "So'z ro'yxatlari"),
    h("p", { class: "muted small" }, "Xuddi shu tizim istalgan til uchun ishlaydi. Har ro'yxatning o'z takrorlash jadvali va ketma-ketligi bor."),
    h(
      "div",
      { class: "chips" },
      choices.map((choice) => h("button", { "aria-pressed": String(choice.id === active), onclick: () => savePrefs({ deck: choice.id }) }, `${choice.name} · ${choice.count}`)),
    ),
    h(
      "details",
      null,
      h("summary", { style: "font-weight:700;cursor:pointer" }, "Yangi ro'yxat qo'shish"),
      h(
        "div",
        { class: "stack", style: "margin-top:12px" },
        h("div", { class: "field" }, h("label", { for: "deck-name" }, "Nomi"), h("input", { class: "input", id: "deck-name", maxLength: MAX_NAME_LENGTH, placeholder: "Masalan: English A2", value: draft.name, oninput: (event) => { draft = { ...draft, name: event.target.value }; } })),
        h(
          "div",
          { class: "field" },
          h("label", { for: "deck-lang" }, "O'rganilayotgan til (ovoz uchun)"),
          h("select", { class: "input", id: "deck-lang", onchange: (event) => { draft = { ...draft, lang: event.target.value }; } }, LANGUAGES.map(([code, label]) => h("option", { value: code, selected: code === draft.lang }, label))),
        ),
        h(
          "div",
          { class: "field" },
          h("label", { for: "deck-text" }, `So'zlar: har qatorda «so'z - tarjima» (${MAX_CUSTOM_ITEMS} tagacha)`),
          h("textarea", { class: "input", id: "deck-text", placeholder: "apple - olma\nto go - bormoq", value: draft.text, oninput: (event) => { draft = { ...draft, text: event.target.value }; } }),
        ),
        h("button", { class: "btn block", onclick: create }, "Ro'yxatni yaratish"),
      ),
    ),
  );
}
