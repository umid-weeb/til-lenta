// What somebody and the AI teacher have said to each other, day by day, for the
// superadmin to find the teacher's mistakes in; and for a tester both voices.
// The backend refuses it to anyone else, whatever a page shows.

import { ROLE, api, signedIn } from "../account.js";
import { TEXT_DAYS, VOICE_DAYS, dayName, readDays, readLines } from "../core/talklog.js";
import { dayNumber } from "../core/srs.js";
import { h, mount, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { clearVoiceFile, voiceFile } from "../lib/voicefile.js";
import { dangerButton, errorText, foldable } from "./forms.js";

const WAV = "audio/wav";
const nothing = (id) => Object.freeze({ id, days: null, keepsVoice: false, day: null, lines: null, error: "" });

/** Whose talks are open, and what has come of them so far. */
let state = nothing("");
let repaint = () => {};
/** The section on the page now. */
let section = null;

function set(next) {
  state = Object.freeze({ ...state, ...next });
  repaint();
}

/** What a database without this part answers. */
const NOT_THERE = Object.freeze(["bad_request", "unknown_action"]);
const textOfError = (error) => (NOT_THERE.includes(error?.code) ? "Baza hali yangilanmagan. Baza skriptini qayta ishga tushir." : errorText(error?.code));

/** Fetch something for whoever is looked at; an answer for somebody else comes too late. */
async function fetchFor(id, isWanted, ask, onAnswer) {
  try {
    const answer = await ask();
    if (state.id === id && isWanted()) set({ ...onAnswer(answer), error: "" });
  } catch (error) {
    if (state.id === id && isWanted()) set({ error: textOfError(error) });
  }
}

function openDay(day) {
  const { id } = state;
  set({ day, lines: null, error: "" });
  return fetchFor(id, () => state.day === day, () => api("talk_lines", { id, day }), (sent) => ({ lines: readLines(sent) }));
}

async function load() {
  const { id } = state;
  set({ days: null, lines: null, error: "" });
  await fetchFor(id, () => true, () => api("talk_days", { id }), readDays);
  const last = state.days?.[0]?.day;
  if (state.id === id && last !== undefined) await openDay(last);
}

async function keepVoice(isOn, box) {
  const { id } = state;
  box.disabled = true;
  try {
    await api("voice_keep", { id, on: isOn });
    toast(isOn ? "Yoqildi. Keyingi suhbatdan ovozi ham yozib olinadi" : "Ovozi endi yozilmaydi, borlari o'chirildi");
    if (state.id === id) await load();
  } catch (error) {
    toast(textOfError(error));
    box.checked = !isOn;
  }
  box.disabled = false;
}

/** Empty the whole history of whoever is looked at, and show what is left: nothing. */
async function clearAll() {
  const { id } = state;
  try {
    const { lines } = await api("talks_clear", { id });
    hush();
    toast(`Tozalandi: ${lines} ta gap o'chdi`);
    if (state.id === id) await load();
  } catch (error) {
    toast(textOfError(error));
    repaint();
  }
}

/* ---- the voices ---- */

let playing = null;
function hush() {
  playing?.pause();
  playing = null;
}

const player = (label, file) => h(
  "div",
  { class: "log-voice" },
  h("span", { class: "small" }, label),
  h("audio", { controls: true, preload: "metadata", "aria-label": label, src: URL.createObjectURL(file), onplay: ({ target }) => { if (playing !== target) hush(); playing = target; } }),
);
const none = (text) => h("p", { class: "muted small" }, text);

/** Fetched only when asked for: they are large. Each voice then stands under its own words. */
function voices(line) {
  const learner = h("div", { class: "log-voices of-learner" });
  const teacher = h("div", { class: "log-voices" });
  const button = h("button", { class: "btn sm ghost", type: "button", onclick: open }, icon("play", { size: "sm" }), line.heard || line.instead ? "Ikkala ovozni ochish" : "Ovozini ochish");
  async function open() {
    button.disabled = true;
    try {
      const sent = await api("talk_voice", { line: line.id });
      const heard = sent.heard ? player("O'quvchi ovozi", await clearVoiceFile(sent.heard, sent.heard_type)) : null;
      // In a greeting the teacher speaks alone: there is nothing to miss.
      mount(learner, heard ?? (line.heard && !line.isTyped ? none("O'quvchi ovozi saqlanmagan") : null));
      mount(teacher, sent.said ? player("Ustoz ovozi", voiceFile(sent.said, WAV)) : none("Ustoz ovozi saqlanmagan"));
    } catch (error) {
      toast(error?.code === "not_found" ? `Ovozi o'chib ketgan: ${VOICE_DAYS} kun saqlanadi` : textOfError(error));
      button.disabled = false;
    }
  }
  mount(teacher, button);
  return { learner, teacher };
}

/* ---- the lines ---- */

const learnerBubble = ({ heard, verdict, isTyped }) => h(
  "div",
  { class: "log-said log-learner" },
  h("span", { class: "sr-only" }, "O'quvchi: "),
  h("p", null, heard),
  verdict || isTyped ? h("p", { class: "log-about small" }, verdict ? h("span", { class: `log-verdict ${verdict.tone}` }, icon(verdict.tone === "good" ? "check" : "close", { size: "sm" }), verdict.text) : null, isTyped ? "yozib yuborgan" : null) : null,
);

const teacherWords = ({ say, teacher, fix, phrase, time, move, isDeep }) => h(
  "div",
  { class: "log-said log-teacher" },
  h("span", { class: "sr-only" }, `${teacher}: `),
  h("p", null, say),
  fix ? h("p", { class: "log-fix small" }, fix) : null,
  phrase ? h("p", { class: "muted small" }, `So'ralgan ibora: ${phrase}`) : null,
  h("p", { class: "muted small" }, [time, teacher, move, isDeep ? "kuchli model" : ""].filter(Boolean).join(" · ")),
);

function lineNode(line) {
  const heardAloud = line.hasVoice ? voices(line) : null;
  return h(
    "li",
    null,
    line.heard ? learnerBubble(line) : null,
    line.instead ? h("p", { class: "log-instead muted small" }, [line.time, line.instead].filter(Boolean).join(" · ")) : null,
    heardAloud?.learner,
    line.say ? teacherWords(line) : null,
    heardAloud?.teacher,
    line.notes.length > 0 ? h("details", { class: "log-notes" }, h("summary", { class: "small" }, "Tekshirish uchun"), h("ul", { class: "small" }, line.notes.map((note) => h("li", null, note)))) : null,
  );
}

function dayButtons({ days, day }) {
  const today = dayNumber();
  return h(
    "div",
    { class: "log-days", role: "group", "aria-label": "Kunlar" },
    days.map((one) => h(
      "button",
      { class: "log-day", type: "button", "aria-pressed": String(one.day === day), onclick: () => openDay(one.day) },
      h("b", null, dayName(one.day, today)),
      h("span", { class: "small" }, `${one.lines} gap${one.voices > 0 ? " · ovozi bor" : ""}`),
    )),
  );
}

function content() {
  const { days, lines, error } = state;
  if (error) return [h("div", { class: "banner bad", role: "alert" }, error), h("button", { class: "btn sm ghost", type: "button", onclick: load }, icon("refresh", { size: "sm" }), "Qayta urinish")];
  if (!days) return h("p", { class: "muted small", role: "status" }, "Yuklanmoqda…");
  const again = h("button", { class: "btn sm ghost", type: "button", onclick: load }, icon("refresh", { size: "sm" }), "Yangilash");
  if (days.length === 0) return [h("p", { class: "muted" }, "Saqlangan suhbat yo'q. Keyingi suhbatdagi gaplar shu yerda chiqadi."), again];
  return [dayButtons(state), lines ? h("ol", { class: "log-lines" }, lines.map(lineNode)) : h("p", { class: "muted small", role: "status" }, "Yuklanmoqda…"), again];
}

function voiceSwitch() {
  if (!state.days) return null;
  return h("label", { class: "toggle" }, h("span", { class: "grow" }, "Ovozini ham yozib olish", h("span", { class: "muted small log-hint" }, `Sinovchi uchun. Ilova undan so'ramaydi, faqat uning sozlamasida bir qator yozib qo'yadi: yoqishdan oldin roziligini o'zing ol. Ikkala ovoz ${VOICE_DAYS} kun saqlanadi.`)), h("input", { type: "checkbox", role: "switch", checked: state.keepsVoice, onchange: ({ target }) => keepVoice(target.checked, target) }));
}

/** Above the talks, which may be very long. Nothing to empty, nothing to press. It asks once more before it does it: there is no way back. */
function clearing(redraw) {
  if (!state.days?.length) return null;
  return h(
    "div",
    { class: "stack log-clear" },
    dangerButton(`talks:${state.id}`, "Suhbat tarixini tozalash", "Tozalansin", clearAll, redraw),
    h("p", { class: "muted small" }, "Hamma yozuv va ovozlar butunlay o'chadi. Ustozning xotirasi, olmos va natija qoladi."),
  );
}

/**
 * The section on somebody's page; nothing for anybody but the superadmin.
 * @param {{ id: string }} account
 * @returns {HTMLElement | null}
 */
export function talkLog(account) {
  if (signedIn()?.role !== ROLE.superadmin) return null;
  // The page is drawn anew under it: what has been opened in it stays open.
  if (section?.isConnected && state.id === account.id) return section;
  const [switchPlace, place, clearPlace] = [h("div"), h("div", { class: "stack" }), h("div")];
  // Drawn alone when it asks "are you sure?": the voices that were opened below it stay.
  const paintClearing = () => mount(clearPlace, clearing(paintClearing));
  hush();
  state = nothing(account.id);
  repaint = () => {
    mount(switchPlace, voiceSwitch());
    mount(place, content());
    paintClearing();
  };
  repaint();
  const body = h("div", { class: "stack spaced" }, h("p", { class: "muted small" }, `Ikkala tomonning gapi ${TEXT_DAYS} kun saqlanadi va faqat senga ko'rinadi.`), switchPlace, clearPlace, place);
  section = foldable(`talks:${account.id}`, account.id === signedIn().id ? "Suhbatlarim" : "Suhbatlari", body, { mark: "chat", dye: "violet" });
  // Asked for when it is looked at: most visits to this page are for something else.
  const loadOnce = () => { if (section.open && !state.days && !state.error) load(); };
  section.addEventListener("toggle", loadOnce);
  return section;
}
