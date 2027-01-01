// A living figure on the page: one face made of its owner's pictures. Who it is,
// is told by the module of the figure (mehribon.js, yovuz.js). core/acting.js
// says what is felt, core/liveliness.js how face, head and breath move with it
// and with the voice, core/handacting.js what the hands do, and
// lib/livingstage.js draws that. Where that cannot be drawn there is a plain
// picture; where nothing should move the face changes without a movement.

import { ANSWERING, createActing } from "../../core/acting.js";
import { createHands } from "../../core/handacting.js";
import { createBody, sleepingFace, stillFace } from "../../core/liveliness.js";
import { SHUT } from "../../core/mouthshape.js";
import { PHASE } from "../../core/talk.js";
import { h } from "../../lib/dom.js";
import { handPlayer } from "../../lib/handplayer.js";
import { livingStage, picturesOf } from "../../lib/livingstage.js";
import { reducedMotion } from "../../lib/motion.js";

/** The picture a figure is met in; the only one that is kept for the times without a network, see tools/build_web.py. */
export const FIRST_PICTURE = "still";
/** Nobody sees the difference while it only waits, and the phone stays cool. */
const CALM_FRAME_MS = 32;
/** A screen that shows 120 pictures a second needs no more than others do. */
const BUSY_FRAME_MS = 14;
/** For those who asked for stillness: how soon a new feeling is seen. */
const STILL_FRAME_MS = 250;
const LONGEST_FRAME_MS = 100;
const LOOK_AROUND_MS = 400;
const PAUSE_MS = 110;
const SILENCE = 0.06;
/** Off the page for so long it will not be back; behind another page for so long, its place on the graphics chip is given up until it is seen again. */
const GONE_MS = 500;
/** Drawn ahead of a page that is still on its way. */
const NOT_YET_HERE_MS = 30_000;
/** Pictures that could not be fetched, or graphics that the phone took back for another app, are asked for again: so often, and so long after. */
const LIVES = 5;
const REVIVE_MS = 1_500;
/** Alive for so long, all of that is forgotten. */
const WELL_MS = 20_000;

/**
 * @typedef {{
 *   className: string, folder: string, look: import("../../lib/livingpaint.js").Look, nature: import("../../core/liveliness.js").Nature,
 *   script: import("../../core/acting.js").Script, manners: import("../../core/handacting.js").Manners, films: import("../../lib/handplayer.js").Films | null,
 * }} Figure
 *   folder: where its pictures lie; look: the parts of its face; nature: what it can feel; script: when it feels what; manners: what its hands do then; films: how they do it, null while nobody has drawn them
 */

const addressIn = (folder, name) => `${folder}${name}.webp`;

/** All the pictures of a figure, or null when they cannot be had now. */
async function fetchedPictures({ folder, look }) {
  const names = picturesOf(look);
  const images = names.map((name) => Object.assign(new Image(), { src: addressIn(folder, name) }));
  try {
    await Promise.all(images.map((image) => image.decode()));
  } catch {
    return null; // offline: it stays the plain picture and is asked for again
  }
  return Object.fromEntries(names.map((name, at) => [name, images[at]]));
}

/** The canvas as sharp as the screen, but never sharper than the pictures. */
function fitted(canvas, { FRAME }) {
  const height = Math.min(FRAME.height, Math.round(canvas.clientHeight * (window.devicePixelRatio || 1)));
  if (height < 2 || canvas.height === height) return;
  canvas.height = height;
  canvas.width = Math.round((height * FRAME.width) / FRAME.height);
}

/** The place where the figure is drawn: it comes, may be lost at any moment, and comes again. */
function createDrawing(figure, node, first, onLost) {
  let canvas = first;
  let stage = null;
  let isComing = false;
  /** Given up while its pictures were still on their way. */
  let isUnwanted = false;
  let isUsed = false;
  let lives = LIVES;
  let restMs = 0;
  let aliveMs = 0;

  /** The canvas of a lost stage cannot be drawn on any more. */
  function freshCanvas() {
    if (!isUsed) return;
    const next = h("canvas", { class: "living" });
    canvas.replaceWith(next);
    canvas = next;
  }

  function lost() {
    stage = null;
    restMs = REVIVE_MS;
    node.classList.remove("alive");
    onLost();
  }

  async function come() {
    isComing = true;
    lives -= 1;
    const images = await fetchedPictures(figure);
    isComing = false;
    if (isUnwanted) {
      lives += 1; // it was not the pictures' fault
      return;
    }
    if (images) {
      freshCanvas();
      isUsed = true;
      stage = livingStage(canvas, { look: figure.look, sheet: figure.films?.sheet ?? null }, images, lost);
    }
    if (stage) fitted(canvas, figure.look); // or its first moments would be blurred
    else restMs = REVIVE_MS;
  }

  return {
    isHere: () => stage !== null,
    canShowHands: () => stage?.canShowHands === true,
    show: (video) => stage?.show(video),
    /** It is on the page and seen: make sure that it can be drawn. */
    prepare(ms) {
      isUnwanted = false;
      restMs = Math.max(0, restMs - ms);
      aliveMs = stage ? aliveMs + ms : 0;
      if (aliveMs > WELL_MS) lives = LIVES;
      if (stage) fitted(canvas, figure.look); // empty after that, until it is drawn on
      else if (!isComing && lives > 0 && restMs === 0 && !document.hidden) come();
    },
    draw(face, hands) {
      if (!stage || canvas.height < 2) return;
      stage.draw(face, hands);
      node.classList.add("alive");
    },
    giveUp() {
      isUnwanted = true;
      if (!stage) return;
      stage.close();
      lost();
      lives += 1; // given up freely
      restMs = 0;
    },
  };
}

/**
 * @typedef {import("../../core/liveliness.js").Shape} Shape
 * @param {Figure} figure
 * @returns {{ node: HTMLElement, follow: (talk: object) => void, utter: (loudness: number, shape?: Shape) => void, hear: (loudness: number) => void }}
 *   follow: the talk has changed; utter: how loud the figure is now, 0 to 1, and the mouth that the sound asks for; hear: how loud the learner is
 */
export function livingFigure(figure) {
  const canvas = h("canvas", { class: "living" });
  const node = h("span", { class: `living-figure ${figure.className}` }, h("img", { class: "still", src: addressIn(figure.folder, FIRST_PICTURE), alt: "", decoding: "async" }), canvas);
  const acting = createActing(figure.script);
  const body = createBody(figure.nature);
  const hands = createHands(figure.manners);
  const player = handPlayer(node, figure.films);
  const drawing = createDrawing(figure, node, canvas, restHands);
  const isStill = reducedMotion();
  let phase = PHASE.idle;
  let mood = "calm";
  let shownMs = 0;
  let sound = { voice: 0, shape: SHUT, heard: 0, quietMs: 0 };
  let scene = { isAsleep: false, isOutOfSight: false, awayMs: 0, hiddenMs: 0, wasHere: false };
  let sinceLookMs = LOOK_AROUND_MS;
  let last = performance.now();

  function feel(next) {
    if (next === mood) return;
    mood = next;
    shownMs = 0;
    body.become(next);
    hands.feel(next);
  }

  function listenForPauses(ms) {
    shownMs += ms;
    sound = { ...sound, quietMs: sound.voice < SILENCE ? sound.quietMs + ms : 0 };
    if (!scene.isAsleep && sound.quietMs > PAUSE_MS) feel(acting.pause(shownMs));
  }

  /** What does not change from one frame to the next: is it on the page, asleep, behind another page? */
  function lookAround(ms) {
    sinceLookMs += ms;
    if (sinceLookMs < LOOK_AROUND_MS) return;
    const isHere = node.isConnected;
    const isOutOfSight = !isHere || Boolean(node.closest("[inert]"));
    scene = {
      isOutOfSight, isAsleep: Boolean(node.closest(".asleep")), wasHere: scene.wasHere || isHere,
      awayMs: isHere ? 0 : scene.awayMs + sinceLookMs, hiddenMs: isOutOfSight ? scene.hiddenMs + sinceLookMs : 0,
    };
    if (!isOutOfSight) drawing.prepare(sinceLookMs);
    else if (scene.hiddenMs > GONE_MS) drawing.giveUp();
    if (mayMoveHands()) player.prepare();
    sinceLookMs = 0;
  }

  /** Only in a talk: elsewhere the figure is small, and the films are not worth their megabytes. */
  const mayMoveHands = () => !isStill && !scene.isOutOfSight && phase !== PHASE.idle && drawing.canShowHands();

  /** Nobody sees it, or it cannot be drawn: what the hands were doing does not go on afterwards. */
  function restHands() {
    player.stop();
    hands.isOver();
  }

  /** @returns {number} how much of the film of the hands is to be seen */
  function moveHands(ms) {
    const wanted = mayMoveHands() && !scene.isAsleep ? hands.step(ms, { isSpeaking: phase === PHASE.speaking, canPlay: player.canPlay }) : null;
    const { share, isNew, isOver } = player.follow(wanted, ms);
    if (isNew) drawing.show(player.video);
    if (isOver) hands.isOver();
    return share;
  }

  function live(ms) {
    if (isStill) return drawing.draw(scene.isAsleep ? sleepingFace(figure.nature) : stillFace(figure.nature, mood));
    listenForPauses(ms);
    return drawing.draw(body.step(ms, { voice: sound.shape, heard: sound.heard, isAsleep: scene.isAsleep }), moveHands(ms));
  }

  function frame(time) {
    const ms = time - last;
    if (ms >= (isStill ? STILL_FRAME_MS : phase === PHASE.idle ? CALM_FRAME_MS : BUSY_FRAME_MS)) {
      last = time;
      lookAround(ms);
      if (scene.awayMs > (scene.wasHere ? GONE_MS : NOT_YET_HERE_MS)) return drawing.giveUp();
      if (!scene.isOutOfSight && drawing.isHere()) live(Math.min(ms, LONGEST_FRAME_MS));
    }
    return requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);

  return {
    node,
    follow(talk) {
      const isNewAnswer = ANSWERING.includes(talk.phase) && !ANSWERING.includes(phase);
      phase = talk.phase;
      feel(acting.follow(talk));
      if (isNewAnswer) shownMs = 0; // it may be felt already, but until now for another reason
    },
    utter(loudness, shape = { ...SHUT, open: loudness }) {
      sound = { ...sound, voice: loudness, shape, heard: 0 };
    },
    hear(loudness) {
      sound = { ...sound, voice: 0, shape: SHUT, heard: loudness };
    },
  };
}
