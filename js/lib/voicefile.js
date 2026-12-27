// A kept voice as something the page can play.

import { louder, wavOf } from "../core/loudness.js";

const RATE = 24_000;
const WAV = "audio/wav";

const bytesOf = (data) => Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0));

/** As it was kept. @param {string} data  in base64 @param {string} type @returns {Blob} */
export const voiceFile = (data, type) => new Blob([bytesOf(data)], { type });

/** The same, loud enough to be heard beside the teacher; as it was kept where the browser cannot take it apart. @returns {Promise<Blob>} */
export async function clearVoiceFile(data, type) {
  try {
    const sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytesOf(data).buffer);
    return new Blob([wavOf(louder(sound.getChannelData(0), sound.sampleRate), sound.sampleRate)], { type: WAV });
  } catch {
    return voiceFile(data, type);
  }
}
