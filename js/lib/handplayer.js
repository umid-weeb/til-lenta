// Plays the films of Mehribon's hands (core/handfilms.js) for the canvas that
// she is drawn on: one hidden, silent video for the whole app, because a phone
// allows a video to start by itself only after a finger has touched the page
// once while the video was there. Where it is not allowed, or a film cannot be
// had, she simply keeps her hands at rest.

import { nextOf } from "../core/handacting.js";
import { HAND_FILMS, SHEET } from "../core/handfilms.js";
import { h } from "./dom.js";

const addressOf = (name) => `img/mehribon/hands-${name}.mp4`;
/** From her picture at rest to the first pictures of a film, which show the same, and back. */
const MELT_MS = 90;
/** A film that has not moved for so long is given up. */
const STUCK_MS = 2_500;
/** Without a network, or with an old copy of the app: so long until the films are asked for again. */
const ASK_AGAIN_MS = 60_000;
/** No two people, and no two moments, are equally quick. */
const PACE = Object.freeze([0.94, 1.08]);

let theOnlyVideo = null;
/** The phone does not let a video start by itself now (to save power): until the next touch. */
let isRefused = false;

/** Whatever the finger touches: from then on the video may start by itself. */
function allowByTouch() {
  document.addEventListener("click", () => {
    if (isRefused || !theOnlyVideo.src) theOnlyVideo.load(); // a film that is there was allowed to play, and stays where it is
    isRefused = false;
  }, { capture: true, once: true });
}

function sharedVideo() {
  if (theOnlyVideo) return theOnlyVideo;
  theOnlyVideo = h("video", { class: "hands-film", muted: true, playsInline: true, preload: "auto", disableRemotePlayback: true, tabIndex: -1, "aria-hidden": "true" });
  for (const name of ["muted", "playsinline"]) theOnlyVideo.setAttribute(name, ""); // older phones look at these and not at the properties
  allowByTouch();
  return theOnlyVideo;
}

/** The films that have come, by name; each is asked for when the one before is there, so that nothing else waits for them. */
const films = new Map();
/** Films that this phone cannot show. */
const spoiled = new Set();
let isFetching = false;
let quietUntil = 0;

/** A page with "sign in to this network" comes as readily as a film: a film says "ftyp" at its beginning. */
const isFilm = (bytes) => String.fromCharCode(...new Uint8Array(bytes, 0, Math.min(8, bytes.byteLength))).endsWith("ftyp");

async function fetchNext() {
  const name = Object.keys(HAND_FILMS).find((one) => !films.has(one) && !spoiled.has(one));
  if (!name || isFetching || performance.now() < quietUntil) return;
  isFetching = true;
  try {
    const response = await fetch(addressOf(name), { priority: "low" });
    const bytes = response.ok ? await response.arrayBuffer() : new ArrayBuffer(0);
    if (!isFilm(bytes)) throw new Error(`${name}: ${response.status}`);
    films.set(name, URL.createObjectURL(new Blob([bytes], { type: "video/mp4" })));
  } catch {
    quietUntil = performance.now() + ASK_AGAIN_MS; // her hands rest meanwhile
  }
  isFetching = false;
}

/** Does the learner pay for every megabyte? */
const isSparing = () => navigator.connection?.saveData === true;

/** One movement in the shared video, from the moment it begins. */
function movement(video, name) {
  const times = HAND_FILMS[name];
  let isUp = true;
  let lastAt = -1;
  let shown = -1;
  let stuckMs = 0;

  function run() {
    video.play().catch((error) => {
      if (error.name === "AbortError") return; // stopped or replaced meanwhile
      if (error.name !== "NotAllowedError") spoiled.add(name);
      else if (!isRefused) {
        isRefused = true;
        allowByTouch();
      }
    });
  }

  function follow(next) {
    if (next === "again" && !video.seeking) video.currentTime = times.again;
    if (next === "hold" && !video.paused) video.pause();
    if (next === "on" && video.paused) run();
  }

  video.src = films.get(name);
  video.playbackRate = PACE[0] + (PACE[1] - PACE[0]) * Math.random();
  run();

  return {
    isSeen: () => shown >= 0,
    /** @returns {boolean} whether there is another picture to be seen than before */
    hasMoved() {
      if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.seeking) return false;
      const picture = Math.floor(video.currentTime * SHEET.perSecond);
      if (picture === shown) return false;
      shown = picture;
      return true;
    },
    /** @returns {boolean} whether it has come to its end, or cannot go on */
    goOn(wanted, ms) {
      const at = video.currentTime;
      isUp = isUp && wanted === name; // once let down, they are not raised half-way
      const next = video.ended ? "over" : nextOf(times, at, isUp);
      stuckMs = at === lastAt && next !== "hold" ? stuckMs + ms : 0;
      lastAt = at;
      if (video.error) spoiled.add(name);
      if (next === "over" || isRefused || spoiled.has(name) || stuckMs > STUCK_MS) return true;
      follow(next);
      return false;
    },
  };
}

/**
 * @param {HTMLElement} node  where the hidden video is to live while she is in a talk
 * @returns {{ prepare: () => void, canPlay: (name: string) => boolean, follow: (wanted: string | null, ms: number) => { share: number, isNew: boolean, isOver: boolean }, video: HTMLVideoElement, stop: () => void }}
 *   prepare: a talk is going on, have the films ready; follow: play what is wanted; `share`: how much of the film is to be seen; `isNew`: it shows another picture than before; `isOver`: it has just ended;
 *   stop: she is out of sight, or cannot be drawn
 */
export function handPlayer(node) {
  const video = sharedVideo();
  let playing = null;
  let share = 0;

  /** @returns {boolean} whether a movement has just ended */
  function play(wanted, ms) {
    if (!playing && wanted && share === 0) {
      if (video.parentNode !== node) node.append(video);
      playing = movement(video, wanted);
    }
    if (!playing?.goOn(wanted, ms)) return false;
    playing = null;
    video.pause();
    return true;
  }

  return {
    video,
    prepare() {
      if (!isSparing() && !isRefused) fetchNext();
    },
    canPlay: (name) => films.has(name) && !spoiled.has(name) && !isRefused && playing === null,
    follow(wanted, ms) {
      const isOver = play(wanted, ms);
      const isNew = playing?.hasMoved() ?? false;
      share = Math.min(1, Math.max(0, share + (playing?.isSeen() ? ms : -ms) / MELT_MS));
      return { share, isNew, isOver };
    },
    stop() {
      playing = null;
      share = 0;
      if (video.parentNode !== node) return; // another talk has it now, or nobody
      video.pause();
      video.removeAttribute("src");
      video.load(); // the phone may use its decoder for something else
      video.remove();
    },
  };
}
