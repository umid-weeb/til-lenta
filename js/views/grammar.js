// A grammar lesson: three warm-up questions from an earlier lesson, a short
// explanation, then a quiz. Plus the gender drill built from known nouns.

import { finishActivity } from "../actions.js";
import { course, currentDay, currentDeck } from "../app.js";
import { genderQuestions } from "../core/gender.js";
import { shuffle } from "../core/session.js";
import { h } from "../lib/dom.js";
import { space } from "../store.js";
import { button, exampleBox } from "./parts.js";
import { runQuiz } from "./quiz.js";
import { openStage } from "./stage.js";

const WARM_UP_QUESTIONS = 3;
const MIN_KNOWN_NOUNS = 6;
const STARTER_NOUNS = 150;
const PERCENT = 100;

function finishedLessons() {
  return Object.keys(space(currentDeck().id).tracks.g ?? {}).map(Number);
}

function warmUpQuestions(lessonNumber) {
  const earlier = finishedLessons().filter((n) => n !== lessonNumber);
  if (earlier.length === 0) return [];
  const source = course().grammar.filter((lesson) => earlier.includes(lesson.n));
  return shuffle(source.flatMap((lesson) => lesson.quiz)).slice(0, WARM_UP_QUESTIONS);
}

function lessonBody(lesson) {
  return h(
    "article",
    { class: "lesson stack" },
    h("div", { class: "eyebrow" }, `${lesson.n}-dars`),
    h("h2", { class: "title" }, lesson.title),
    h("p", { class: "muted" }, lesson.hook),
    lesson.explain.map((paragraph) => h("p", null, paragraph)),
    h(
      "div",
      { class: "card" },
      h(
        "table",
        { class: "forms-table" },
        h("tbody", null, lesson.table.map(([ru, uz]) => h("tr", null, h("td", { lang: "ru" }, ru), h("td", null, uz)))),
      ),
    ),
    lesson.examples.map((example) => exampleBox({ ex: example.ru, exu: example.uz }, "ru")),
  );
}

function doneScreen(stage, { title, text, extra }) {
  stage.show(
    [h("div", { class: "summary" }, h("div", { class: "flame" }, "🧩"), h("h2", { class: "title" }, title), h("p", { class: "muted" }, text))],
    [extra, button("Tayyor", stage.close, extra ? "ghost" : "")],
  );
}

export function openLesson(lessonNumber) {
  const lesson = course().grammar.find((entry) => entry.n === lessonNumber);
  if (!lesson) return;
  const stage = openStage();

  const finish = ({ total, firstTry }) => {
    finishActivity("g", lesson.n, "g");
    doneScreen(stage, {
      title: "Dars o'zlashtirildi",
      text: `Birinchi urinishda ${Math.round((PERCENT * firstTry) / total)}% to'g'ri. Bu mavzu ertangi isinishda yana so'raladi.`,
      extra: button("Jins mashqi: он / она, мой / моя", openDrill),
    });
  };
  const quiz = () => runQuiz(stage, lesson.quiz, { eyebrow: `${lesson.n}-dars · mashq`, onDone: finish });
  const explain = () => {
    stage.setProgress(0);
    stage.show([lessonBody(lesson)], [button(`Mashqqa o'tish (${lesson.quiz.length} savol)`, quiz)]);
  };

  const warmUp = warmUpQuestions(lesson.n);
  if (warmUp.length === 0) explain();
  else runQuiz(stage, warmUp, { eyebrow: "Isinish: o'tgan darslardan", onDone: explain });
}

function knownNouns() {
  const deck = currentDeck();
  const cards = space(deck.id).cards;
  const known = deck.words.filter((word) => cards[word.id]);
  const usable = known.filter((word) => word.g && word.pos === "n" && !word.ru.includes(" "));
  return usable.length >= MIN_KNOWN_NOUNS ? known : deck.words.slice(0, STARTER_NOUNS);
}

export function openDrill() {
  const lessonsDone = Math.max(0, ...finishedLessons());
  const questions = genderQuestions(knownNouns(), lessonsDone);
  if (questions.length === 0) return;
  const stage = openStage();
  runQuiz(stage, questions, {
    eyebrow: "Jins mashqi",
    onDone: ({ total, firstTry }) => {
      finishActivity("gd", currentDay().today, "gd");
      doneScreen(stage, {
        title: "Jins mashqi tugadi",
        text: `${total} tadan ${firstTry} tasi birinchi urinishda. Har kuni bir marta qilsang, bu avtomatik bo'lib qoladi.`,
        extra: button("Yana 10 ta", openDrill),
      });
    },
  });
}
