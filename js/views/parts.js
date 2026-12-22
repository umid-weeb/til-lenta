// Small pieces several screens share.

import { speak } from "../audio.js";
import { h } from "../lib/dom.js";

const LONG_WORD_LETTERS = 12;
const POS_LABELS = Object.freeze({ v: "fe'l", n: "ot", adj: "sifat", adv: "ravish", phr: "ibora", fn: "kerakli so'z" });
const GENDER_LABELS = Object.freeze({ m: "он", f: "она", n: "оно", pl: "они" });
const ASPECT_LABELS = Object.freeze({ i: "jarayon", p: "natija" });

export function speakButton(text, lang, { big = false, label = "Tinglash" } = {}) {
  return h(
    "button",
    { class: big ? "speak big" : "speak", "aria-label": label, onclick: () => speak(text, { lang }) },
    "🔊",
  );
}

const ACCENT = "\u0301";

/** A word with its stressed vowel highlighted, from a form like "приве́т". */
export function stressed(text) {
  const letters = [...text.normalize("NFC")];
  return letters.flatMap((letter, position) => {
    if (letter === ACCENT) return [];
    return letters[position + 1] === ACCENT ? [h("span", { class: "stress" }, letter)] : [letter];
  });
}

export function wordClass(text) {
  return text.length > LONG_WORD_LETTERS ? "word long" : "word";
}

/** "ot · она", "fe'l · jarayon" ... a compact grammar label for a word. */
export function grammarTag(item) {
  const parts = [POS_LABELS[item.pos], GENDER_LABELS[item.g], ASPECT_LABELS[item.asp]].filter(Boolean);
  return parts.length > 0 ? h("span", { class: "tag" }, parts.join(" · ")) : null;
}

export function exampleBox(item, lang) {
  if (!item.ex) return null;
  return h(
    "div",
    { class: "example" },
    h("div", { class: "grow" }, h("div", { class: "ru" }, item.ex), h("div", { class: "muted small" }, item.exu ?? "")),
    speakButton(item.ex, lang, { label: "Misolni tinglash" }),
  );
}

export function verdict(isRight, title, detail) {
  return h(
    "div",
    { class: isRight ? "verdict ok" : "verdict no", role: "status" },
    h("b", null, title),
    detail ? h("div", { class: "small", style: "font-weight:500;margin-top:4px" }, detail) : null,
  );
}

export function button(label, onclick, variant = "") {
  return h("button", { class: `btn block ${variant}`.trim(), onclick }, label);
}

/** A YouTube search link: the app never embeds or copies the media itself. */
export function searchLink(query, label) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  return h("a", { class: "btn block line", href: url, target: "_blank", rel: "noopener noreferrer" }, label);
}
