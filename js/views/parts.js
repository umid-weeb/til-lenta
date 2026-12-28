// Small pieces several screens share.

import { courseNow } from "../app.js";
import { speak } from "../audio.js";
import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

const LONG_WORD_LETTERS = 12;
const POS_LABELS = Object.freeze({ v: "fe'l", n: "ot", adj: "sifat", adv: "ravish", phr: "ibora", fn: "kerakli so'z" });
const GENDER_LABELS = Object.freeze({ m: "он", f: "она", n: "оно", pl: "они" });
const ASPECT_LABELS = Object.freeze({ i: "jarayon", p: "natija" });

/**
 * A few choices side by side, one of them taken.
 * @param {string} name  what is chosen, for a screen reader
 * @param {{ id: string, label: string }[]} options
 * @param {string} active  the id of the one that is taken
 * @param {(id: string) => void} onPick
 */
export function segments(name, options, active, onPick) {
  return h("div", { class: "segments", role: "group", "aria-label": name }, options.map((option) => h("button", { type: "button", "aria-pressed": String(option.id === active), onclick: () => onPick(option.id) }, option.label)));
}

export function speakButton(text, lang, { big = false, label = "Tinglash" } = {}) {
  return h("button", { class: big ? "speak big" : "speak", "aria-label": label, onclick: () => speak(text, { lang }) }, icon("speaker"));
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

/** How a word is said, where its spelling does not tell: "/ˈwɔtər/". Not read out: the voice says the word itself. */
export function soundLine(item) {
  return item.tr ? h("span", { class: "sound muted", "aria-hidden": "true" }, `/${item.tr}/`) : null;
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
    h("div", { class: "grow" }, h("div", { class: "ru", lang }, item.ex), h("div", { class: "muted small" }, item.exu ?? "")),
    speakButton(item.ex, lang, { label: "Misolni tinglash" }),
  );
}

/** Right or wrong, said three ways: by the mark, by the words and by the colour. */
export function verdict(isRight, title, detail) {
  return h(
    "div",
    { class: isRight ? "verdict ok" : "verdict no", role: "status" },
    icon(isRight ? "check" : "close"),
    h("div", { class: "grow" }, h("span", { class: "sr-only" }, isRight ? "To'g'ri. " : "Xato. "), h("b", null, title), detail ? h("div", { class: "detail" }, detail) : null),
  );
}

/**
 * A full-width button.
 * @param {string} label
 * @param {() => void} onclick
 * @param {string} [variant]   "" (the main action), "ghost" or "line"
 * @param {string} [iconName]  an icon shown before the label
 */
export function button(label, onclick, variant = "", iconName = "") {
  return h("button", { class: `btn block ${variant}`.trim(), onclick }, iconName ? icon(iconName) : null, label);
}

/** The main action when it leads on to the next step: the label, and an arrow at the far end. */
export function nextButton(label, onclick) {
  return h("button", { class: "btn block go", onclick }, label, icon("arrowRight"));
}

/**
 * The answers of a question as buttons. On a keyboard the number keys pick them.
 * @param {string[]} labels
 * @param {(position: number) => void} onPick
 * @param {{ lang?: string, isRussian?: boolean }} [options]
 */
export function optionButtons(labels, onPick, { lang = "", isRussian = false } = {}) {
  return labels.map((label, position) =>
    h(
      "button",
      { class: isRussian ? "opt ru" : "opt", lang: lang || null, onclick: () => onPick(position) },
      h("span", { class: "key", "aria-hidden": "true" }, String(position + 1)),
      h("span", { class: "grow" }, label),
    ),
  );
}

/** Close a question: no more picking, the right answer marked, a wrong pick marked too. */
export function markOptions(buttons, rightAt, pickedAt) {
  buttons.forEach((node, position) => {
    node.disabled = true;
    if (position !== rightAt && position !== pickedAt) return;
    const isRight = position === rightAt;
    node.classList.add(isRight ? "right" : "wrong");
    node.append(h("span", { class: "mark" }, icon(isRight ? "check" : "close", { label: isRight ? "to'g'ri javob" : "xato" })));
  });
}

/** One line of a ledger: what is counted, then how much. Goes inside <dl class="ledger">. */
export function ledgerRow(label, value) {
  return h("div", { class: "ledger-row" }, h("dt", null, label), h("dd", { class: "num" }, String(value)));
}

/** A YouTube search link: the app never embeds or copies the media itself. */
export function searchLink(query, label) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  return h("a", { class: "btn block line", href: url, target: "_blank", rel: "noopener noreferrer" }, label, icon("external", { size: "sm" }));
}

/**
 * The head of a stage that has something to read, on its night sky.
 * @param {{ kicker?: string, title: string, note?: string }} head  kicker: which one it is, as "3-dars"
 */
export function stageHead({ kicker = "", title, note = "" }) {
  return h("header", { class: "stage-head" }, kicker ? h("p", { class: "stage-kicker" }, kicker) : null, h("h2", { class: "title" }, title), note ? h("p", { class: "muted" }, note) : null);
}

/** A line without marks, and with every second piece a marked one. */
const MARKED = /«([^«»]+)»/;

/**
 * A line of Uzbek with words of the language being learned in it. English has the letters of Uzbek, so the
 * course marks its words «so»; here they stand out by their weight, and are read aloud as English.
 * @param {string} text
 * @returns {string | (string | Node)[]}
 */
export function mixedText(text) {
  const { isMarked, lang } = courseNow();
  return isMarked ? text.split(MARKED).map((piece, at) => (at % 2 === 1 ? h("b", { class: "foreign", lang }, piece) : piece)) : text;
}

/**
 * The opening or closing screen of an activity: its picture from the home page, a headline, a line or two of text.
 * @param {{ picture: string, isDone?: boolean, title: string, text?: string }} block  picture: a name from img/
 */
export function doneBlock({ picture, isDone = true, title, text }) {
  return h(
    "div",
    { class: "summary" },
    h("div", { class: "task-face" }, h("img", { class: "pic", src: `img/${picture}.svg`, alt: "" }), isDone ? h("span", { class: "task-check" }, icon("check")) : null),
    title ? h("h2", { class: "display" }, title) : null,
    text ? h("p", { class: "muted" }, text) : null,
  );
}
