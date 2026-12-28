// The search in the word list: a pill that floats over the tabs, where the
// thumb is, and opens its finds upwards. A word can be typed or said aloud.

import { localeOf } from "../audio.js";
import { adverbOf } from "../core/courses.js";
import { MIN_QUERY, findWords } from "../core/search.js";
import { canDictate, dictate } from "../lib/dictation.js";
import { h, mount, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { soundLine, stressed } from "./parts.js";
import { stageLabel } from "./wordjourney.js";

const HEARD_NOTHING = Object.freeze({
  denied: "Mikrofonga ruxsat berilmagan: so'zni yozib qidir",
  failed: "Ovozni tanib bo'lmadi: so'zni yozib qidir",
});

/** What was looked for last; kept while the learner stays on the page. */
let query = "";
let stopListening = null;
/** The pill that is on the page now: what is heard goes there, also when the page was drawn anew meanwhile. */
let onPage = null;

globalThis.addEventListener?.("hashchange", () => {
  query = "";
  stopListening?.();
});

function wordRow(word, card, lang) {
  return h(
    "li",
    { class: "find" },
    h("span", { class: "ru", lang }, stressed(word.st ?? word.ru), soundLine(word)),
    h("span", { class: "grow" }, word.uz),
    h("span", { class: "muted small" }, stageLabel(card)),
  );
}

function findings(deck, cards) {
  if (query.trim().length < MIN_QUERY) return h("p", { class: "muted small" }, `Kamida ikki harf yoz: ${adverbOf(deck.lang)} yoki o'zbekcha.`);
  const found = findWords(deck, query);
  if (found.length === 0) return h("p", { class: "muted small" }, "Bunday so'z topilmadi. Boshqacha yozib ko'r.");
  return h("ul", { class: "finds" }, found.map((word) => wordRow(word, cards[word.id], deck.lang)));
}

/** @param deck  the word list  @param cards  its saved cards */
export function wordSearch(deck, cards) {
  const placeholder = `So'z qidirish: ${adverbOf(deck.lang)} yoki o'zbekcha`;
  const results = h("div", { class: "find-panel", role: "status" });
  const input = h("input", { class: "find-input", type: "search", enterkeyhint: "search", autocomplete: "off", autocapitalize: "off", spellcheck: "false", placeholder, "aria-label": placeholder, value: query, oninput: () => show(input.value) });
  const mic = h("button", { class: "find-side", type: "button", "aria-label": "Ovoz bilan qidirish", onclick: () => listen() }, icon("mic"));
  const clear = h("button", { class: "find-side", type: "button", "aria-label": "Tozalash", onclick: () => { input.value = ""; show(""); input.focus(); } }, icon("close"));

  function show(text) {
    query = text;
    results.hidden = query === "";
    clear.hidden = query === "";
    mic.hidden = query !== "" || !canDictate();
    if (query !== "") mount(results, findings(deck, cards));
  }

  function listen() {
    if (stopListening) {
      stopListening();
      return;
    }
    const end = (reason) => {
      stopListening = null;
      onPage.markListening(false);
      if (reason) toast(HEARD_NOTHING[reason]);
    };
    try {
      stopListening = dictate({
        locale: localeOf(deck.lang),
        onText: (text) => onPage.take(text),
        onEnd: end,
      });
      markListening(true);
    } catch {
      end("failed"); // the browser has the name of the thing, but does not let the page start it
    }
  }

  const pill = h(
    "form",
    { class: "find-pill", role: "search", onsubmit: (event) => { event.preventDefault(); input.blur(); } },
    h("button", { class: "find-go", type: "button", "aria-label": "Qidirish", onclick: () => input.focus() }, icon("search")),
    input,
    mic,
    clear,
  );
  const markListening = (isOn) => {
    pill.classList.toggle("listening", isOn);
    input.placeholder = isOn ? "Eshityapman, so'zni ayt…" : placeholder;
  };
  const take = (text) => {
    input.value = text;
    show(text);
  };
  onPage = { take, markListening };
  markListening(stopListening !== null);
  show(query);
  return h("div", { class: "find-dock" }, results, pill);
}
