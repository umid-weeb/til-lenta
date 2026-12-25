// The panel that turns the microphone on: it says why, lets the browser put
// its question by a press of its own, and shows the way to the settings to
// somebody whose phone has refused. The browser's question itself cannot be
// drawn anew, so what to press in it is shown beforehand.

import { NEED, PLACE, chromeLink, placeOf, stepsFor } from "../core/micstate.js";
import { isInstalled } from "../host.js";
import { h, mount } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { micPermission } from "../lib/micpermission.js";
import { openSheet } from "../lib/sheet.js";

const TITLE = "Mikrofonni yoqamiz";
/** The browser may put no question at all: then the way to the settings is offered. */
const NO_QUESTION_MS = 6_000;
/** What the panel shows; the drawing in it moves accordingly. */
const SHOWS = Object.freeze({ ask: "ask", waiting: "waiting", done: "done", blocked: "blocked", taken: "taken", missing: "missing" });
const FIRST = Object.freeze({ [NEED.ask]: SHOWS.ask, [NEED.blocked]: SHOWS.blocked, [NEED.elsewhere]: SHOWS.blocked, [NEED.nothing]: SHOWS.ask });

/** A question closed this many times is not being closed by the learner, or not by mistake: the settings help more than another press. */
const MOST_CLOSED = 2;

const placeNow = () => placeOf({ userAgent: navigator.userAgent, isInstalled: isInstalled(), isTouch: navigator.maxTouchPoints > 1 });

/** The big microphone: a button while it can be pressed, a picture otherwise. */
function scene(show, onPress) {
  const mark = h("span", { class: "micon-face" }, icon(show === SHOWS.done ? "check" : "mic", { size: "lg" }));
  const rings = [1, 2, 3].map((ring) => h("i", { class: `micon-ring ring-${ring}`, "aria-hidden": "true" }));
  const inside = onPress ? h("button", { class: "micon", type: "button", "aria-label": TITLE, onclick: onPress }, mark) : h("span", { class: "micon", "aria-hidden": "true" }, mark);
  return h("div", { class: "mic-scene", "data-show": show }, rings, inside);
}

/** What the browser is about to ask, drawn small, with the right answer lit. */
const questionPicture = () => h(
  "div",
  { class: "mic-question", role: "img", "aria-label": "Telefon so'raganda «Ruxsat berish»ni bos" },
  h("p", { class: "small" }, icon("mic", { size: "sm" }), "Mikrofondan foydalanishga ruxsat berasizmi?"),
  h("div", null, h("span", { class: "mic-yes" }, "Ruxsat berish", h("small", null, "Разрешить")), h("span", { class: "mic-no" }, "Bloklash", h("small", null, "Блокировать"))),
);

const heading = (text) => h("h3", { class: "mic-heading" }, text);
const main = (text, onclick) => h("button", { class: "btn block", type: "button", onclick }, text);

/** What came of it stands in the panel, which covers the page's own messages. */
function copyButton() {
  const address = `${location.origin}${location.pathname}`;
  const told = h("p", { class: "small mic-address", role: "status" });
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      mount(told, "Nusxalandi. Endi Chrome yoki Safari'ni ochib, manzil qatoriga qo'y.");
    } catch {
      mount(told, "Nusxalab bo'lmadi. Manzilni o'zing yoz: ", h("b", null, address));
    }
  }
  return [h("button", { class: "btn block line", type: "button", onclick: copy }, icon("copy", { size: "sm" }), "Havolani nusxalash"), told];
}

/** The way out of another app's browser, or of one that has no microphone. */
function wayOut(place) {
  const isAndroid = place === PLACE.inside || place === PLACE.android;
  if (!isAndroid && place !== PLACE.insideApple) return [];
  return [
    isAndroid ? h("a", { class: "btn block", href: chromeLink(location.href) }, icon("external", { size: "sm" }), "Chrome'da ochish") : null,
    copyButton(),
  ];
}

function blockedWords({ isSystem, onAsk }) {
  const place = placeNow();
  const hasNone = micPermission.need() === NEED.elsewhere;
  const isWithin = isInside(place);
  return [
    heading(isWithin || hasNone ? "Bu yerda mikrofon ishlamaydi" : "Mikrofon yopiq turibdi"),
    h("p", null, isWithin ? "Sahifa boshqa ilovaning, masalan Telegramning ichida ochilgan. Uni brauzerda och:" : hasNone ? "Bu brauzer eskiroq shekilli. Yangilab ko'r yoki boshqasida och." : "Uni o'zing 3 qadamda ochasan:"),
    hasNone && !isWithin ? null : h("ol", { class: "mic-steps" }, stepsFor(place, { isSystem, host: location.host }).map((step) => h("li", null, step))),
    isWithin || hasNone ? wayOut(place) : null,
    hasNone ? null : h("button", { class: isWithin ? "btn block line" : "btn block", type: "button", onclick: onAsk }, isWithin ? "Shu yerda qayta tekshirish" : "Yoqdim, tekshir"),
  ];
}

const WORDS = Object.freeze({
  [SHOWS.ask]: ({ isAgain, onAsk }) => [
    heading(isAgain ? "Savol yopilib qoldi" : "Ustoz seni eshitsin"),
    h("p", null, isAgain ? "Yana bir marta bos va endi «Ruxsat berish»ni tanla." : "Tugmani bossang, telefoning shunga o'xshash savol beradi. «Ruxsat berish» degan javobni tanla:"),
    questionPicture(),
    main(TITLE, onAsk),
    h("p", { class: "muted small mic-note" }, "Mikrofon faqat gapirish tugmasini bosganingda yozadi."),
  ],
  [SHOWS.waiting]: ({ onHelp }) => {
    const help = h("button", { class: "btn block line", type: "button", hidden: true, onclick: onHelp }, "Savol chiqmadi");
    setTimeout(() => { help.hidden = false; }, NO_QUESTION_MS);
    return [heading("Ruxsat kutyapman"), h("p", null, "Ekranda chiqqan savolda «Ruxsat berish» (Разрешить) degan javobni bos."), help];
  },
  [SHOWS.done]: ({ readyText, onReady }) => [heading("Zo'r, mikrofon yondi!"), h("p", null, "Tugmani bosib turib gapir, gaping tugagach qo'yib yubor."), main(readyText, onReady)],
  [SHOWS.blocked]: blockedWords,
  [SHOWS.taken]: ({ onAsk }) => [heading("Mikrofon band"), h("p", null, "Qo'ng'iroq, diktofon yoki boshqa ilova uni ushlab turibdi. O'shani yopib, qayta urin."), main("Qayta urinish", onAsk)],
  [SHOWS.missing]: ({ onAsk }) => [heading("Mikrofon topilmadi"), h("p", null, "Quloqchin ulangan bo'lsa, uzib ko'r. Bo'lmasa brauzerni yopib, qayta och."), main("Qayta urinish", onAsk)],
});
const SHOW_AFTER = Object.freeze({ denied: SHOWS.blocked, taken: SHOWS.taken, missing: SHOWS.missing });
const isInside = (place) => place === PLACE.inside || place === PLACE.insideApple;
const PRESSABLE = Object.freeze([SHOWS.ask, SHOWS.taken, SHOWS.missing]);

/**
 * @param {{ show: string, readyText: string, isSystem?: boolean, onReady: () => void }} setup
 *   onReady: called inside a press, once the microphone has opened
 */
function openMicSheet({ show: first, readyText, isSystem: wasSystem = false, onReady }) {
  const place = h("div", { class: "stack mic-panel", role: "status" });
  let shown = "";
  let isOpen = true;
  let closed = 0;
  let stopFollowing = () => {};
  const close = openSheet(TITLE, () => [place], { onClose() { isOpen = false; stopFollowing(); } });

  function paint(show, { isAgain = false, isSystem = false } = {}) {
    if (!isOpen) return;
    shown = show;
    const told = { isAgain, isSystem, readyText, onAsk, onHelp: () => paint(SHOWS.blocked), onReady: () => { close(); onReady(); } };
    mount(place, scene(show, PRESSABLE.includes(show) ? onAsk : null), WORDS[show](told));
    place.querySelector(".btn.block:not([hidden])")?.focus({ preventScroll: true });
  }
  async function onAsk() {
    paint(SHOWS.waiting);
    const refused = await micPermission.ask();
    if (!refused) {
      paint(SHOWS.done);
      return;
    }
    closed += 1;
    // Another app's browser refuses by itself, without a question.
    if (refused.canAskAgain && closed < MOST_CLOSED && !isInside(placeNow())) paint(SHOWS.ask, { isAgain: true });
    else paint(SHOW_AFTER[refused.code] ?? SHOWS.missing, refused);
  }
  // Switched on in the settings meanwhile: it is noticed without a press.
  stopFollowing = micPermission.onChange(() => { if (shown === SHOWS.blocked && micPermission.need() === NEED.nothing) paint(SHOWS.done); });
  paint(first, { isSystem: wasSystem });
}

/** Begin once the microphone may be used. @param {() => void} onReady  called inside a press */
export function whenMicReady(onReady) {
  const need = micPermission.need();
  if (need === NEED.nothing) onReady();
  else openMicSheet({ show: FIRST[need], readyText: "Suhbatni boshlash", onReady });
}

/** In the middle of a talk. @param {{ code: string, isSystem?: boolean }} problem  why it did not open @param {() => void} onReady */
export function helpWithMic({ code, isSystem = false }, onReady) {
  const isUnasked = code === "denied" && !isSystem && micPermission.need() === NEED.ask;
  openMicSheet({ show: isUnasked ? SHOWS.ask : SHOW_AFTER[code] ?? SHOWS.missing, isSystem, readyText: "Suhbatga qaytish", onReady });
}
