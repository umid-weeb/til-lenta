// Plays what a living figure feels, and says when it gives way to the next
// feeling: by what the talk is doing, by the face the server sent with the
// answer, and by the words themselves. Whose feelings they are is written in a
// script (core/mehribonscript.js, core/yovuzscript.js). Pure: core/feeling.js
// says how a feeling is told, and views/mascots/livingfigure.js moves it.

import { cueOf } from "./cues.js";
import { PHASE } from "./talk.js";

/**
 * @param {number} hold  how many milliseconds a feeling stays at least before a pause in the voice may change it
 * @param {string[]} moods  a handful of feelings that say the same thing, so that nobody answers two lines with one look
 * @param {string} [settles]  the feeling it ends in
 */
export const scene = (hold, moods, settles) => Object.freeze({ hold, moods: Object.freeze(moods), settles });

/**
 * @typedef {{
 *   scenes: Record<string, ReturnType<typeof scene>>, byFace: Record<string, string>, usual: string, serious: string,
 *   steady: readonly string[], lasting: Record<string, string>, grudge: string, light: readonly string[],
 * }} Script
 *   byFace: the scene of every face that the server sends (backend/tutor/mood.js); `usual`: of a face that is not there; `serious`: the scene of an answer
 *   that is meant seriously, in which the scenes of `light` have no place; steady: the scenes that no words change; lasting: those that outlast the words,
 *   and what they go on as; grudge: the scene after which the next friendly answer is a pardon
 */

/** What is done while the answer is said: first what the words call for, then what the face does. */
function scenesOfAnswer({ byFace, usual, serious, steady, light }, { face, say }, hadGrudge) {
  const own = byFace[face] ?? usual;
  if (steady.includes(own)) return [own];
  const cue = hadGrudge ? "forgives" : cueOf(say, own === serious ? light : []);
  const after = own === usual && /\?\s*$/.test(say) ? [usual, "asks"] : [own];
  return cue && cue !== after[0] ? [cue, ...after] : after;
}

/**
 * @param {Script} script
 * @param {object} talk  as it is now (core/talk.js)
 * @param {boolean} [hadGrudge]  whether the answer before was an offended one
 * @returns {string[]} the scenes in their order; the last one goes on for as long as the phase does
 */
export function scenesFor(script, talk, hadGrudge = false) {
  const { phase, face, say, heard, isOver } = talk;
  if (isOver) return ["leaves", "fond"];
  const held = script.lasting[script.byFace[face]];
  switch (phase) {
    case PHASE.reacting:
    case PHASE.speaking: return scenesOfAnswer(script, talk, hadGrudge);
    case PHASE.thinking: return held && held === script.lasting[script.grudge] ? [held] : say || heard ? ["thinks"] : ["rests"];
    case PHASE.opening:
    case PHASE.listening: return [held ?? "listens"];
    default: return [held ?? "rests"];
  }
}

/** The phases in which there is an answer. */
export const ANSWERING = Object.freeze([PHASE.reacting, PHASE.speaking]);
const RECENT = 3;
/** So many quiet feelings one after another, and the figure shows that it is waiting. */
const PATIENCE = 4;

/** One of the scene's feelings, best one that has not been seen lately. */
function pick({ moods }, recent, random) {
  const fresh = moods.filter((mood) => !recent.includes(mood));
  const among = fresh.length > 0 ? fresh : moods.filter((mood) => mood !== recent.at(-1));
  return among[Math.floor(random() * among.length)] ?? moods[0];
}

/**
 * @param {Script} script
 * @param {{ random?: () => number }} [chance]
 * @returns {{ follow: (talk: object) => string, pause: (shownMs: number) => string }} each answers with the feeling to be shown now
 */
export function createActing(script, { random = Math.random } = {}) {
  const known = script.scenes;
  let scenes = ["rests"];
  let key = "";
  let recent = ["calm"];
  let hasGrudge = false;
  let rested = 0;

  function show(name, mood = pick(known[name], recent, random)) {
    if (mood !== recent.at(-1)) recent = [...recent, mood].slice(-RECENT);
    return recent.at(-1);
  }

  return {
    follow(talk) {
      const isAnswering = ANSWERING.includes(talk.phase);
      const next = scenesFor(script, talk, hasGrudge);
      const nextKey = isAnswering ? `${talk.face} ${talk.say}` : next.join();
      if (nextKey === key) return recent.at(-1);
      key = nextKey;
      rested = 0;
      if (isAnswering) hasGrudge = script.byFace[talk.face] === script.grudge;
      scenes = next;
      // Whoever is at rest already stays as they are: only an answer or a new state is worth a movement.
      return known[scenes[0]].moods.includes(recent.at(-1)) && !isAnswering ? recent.at(-1) : show(scenes[0]);
    },
    /** The voice has made a pause, or nothing has been going on: time for another feeling? */
    pause(shownMs) {
      if (shownMs < known[scenes[0]].hold) return recent.at(-1);
      if (scenes.length > 1) scenes = scenes.slice(1);
      if (scenes[0] === "waits") scenes = ["rests"];
      else if (scenes[0] === "rests" && (rested += 1) % PATIENCE === 0) scenes = ["waits"];
      return show(scenes[0], known[scenes[0]].settles);
    },
  };
}
