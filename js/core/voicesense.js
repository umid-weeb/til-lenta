// When somebody begins to speak and when they have finished, for a talk without
// a button. Pure: a piece of sound goes in, what it means comes out. Nothing is
// sent anywhere before a voice is heard here.

/** What a piece of sound can mean. */
export const HEARD = Object.freeze({
  nothing: "",
  maybe: "maybe", // something like a voice has begun
  speech: "speech", // it is one: somebody is speaking
  dropped: "dropped", // it was none
  end: "end", // they have finished
});

/** Quieter than this nobody is speaking to the phone, however still the room is. */
const START_LEVEL = 0.007;
const KEEP_LEVEL = 0.0045;
/** How far above the room a voice begins, and how far above it still goes on. */
const ABOVE_ROOM = 3;
const STILL_ABOVE_ROOM = 1.8;
const MAYBE_MS = 80;
const SPEECH_MS = 125;
/** Over the teacher's voice: a "ha" or a cough is no interruption. */
const SPEECH_OVER_MS = 380;
/** A line that is on its way is gone on with in the same voice. For a fainter one it takes more than a syllable… */
const SPEECH_FAINT_MS = 240;
const LIKE_THE_LINE = 0.5;
/** …and what is fainter still is a television, or somebody in the next room. */
const HARDLY_THEIRS = 0.2;
/** A line does not go on for what is so much fainter than the rest of it. */
const STILL_LIKE_THE_LINE = 0.15;
/** Between two syllables a line that has not quite begun is forgotten half as fast as it grew. */
const FORGET = 0.5;
/** Learners look for words. A line sent too early can still be gone on with (see freetalk.js), so this need not be longer. */
const PAUSE_MS = 800;
/** After a whole sentence nobody is looking for a word. */
const SOONER_MS = 250;
/** Where nothing can be added to a line any more, whatever comes after its end is lost. */
const LAST_PAUSE_MS = 1_000;
const LONGER_MS = 500;
const LONGEST_PAUSE_MS = 1_900;
/** What is given back with every line that was not gone on with. */
const SHORTER_MS = 100;

/** The room is as loud as the quietest moment of this long: even quick speech has gaps. */
const ROOM_PART_MS = 500;
const ROOM_PARTS = 4;
/** What is believed of a room that has not been heard yet. */
const UNKNOWN_ROOM = 0.002;

/** How loud the loudspeaker comes back into the microphone, as a share of what is played; learnt while the teacher speaks. */
const FIRST_ECHO = 0.5;
const ECHO_FALLS = 0.06;
const ECHO_GROWS = 0.02;
/** What was taken for a voice and was none may have been the teacher, louder than believed. */
const ECHO_JUMPS = 1.4;
const LOUDEST_ECHO = 1.5;
const ABOVE_ECHO = 2;
/** The echo comes later than the sound, so the loudest of the last moments counts. */
const ECHO_LASTS_MS = 260;
const PLAYED = 0.01;

const LOWEST_PITCH = 75;
const HIGHEST_PITCH = 400;
/** The pitch is looked for in fewer samples: there is nothing of it above this. */
const PITCH_RATE = 8_000;
/** How alike a sound must be to itself one turn of the voice later; a hiss is not alike at all. */
const ALIKE = 0.6;
/** The pitch of a voice moves by some percent within a syllable; that of a beep, a chime or a motor stands still. */
const MOVES = 1.006;

/** The sound with every few samples made one, and laid around nought. */
function thinned(samples, step) {
  const thin = new Float32Array(Math.floor(samples.length / step));
  let sum = 0;
  for (let at = 0; at < thin.length; at += 1) {
    let part = 0;
    for (let near = 0; near < step; near += 1) part += samples[at * step + near];
    thin[at] = part / step;
    sum += thin[at];
  }
  const middle = sum / thin.length;
  return thin.map((sample) => sample - middle);
}

function likeness(samples, lag) {
  let both = 0;
  let first = 0;
  let second = 0;
  for (let at = 0; at + lag < samples.length; at += 1) {
    both += samples[at] * samples[at + lag];
    first += samples[at] ** 2;
    second += samples[at + lag] ** 2;
  }
  return first > 0 && second > 0 ? both / Math.sqrt(first * second) : 0;
}

/** Between two lags the likeness is a hill: where its top is. */
function topOf(before, top, after) {
  const bend = before - 2 * top + after;
  return bend < 0 ? (0.5 * (before - after)) / bend : 0;
}

/** After how many samples the sound comes back to itself; 0 when it does not, as a hiss. */
function turnOf(samples, shortest, longest) {
  let lag = shortest;
  while (lag <= longest && likeness(samples, lag) <= ALIKE) lag += 1;
  if (lag > longest) return 0;
  let [before, top, after] = [likeness(samples, lag - 1), likeness(samples, lag), likeness(samples, lag + 1)];
  while (after > top && lag < longest) {
    lag += 1;
    [before, top, after] = [top, after, likeness(samples, lag + 1)];
  }
  return before < top ? lag + topOf(before, top, after) : lag;
}

/**
 * @param {Float32Array} samples  some 40 ms of sound
 * @param {number} rate  samples in a second
 * @returns {{ level: number, pitch: number }}  level: how loud, as a mean; pitch: of a voice, in turns a second, 0 for a sound that has none
 */
export function featuresOf(samples, rate) {
  const step = Math.max(1, Math.round(rate / PITCH_RATE));
  const thin = thinned(samples, step);
  const level = Math.sqrt(thin.reduce((sum, sample) => sum + sample ** 2, 0) / Math.max(1, thin.length));
  if (level < KEEP_LEVEL) return { level, pitch: 0 };
  const turn = turnOf(thin, Math.ceil(rate / step / HIGHEST_PITCH), Math.min(Math.floor(rate / step / LOWEST_PITCH), thin.length >> 1));
  return { level, pitch: turn > 0 ? rate / step / turn : 0 };
}

/** How loud the room is while nobody speaks. @returns {(level: number, ms: number) => number} */
function createRoom() {
  let parts = Array(ROOM_PARTS).fill(UNKNOWN_ROOM);
  let now = Infinity;
  let since = 0;
  return (level, ms) => {
    now = Math.min(now, level);
    since += ms;
    if (since >= ROOM_PART_MS) {
      parts = [...parts.slice(1), now];
      now = Infinity;
      since = 0;
    }
    return Math.min(now, ...parts);
  };
}

/** How loud the teacher may come back from the loudspeaker. */
function createEcho() {
  let share = FIRST_ECHO;
  let loudest = 0; // of what is played
  let heard = 0; // the same of what comes in
  return {
    /** @param {{ level: number, played: number, ms: number, isAlone: boolean }} moment  isAlone: nothing sounds like the learner @returns {number} at this moment */
    at({ level, played, ms, isAlone }) {
      const left = Math.exp(-ms / ECHO_LASTS_MS);
      loudest = Math.max(played, loudest * left);
      heard = isAlone ? Math.max(level, heard * left) : 0;
      if (loudest < PLAYED) return 0;
      const now = heard / loudest;
      if (isAlone) share += (now - share) * (now < share ? ECHO_FALLS : ECHO_GROWS);
      return share * loudest;
    },
    wasMistaken() {
      share = Math.min(LOUDEST_ECHO, share * ECHO_JUMPS);
    },
  };
}

/** How loud the learner speaks, as a mean of the line; still known when it has ended. */
function createLoudness() {
  let sum = 0;
  let count = 0;
  return {
    begin() {
      sum = 0;
      count = 0;
    },
    add(level) {
      sum += level;
      count += 1;
    },
    mean: () => (count > 0 ? sum / count : 0),
  };
}

/** One listener for the whole talk: it learns the room and the loudspeaker as it goes. */
export function createVoiceSense() {
  const roomAt = createRoom();
  const echo = createEcho();
  const line = createLoudness();
  let pauseMs = PAUSE_MS;
  let isHearing = false;
  let isMaybe = false;
  let voiceMs = 0; // of a line that has not quite begun
  let sinceMs = 0; // since it began
  let quietMs = 0; // since they last spoke; still known when the line has just ended
  let lowest = Infinity; // pitch of a line that has not quite begun
  let highest = 0;
  let loudest = 0; // likewise

  function reset() {
    isHearing = false;
    isMaybe = false;
    voiceMs = 0;
    sinceMs = 0;
    lowest = Infinity;
    highest = 0;
    loudest = 0;
  }

  /** @param {{ level: number, pitch: number, ms: number }} piece  pitch: 0 when there was no voice */
  function follow({ level, pitch, ms }, enoughMs) {
    voiceMs = pitch > 0 ? Math.min(voiceMs + ms, enoughMs) : Math.max(0, voiceMs - ms * FORGET);
    sinceMs = voiceMs > 0 ? sinceMs + ms : 0;
    lowest = voiceMs > 0 ? Math.min(lowest, pitch || lowest) : Infinity;
    highest = voiceMs > 0 ? Math.max(highest, pitch) : 0;
    loudest = voiceMs > 0 ? Math.max(loudest, level) : 0;
  }

  function begin(piece, { isOver, isGoingOn }) {
    const isFaint = isGoingOn && Math.max(loudest, piece.level) < line.mean() * LIKE_THE_LINE;
    const enoughMs = isOver ? SPEECH_OVER_MS : isFaint ? SPEECH_FAINT_MS : SPEECH_MS;
    follow(piece, enoughMs);
    // Not only while the voice sounds: a "ha" said just as the teacher falls silent is over before it can be told from an echo.
    if (voiceMs >= enoughMs && highest > lowest * MOVES) {
      isHearing = true;
      isMaybe = false;
      quietMs = 0;
      if (!isGoingOn) line.begin();
      return HEARD.speech;
    }
    if (!isMaybe && voiceMs >= MAYBE_MS) {
      isMaybe = true;
      return HEARD.maybe;
    }
    if (isMaybe && voiceMs === 0) {
      isMaybe = false;
      if (isOver) echo.wasMistaken();
      return HEARD.dropped;
    }
    return HEARD.nothing;
  }

  function goOn(isStill, ms, { isSettled, isLast }) {
    sinceMs += ms;
    quietMs = isStill ? 0 : quietMs + ms;
    if (quietMs < (isLast ? Math.max(pauseMs, LAST_PAUSE_MS) : pauseMs - (isSettled ? SOONER_MS : 0))) return HEARD.nothing;
    reset();
    return HEARD.end;
  }

  return {
    /**
     * @param {{ level: number, pitch: number, ms: number, played: number | null, isGoingOn?: boolean, isSettled?: boolean, isLast?: boolean }} piece
     *   level, pitch: see featuresOf; ms: how long the piece is; played: how loud the teacher is at this moment, null while they are silent;
     *   isGoingOn: whoever speaks now goes on with a line that was taken for finished; isSettled: what they have said so far is a whole sentence;
     *   isLast: whatever they say after the end of this line cannot be added to it
     * @returns {string} one of HEARD
     */
    hear({ level, pitch, ms, played, isGoingOn = false, isSettled = false, isLast = false }) {
      const room = roomAt(level, ms);
      const teacher = played === null ? 0 : echo.at({ level, played, ms, isAlone: voiceMs === 0 && !isHearing });
      const start = Math.max(START_LEVEL, room * ABOVE_ROOM, teacher * ABOVE_ECHO);
      if (!isHearing) {
        const isLoudEnough = level > start && (!isGoingOn || level > line.mean() * HARDLY_THEIRS);
        return begin({ level, pitch: isLoudEnough ? pitch : 0, ms }, { isOver: played !== null, isGoingOn });
      }
      if (pitch > 0 && level > start) line.add(level);
      const isStill = level > start || (pitch > 0 && level > Math.max(KEEP_LEVEL, room * STILL_ABOVE_ROOM));
      return goOn(isStill && level > line.mean() * STILL_LIKE_THE_LINE, ms, { isSettled, isLast });
    },
    isHearing: () => isHearing,
    /** How long ago the line began, in milliseconds. */
    sinceStart: () => sinceMs,
    /** How long the silence at the end of the line is. */
    quietFor: () => quietMs,
    /** They went on speaking after their line had been taken for finished. */
    waitLonger() {
      pauseMs = Math.min(LONGEST_PAUSE_MS, pauseMs + LONGER_MS);
    },
    /** Their line was over indeed. */
    waitLess() {
      pauseMs = Math.max(PAUSE_MS, pauseMs - SHORTER_MS);
    },
    reset,
  };
}
