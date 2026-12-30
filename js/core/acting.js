// What Mehribon feels, and when it gives way to the next feeling: by what the
// talk is doing, by the face the server sent with the answer, and by the words
// themselves. Pure: core/emotions.js says how each feeling looks, and
// views/mascots/mehribon.js moves her.

import { PHASE } from "./talk.js";

const scene = (hold, moods, settles) => Object.freeze({ hold, moods: Object.freeze(moods), settles });

/**
 * Every scene is a handful of feelings that say the same thing, so that she
 * does not answer two lines with one look. `hold`: how many milliseconds a
 * feeling stays at least before a pause in the voice may change it. `settles`:
 * the feeling it ends in.
 */
export const SCENES = Object.freeze({
  // While she says nothing.
  rests: scene(8_000, ["calm", "smiles", "wonders"]),
  waits: scene(7_500, ["bored", "misses", "yawns"]), // nobody has said a word to her for a long time
  listens: scene(5_200, ["listens", "agrees", "wonders"]),
  thinks: scene(4_600, ["thinks", "recalls"]),
  // By the face that came with the answer.
  talks: scene(2_800, ["explains", "smiles", "wonders", "beams", "agrees"]),
  asks: scene(2_800, ["asks", "wonders"]),
  explains: scene(3_600, ["explains", "listens"]),
  laughs: scene(2_600, ["laughs", "giggles", "bursts", "teases"]),
  cares: scene(9_000, ["cares"]),
  celebrates: scene(2_400, ["rejoices", "praises", "proud"]),
  gasps: scene(2_300, ["surprised", "stunned", "wonders"]),
  pouts: scene(4_200, ["pouts", "hurt"]),
  sulks: scene(5_000, ["pouts", "sulks"], "sulks"), // the words are said, and she waits to be made up with: turned away after a while
  forgives: scene(2_400, ["forgives"]),
  // By the words.
  greets: scene(1_700, ["greets"]),
  leaves: scene(2_600, ["leaves"]),
  fond: scene(9_000, ["loves"]), // the talk is over
  halts: scene(1_600, ["refuses"]),
  insists: scene(2_400, ["strict"]),
  angers: scene(2_600, ["angry", "furious"]),
  scolds: scene(2_600, ["scolds"]),
  sighs: scene(2_600, ["annoyed", "bored"]),
  doubts: scene(2_400, ["doubts"]),
  worries: scene(2_600, ["worries"]),
  grieves: scene(2_800, ["sad", "hurt"]),
  longs: scene(2_800, ["misses"]),
  loves: scene(2_400, ["loves", "dotes"]),
  dotes: scene(2_400, ["dotes", "coos"]),
  thanks: scene(2_200, ["thanks"]),
  shies: scene(2_600, ["shy"]),
  boasts: scene(2_200, ["boasts"]),
  teases: scene(2_400, ["teases", "giggles"]),
  whispers: scene(2_200, ["whispers"]),
  recalls: scene(2_200, ["recalls"]),
  yawns: scene(3_000, ["yawns"]),
  // Only for the face that the server sends to those the superadmin has marked as grown up.
  flirts: scene(2_200, ["flirts", "winks", "kisses", "teases"]),
});

/** The scene of every face that the server sends with an answer (backend/tutor/mood.js); a face that is not here is met as an ordinary smile. */
export const BY_FACE = Object.freeze({
  smile: "talks", caring: "cares", proud: "celebrates", laugh: "laughs", serious: "explains", surprised: "gasps", pout: "pouts", offended: "pouts", coy: "flirts",
});
/** Whoever is comforted, sulked at or flirted with sees that and nothing else, whatever the words are. */
const STEADY = Object.freeze(["cares", "pouts", "flirts"]);
/** Comfort and sulking outlast the words they came with. */
const LASTING = Object.freeze({ cares: "cares", pouts: "sulks" });
/** What has no place in an answer that is meant seriously. */
const LIGHT = Object.freeze(["laughs", "teases", "boasts", "sighs", "angers", "scolds", "shies", "dotes", "yawns", "gasps"]);

/** At the beginning of a word. An apostrophe is a letter here ("ta'sirim" is no "sirim"), which \b does not know. */
const word = (words) => new RegExp(`(?:^|[^a-z'])(?:${words})`, "i");
/** The first that fits is taken. */
const CUES = Object.freeze([
  ["greets", /^(voy[, ]+|hey[, ]+|o'+[, ]+)*(as)?salom(?!at)|^(voy[, ]+)?keldingmi/i],
  ["leaves", word("xayr(?![a-z])|ko'rishguncha|xayrli tun|yaxshi dam ol")],
  ["whispers", word("sirim|sir aytaman|hech kimga aytma|pichirla|oramizda qolsin|quloq sol")],
  ["halts", /^(yo'q|to'xta|shoshma|sabr)(?![a-z'])/i],
  ["angers", word("jahlim|g'azabim|achchig'im|asabim(?!iz)|jinim qo'z|portlab ketaman")],
  ["scolds", word("uyalmaysanmi|bahona qil|dangasalik qil")],
  ["insists", word("jiddiy gap|hazillashmay|hazil emas|diqqat qil")],
  ["shies", word("uyal(?:dim|yapman|aman|ib ket)|qizarib ket")],
  ["longs", word("sog'in(?:dim|ib|aman|gan)")],
  ["loves", word("yaxshi ko'raman|quchoqla|qadrlim")],
  ["thanks", word("rahmat(?![a-z'])|minnatdor")],
  ["celebrates", word("barakalla|ofarin|qoyil|tabriklayman")],
  ["dotes", word("jonginam|jonim(?![a-z'])|shirinim|asalim|erkatoy")],
  ["boasts", word("menga ishon|o'zim (?:aytaman|gaplashaman|bilaman)|bilgandim|meni bilasan")],
  ["laughs", word("(?:ha|xa|hi|xi)(?:-?(?:ha|xa|hi|xi))+(?![a-z'])|qotib qol")],
  ["teases", word("hazillash|hazil qil|aldadim|laqillat")],
  ["grieves", word("afsus|attang|achinarli|yuragim ezil")],
  ["worries", word("xavotir|ehtiyot bo'l")],
  ["doubts", word("ishonmayman|ishongim kelm|shubham bor|aldayapsan|aldama")],
  ["sighs", word("uf+(?![a-z'])|bezor bo'l|jonimga tegd|zerikdim")],
  ["yawns", word("uyqum|esnayap|ko'zim yumil")],
  ["recalls", word("esimda|esingdami|eslab ko'ray|nima edi")],
  ["gasps", /^(voy|vay|nahotki|yo'g'-?e|rostdanmi|o'xx?o'?)(?![a-z'])/i],
]);
/** A foreign word with what it means, in either order ("«спасибо» degani rahmat", "salom — привет"): she explains it and does not say it to the learner. */
const FOREIGN = "(?:«[^»]*»|\\p{Script=Cyrillic}+)";
const MEANS = "\\s+(?:—|–|-|=|degani|bu)\\s+";
const TRANSLATED = new RegExp(`${FOREIGN}${MEANS}[^.,!?;]+|[^.,!?;«]+${MEANS}${FOREIGN}`, "giu");
const plain = (text) => text.replace(/[‘’ʻʼ`´′]/g, "'").replace(TRANSLATED, " … ").trim();
const cueOf = (say, isSerious) => CUES.find(([name, words]) => !(isSerious && LIGHT.includes(name)) && words.test(plain(say)))?.[0] ?? null;

/** What she does while the answer is said: first what the words call for, then what the face does. */
function scenesOfAnswer({ face, say }, wasPouting) {
  const own = BY_FACE[face] ?? "talks";
  if (STEADY.includes(own)) return [own];
  const cue = wasPouting ? "forgives" : cueOf(say, own === "explains");
  const after = own === "talks" && /\?\s*$/.test(say) ? ["talks", "asks"] : [own];
  return cue && cue !== after[0] ? [cue, ...after] : after;
}

/** @returns {string[]} the scenes in their order; the last one goes on for as long as the phase does */
export function scenesFor(talk, wasPouting = false) {
  const { phase, face, say, heard, isOver } = talk;
  if (isOver) return ["leaves", "fond"];
  const held = LASTING[BY_FACE[face]];
  switch (phase) {
    case PHASE.reacting:
    case PHASE.speaking: return scenesOfAnswer(talk, wasPouting);
    case PHASE.thinking: return held === LASTING.pouts ? [held] : say || heard ? ["thinks"] : ["rests"];
    case PHASE.opening:
    case PHASE.listening: return [held ?? "listens"];
    default: return [held ?? "rests"];
  }
}

const ANSWERING = Object.freeze([PHASE.reacting, PHASE.speaking]);
const RECENT = 3;
/** So many quiet feelings one after another, and she shows that she is waiting. */
const PATIENCE = 4;

/** One of the scene's feelings, best one that has not been seen lately. */
function pick(name, recent, random) {
  const { moods } = SCENES[name];
  const fresh = moods.filter((mood) => !recent.includes(mood));
  const among = fresh.length > 0 ? fresh : moods.filter((mood) => mood !== recent.at(-1));
  return among[Math.floor(random() * among.length)] ?? moods[0];
}

/**
 * @param {{ random?: () => number }} [chance]
 * @returns {{ follow: (talk: object) => string, pause: (shownMs: number) => string }} each answers with the feeling to be shown now, a name of EMOTIONS
 */
export function createActing({ random = Math.random } = {}) {
  let scenes = ["rests"];
  let key = "";
  let recent = ["calm"];
  let isPouting = false;
  let rested = 0;

  function show(name, mood = pick(name, recent, random)) {
    if (mood !== recent.at(-1)) recent = [...recent, mood].slice(-RECENT);
    return recent.at(-1);
  }

  return {
    follow(talk) {
      const isAnswering = ANSWERING.includes(talk.phase);
      const next = scenesFor(talk, isPouting);
      const nextKey = isAnswering ? `${talk.face} ${talk.say}` : next.join();
      if (nextKey === key) return recent.at(-1);
      key = nextKey;
      rested = 0;
      if (isAnswering) isPouting = BY_FACE[talk.face] === "pouts";
      scenes = next;
      // Whoever is at rest already stays as they are: only an answer or a new state is worth a movement.
      return SCENES[scenes[0]].moods.includes(recent.at(-1)) && !isAnswering ? recent.at(-1) : show(scenes[0]);
    },
    /** The voice has made a pause, or nothing has been going on: time for another feeling? */
    pause(shownMs) {
      if (shownMs < SCENES[scenes[0]].hold) return recent.at(-1);
      if (scenes.length > 1) scenes = scenes.slice(1);
      if (scenes[0] === "waits") scenes = ["rests"];
      else if (scenes[0] === "rests" && (rested += 1) % PATIENCE === 0) scenes = ["waits"];
      return show(scenes[0], SCENES[scenes[0]].settles);
    },
  };
}
