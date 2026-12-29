// The settings' row on word lists: switch between them and add a new one (any language).

import { courseNow, currentDeck, deckChoices } from "../app.js";
import { MAX_CUSTOM_ITEMS, parseDeckText } from "../core/decks.js";
import { h, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { getState, saveDeck, savePrefs } from "../store.js";
import { fold } from "./cardhead.js";
import { foldRow } from "./setlist.js";

const LANGUAGES = Object.freeze([
  ["en", "Ingliz"], ["ru", "Rus"], ["tr", "Turk"], ["de", "Nemis"], ["fr", "Fransuz"], ["es", "Ispan"], ["ar", "Arab"], ["ko", "Koreys"], ["zh", "Xitoy"],
]);
const MIN_ITEMS = 5;
const MAX_NAME_LENGTH = 40;
const MAX_DECK_BYTES = 200_000;
const ID_RADIX = 36;

/** What is typed in the form; kept across re-renders. */
let draft = { name: "", lang: "en", text: "" };

/** With the language in which it was chosen: a device that hears of that language later leaves the choice alone. */
const chosen = (deckId) => ({ deck: deckId, deckIn: courseNow().id });

function create() {
  const name = draft.name.trim().slice(0, MAX_NAME_LENGTH);
  const { items, badLines } = parseDeckText(draft.text);
  if (!name) return toast("Ro'yxatga nom ber");
  if (items.length < MIN_ITEMS) return toast(`Kamida ${MIN_ITEMS} ta qator kerak: so'z - tarjima`);
  if (JSON.stringify(items).length > MAX_DECK_BYTES) return toast("Ro'yxat juda katta, ikkiga bo'lib qo'sh");
  const deckId = `d${Date.now().toString(ID_RADIX)}`;
  saveDeck(deckId, { name, lang: draft.lang, count: items.length }, items);
  savePrefs(chosen(deckId));
  draft = { name: "", lang: draft.lang, text: "" };
  return toast(badLines.length > 0 ? `${items.length} ta so'z qo'shildi, ${badLines.length} ta qator o'qilmadi` : `${items.length} ta so'z qo'shildi`);
}

/** The words of the list whose spelling was put right when it was made. */
function corrections(deck) {
  const fixed = deck.words.filter((word) => word.fix);
  if (fixed.length === 0) return null;
  return fold(
    "corrections",
    { mark: "check", title: `Imlosi tuzatilgan ${fixed.length} ta so'z` },
    h("div", { class: "list" }, fixed.map((word) => h("div", { class: "item" }, h("span", { class: "ru", lang: deck.lang }, word.ru), h("span", { class: "grow small" }, `${word.uz} · ${word.fix}`)))),
  );
}

function deckRow({ id, name, count }, isActive) {
  return h(
    "button",
    { class: "row-button deck-row", type: "button", "aria-pressed": String(isActive), onclick: () => savePrefs(chosen(id)) },
    h("span", { class: "deck-tick" }, isActive ? icon("check") : null),
    h("span", { class: "grow" }, name),
    h("span", { class: "muted small" }, `${count} so'z`),
  );
}

export function deckRowFold() {
  const current = getState().prefs.deck;
  const choices = deckChoices();
  const active = choices.some((choice) => choice.id === current) ? current : choices[0].id;
  return foldRow(
    "decks",
    { mark: "book", title: "So'z ro'yxati", value: choices.find((choice) => choice.id === active).name },
    h("div", { class: "deck-rows", role: "group", "aria-label": "So'z ro'yxatlari" }, choices.map((choice) => deckRow(choice, choice.id === active))),
    h("p", { class: "muted small" }, "Har ro'yxatning natijasi alohida yuradi."),
    fold(
      "new-deck",
      { mark: "plus", title: "O'z ro'yxatingni qo'shish" },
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
    corrections(currentDeck()),
  );
}
