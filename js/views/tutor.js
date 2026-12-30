// "Suhbat" in the standalone app: three teachers side by side like the three
// rings of Amir Temur's flag. A tap brings one to the middle; a tap on the one
// in the middle begins the talk, and with it the minutes begin to run.

import { courseNow, hasCourse } from "../app.js";
import { FIRST_FACES, TEACHER_NAMES } from "../core/cast.js";
import { capital } from "../core/courses.js";
import { keepsOf } from "../core/keeps.js";
import { problemOf } from "../core/problems.js";
import { PHASE, newTalk, toPhase } from "../core/talk.js";
import { isUp } from "../core/talktime.js";
import { h, mount, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { micPermission } from "../lib/micpermission.js";
import { askWhatTheyKnow, followTime, teachersKnow } from "../teachers-know.js";
import { walletNow } from "../wallet.js";
import { whenAgreed } from "./consent.js";
import { livingDoor } from "./livingbook.js";
import { spentText } from "./spent.js";
import { openTalk } from "./talk.js";
import { restLine } from "./talkclock.js";
import { blinking, livingOf, tutorFace } from "./tutorface.js";

const ROUTE = "suhbat";
const OFFENDED = 3;
const MIDDLE = "middle";
const TEACHERS = Object.freeze({
  kind: { about: "opangdek iliq va sho'x, ba'zan arazlaydi ham.", says: "Kel, bir gaplashaylik!" },
  strict: { about: "urishadi, lekin gapirtiradi.", says: "Gapir, qo'rqma!" },
  joker: { about: "xatoni kuldirib tuzatadi.", says: "Xato qil, birga kulamiz!" },
});

/** Who stands where; kept while the app is open. */
let places = Object.freeze({ kind: "left", strict: MIDDLE, joker: "right" });
const chosen = () => Object.keys(places).find((mode) => places[mode] === MIDDLE);

/** Why nobody can be talked with now; "" when they can. */
function closedBy() {
  const { time, turns } = teachersKnow();
  if (walletNow().seconds === 0) return "spent";
  if (turns === 0) return "day";
  return isUp(time) ? "rest" : "";
}

const isOffended = (mode) => mode === "strict" && teachersKnow().level === OFFENDED;

function enter(view, mode) {
  openTalk(mode, {
    keeps: keepsOf(teachersKnow().keepsVoice),
    time: teachersKnow().time,
    wallet: { seconds: walletNow().seconds, at: Date.now() },
    onLeave(told) {
      followTime(told);
      refresh(view, { isForced: true });
    },
  });
}

/** The one in the middle is talked with; anyone else comes to the middle first. */
function press(view, mode) {
  if (places[mode] !== MIDDLE) {
    places = Object.freeze({ ...places, [chosen()]: places[mode], [mode]: MIDDLE });
    arrange(view);
  } else if (closedBy()) toast(`${TEACHER_NAMES[mode]} dam olyapti`);
  else whenAgreed(mode, () => enter(view, mode));
}

function teacher(view, mode) {
  const face = tutorFace(mode, isOffended(mode) ? "offended" : FIRST_FACES[mode]);
  if (isOffended(mode)) livingOf(face)?.follow(toPhase(newTalk(mode, "offended"), PHASE.idle)); // a figure looks at the talk, not at its style
  if (closedBy()) face.classList.add("asleep");
  else blinking(face);
  return h(
    "button",
    { class: `teacher-pick ${mode}-talk`, type: "button", "data-mode": mode, onclick: () => press(view, mode) },
    h("span", { class: "pedestal" }),
    h("span", { class: "globe" }, face),
    h("span", { class: "display teacher-name" }, TEACHER_NAMES[mode]),
    h("span", { class: "sr-only teacher-hint" }),
  );
}

/** The line under the name: what the teacher is like, or why they sleep. */
function lineFor(view, mode) {
  switch (closedBy()) {
    case "spent": return [h("p", { class: "about" }, spentText()), h("a", { class: "btn sm to-tasks", href: "#bugun" }, "Vazifalarga", icon("arrowRight", { size: "sm" }))];
    case "day": return h("p", { class: "about" }, problemOf("day_limit").text);
    case "rest": return restLine(teachersKnow().time, () => draw(view));
    default: return h("p", { class: "about" }, isOffended(mode) ? `Sendan xafa. ${capital(courseNow().adverb)} kechirim so'ramaguningcha gaplashmaydi.` : [h("b", null, courseNow().teacher), ` ${TEACHERS[mode].about}`]);
  }
}

/** Put everybody in their place. The teachers themselves stay on the page, so that they glide there. */
function arrange(view) {
  const front = chosen();
  for (const pick of view.querySelectorAll(".teacher-pick")) {
    const { mode } = pick.dataset;
    pick.dataset.place = places[mode];
    pick.setAttribute("aria-pressed", String(mode === front));
    pick.querySelector(".teacher-hint").textContent = mode !== front ? ": tanlash" : closedBy() ? ": dam olyapti" : ": suhbatni boshlash";
  }
  const words = closedBy() ? null : h("p", { class: "says" }, isOffended(front) ? `«${courseNow().sorry}» de!` : TEACHERS[front].says);
  mount(view.querySelector(".says-slot"), words);
  mount(view.querySelector(".chosen"), h("h2", { class: "display chosen-name" }, TEACHER_NAMES[front]), lineFor(view, front));
}

/** Everything is made anew, so whoever goes by keyboard or by ear is put back where they were. */
function draw(view) {
  if (view.dataset.route !== ROUTE) return;
  const held = view.contains(document.activeElement) ? document.activeElement.dataset.mode : null;
  mount(
    view,
    h(
      "section",
      { class: "sky talk-sky" },
      h("h1", { class: "serif talk-title" }, "Kim bilan gaplashasan?"),
      h("div", { class: "trio" }, Object.keys(TEACHERS).map((mode) => teacher(view, mode)), h("div", { class: "says-slot" })),
    ),
    h("section", { class: "chosen", "aria-live": "polite" }),
    livingDoor(),
    hasCourse() ? null : h("p", { class: "muted small trio-note" }, `Suhbat ${courseNow().name.toLowerCase()} kursi bo'yicha bo'ladi, hozirgi ro'yxating o'zgarmaydi.`),
  );
  arrange(view);
  if (held) view.querySelector(`[data-mode="${held}"]`)?.focus({ preventScroll: true });
}

async function refresh(view, asking) {
  if (await askWhatTheyKnow(asking)) draw(view);
}

export function renderTutor(view) {
  micPermission.follow(); // so that it is known by the time a teacher is pressed
  draw(view);
  refresh(view);
}

/** The way into the talk from another screen. */
export function goToTutor() {
  location.hash = ROUTE;
}
