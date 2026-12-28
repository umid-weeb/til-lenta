// The superadmin's row about the AI teacher's keys to Google's Gemini: whether
// the teacher is well, what each key is doing, and a way to add another when
// one stops. A key goes to the server once, is tried there, and never comes back.

import { ROLE, signedIn } from "../account.js";
import { SECRET_ID, TONE_OF, agoText, nameOfKey, readKeys, stateOfAll, stateOfKey } from "../core/geminikeys.js";
import { h, mount, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { askAboutKeys } from "../tutor-api.js";
import { attempt, dangerButton, errorText, field, foldable, statusLine } from "./forms.js";
import { foldRow } from "./setlist.js";

const FRESH_MS = 30_000;
const WHERE_TO_GET = "https://aistudio.google.com/apikey";
const MARKS = Object.freeze({ [TONE_OF.good]: "check", [TONE_OF.warn]: "alert", [TONE_OF.bad]: "alert", [TONE_OF.quiet]: "clock" });
const REFUSALS = Object.freeze({
  key_refused: "Google bu kalitni qabul qilmadi. To'liq nusxalanganini tekshir.",
  taken: "Bu kalit allaqachon qo'shilgan.",
  quota: "10 ta kalit bor. Keraksizini olib tashla.",
  bad_request: "Kalit to'liq emas yoki ichida ortiqcha belgi bor.",
  not_ready: "Server hali yangilanmagan: kalitlar bo'limi keyingi yangilanishda ishlaydi.",
});
const emptyDraft = () => ({ label: "", key: "" });

let state = { list: null, error: "", isLoading: false, loadedAt: 0 };
let draft = emptyDraft();
/** Number of the key something is being done with, so that it is not done twice. */
let busyWith = null;
/** The form is made once and kept: a redraw around it must not take the field away from whoever is typing. */
let form = null;
let repaint = () => {};

function set(next) {
  state = { ...state, ...next };
  repaint();
}

const refusalText = (code) => REFUSALS[code] ?? errorText(code);

async function load() {
  if (state.isLoading) return;
  set({ isLoading: true });
  try {
    set({ list: readKeys(await askAboutKeys({ do: "list" })), error: "", isLoading: false, loadedAt: Date.now() });
  } catch (error) {
    // Nothing can be wrong with a bare question: a server from before the keys does not know it.
    const code = error?.code === "bad_request" ? "not_ready" : error?.code;
    set({ error: code ?? "unavailable", isLoading: false, loadedAt: Date.now() });
  }
}

/** Do something with a key that is there already. */
async function change(id, wish, saidAfter) {
  if (busyWith !== null) return;
  busyWith = id;
  repaint();
  try {
    const list = readKeys(await askAboutKeys({ ...wish, id }));
    busyWith = null;
    set({ list, error: "", loadedAt: Date.now() });
    toast(saidAfter(list.keys.find((key) => key.id === id)));
  } catch (error) {
    busyWith = null;
    repaint();
    toast(refusalText(error?.code));
  }
}

function keyRow(key) {
  const { tone, text, advice } = stateOfKey(key);
  const isBusy = busyWith === key.id;
  const last = key.okAgo === null ? "" : `oxirgi javob ${agoText(key.okAgo)}`;
  const today = key.asked > 0 ? `bugun ${key.asked} ta so'rov${key.refused > 0 ? `, ${key.refused} tasi rad etilgan` : ""}` : "bugun ishlatilmagan";
  const button = (label, wish, saidAfter) => h("button", { class: "btn sm ghost", type: "button", disabled: busyWith !== null, onclick: () => change(key.id, wish, saidAfter) }, label);
  return h(
    "li",
    { class: `key-row ${tone}` },
    h("div", { class: "key-head" }, h("b", { class: "grow" }, nameOfKey(key)), key.tail && key.label ? h("span", { class: "muted small key-tail" }, `…${key.tail}`) : null, h("span", { class: `pill key-state ${tone}` }, icon(MARKS[tone]), isBusy ? "Tekshirilmoqda" : text)),
    h("p", { class: "muted small" }, [today, last].filter(Boolean).join(" · ")),
    advice ? h("p", { class: "small" }, advice) : null,
    h(
      "div",
      { class: "key-actions" },
      button("Tekshirish", { do: "check" }, (now) => (now ? `${nameOfKey(now)}: ${stateOfKey(now).text.toLowerCase()}` : "Tekshirildi")),
      key.id === SECRET_ID ? null : button(key.isOn ? "To'xtatib turish" : "Yoqish", { do: "switch", on: !key.isOn }, () => (key.isOn ? "Kalit to'xtatildi" : "Kalit yoqildi")),
      key.id === SECRET_ID ? null : dangerButton(`key:${key.id}`, "Olib tashlash", "Ha, olib tashlansin", () => change(key.id, { do: "remove" }, () => "Kalit olib tashlandi"), repaint),
    ),
    key.id === SECRET_ID ? h("p", { class: "muted small" }, "Bu kalit Supabase sozlamasida turadi, shu yerdan o'chirilmaydi. Pastdan qo'shilganlari undan oldin ishlatiladi.") : null,
  );
}

function addForm() {
  const status = statusLine();
  const send = h("button", { class: "btn block", type: "submit" }, "Tekshirib qo'shish");
  const submit = async (event) => {
    event.preventDefault();
    if (send.disabled) return;
    send.disabled = true;
    let list = null;
    const isDone = await attempt(status, async () => { list = readKeys(await askAboutKeys({ do: "add", label: draft.label.trim(), key: draft.key.trim() })); }, undefined, refusalText);
    send.disabled = false;
    if (!isDone) return;
    draft = emptyDraft();
    form = null;
    set({ list, error: "", loadedAt: Date.now() });
    toast("Kalit tekshirildi va qo'shildi");
  };
  return foldable(
    "gemini-key",
    "Yangi kalit qo'shish",
    h(
      "form",
      { class: "stack spaced", onsubmit: submit, novalidate: true, autocomplete: "off" },
      h("ol", { class: "small steps" },
        h("li", null, h("a", { href: WHERE_TO_GET, target: "_blank", rel: "noopener noreferrer" }, "aistudio.google.com/apikey"), " sahifasini och."),
        h("li", null, "\"Create API key\"ni bos. Zaxira uchun ", h("b", null, "boshqa loyiha"), " tanla: bitta loyihadagi kalitlarning limiti umumiy bo'ladi."),
        h("li", null, "O'sha loyihada ham ", h("b", null, "to'lovni yoq"), ". To'lovsiz loyihada limit juda kam, yana Google suhbatlarni o'z modellarini yaxshilash uchun ishlatishi mumkin."),
        h("li", null, "Kalitni nusxalab, shu yerga qo'y.")),
      field(draft, { label: "Nomi", key: "label", placeholder: "masalan: Zaxira 1" }),
      field(draft, { label: "Gemini kaliti", key: "key", isSecret: true, revealLabel: "Kalitni ko'rsatish", autocomplete: "off", hint: "Avval Google'da sinab ko'riladi, keyin shifrlab saqlanadi. Saqlangach, uni hech kim ko'ra olmaydi." }),
      status,
      send,
    ),
    { className: "inset" },
  );
}

function answersToday({ answers, limit }) {
  if (limit === 0) return null;
  const share = Math.min(1, answers / limit);
  return h(
    "div",
    { class: "key-today" },
    h("p", { class: "small" }, "Bugun ustoz ", h("b", null, String(answers)), ` marta javob berdi. Kunlik chegara: ${limit}.`),
    h("div", { class: "bar", "aria-hidden": "true" }, h("i", { style: `transform: scaleX(${share})` })),
  );
}

function overview({ list, error }) {
  const all = list && stateOfAll(list);
  return [
    error ? h("div", { class: "banner bad", role: "alert" }, refusalText(error)) : null,
    !list && !error ? h("p", { class: "muted small", role: "status" }, "Yuklanmoqda…") : null,
    all?.advice ? h("div", { class: all.tone === TONE_OF.bad ? "banner bad" : "banner plain" }, all.advice) : null,
    list ? answersToday(list) : null,
    list?.keys.length > 0 ? h("ul", { class: "key-list" }, list.keys.map(keyRow)) : null,
  ];
}

const refreshButton = ({ isLoading }) =>
  h("button", { class: "btn sm ghost", type: "button", disabled: isLoading, onclick: load }, icon("refresh", { size: "sm" }), isLoading ? "Yangilanmoqda" : "Yangilash");

/** How the teacher does, at a glance: on the row itself, also while it is closed. */
function health({ list, error }) {
  if (error) return h("span", { class: "pill key-state bad" }, icon(MARKS[TONE_OF.bad]), "Xato");
  if (!list) return null;
  const { tone, text } = stateOfAll(list);
  return h("span", { class: `pill key-state ${tone}` }, icon(MARKS[tone]), text);
}

/** Draw everything but the form anew; the form only when there is none in its place. */
function paint({ value, top, middle, foot }) {
  mount(value, health(state));
  mount(top, overview(state));
  mount(foot, refreshButton(state));
  if (!state.list) return;
  form ??= addForm();
  if (form.parentElement !== middle) mount(middle, form);
}

/** Nothing for anybody but the superadmin; the server refuses the others anyway. */
export function keysRow() {
  if (signedIn()?.role !== ROLE.superadmin) return null;
  const [value, top, middle, foot] = Array.from({ length: 4 }, () => h("div", { class: "own-place" }));
  repaint = () => paint({ value, top, middle, foot });
  repaint();
  if (!state.isLoading && Date.now() - state.loadedAt > FRESH_MS) queueMicrotask(load);
  return foldRow("gemini-keys", { mark: "key", title: "AI ustoz holati", value }, top, middle, foot);
}
