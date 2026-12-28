// Small pieces the sign-in and management screens share: fields that keep
// what was typed, password helpers, error texts, buttons that ask twice.

import { ROLE } from "../account.js";
import { h, mount } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

const ERROR_TEXT = Object.freeze({
  bad_login: "Username yoki parol noto'g'ri.",
  too_many_attempts: "Juda ko'p urinish bo'ldi. 10 daqiqadan keyin qayta urin.",
  username_taken: "Bu username band. Boshqasini tanla.",
  bad_username: "Username 3-32 belgi bo'lsin: lotin harflari, raqam, nuqta yoki chiziqcha.",
  bad_name: "Nom bo'sh bo'lmasin va 60 belgidan oshmasin.",
  unavailable: "Internet yo'q yoki server javob bermadi. Qayta urin.",
  quota: "Limitga yetildi: bundan ortiq qo'shib bo'lmaydi.",
  not_found: "Topilmadi. Ro'yxatni yangilab ko'r.",
  forbidden: "Bunga ruxsating yo'q.",
  unauthorized: "Sessiya tugagan. Qayta kir.",
});
const FALLBACK_ERROR = "Serverda xato chiqdi. Birozdan keyin urin.";
const PASSWORD_RULES = Object.freeze({
  student: "Kamida 6 belgi; username bilan bir xil bo'lmasin.",
  staff: "Kamida 8 belgi, ichida harf ham, raqam ham bo'lsin.",
});
const CONSONANTS = "bdfghjklmnprstvz";
const VOWELS = "aeiou";
const SYLLABLES = Object.freeze({ student: 3, staff: 5 });

export function passwordRule(role) {
  return role === ROLE.student ? PASSWORD_RULES.student : PASSWORD_RULES.staff;
}

/** What to tell the person for a refusal code from the backend. */
export function errorText(code, role = ROLE.student) {
  if (code === "weak_password") return `Parol talabga mos emas. ${passwordRule(role)} 123456 yoki qwerty kabi hamma biladigan parol ham o'tmaydi.`;
  return ERROR_TEXT[code] ?? FALLBACK_ERROR;
}

function pick(letters) {
  const [number] = crypto.getRandomValues(new Uint32Array(1));
  return letters[number % letters.length];
}

/** A password that is easy to read out and type, random enough for the limits on guessing. */
export function makePassword(role) {
  const count = role === ROLE.student ? SYLLABLES.student : SYLLABLES.staff;
  const word = Array.from({ length: count }, () => pick(CONSONANTS) + pick(VOWELS)).join("");
  return `${word}${pick("23456789")}${pick("23456789")}`;
}

let fieldCount = 0;

/**
 * A labelled input that keeps its text in `draft[key]`, so a redraw of the
 * screen does not lose what was typed.
 * @param {object} draft  plain object owned by the screen
 * @param {{label: string, key: string, hint?: string, type?: string, autocomplete?: string, placeholder?: string, isSecret?: boolean, revealLabel?: string}} options
 */
export function field(draft, { label, key, hint = "", type = "text", autocomplete = "off", placeholder = "", isSecret = false, revealLabel = "Parolni ko'rsatish" }) {
  fieldCount += 1;
  const id = `field-${fieldCount}`;
  const input = h("input", {
    id,
    class: "input",
    type: isSecret ? "password" : type,
    value: draft[key] ?? "",
    autocomplete,
    placeholder,
    autocapitalize: "none",
    autocorrect: "off",
    spellcheck: false,
    oninput: (event) => { draft[key] = event.target.value; },
  });
  const toggleSecret = (event) => {
    const isShown = input.type === "password";
    input.type = isShown ? "text" : "password";
    event.currentTarget.setAttribute("aria-pressed", String(isShown));
    mount(event.currentTarget, icon(isShown ? "eyeOff" : "eye"));
  };
  const reveal = isSecret
    ? h("button", { type: "button", class: "btn ghost peek", "aria-label": revealLabel, "aria-pressed": "false", onclick: toggleSecret }, icon("eye"))
    : null;
  return h(
    "div",
    { class: "field" },
    h("label", { for: id }, label),
    reveal ? h("div", { class: "row tight" }, h("div", { class: "grow" }, input), reveal) : input,
    hint ? h("p", { class: "muted small" }, hint) : null,
  );
}

/**
 * A password field shown as plain text with a button that fills in another
 * generated one: for passwords given to someone else. The screens open it with
 * a generated password already in, because one a person makes up is easy to guess.
 */
export function givenPasswordField(draft, key, role, redraw) {
  const roll = () => {
    draft[key] = makePassword(role);
    redraw();
  };
  return h(
    "div",
    { class: "stack tight" },
    field(draft, { label: "Parol", key, hint: passwordRule(role) }),
    h("button", { type: "button", class: "btn sm ghost", onclick: roll }, icon("shuffle", { size: "sm" }), "Boshqa parol o'ylab top"),
  );
}

/**
 * Run a backend action from a form: shows progress, then the error text or nothing.
 * @param {HTMLElement} status  where the message goes
 * @param {() => Promise<void>} task
 * @param {(code: string, role: string) => string} textOf  the words for a refusal, where a form has its own
 * @returns {Promise<boolean>} true when the task went through
 */
export async function attempt(status, task, role = ROLE.student, textOf = errorText) {
  say(status, "Bajarilmoqda…", { isProgress: true });
  try {
    await task();
    say(status, "");
    return true;
  } catch (error) {
    say(status, textOf(error?.code, role));
    return false;
  }
}

/** The status lines that outlive a redraw, by key. */
const keptLines = new Map();

/**
 * The line under a form that says what went wrong, or that something is under way.
 * @param {string} [key]  for a form on a page that is redrawn on its own (results being saved): the same line
 *   is handed out again, so what it says stays, and an answer that comes after the redraw is still seen
 */
export function statusLine(key = "") {
  const line = keptLines.get(key) ?? h("p", { class: "form-status small", role: "alert" });
  if (key) keptLines.set(key, line);
  return line;
}

/** Put a message into a form's status line: an error unless it only reports progress. */
export function say(status, text, { isProgress = false } = {}) {
  status.classList.toggle("progress", isProgress);
  // An error is never colour alone: it carries the warning mark as well.
  const isError = Boolean(text) && !isProgress;
  mount(status, isError ? [icon("alert", { size: "sm" }), h("span", null, text)] : text ? [text] : []);
}

/** Keys of the destructive buttons that were pressed once and wait for a second press. */
const armed = new Set();

/** Leaving a screen takes back every "are you sure?" that was left open on it, and what its forms said. */
export function forgetConfirmations() {
  armed.clear();
  keptLines.clear();
}

/**
 * A button for something that cannot be undone: the first press asks, the second does it.
 * @param {string} key  unique per button, so a redraw keeps the question open
 */
export function dangerButton(key, label, confirmLabel, onConfirm, redraw) {
  if (!armed.has(key)) {
    const arm = () => {
      armed.clear();
      armed.add(key);
      redraw();
    };
    return h("button", { type: "button", class: "btn block line danger", onclick: arm }, label);
  }
  const cancel = () => {
    armed.delete(key);
    redraw();
  };
  const confirm = async () => {
    armed.delete(key);
    await onConfirm();
  };
  return h(
    "div",
    { class: "row" },
    h("button", { type: "button", class: "btn grow", onclick: confirm }, icon("alert"), confirmLabel),
    h("button", { type: "button", class: "btn grow ghost", onclick: cancel }, "Bekor"),
  );
}

/** Keys of the folded-away blocks that were opened, so a redraw does not close them. */
const unfolded = new Set();

/**
 * A block that opens on a tap and stays as it was when the screen is redrawn.
 * @param {string} key  unique per block
 * @param {{ className?: string, mark?: string, dye?: string, value?: string | Node }} look  mark: an icon in a round of the colour `dye`, for a block that is a card or a row of its own; value: how it stands now, at the right
 */
export function foldable(key, title, body, { className = "card", mark = "", dye = "", value = "" } = {}) {
  const remember = (event) => {
    if (event.target.open) unfolded.add(key);
    else unfolded.delete(key);
  };
  return h(
    "details",
    { class: className, open: unfolded.has(key), ontoggle: remember },
    h("summary", { class: "summary-line" }, mark ? h("span", { class: `badge-ico ${dye}` }, icon(mark)) : null, h("span", { class: "grow" }, title), value ? h("span", { class: "set-value" }, value) : null),
    body,
  );
}

/** A link-like button that goes to another screen of the app. */
export function backLink(label, hash) {
  return h("button", { type: "button", class: "back", onclick: () => { location.hash = hash; } }, icon("chevronLeft", { size: "sm" }), label);
}

const AVATAR_DYES = Object.freeze(["blue", "violet", "orange", "pink", "green", "yellow"]);

/** A person's first letter in a round of their own colour, always the same one. */
export function avatar(account) {
  const name = displayName(account);
  const sum = [...account.username ?? name].reduce((all, letter) => all + letter.codePointAt(0), 0);
  return h("span", { class: `badge-ico avatar ${AVATAR_DYES[sum % AVATAR_DYES.length]}`, "aria-hidden": "true" }, [...name][0]?.toUpperCase() ?? "");
}

/** How a person is shown: their name, or the username when no name was given. */
export function displayName(account) {
  return account.name || account.username;
}
