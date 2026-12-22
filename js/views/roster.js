// How a student and their day are shown in the teacher's lists.

import { TODAY } from "../core/summary.js";
import { h } from "../lib/dom.js";
import { displayName } from "./forms.js";

const STATE_TEXT = Object.freeze({
  [TODAY.full]: "Bugun to'liq qildi",
  [TODAY.min]: "Bugun qisman qildi",
  [TODAY.started]: "Boshladi, tugatmadi",
  [TODAY.none]: "Bugun qilmadi",
  [TODAY.never]: "Hali boshlamagan",
});

/** One line saying where the student stands today. */
export function stateText(report) {
  if (report.state === TODAY.none && report.daysAgo > 1) return `${report.daysAgo} kundan beri qilmayapti`;
  return STATE_TEXT[report.state];
}

/** The last seven days as seven squares, today on the right. */
export function weekStrip(report) {
  const active = report.week.filter((state) => state === TODAY.full || state === TODAY.min).length;
  return h("span", { class: "week", role: "img", "aria-label": `So'nggi 7 kunda ${active} kun dars qilgan` }, report.week.map((state) => h("i", { class: state })));
}

/** @param student  a student with `report` (see readRoster) */
export function studentRow(student) {
  const { report } = student;
  const progress = report.total > 0 ? `${report.learned}/${report.total} so'z` : "natija yo'q";
  return h(
    "button",
    { class: `person ${report.state}${student.disabled ? " off" : ""}`, onclick: () => { location.hash = `guruhlar/s/${student.id}`; } },
    h("span", { class: "dot", "aria-hidden": "true" }),
    h(
      "span",
      { class: "grow" },
      h("span", { class: "name" }, displayName(student), student.disabled ? h("span", { class: "tag" }, "bloklangan") : null),
      h("span", { class: "muted small" }, `${stateText(report)} · ${progress}${report.streak > 0 ? ` · 🔥 ${report.streak}` : ""}`),
    ),
    weekStrip(report),
  );
}
