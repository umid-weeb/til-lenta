// A grammar lesson: three warm-up questions from an earlier lesson, a short
// explanation, then a quiz. Plus the drill of word forms built from known words:
// gender in Russian, irregular verbs and plurals in English.

import { finishActivity } from "../actions.js";
import { course, courseNow, currentDay, currentDeck, sayState } from "../app.js";
import { COURSES } from "../core/courses.js";
import { placeOf } from "../core/day.js";
import { genderQuestions } from "../core/gender.js";
import { saySchedule } from "../core/say.js";
import { shuffle } from "../core/session.js";
import { drillWords, formQuestions } from "../core/wordforms.js";
import { h } from "../lib/dom.js";
import { space } from "../store.js";
import { cardHead } from "./cardhead.js";
import { button, doneBlock, exampleBox, mixedText, nextButton, stageHead } from "./parts.js";
import { runQuiz } from "./quiz.js";
import { openSay, roundWords, sayingsNow } from "./say.js";
import { openStage } from "./stage.js";

const WARM_UP_QUESTIONS = 3;
const MIN_KNOWN = 6;
const STARTER_WORDS = 150;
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
    { class: "lesson" },
    stageHead({ kicker: `${placeOf(course().grammar, lesson.n)}-dars`, title: lesson.title, note: mixedText(lesson.hook) }),
    h("section", { class: "card stack rule" }, cardHead({ mark: "book", dye: "violet", title: "Qoida" }), lesson.explain.map((paragraph) => h("p", null, mixedText(paragraph)))),
    h(
      "section",
      { class: "card stack" },
      cardHead({ mark: "bars", dye: "blue", title: "Jadval" }),
      h(
        "table",
        { class: "forms-table" },
        h("tbody", null, lesson.table.map(([ru, uz]) => h("tr", null, h("td", { lang: courseNow().lang }, ru), h("td", null, uz)))),
      ),
    ),
    h("section", { class: "card stack" }, cardHead({ mark: "chat", dye: "orange", title: "Misollar" }), h("div", { class: "examples" }, lesson.examples.map((example) => exampleBox({ ex: example.ru, exu: example.uz }, courseNow().lang)))),
  );
}

function doneScreen(stage, { title, text, extra }) {
  stage.show(
    [doneBlock({ picture: "task-grammar", title, text })],
    [extra, button("Tayyor", stage.close, extra ? "ghost" : "")],
  );
}

/** What a finished lesson leads to: its sentences said aloud where it has some, the drill of word forms otherwise. */
function afterLesson(lesson) {
  if (saySchedule(sayState()).fresh.includes(lesson.n)) {
    return { text: `Endi ovoz chiqarib ayt: ${roundWords(sayingsNow())} gap.`, extra: nextButton("Tez ayt", openSay) };
  }
  return { text: "Bu mavzu ertangi isinishda yana so'raladi.", extra: button(courseNow().forms.open, openDrill) };
}

export function openLesson(lessonNumber) {
  const lesson = course().grammar.find((entry) => entry.n === lessonNumber);
  if (!lesson) return;
  const stage = openStage();

  const finish = ({ total, firstTry }) => {
    finishActivity("g", lesson.n, "g");
    const { text, extra } = afterLesson(lesson);
    doneScreen(stage, { title: "Dars o'zlashtirildi", text: `Birinchi urinishda ${Math.round((PERCENT * firstTry) / total)}% to'g'ri. ${text}`, extra });
  };
  const quiz = () => runQuiz(stage, lesson.quiz, { lead: `${placeOf(course().grammar, lesson.n)}-dars mashqi`, lang: courseNow().lang, onDone: finish });
  const explain = () => {
    stage.setProgress(0);
    stage.show([lessonBody(lesson)], [nextButton(`Mashqqa o'tish: ${lesson.quiz.length} savol`, quiz)]);
  };

  const warmUp = warmUpQuestions(lesson.n);
  if (warmUp.length === 0) explain();
  else runQuiz(stage, warmUp, { lead: "Isinish: o'tgan darslardan", lang: courseNow().lang, onDone: explain });
}

/** The words the learner has met, when enough of them have a form to ask for; the first ones of the course until then. */
function knownWords(isUsable) {
  const deck = currentDeck();
  const cards = space(deck.id).cards;
  const known = deck.words.filter((word) => cards[word.id]);
  return known.filter(isUsable).length >= MIN_KNOWN ? known : deck.words.slice(0, STARTER_WORDS);
}

function drillQuestions() {
  if (courseNow().id === COURSES.en.id) return formQuestions(knownWords((word) => drillWords([word]).length > 0));
  const lessonsDone = Math.max(0, ...finishedLessons());
  return genderQuestions(knownWords((word) => word.g && word.pos === "n" && !word.ru.includes(" ")), lessonsDone);
}

export function openDrill() {
  const questions = drillQuestions();
  if (questions.length === 0) return;
  const stage = openStage();
  runQuiz(stage, questions, {
    lead: courseNow().forms.title,
    lang: courseNow().lang,
    onDone: ({ total, firstTry }) => {
      finishActivity("gd", currentDay().today, "gd");
      doneScreen(stage, {
        title: `${courseNow().forms.title} tugadi`,
        text: `${total} tadan ${firstTry} tasi birinchi urinishda. Har kuni bir marta qilsang, bu avtomatik bo'lib qoladi.`,
        extra: button("Yana 10 ta", openDrill),
      });
    },
  });
}
