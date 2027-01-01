// The end of "1 daqiqa gapir": the three rounds side by side, the mistakes with
// what is right, and how the first topic has grown since the first day.

import { courseNow } from "../app.js";
import { growthOf } from "../core/minute.js";
import { correctedOf } from "../core/minuterun.js";
import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { doneBlock, speakButton } from "./parts.js";

/** One line of the count: which one, a strip as long as its share of the longest, the figure. */
const strip = (label, words, longest) =>
  h("li", null, h("span", null, label), h("span", { class: "minute-strip", "aria-hidden": "true" }, h("i", { style: `transform: scaleX(${(words / Math.max(1, longest)).toFixed(3)})` })), h("b", null, `${words} so'z`));

function strips(label, entries) {
  const longest = Math.max(...entries.map(({ words }) => words));
  return h("section", { class: "card stack minute-card" }, h("h3", { class: "title" }, label), h("ul", { class: "minute-strips" }, entries.map(({ name, words }) => strip(name, words, longest))));
}

function fixCard(fixes) {
  const { lang } = courseNow();
  return h("section", { class: "card stack minute-card" }, h("h3", { class: "title" }, "Endi shunday ayt"), h("ul", { class: "minute-fixes" }, fixes.map(({ said, ru, uz, isRight }) => h(
    "li",
    null,
    h(
      "div",
      { class: "grow" },
      h("p", { class: "minute-right", lang }, ru, isRight ? h("span", { class: "minute-done" }, icon("check", { size: "sm" }), h("span", { lang: "uz" }, "o'zing to'g'rilading")) : null),
      h("p", { class: "muted small" }, h("span", { class: "sr-only" }, "Sen aytding: "), h("s", { lang }, said)),
      h("p", { class: "muted small" }, uz),
    ),
    speakButton(ru, lang),
  ))));
}

/** The first topic, then and now. @param {ReturnType<typeof growthOf>} growth */
function growthCard(growth) {
  if (growth.length < 2) return h("p", { class: "minute-later" }, "Bugungi natijani saqlab qo'ydim. 10-, 20- va 30-kuni shu mavzuda yana gapirasan va qanchalik o'sganingni ko'rasan.");
  return strips("Birinchi kundan beri", growth.map(({ day, words }) => ({ name: `${day}-kun`, words })));
}

/**
 * What the last screen shows.
 * @param {{ run: import("../core/minuterun.js").Run, topic: import("../core/minute.js").Topic, days: Record<string, object>, isMeasured: boolean, problem: string }} told
 *   isMeasured: it is the topic by which growth is told; problem: why it ended early, "" when it did not
 * @returns {Node[]}
 */
export function minuteResult({ run, topic, days, isMeasured, problem }) {
  const rounds = run.rounds.filter(({ words, isOff }) => words > 0 && !isOff);
  const fixes = correctedOf(run);
  return [
    doneBlock({ picture: "task-minute", isDone: problem === "", title: problem === "" ? "Uch marta gapirib berding!" : "Shu yerda to'xtaymiz", text: problem || topic.title }),
    rounds.length > 0 ? strips("Bir daqiqada nechta so'z", rounds.map(({ words }, at) => ({ name: `${at + 1}-marta`, words }))) : null,
    rounds.length > 0 ? h("p", { class: "muted small minute-aside" }, "So'zlar soni qanchalik ravon gapirganingni ko'rsatadi, to'g'riligini emas.") : null,
    fixes.length > 0 ? fixCard(fixes) : null,
    isMeasured && rounds.length > 0 ? growthCard(growthOf(days)) : null,
  ].filter(Boolean);
}
