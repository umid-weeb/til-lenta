// Bytes as text that fits into JSON.

/** So many letters can be handed to a function at once. */
const CHUNK = 0x8000;

/** @param {Uint8Array} bytes @returns {string} */
export function base64Of(bytes) {
  let text = "";
  for (let at = 0; at < bytes.length; at += CHUNK) text += String.fromCharCode(...bytes.subarray(at, at + CHUNK));
  return btoa(text);
}
