// Mehribon: a young woman in a navy scarf and coat, made of the owner's pictures
// (docs/dizayn/mehribon). core/acting.js says which pose the moment calls for,
// core/liveliness.js how she breathes, blinks and speaks in it, and
// lib/livingstage.js draws that. Where nothing may move, or cannot, the poses
// are plain pictures that melt into each other.

import { FETCHED, createActing } from "../../core/acting.js";
import { createBody } from "../../core/liveliness.js";
import { FRAME, POSES } from "../../core/mehribonposes.js";
import { PHASE } from "../../core/talk.js";
import { h } from "../../lib/dom.js";
import { livingStage } from "../../lib/livingstage.js";
import { reducedMotion } from "../../lib/motion.js";

/** The pose she is met in; the only one that is kept for the times without a network, see tools/build_web.py. */
export const FIRST_POSE = "caring_01";
const CHANGE_MS = 380;
const DIP_PX = 9;
/** Nobody sees the difference while she only breathes, and the phone stays cool. */
const CALM_FRAME_MS = 32;
/** A screen that shows 120 pictures a second needs no more of her than others do. */
const BUSY_FRAME_MS = 14;
const LONGEST_FRAME_MS = 100;
const LOOK_AROUND_MS = 400;
const PAUSE_MS = 110;
const SILENCE = 0.06;
const WAVE_MS = 1_300;
/** Off the page for so long she will not be back: her place on the graphics chip is given up. */
const GONE_MS = 500;
/** Drawn ahead of a page that is still on its way. */
const NOT_YET_HERE_MS = 30_000;
const ASK_AGAIN_MS = 3_000;
/** Phones take the graphics back while another app is open; so often she is brought to life again. */
const LIVES = 4;
const REVIVE_MS = 700;
const MOODS = Object.freeze({ thinking: "thinking", pouting: "pouting", caring: "caring", laughing: "laughing" });
const BUSY = Object.freeze([PHASE.reacting, PHASE.speaking]);

const addressOf = (name) => `img/mehribon/${name}.webp`;
const smooth = (part) => part * part * (3 - 2 * part);
const between = (from, to, part) => from + (to - from) * part;
/** In a moment, or when the learner is back from another app. */
const whenSeen = (act) => (document.hidden ? document.addEventListener("visibilitychange", () => whenSeen(act), { once: true }) : setTimeout(act, REVIVE_MS));

/** Pictures by name, each fetched once; one that cannot be had now is asked for again the next time. */
function gallery() {
  const coming = new Map();
  const here = new Map();
  async function fetched(name) {
    const image = new Image();
    image.src = addressOf(name);
    await image.decode();
    here.set(name, image);
  }
  return {
    get: (name) => here.get(name) ?? null,
    load(name) {
      if (!coming.has(name)) coming.set(name, fetched(name).catch(() => coming.delete(name))); // offline: she goes on in the pose she has
      return coming.get(name);
    },
  };
}

/** Where the head of a pose has to go so that its eyes stand at `eyes` and hang by `tilt`. */
function headTowards(pose, eyes, tilt, motion) {
  const turn = tilt - pose.head.tilt;
  const [x, y] = [0, -(pose.head.chin + 34 - pose.head.at[1])];
  const turned = [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
  return { tilt: turn + motion.tilt, shift: [eyes[0] - pose.head.at[0] - turned[0] + x + motion.x, eyes[1] - pose.head.at[1] - turned[1] + y + motion.y] };
}

/** One pose, or two while one becomes the other: the heads meet half-way, so that it is one head that turns. */
function layersOf({ from, to, part }, image, motion) {
  const share = smooth(Math.min(1, Math.max(0, (part - 0.14) / 0.72)));
  const way = smooth(part);
  const [a, b] = [POSES[from], POSES[to ?? from]];
  const eyes = [0, 1].map((axis) => between(a.head.at[axis], b.head.at[axis], way));
  const tilt = between(a.head.tilt, b.head.tilt, way);
  const layer = (name, own) => ({ name, image: image(name), pose: POSES[name], share: own, ...headTowards(POSES[name], eyes, tilt, motion), lids: motion.lids, open: motion.open, narrow: motion.narrow, hands: motion.hands });
  return to ? [layer(from, 1 - share), layer(to, share)] : [layer(from, 1), null];
}

/** Two plain pictures, one of them seen. The one that is seen stays until the other has come. */
function stillPictures() {
  const first = h("img", { class: "still shown", src: addressOf(FIRST_POSE), alt: "", decoding: "async" });
  const second = h("img", { class: "still", alt: "" });
  let [front, back] = [first, second];
  return {
    nodes: [first, second],
    async show(name) {
      const coming = back;
      coming.src = addressOf(name);
      const isHere = await coming.decode().then(() => true, () => false);
      if (!isHere || coming !== back || coming.getAttribute("src") !== addressOf(name)) return; // another one is wanted by now
      back.classList.add("shown");
      front.classList.remove("shown");
      [front, back] = [back, front];
    },
  };
}

/** The canvas as sharp as the screen, but never sharper than the pictures. */
function fitted(canvas) {
  const height = Math.min(FRAME.height, Math.round(canvas.clientHeight * (window.devicePixelRatio || 1)));
  if (height < 2 || canvas.height === height) return;
  canvas.height = height;
  canvas.width = Math.round((height * FRAME.width) / FRAME.height);
}

/**
 * @returns {{ node: HTMLElement, follow: (talk: object) => void, utter: (loudness: number) => void, hear: (loudness: number) => void }}
 *   follow: the talk has changed; utter, hear: how loud she and the learner are now, 0 to 1
 */
export function mehribon() {
  let canvas = h("canvas", { class: "living" });
  const stills = stillPictures();
  const node = h("span", { class: "woman" }, stills.nodes, canvas);
  const pictures = gallery();
  const acting = createActing();
  const body = createBody();
  let stage = null;
  let phase = PHASE.idle;
  let pose = { from: FIRST_POSE, to: null, part: 0 };
  let wanted = FIRST_POSE;
  let sound = { voice: 0, heard: 0, quietMs: 0 };
  let shownMs = 0;
  let sinceLookMs = LOOK_AROUND_MS;
  let scene = { isAsleep: false, isOutOfSight: false, awayMs: 0, wasHere: false };
  let last = 0;
  let askedMs = 0;
  let lives = LIVES;

  function want(name) {
    if (name === wanted) return;
    wanted = name;
    if (!stage) stills.show(name);
    else pictures.load(name);
  }

  /** The change that is on its way goes on; a new one begins when its picture is there. */
  function changed(ms) {
    if (pose.to) {
      const part = pose.part + ms / CHANGE_MS;
      if (part < 1) pose = { ...pose, part };
      else pose = { from: pose.to, to: null, part: 0 };
    } else if (wanted !== pose.from && pictures.get(wanted)) {
      pose = { from: pose.from, to: wanted, part: 0 };
      shownMs = 0;
      body.blink();
      if (POSES[wanted].trigger === "greeting") body.wave(WAVE_MS);
    }
  }

  function listenForPauses(ms) {
    shownMs += ms;
    const isQuiet = sound.voice < SILENCE;
    sound = { ...sound, quietMs: isQuiet ? sound.quietMs + ms : 0 };
    const isSettled = !pose.to && pose.from === wanted; // a gesture that is still on its way is not passed over
    if (!scene.isAsleep && isSettled && sound.quietMs > PAUSE_MS) want(acting.pause(shownMs));
  }

  /** What does not change from one frame to the next: is she on the page, asleep, behind another page? */
  function lookAround(ms) {
    sinceLookMs += ms;
    if (sinceLookMs < LOOK_AROUND_MS) return;
    const awayMs = node.isConnected ? 0 : scene.awayMs + sinceLookMs;
    scene = { awayMs, wasHere: scene.wasHere || node.isConnected, isAsleep: Boolean(node.closest(".asleep")), isOutOfSight: awayMs > 0 || Boolean(node.closest("[inert]")) };
    askAgain(sinceLookMs);
    sinceLookMs = 0;
    if (!scene.isOutOfSight) fitted(canvas); // a canvas is empty after that, until it is drawn on
  }

  /** The picture that is wanted could not be had: perhaps the network is back. */
  function askAgain(ms) {
    askedMs = pictures.get(wanted) ? 0 : askedMs + ms;
    if (askedMs < ASK_AGAIN_MS) return;
    askedMs = 0;
    pictures.load(wanted);
  }

  function draw(ms) {
    changed(ms);
    const trigger = POSES[pose.to ?? pose.from].trigger;
    const motion = body.step(ms, { mood: MOODS[trigger] ?? "talking", lips: POSES[pose.to ?? pose.from].lips, voice: sound.voice, heard: sound.heard, isAsleep: scene.isAsleep });
    const [now, next] = layersOf(pose, pictures.get, motion);
    stage.draw(now, next, { breath: motion.breath, lean: motion.lean, drop: Math.sin(Math.PI * pose.part) * DIP_PX });
    node.classList.add("alive");
  }

  function frame(time) {
    if (!stage) return;
    const ms = time - last;
    const isCalm = !pose.to && !BUSY.includes(phase);
    if (ms >= (isCalm ? CALM_FRAME_MS : BUSY_FRAME_MS)) {
      last = time;
      const step = Math.min(ms, LONGEST_FRAME_MS);
      lookAround(ms);
      if (scene.awayMs > (scene.wasHere ? GONE_MS : NOT_YET_HERE_MS)) return stop();
      if (!scene.isOutOfSight && canvas.height > 1) {
        listenForPauses(step);
        draw(step);
      }
    }
    requestAnimationFrame(frame);
  }

  function stop() {
    stage?.close();
    stage = null;
    node.classList.remove("alive");
  }

  /** The phone needs its graphics for something else: plain pictures until it gives them back. */
  function toStill() {
    stage = null;
    node.classList.remove("alive");
    stills.show(wanted);
    whenSeen(revive);
  }

  function revive() {
    if (lives === 0 || !node.isConnected) return;
    const fresh = h("canvas", { class: "living" }); // the old one cannot be drawn on any more
    canvas.replaceWith(fresh);
    canvas = fresh;
    if (pictures.get(wanted)) pose = { from: wanted, to: null, part: 0 };
    comeAlive();
  }

  async function comeAlive() {
    lives -= 1;
    await pictures.load(FIRST_POSE);
    if (!pictures.get(FIRST_POSE)) return;
    stage = livingStage(canvas, FRAME, toStill);
    if (!stage) return;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  /** The gestures of a talk, one after another while nothing else is needed: a gesture that has to be waited for comes too late. */
  async function prepare() {
    for (const name of FETCHED) await pictures.load(name);
  }

  let isPrepared = false;
  if (!reducedMotion()) comeAlive();

  return {
    node,
    follow(talk) {
      phase = talk.phase;
      if (!isPrepared) {
        isPrepared = true;
        prepare();
      }
      want(acting.follow(talk));
    },
    utter(loudness) {
      sound = { ...sound, voice: loudness, heard: 0 };
    },
    hear(loudness) {
      sound = { ...sound, voice: 0, heard: loudness };
    },
  };
}
