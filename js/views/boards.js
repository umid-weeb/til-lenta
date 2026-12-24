// The two build boards. A word is woven from its letters one piece at a time;
// a sentence is laid out from word tiles and then checked. Tiles fly from the
// tray into place, and a word built well is drawn tight into one strip of cloth.

import { buildPasses, canCheck, judgeLine, layTile, liftTile, newLine, reopenLine, tapPiece, tileFor, tileForKey } from "../core/build.js";
import { h } from "../lib/dom.js";
import { arriveFrom, glide } from "../lib/motion.js";
import { playPlace, playSlip, playWoven } from "../lib/sfx.js";
import { getState } from "../store.js";

const SHAKE_MS = 320;
const HINT_MS = 900;
const TYPING_TAGS = Object.freeze(["INPUT", "TEXTAREA", "SELECT"]);
const ASKED_AGAIN_NOTE = "Bu so'z keyinroq yana so'raladi.";

function sound(play, ...args) {
  if (!getState().prefs.sounds) return;
  try {
    play(...args);
  } catch {
    // Sound is decoration. An audio stack that fails (an old or an interrupted one)
    // must never stop a step halfway, so the exercise goes on in silence.
  }
}

/** Put a class on a node for a moment. */
function flag(node, name, ms) {
  node.classList.add(name);
  setTimeout(() => node.classList.remove(name), ms);
}

function shake(node) {
  flag(node, "shake", SHAKE_MS);
}

/** Whether the keyboard's focus sits nowhere useful: on the page itself or on a control that was switched off. */
function focusIsLost() {
  const active = document.activeElement;
  return !active || active === document.body || active.disabled === true;
}

/** Take a tile out of the tray; a keyboard user is moved on to the next free one. */
function spend(button, buttons) {
  const hadFocus = document.activeElement === button;
  button.classList.add("used");
  button.disabled = true;
  if (hadFocus) buttons.find((other) => !other.disabled)?.focus();
}

/** Only one board is on screen at a time, so only one listens to the keyboard. */
let stopKeys = () => {};

/** Keys for a board, until the next board takes over or `node` leaves the page. */
function keysWhileShown(node, onKey) {
  stopKeys();
  const stop = () => document.removeEventListener("keydown", listen);
  const listen = (event) => {
    if (!node.isConnected) {
      stop();
      return;
    }
    const typing = TYPING_TAGS.includes(document.activeElement?.tagName ?? "");
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || typing) return;
    onKey(event);
  };
  document.addEventListener("keydown", listen);
  stopKeys = stop;
}

// --- a word, piece by piece ---------------------------------------------------

/** The row of cells a word is woven into. A cell is as wide as its piece before it is filled. */
function loomParts(answer, lang, spaced) {
  const cells = answer.map((text, at) => h("span", { class: "cell", style: `--i: ${at}` }, h("span", { class: "piece" }, text)));
  const said = h("span", { class: "sr-only", "aria-live": "polite" });
  const loom = h("div", { class: spaced ? "loom spaced" : "loom", lang, role: "group", "aria-label": "Yig'ilayotgan so'z" }, cells, said);
  const note = h("p", { class: "build-note small", role: "status" });
  return { cells, said, loom, note };
}

function markNext(cells, placed) {
  cells.forEach((cell, at) => cell.classList.toggle("next", at === placed));
}

/** A piece lands in cell `at`, flying in from the tile that was tapped. */
function land(parts, buttons, button, at) {
  const from = button.getBoundingClientRect();
  spend(button, buttons);
  parts.cells[at].classList.add("filled");
  arriveFrom(parts.cells[at].firstChild, from);
  parts.said.textContent = `${at + 1} / ${parts.cells.length}`;
  sound(playPlace, at);
  markNext(parts.cells, at + 1);
}

function refuse(parts, button, text) {
  shake(button);
  parts.said.textContent = `${text}: bu emas`;
  sound(playSlip);
}

/** Close the gaps of a finished word: every cell is pulled toward the middle of its own row. */
function drawTight(loom, cells) {
  const gap = Number.parseFloat(getComputedStyle(loom).columnGap) || 0;
  const rows = new Map();
  for (const cell of cells) rows.set(cell.offsetTop, [...(rows.get(cell.offsetTop) ?? []), cell]);
  for (const row of rows.values()) {
    row.forEach((cell, at) => cell.style.setProperty("--pull", `${((row.length - 1) / 2 - at) * gap}px`));
  }
}

/** The whole word with its stress marks. Only a word that passed becomes one strip of cloth. */
function finishLoom({ cells, said, loom }, { answer, finished, spaced, passed }) {
  said.textContent = answer.join(spaced ? " " : "");
  cells.forEach((cell, at) => {
    cell.classList.remove("next");
    cell.classList.add("filled");
    cell.firstChild.textContent = finished[at];
  });
  if (!passed) return;
  if (!spaced) drawTight(loom, cells);
  loom.classList.add("woven");
  sound(playWoven);
}

/**
 * A word built piece by piece: only the next right piece goes in.
 * @param {object} options
 * @param {string[]} options.answer    the pieces, in order
 * @param {string[]} options.tiles     the pieces as offered, decoys included
 * @param {string[]} options.finished  the pieces as the finished word shows them, stress marks included
 * @param {boolean} options.spaced     the pieces are whole words, which stay apart
 * @param {(passed: boolean) => void} options.onDone
 * @returns {{ loom: HTMLElement, note: HTMLElement, tray: HTMLElement, hint: () => void, giveUp: () => void }}
 */
export function wordBoard({ answer, tiles, finished = answer, lang, spaced = false, onDone }) {
  let state = { answer, placed: 0, slips: 0 };
  let over = false;
  const parts = loomParts(answer, lang, spaced);
  const finish = (gaveUp) => {
    over = true;
    tray.classList.add("spent");
    const passed = buildPasses(state, gaveUp);
    finishLoom(parts, { answer, finished, spaced, passed });
    onDone(passed);
  };
  /** A slip or a hint that already decides the step is said at once, not sprung at the end. */
  const count = (next) => {
    state = next;
    if (!buildPasses(state)) parts.note.textContent = ASKED_AGAIN_NOTE;
  };
  const tap = (button, text) => {
    if (over) return;
    const at = state.placed;
    count(tapPiece(state, text));
    if (state.placed === at) {
      refuse(parts, button, text);
      return;
    }
    land(parts, buttons, button, at);
    if (state.placed === answer.length) finish(false);
  };
  const buttons = tiles.map((text) => h("button", { class: "tile", lang, onclick: (event) => tap(event.currentTarget, text) }, text));
  const tray = h("div", { class: "tiles" }, buttons);
  const freeTexts = () => buttons.filter((tile) => !tile.disabled).map((tile) => tile.textContent);
  const tileOf = (text) => buttons.find((tile) => !tile.disabled && tile.textContent === text);
  /** Show which tile comes next. It costs a slip, like a wrong tap. */
  const hint = () => {
    const text = over ? null : tileFor(freeTexts(), answer[state.placed]);
    if (text === null) return;
    count({ ...state, slips: state.slips + 1 });
    flag(tileOf(text), "hint", HINT_MS);
    parts.said.textContent = `Keyingisi: ${text}`;
  };
  const giveUp = () => {
    if (!over) finish(true);
  };
  keysWhileShown(tray, (event) => {
    const text = over ? null : tileForKey(freeTexts(), answer[state.placed], event.key);
    if (text !== null) tileOf(text).click();
  });
  markNext(parts.cells, 0);
  return { loom: parts.loom, note: parts.note, tray, hint, giveUp };
}

// --- a sentence, word by word --------------------------------------------------

/** The line a sentence is laid on, its tray, and the tiles lying on the line (by tile id). */
function sentenceParts({ answer, tiles, lang, onLay }) {
  const count = h("span", { class: "count" });
  const note = h("p", { class: "build-note", role: "status" });
  const row = h("div", { class: "weft", lang, role: "group", "aria-label": "Yig'ilayotgan gap" });
  const box = h("div", { class: "line-box" }, row, h("div", { class: "line-meta small" }, note, count));
  const trayButtons = new Map(tiles.map((tile) => [tile.id, h("button", { class: "tile word", lang, onclick: () => onLay(tile.id) }, tile.text)]));
  const tray = h("div", { class: "tiles words" }, [...trayButtons.values()]);
  const showCount = (placed) => {
    count.textContent = `${placed} / ${answer.length}`;
  };
  return { box, row, tray, note, trayButtons, laid: new Map(), lang, showCount, textOf: new Map(tiles.map((tile) => [tile.id, tile.text])) };
}

/** Move a tile from the tray to the end of the line. `step` is how many words lay there already. */
function moveIn(parts, id, step, onLift) {
  const source = parts.trayButtons.get(id);
  const from = source.getBoundingClientRect();
  spend(source, [...parts.trayButtons.values()]);
  const text = parts.textOf.get(id);
  const node = h("button", { class: "tile word laid", lang: parts.lang, "aria-label": `${text}: qaytarish`, onclick: () => onLift(id) }, text);
  parts.laid.set(id, node);
  parts.row.append(node);
  arriveFrom(node, from);
  sound(playPlace, step);
}

/** Move a tile from the line back to its place in the tray; the words in `rest` close the gap. */
function moveOut(parts, id, rest) {
  const node = parts.laid.get(id);
  const hadFocus = document.activeElement === node;
  const from = node.getBoundingClientRect();
  glide(rest.map((other) => parts.laid.get(other)), () => node.remove());
  parts.laid.delete(id);
  const source = parts.trayButtons.get(id);
  source.classList.remove("used");
  source.disabled = false;
  arriveFrom(source, from);
  if (hadFocus) source.focus();
}

/** The words can no longer be moved. With `marks`, each shows and says whether it stands in its place. */
function freeze(parts, ids, marks, lockedClass = "") {
  ids.forEach((id, at) => {
    const node = parts.laid.get(id);
    const verdict = marks ? (marks[at] ? "joyida" : "joyida emas") : lockedClass ? "joyida" : "";
    node.disabled = true;
    node.style.setProperty("--i", String(at));
    node.setAttribute("aria-label", verdict ? `${parts.textOf.get(id)}: ${verdict}` : parts.textOf.get(id));
    if (lockedClass) node.classList.add(lockedClass);
    if (marks) node.classList.add(marks[at] ? "right" : "wrong");
  });
}

/** What a check found: the whole line dyed, or the words out of place shaken. */
function showJudged(parts, line, { right, marks }) {
  sound(right ? playWoven : playSlip);
  if (right) parts.row.classList.add("woven");
  else line.filter((_, at) => !marks[at]).forEach((id) => shake(parts.laid.get(id)));
}

/** Lay the sentence itself on the line: what a learner who gave up is shown. */
function reveal(parts, answer) {
  parts.row.replaceChildren(...answer.map((text) => h("span", { class: "tile word laid" }, text)));
  parts.showCount(answer.length);
}

/** The step is over: nothing moves any more, and the tray is put away. */
function closeLine(parts, line, marks) {
  parts.note.textContent = "";
  parts.tray.classList.add("spent");
  freeze(parts, line, marks);
}

function retryNote(locked) {
  return locked > 0 ? `Boshidagi ${locked} ta so'z joyida. Qolganini qayta ter.` : "Hali emas. Yana bir marta tinglab, qayta ter.";
}

/** After the tiles went back for a second try: say what stays, and hand the keyboard a tile again. */
function inviteRetry(parts, locked) {
  parts.note.textContent = retryNote(locked);
  if (focusIsLost()) [...parts.trayButtons.values()].find((tile) => !tile.disabled)?.focus();
}

/**
 * Laying and lifting. `hold` keeps the line's state: get(), set(next, byKeyboard), texts().
 * @returns {{ lay: (id: number) => void, lift: (id: number) => void }}
 */
function lineMoves(parts, size, hold) {
  const lift = (id) => {
    const next = liftTile(hold.get(), id);
    if (next === hold.get()) return;
    moveOut(parts, id, next.line);
    hold.set(next);
  };
  const lay = (id) => {
    const next = layTile(hold.get(), id, size);
    if (next === hold.get()) return;
    const fromTray = parts.tray.contains(document.activeElement);
    moveIn(parts, id, hold.get().line.length, lift);
    hold.set(next, fromTray);
  };
  return { lay, lift };
}

/**
 * Checking and giving up: the two ways a sentence step ends.
 * @returns {{ check: () => void, giveUp: () => void }}
 */
function lineEndings(parts, answer, hold, { lift, onMiss, onDone }) {
  /** After a wrong check: keep what stands right from the start, send the rest back. */
  const tryAgain = () => {
    const before = hold.get();
    const next = reopenLine(before, answer, hold.texts());
    if (next === before || !parts.row.isConnected) return;
    freeze(parts, before.line.slice(0, next.locked), null, "locked");
    hold.set(next);
    before.line.slice(next.locked).forEach(lift);
    inviteRetry(parts, next.locked);
  };
  const check = () => {
    if (!canCheck(hold.get(), answer.length)) return;
    const judged = judgeLine(hold.get(), answer, hold.texts());
    showJudged(parts, judged.state.line, judged);
    hold.set(judged.state);
    if (judged.state.phase !== "over") {
      onMiss();
      setTimeout(tryAgain, SHAKE_MS);
      return;
    }
    closeLine(parts, judged.state.line, judged.right ? null : judged.marks);
    onDone({ checks: judged.state.checks, solved: judged.right, gaveUp: false });
  };
  const giveUp = () => {
    const before = hold.get();
    if (before.phase === "over") return;
    hold.set({ ...before, phase: "over" });
    closeLine(parts, before.line, null);
    reveal(parts, answer);
    onDone({ checks: before.checks, solved: false, gaveUp: true });
  };
  return { check, giveUp };
}

/**
 * A sentence laid out from word tiles, then checked. A tile in the line goes
 * back to the tray when tapped. After a wrong check the words that already
 * stand right from the start stay, the rest return, and one more check is left.
 * @param {object} options
 * @param {string[]} options.answer
 * @param {{ id: number, text: string }[]} options.tiles
 * @param {(ready: boolean, byKeyboard: boolean) => void} options.onReady  whether the line can be checked now
 * @param {() => void} options.onMiss                 a wrong check with a try left
 * @param {(result: { checks: number, solved: boolean, gaveUp: boolean }) => void} options.onDone
 * @returns {{ box: HTMLElement, tray: HTMLElement, check: () => void, giveUp: () => void }}
 */
export function sentenceBoard({ answer, tiles, lang, onReady, onMiss, onDone }) {
  let state = newLine();
  const hold = {
    get: () => state,
    set: (next, byKeyboard = false) => {
      state = next;
      parts.showCount(state.line.length);
      onReady(canCheck(state, answer.length), byKeyboard);
    },
    texts: () => state.line.map((id) => parts.textOf.get(id)),
  };
  const parts = sentenceParts({ answer, tiles, lang, onLay: (id) => moves.lay(id) });
  const moves = lineMoves(parts, answer.length, hold);
  const { check, giveUp } = lineEndings(parts, answer, hold, { lift: moves.lift, onMiss, onDone });
  keysWhileShown(parts.tray, (event) => {
    const last = state.line.at(-1);
    if (event.key === "Backspace" && last !== undefined) moves.lift(last);
  });
  hold.set(state);
  return { box: parts.box, tray: parts.tray, check, giveUp };
}
