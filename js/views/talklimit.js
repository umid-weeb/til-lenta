// The superadmin's say in how long one may talk with the AI teacher in one
// sitting: for everybody, and another time for whoever needs it. The diamonds
// limit the talk anyway, so to begin with there is no such limit. The backend
// refuses it to anyone else, whatever a page shows.

import { DEFAULT_REST, NO_LIMIT, REST_CHOICES, TALK_CHOICES, choicesWith, minutesText, readRule, ruleText } from "../core/talktime.js";
import { h, toast } from "../lib/dom.js";
import { change, staffState } from "../staff.js";
import { cardHead } from "./cardhead.js";
import { attempt, foldable, statusLine } from "./forms.js";

const EVERYBODY = "everybody";
const isSame = (one, other) => one.talk === other.talk && one.rest === other.rest;
const optionText = (minutes) => (minutes === 0 ? "Cheklovsiz" : minutesText(minutes));

/** What is being chosen, for whom, and the rule it started from. */
let draft = { key: "", from: NO_LIMIT, ...NO_LIMIT };

function draftFor(key, rule) {
  if (draft.key !== key || !isSame(draft.from, rule)) draft = { key, from: rule, ...rule };
  return draft;
}

function minutesPicker(name, label, choices, onPick) {
  const id = `talk-${name}`;
  return h(
    "div",
    { class: "field" },
    h("label", { for: id }, label),
    h("select", { id, class: "input", onchange: (event) => onPick(Number(event.target.value)) }, choicesWith(choices, draft[name]).map((minutes) => h("option", { value: String(minutes), selected: minutes === draft[name] }, optionText(minutes)))),
  );
}

/** The two choices; the rest is asked for only when there is a limit to rest after. */
function pickers(choices) {
  const box = h("div", { class: "pair" });
  const draw = () => {
    const pickTalk = (talk) => {
      draft = { ...draft, talk, rest: talk === 0 ? 0 : draft.rest || DEFAULT_REST };
      draw();
      box.querySelector("select").focus();
    };
    const pickRest = (rest) => { draft = { ...draft, rest }; };
    box.replaceChildren(minutesPicker("talk", "Gaplashadi", choices, pickTalk), ...(draft.talk > 0 ? [minutesPicker("rest", "Keyin dam oladi", REST_CHOICES, pickRest)] : []));
  };
  draw();
  return box;
}

/**
 * Two choices and a button.
 * @param {{ key: string, rule: { talk: number, rest: number }, choices: number[], target: object, saved: string, redraw: () => void, more?: (save: Function) => Node | null }} setup
 *   target: whom it is for, as the backend takes it; more: another button, given the same way to save
 */
function limitForm({ key, rule, choices, target, saved, redraw, more = () => null }) {
  draftFor(key, rule);
  const status = statusLine();
  const save = async ({ talk, rest }, text) => {
    if (!(await attempt(status, () => change("talk_limit", { ...target, talk_minutes: talk || null, rest_minutes: rest || null })))) return;
    toast(text);
    redraw();
  };
  const submit = (event) => {
    event.preventDefault();
    save(draft, saved);
  };
  return h(
    "form",
    { class: "stack", onsubmit: submit, novalidate: true },
    pickers(choices),
    status,
    h("button", { class: "btn block line", type: "submit" }, "Vaqtni saqlash"),
    more(save),
  );
}

/** The time for everybody; nothing for a teacher, or while the lists are on their way. */
export function talkLimitForAll(redraw) {
  const sent = staffState().overview?.talk;
  if (!sent) return null;
  const rule = readRule(sent) ?? NO_LIMIT;
  return h(
    "section",
    { class: "card stack" },
    cardHead({ mark: "mic", dye: "orange", title: "Suhbat vaqti", note: `Hozir: ${ruleText(rule)}` }),
    h("p", { class: "muted small" }, "Suhbatni olmoslar cheklaydi: 1 olmos = 1 daqiqa. Xohlasang, bir o'tirishda gaplashadigan vaqtga ham chek qo'yasan. Bu hamma uchun bir xil; kimgadir boshqacha kerak bo'lsa, o'sha odamning sahifasida berasan."),
    limitForm({ key: EVERYBODY, rule, choices: [0, ...TALK_CHOICES], target: {}, saved: "Hamma uchun saqlandi", redraw }),
  );
}

/** One person's time. @param {{ id: string, talk?: object | null }} account  a teacher or a student from the lists */
export function talkLimitFor(account, redraw) {
  const sent = staffState().overview?.talk;
  if (!sent) return null;
  const general = readRule(sent) ?? NO_LIMIT;
  const own = readRule(account.talk);
  const rule = own ?? general;
  const reset = (save) => (own ? h("button", { class: "btn block line", type: "button", onclick: () => save(NO_LIMIT, "Hamma bilan bir xil bo'ldi") }, "Hamma bilan bir xil qilish") : null);
  return foldable(
    `talk:${account.id}`,
    `Suhbat vaqti: ${ruleText(rule)}`,
    h(
      "div",
      { class: "stack spaced" },
      h("p", { class: "muted small" }, own ? `Bu vaqt faqat shu odamga berilgan. Qolganlarga: ${ruleText(general)}.` : "Hozir hamma bilan bir xil. Bu yerda faqat shu odamga boshqa vaqt berasan."),
      // Without a time of their own a person has everybody's: "no limit" is a choice only where that is the rule.
      limitForm({ key: account.id, rule, choices: rule.talk === 0 ? [0, ...TALK_CHOICES] : TALK_CHOICES, target: { id: account.id }, saved: "Shu odam uchun saqlandi", redraw, more: reset }),
    ),
    { mark: "clock", dye: "orange" },
  );
}
