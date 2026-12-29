// The miner's tunnel on the home screen, with a line under it that says what he
// is doing; a tap explains the whole of it. One node for the whole app: the page
// is drawn anew at every change, the miner is only put back into it and goes on
// with whatever he is doing. Looks are in css/mine.css, the order of what is
// played in core/mineplay.js.

import { hasSomethingToShow, playMine } from "../core/mineplay.js";
import { digWords, foundWords, waitWords } from "../core/minewords.js";
import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { reducedMotion } from "../lib/motion.js";
import { SHEET_CLOSED_EVENT, isSheetOpen } from "../lib/sheet.js";
import { openMineHelp } from "./minehelp.js";
import { miner } from "./miner.js";
import { purse } from "./purse.js";
import { isStageOpen } from "./stage.js";

const PERCENT = 100;
/** One blow of the pickaxe moves him this share of the whole way at most. */
const BLOW = 0.05;
const MIN_BLOWS = 4;
const BLOW_MS = 430;
const FLIGHT_MS = 1100;
/** He sees it and jumps for joy before it leaves the ground. */
const JOY_MS = 900;
/** Behind the diamond come smaller ones, so that it is seen to be several. */
const MAX_FOLLOWERS = 5;
const FOLLOWS_MS = 95;
const DUST = 7;
const SPARKS = 4;

const tunnel = h("i", { class: "mine-dug" });
const mover = h("div", { class: "mine-mover" }, h("div", { class: "mine-spot" }, h("i", { class: "mine-cave" }), miner(), Array.from({ length: DUST }, () => h("i", { class: "mine-dust" })), Array.from({ length: SPARKS }, () => h("i", { class: "mine-spark" }))));
const gem = h("div", { class: "mine-gem" }, h("i", { class: "mine-ray" }), h("i", { class: "mine-burst" }), h("img", { class: "pic", src: "img/gem.svg", alt: "" }));
const words = h("span", { class: "grow", role: "status" });
const more = h("button", { class: "mine-more", type: "button", "aria-label": "Konchi nima qilyapti? Tushuntirish", onclick: () => { if (today) openMineHelp(today); } });
const node = h(
  "div",
  { class: "shaft" },
  h("div", { class: "mine-scene", "aria-hidden": "true" }, h("div", { class: "mine-way" }, h("i", { class: "mine-ahead" }), tunnel, mover), gem),
  h("p", { class: "mine-say" }, words, icon("info", { size: "sm" })),
  more,
);

let isPlaying = false;
/** How the day stands, as last painted. */
let today = null;

function say(text) {
  if (words.textContent === text) return;
  words.textContent = text;
  if (!reducedMotion()) words.animate([{ opacity: 0, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" });
}

const dugTo = (share) => `scaleX(${share})`;
const walkedTo = (share) => `translateX(${share * PERCENT}%)`;

function stand(share) {
  tunnel.style.transform = dugTo(share);
  mover.style.transform = walkedTo(share);
  node.style.setProperty("--near", share.toFixed(3)); // the diamond shines the brighter the nearer he is
}

/** Blow by blow: a swing on the spot, then a step into the hole it made. */
function stepsBetween(from, to, transformAt) {
  const blows = Math.max(MIN_BLOWS, Math.ceil((to - from) / BLOW));
  return {
    duration: blows * BLOW_MS,
    frames: Array.from({ length: blows }, (_, blow) => {
      const at = (part) => transformAt(from + ((to - from) * part) / blows);
      return [
        { offset: (blow + 0.55) / blows, transform: at(blow), easing: "ease-out" },
        { offset: (blow + 1) / blows, transform: at(blow + 1), easing: "linear" },
      ];
    }).flat(),
  };
}

function stopDigging() {
  for (const move of moves) move.cancel();
}

const finished = (animation) => animation.finished.catch(() => {
  // Cancelled: the page has moved on, and what was not seen to the end stays waiting.
});

/** The blows that are being struck, to be stopped when the ground under them is another one. */
let moves = [];

async function dig(from, to) {
  stand(from);
  say(digWords({ from, to, tasks: today.tasks }));
  if (reducedMotion()) {
    stand(to);
    return;
  }
  node.classList.add("digging");
  const run = (element, transformAt) => {
    const { frames, duration } = stepsBetween(from, to, transformAt);
    return element.animate([{ offset: 0, transform: transformAt(from), easing: "linear" }, ...frames], { duration, fill: "forwards" });
  };
  moves = [run(tunnel, dugTo), run(mover, walkedTo)];
  await Promise.all(moves.map(finished));
  if (node.isConnected) stand(to);
  stopDigging();
  node.classList.remove("digging");
}

/** The miner has reached it: he jumps, and it blazes up. */
async function rejoice(reward) {
  say(foundWords(reward));
  if (reducedMotion()) return;
  node.classList.add("found");
  await new Promise((resolve) => setTimeout(resolve, JOY_MS));
  node.classList.remove("found");
}

/** One diamond on its way up: in an arc into the balance. `size` is 1 for the one from the ground, less for its followers. */
async function flight({ from, to, size, delay }) {
  const flying = h("img", { class: "gem-in-flight", src: "img/gem.svg", alt: "", style: `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px` });
  document.body.append(flying);
  const [dx, dy] = [to.left + to.width / 2 - from.left - from.width / 2, to.top + to.height / 2 - from.top - from.height / 2];
  await finished(flying.animate(
    [
      { transform: `scale(${size})`, easing: "cubic-bezier(0.3, 0, 0.4, 1)" },
      { transform: `translate(0, -26px) scale(${size * 1.5}) rotate(-8deg)`, offset: 0.34, easing: "cubic-bezier(0.55, 0, 0.5, 1)" },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.62 - 20}px) scale(${size * 1.25}) rotate(10deg)`, offset: 0.7, easing: "cubic-bezier(0.4, 0, 0.6, 1)" },
      { transform: `translate(${dx}px, ${dy}px) scale(${(size * to.width) / from.width}) rotate(0deg)` },
    ],
    { duration: FLIGHT_MS, delay, fill: "both" },
  ));
  flying.remove();
}

/** The diamonds leave the ground; done when the first has landed. */
async function flyUp(reward) {
  const from = gem.lastChild.getBoundingClientRect();
  const to = purse.gem.getBoundingClientRect();
  if (reducedMotion() || from.width === 0 || to.width === 0) return;
  gem.classList.add("taken");
  const [first] = Array.from({ length: 1 + Math.min(MAX_FOLLOWERS, reward - 1) }, (_, at) => flight({ from, to, size: at === 0 ? 1 : 0.5, delay: at * FOLLOWS_MS }));
  await first;
}

/**
 * Show how the day stands. While something is being played, that goes on undisturbed, unless it is of a word list that is no longer on the screen.
 * @param {import("../core/minewords.js").Today} now  from mineToday
 */
function paint(now) {
  today = now;
  if (isPlaying) {
    if (!latest.isCurrent()) stopDigging(); // it ends there, and the page is painted once more
    return;
  }
  const { mine, tasks } = now;
  stand(mine.pendingDigFrom ?? mine.shown);
  say(mine.pendingDigTo === null ? waitWords(now) : digWords({ from: mine.pendingDigFrom, to: mine.pendingDigTo, tasks }));
  gem.classList.toggle("taken", mine.isCollected);
}

/** Whatever lies over the home screen would hide the find: it is kept for later. */
const isCovered = () => isStageOpen() || isSheetOpen();

/** What the home screen last had to play: asked about again when a panel over it is closed. */
let latest = null;

/**
 * Play what is waiting, once.
 * @param {{ isCurrent: () => boolean, read: () => object, save: (mine: object) => void, balanceAfter: () => number, onEnd: () => void }} home
 */
async function play(home) {
  latest = home;
  const { isCurrent, read, save, balanceAfter, onEnd } = home;
  if (isPlaying || !isCurrent() || !node.isConnected || isCovered() || !hasSomethingToShow(read())) return;
  isPlaying = true;
  try {
    await playMine({
      read,
      save,
      dig,
      isWatched: () => node.isConnected && !isCovered() && isCurrent(),
      collect: async () => {
        const { reward } = today;
        await rejoice(reward);
        await flyUp(reward);
        await purse.countUp(balanceAfter());
      },
    });
  } finally {
    isPlaying = false;
    node.classList.remove("digging", "found");
    onEnd();
  }
}

document.addEventListener(SHEET_CLOSED_EVENT, () => { if (latest) play(latest); });

export const mineScene = Object.freeze({ node, paint, play });
