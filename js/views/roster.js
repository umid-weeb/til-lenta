// How a student and their day are shown in the teacher's lists.

import { DEFAULT_COURSE, courseById } from "../core/courses.js";
import { weekRibbon } from "../core/ribbon.js";
import { TODAY } from "../core/summary.js";
import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { avatar, displayName } from "./forms.js";

const STATE_TEXT = Object.freeze({
  [TODAY.full]: "Bugun to'liq qildi",
  [TODAY.min]: "Bugun qisman qildi",
  [TODAY.started]: "Boshladi, tugatmadi",
  [TODAY.none]: "Bugun qilmadi",
  [TODAY.never]: "Hali boshlamagan",
});
/** How a state is voiced in a list: done, partly done, nothing to remark, or worth the teacher's attention. */
export const TONE = Object.freeze({ ok: "ok", part: "part", quiet: "quiet", warn: "warn" });
const STATE_TONES = Object.freeze({ [TODAY.full]: TONE.ok, [TODAY.min]: TONE.part });
/** A day off is nothing to remark; from the second one on the teacher is told. */
const DAYS_OFF_NOTICED = 2;

/** One line saying where the student stands today. */
export function stateText(report) {
  if (report.state === TODAY.none && report.daysAgo >= DAYS_OFF_NOTICED) return `${report.daysAgo} kundan beri qilmayapti`;
  return STATE_TEXT[report.state];
}

export function stateTone(report) {
  if (report.state === TODAY.none && report.daysAgo >= DAYS_OFF_NOTICED) return TONE.warn;
  return STATE_TONES[report.state] ?? TONE.quiet;
}

/** The last seven days as seven small marks, today on the right. */
export function weekStrip(report) {
  const active = report.week.filter((state) => state === TODAY.full || state === TODAY.min).length;
  // Somebody who has not begun has no missed days yet.
  const week = report.state === TODAY.never ? report.week.map(() => TODAY.never) : report.week;
  return h("span", { class: "week", role: "img", "aria-label": `So'nggi 7 kunda ${active} kun dars qilgan` }, weekRibbon(week).map(({ kind, isToday }) => h("i", { class: isToday ? `${kind} today` : kind })));
}

/** Today in a group as one line: who is done, who has started, who has not. @param totals result of groupTotals */
export function dayBar(totals) {
  const share = (part) => (totals.count > 0 ? `${(100 * part) / totals.count}%` : "0%");
  return h(
    "span",
    { class: "daybar", "aria-hidden": "true" },
    h("i", { class: "done", style: `width:${share(totals.done)}` }),
    h("i", { class: "started", style: `width:${share(totals.started)}` }),
  );
}

/** @param {object[]} roster  students, each with a `report` (see readRoster); once one of them learns another language than Russian, each row says which */
export function studentRows(roster) {
  const isMixed = roster.some(({ course }) => courseById(course) !== DEFAULT_COURSE);
  return roster.map((student) => studentRow(student, isMixed));
}

function studentRow(student, showsCourse) {
  const { report } = student;
  const tone = stateTone(report);
  const progress = report.total > 0 ? `${report.learned}/${report.total} so'z` : "natija yo'q";
  return h(
    "button",
    { class: `person${student.disabled ? " off" : ""}`, onclick: () => { location.hash = `guruhlar/s/${student.id}`; } },
    avatar(student),
    h(
      "span",
      { class: "grow" },
      h("span", { class: "name" }, displayName(student), showsCourse ? h("span", { class: "tag" }, courseById(student.course).name) : null, student.disabled ? h("span", { class: "tag" }, "bloklangan") : null),
      h("span", { class: "facts small" }, h("span", { class: `state ${tone}` }, tone === TONE.warn ? icon("alert", { size: "sm" }) : null, stateText(report)), h("span", { class: "muted" }, progress)),
    ),
    report.streak > 0
      ? h("span", { class: "streak", title: `Ketma-ket ${report.streak} kun` }, icon("flame", { size: "sm" }), String(report.streak), h("span", { class: "sr-only" }, " kun ketma-ket"))
      : null,
    weekStrip(report),
    icon("chevronRight", { size: "sm" }),
  );
}
