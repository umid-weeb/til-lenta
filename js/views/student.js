// The teacher's panel, one student: how far they are, day by day, and their account.

import { deckById, readCourse } from "../app.js";
import { courseById, isCourseId } from "../core/courses.js";
import { buildDay } from "../core/day.js";
import { customDeck } from "../core/decks.js";
import { stateFromDocs } from "../core/docs.js";
import { dayNumber } from "../core/srs.js";
import { TODAY, percentText, readStudent } from "../core/summary.js";
import { h, mount } from "../lib/dom.js";
import { change, findStudent, loadStudent, staffState } from "../staff.js";
import { agePicker } from "./agechoice.js";
import { coursePicker } from "./coursepicker.js";
import { dayCalendar } from "./daycalendar.js";
import { diamondGift } from "./diamondgift.js";
import { attempt, backLink, displayName, errorText } from "./forms.js";
import { handoverCard } from "./handover.js";
import { manageAccount } from "./manage.js";
import { pageHead } from "./pagehead.js";
import { ledgerRow } from "./parts.js";
import { TONE, stateText, stateTone } from "./roster.js";
import { talkLimitFor } from "./talklimit.js";
import { talkLog } from "./talklog.js";
import { wordJourney } from "./wordjourney.js";

const HARDEST_WORDS = 12;
const MAX_NAME = 60;
const MAX_WORD_CHARS = 80;
const UNREADABLE = "?";
const NO_GROUP = "";
const ROUTE = "guruhlar";
const emptySpace = () => ({ cards: {}, days: {}, tracks: {} });

/** The wash of the note that opens a student's page, by how their day stands. */
const TONE_BANNERS = Object.freeze({ [TONE.ok]: "banner good", [TONE.part]: "banner good", [TONE.warn]: "banner bad", [TONE.quiet]: "banner plain" });

function lastSeen(report) {
  if (report.state === TODAY.never) return "Ilovaga kirib, birinchi darsini qilganda natijasi shu yerda ko'rinadi.";
  if (report.daysAgo === 0) return `Bugun: ${report.newToday} ta yangi so'z, ${report.answersToday} ta javob.`;
  return report.daysAgo === 1 ? "So'nggi marta kecha dars qilgan." : `So'nggi marta ${report.daysAgo} kun oldin dars qilgan.`;
}

function overview(report, diamonds) {
  return [
    h("div", { class: TONE_BANNERS[stateTone(report)] }, h("b", null, stateText(report)), h("p", { class: "small" }, lastSeen(report))),
    h(
      "dl",
      { class: "ledger" },
      ledgerRow("O'rganilgan so'z", report.total > 0 ? `${report.learned} / ${report.total}` : report.learned),
      ledgerRow("O'zlashtirish", percentText(report.percent)),
      ledgerRow("Mustahkam so'z", report.mastered),
      ledgerRow("Ketma-ket kunlar", report.streak),
      ledgerRow("Grammatika darslari", report.lessons),
      ledgerRow("Dialoglar", report.dialogs),
      Number.isInteger(diamonds) ? ledgerRow("Suhbat olmoslari", diamonds) : null,
    ),
  ];
}

/**
 * The deck a student studies, from their own documents: the course of their
 * account unless they study a list of their own. Their device wrote these
 * documents, so nothing in them is taken on trust.
 */
function deckOf(saved, courseId) {
  const wanted = saved.prefs.deck;
  const meta = saved.decks[wanted];
  const items = saved.deckItems[wanted];
  if (isCourseId(wanted) || typeof wanted !== "string" || !meta || !Array.isArray(items)) return deckById(courseId);
  const text = (value) => (typeof value === "string" ? value : UNREADABLE);
  const pairs = items.map((item) => (Array.isArray(item) ? [text(item[0]), text(item[1])] : [UNREADABLE, UNREADABLE]));
  return customDeck(wanted, { name: text(meta.name).slice(0, MAX_NAME), lang: text(meta.lang) }, pairs);
}

function hardest(deck, cards) {
  const missed = Object.entries(cards)
    .filter(([id, card]) => deck.byId.has(id) && Number.isInteger(card.l) && card.l > 0)
    .sort(([, a], [, b]) => b.l - a.l)
    .slice(0, HARDEST_WORDS);
  if (missed.length === 0) return null;
  const row = ([id, card]) => {
    const word = deck.byId.get(id);
    // A learner's own word list is the learner's text: it is cut to fit a line.
    return h("div", { class: "item" }, h("span", { class: "ru", lang: deck.lang }, word.ru.slice(0, MAX_WORD_CHARS)), h("span", { class: "grow" }, word.uz.slice(0, MAX_WORD_CHARS)), h("span", { class: "muted small" }, `${card.l} marta xato`));
  };
  return h("section", { class: "card stack" }, h("h2", { class: "card-title" }, "Eng ko'p xato qilgan so'zlari"), h("div", { class: "list" }, missed.map(row)));
}

/** The detailed view of the documents last looked at: building it from a large account takes a while. */
let studied = { docs: null, courseId: "", view: null };

function studyOnce(docs, courseId) {
  if (studied.docs !== docs || studied.courseId !== courseId) studied = { docs, courseId, view: study(docs, courseId) };
  return studied.view;
}

/** The calendar, the words' way and the hardest words, from the student's saved documents. */
function study(docs, courseId) {
  try {
    const saved = stateFromDocs(docs);
    const deck = deckOf(saved, courseId);
    const space = { ...emptySpace(), ...saved.spaces[deck.id] };
    const day = buildDay(deck, space, saved.prefs.pace);
    return [
      deck.builtin ? null : h("p", { class: "muted small" }, `O'z ro'yxatini o'rganyapti: «${deck.name}»`),
      dayCalendar(day, space.days),
      wordJourney(deck, space.cards),
      hardest(deck, space.cards),
    ];
  } catch {
    // Documents in a shape this version cannot read: the short report above still stands.
    return h("p", { class: "muted small" }, "Batafsil natijani o'qib bo'lmadi.");
  }
}

/** The language whose words could not be read: asked for again on the next visit to a student. */
let unreadable = "";

/** The words of the student's language, which need not be the teacher's own. */
async function readTheirCourse(courseId, redraw) {
  try {
    await readCourse(courseId);
  } catch {
    unreadable = courseId;
  }
  redraw();
}

function detail({ id: studentId, course }, redraw) {
  const { detail: loaded } = staffState();
  if (loaded?.id !== studentId) {
    unreadable = "";
    loadStudent(studentId);
    return h("p", { class: "muted" }, "Batafsil natija yuklanmoqda…");
  }
  if (loaded.error) return h("div", { class: "banner bad", role: "alert" }, `Batafsil natija yuklanmadi: ${errorText(loaded.error)}`);
  const waiting = h("p", { class: "muted" }, "Batafsil natija yuklanmoqda…");
  if (!loaded.docs) return waiting;
  const courseId = courseById(course).id;
  if (deckById(courseId)) return studyOnce(loaded.docs, courseId);
  if (unreadable === courseId) return h("div", { class: "banner bad", role: "alert" }, `Batafsil natija yuklanmadi: ${errorText("unavailable")}`);
  readTheirCourse(courseId, redraw);
  return waiting;
}

function groupPicker(student, groups, status, redraw) {
  const move = async (event) => {
    const target = event.target.value === NO_GROUP ? null : event.target.value;
    if (await attempt(status, () => change("account_update", { id: student.id, group_id: target }))) redraw();
    else event.target.value = student.groupId ?? NO_GROUP;
  };
  return h(
    "div",
    { class: "field" },
    h("label", { for: "student-group" }, "Guruhi"),
    h(
      "select",
      { id: "student-group", class: "input", onchange: move },
      h("option", { value: NO_GROUP, selected: !student.groupId }, "Guruhsiz"),
      groups.map((group) => h("option", { value: group.id, selected: group.id === student.groupId }, group.name)),
    ),
  );
}

export function renderStudent(view, studentId) {
  const redraw = () => renderStudent(view, studentId);
  const found = findStudent(studentId);
  if (!found) {
    const text = staffState().overview ? "Bu o'quvchi topilmadi." : "Yuklanmoqda…";
    mount(view, pageHead({ title: "Guruhlar", back: backLink("Guruhlar", "guruhlar"), note: text }));
    return;
  }
  const { student, group } = found;
  // The words may come after the teacher has gone on to another page.
  const redrawIfHere = () => {
    if (view.dataset.route === ROUTE && location.hash.endsWith(studentId)) redraw();
  };
  const report = readStudent(student, dayNumber());
  const back = group ? `guruhlar/g/${group.id}` : "guruhlar";
  mount(
    view,
    pageHead(
      {
        title: displayName(student),
        isName: true,
        back: backLink(group ? group.name : "Guruhlar", back),
        note: `@${student.username}${student.disabled ? " · bloklangan" : ""} · ${report.deck || courseById(student.course).name}`,
      },
      handoverCard(redraw),
      h("section", { class: "card stack standing" }, overview(report, student.diamonds)),
    ),
    talkLog(student),
    h("div", { class: "detail" }, detail(student, redrawIfHere)),
    diamondGift(student, redraw),
    talkLimitFor(student, redraw),
    manageAccount(student, {
      redraw,
      afterDelete: back,
      deleteNote: "O'quvchining barcha natijasi ham o'chadi. Buni qaytarib bo'lmaydi.",
      extra: (status) => [groupPicker(student, staffState().overview.groups, status, redraw), coursePicker(student, status, redraw), agePicker(student, status, redraw)],
    }),
  );
}
