// What the miner is about, for whoever taps on him: how a task becomes a
// diamond and a diamond a minute of talk, and where today stands.

import { courseNow, currentDay } from "../app.js";
import { TASK_NAMES } from "../core/dayplan.js";
import { helpSteps } from "../core/minewords.js";
import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { openSheet } from "../lib/sheet.js";
import { startOf } from "./homegrid.js";

const taskLine = ({ id, isDone }) =>
  h("li", { class: isDone ? "done" : "" }, h("span", { class: "mine-task-mark", "aria-hidden": "true" }, isDone ? icon("check") : null), TASK_NAMES[id], h("span", { class: "sr-only" }, isDone ? " (bajarildi)" : " (qoldi)"));

function nextButton(tasks, close) {
  const next = tasks.find(({ isDone }) => !isDone);
  if (!next) return null;
  const { label, run } = startOf(next.id, currentDay());
  return h("button", { class: "btn block go", type: "button", onclick: () => { close(); run(); } }, label, icon("arrowRight"));
}

/** @param {import("../core/minewords.js").Today} today */
export function openMineHelp(today) {
  const { tasks } = today;
  openSheet("Konchi nima qilyapti?", (close) => [
    h("ol", { class: "steps mine-steps" }, helpSteps(today, courseNow().adverb).map(({ title, detail }) => h("li", null, h("b", null, title), h("span", { class: "muted small" }, detail)))),
    tasks.length > 0 ? h("div", { class: "mine-today" }, h("h3", { class: "small" }, "Bugungi vazifalar"), h("ul", null, tasks.map(taskLine))) : null,
    nextButton(tasks, close),
  ]);
}
