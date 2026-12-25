// The miner's tunnel on the home screen. One node for the whole app: the page
// is drawn anew at every change, the miner is only put back into it and goes on
// with whatever he is doing. Looks are in css/mine.css, the order of what is
// played in core/mineplay.js.

import { hasSomethingToShow, playMine } from "../core/mineplay.js";
import { h } from "../lib/dom.js";
import { reducedMotion } from "../lib/motion.js";
import { miner } from "./miner.js";
import { purse } from "./purse.js";
import { isStageOpen } from "./stage.js";

const PERCENT = 100;
/** One blow of the pickaxe moves him this share of the whole way at most. */
const BLOW = 0.05;
const MIN_BLOWS = 4;
const BLOW_MS = 430;
const FLIGHT_MS = 1100;
const DUST = 7;

const tunnel = h("i", { class: "mine-dug" });
const mover = h("div", { class: "mine-mover" }, h("div", { class: "mine-spot" }, h("i", { class: "mine-cave" }), miner(), Array.from({ length: DUST }, () => h("i", { class: "mine-dust" }))));
const gem = h("div", { class: "mine-gem" }, h("i", { class: "mine-ray" }), h("img", { class: "pic", src: "img/gem.svg", alt: "" }));
const node = h("div", { class: "shaft", role: "img" }, h("div", { class: "mine-way" }, h("i", { class: "mine-ahead" }), tunnel, mover), gem);

let isPlaying = false;

const dugTo = (share) => `scaleX(${share})`;
const walkedTo = (share) => `translateX(${share * PERCENT}%)`;

function stand(share) {
  tunnel.style.transform = dugTo(share);
  mover.style.transform = walkedTo(share);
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

const finished = (animation) => animation.finished.catch(() => {
  // Cancelled: the page has moved on, and what was not seen to the end stays waiting.
});

async function dig(from, to) {
  stand(from);
  if (reducedMotion()) {
    stand(to);
    return;
  }
  node.classList.add("digging");
  const run = (element, transformAt) => {
    const { frames, duration } = stepsBetween(from, to, transformAt);
    return element.animate([{ offset: 0, transform: transformAt(from), easing: "linear" }, ...frames], { duration, fill: "forwards" });
  };
  const moves = [run(tunnel, dugTo), run(mover, walkedTo)];
  await Promise.all(moves.map(finished));
  if (node.isConnected) stand(to);
  for (const move of moves) move.cancel();
  node.classList.remove("digging");
}

/** The diamond leaves the ground, flies up in an arc and lands in the balance. */
async function flyUp() {
  const from = gem.lastChild.getBoundingClientRect();
  const to = purse.gem.getBoundingClientRect();
  if (reducedMotion() || from.width === 0 || to.width === 0) return;
  const flying = h("img", { class: "gem-in-flight", src: "img/gem.svg", alt: "", style: `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px` });
  document.body.append(flying);
  gem.classList.add("taken");
  const [dx, dy] = [to.left + to.width / 2 - from.left - from.width / 2, to.top + to.height / 2 - from.top - from.height / 2];
  await finished(flying.animate(
    [
      { transform: "none", easing: "cubic-bezier(0.3, 0, 0.4, 1)" },
      { transform: "translate(0, -26px) scale(1.5) rotate(-8deg)", offset: 0.34, easing: "cubic-bezier(0.55, 0, 0.5, 1)" },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.62 - 20}px) scale(1.25) rotate(10deg)`, offset: 0.7, easing: "cubic-bezier(0.4, 0, 0.6, 1)" },
      { transform: `translate(${dx}px, ${dy}px) scale(${to.width / from.width}) rotate(0deg)` },
    ],
    { duration: FLIGHT_MS, fill: "forwards" },
  ));
  flying.remove();
}

/**
 * Show how the day stands. While something is being played, only the words for a screen reader change.
 * @param {{ mine: object, share: number, tasks: { isDone: boolean }[] }} today  from mineToday
 */
function paint({ mine, share, tasks }) {
  const done = tasks.filter(({ isDone }) => isDone).length;
  node.setAttribute("aria-label", mine.isCollected && share === 1 ? "Konchi olmosga yetdi: bugungi vazifalar bajarildi" : `Konchi olmos sari qazimoqda: ${tasks.length} vazifadan ${done} tasi bajarildi`);
  if (isPlaying) return;
  stand(mine.pendingDigFrom ?? mine.shown);
  gem.classList.toggle("taken", mine.isCollected);
}

/**
 * Play what is waiting, once.
 * @param {{ read: () => object, save: (mine: object) => void, balanceAfter: () => number, onEnd: () => void }} home
 */
async function play({ read, save, balanceAfter, onEnd }) {
  if (isPlaying || !node.isConnected || !hasSomethingToShow(read())) return;
  isPlaying = true;
  try {
    await playMine({
      read,
      save,
      dig,
      isWatched: () => node.isConnected && !isStageOpen(),
      collect: async () => {
        await flyUp();
        await purse.countUp(balanceAfter());
      },
    });
  } finally {
    isPlaying = false;
    node.classList.remove("digging");
    onEnd();
  }
}

export const mineScene = Object.freeze({ node, paint, play });
