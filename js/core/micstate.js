// Whether the microphone has to be asked for before a talk, and what to tell
// somebody whose phone will not give it. Worked out without a page, from what
// the browser says of itself.

/** What has to happen before the learner can speak. */
export const NEED = Object.freeze({
  nothing: "nothing",
  ask: "ask", // the browser will put its question, and that needs a press of its own
  blocked: "blocked", // it was refused for good: only the settings can change it
  elsewhere: "elsewhere", // this browser has no microphone to give
});

/** Where the app is open: each has its own way to the settings. */
export const PLACE = Object.freeze({ inside: "inside", insideApple: "insideApple", apple: "apple", appleApp: "appleApp", android: "android", androidApp: "androidApp", computer: "computer" });

/**
 * @param {{ canRecord: boolean, state: string, hasWorked: boolean, isApple: boolean }} known
 *   state: what the browser says of the permission ("granted", "denied", "prompt"), "" from one that does not tell;
 *   hasWorked: a microphone has opened on this device before
 */
export function needOf({ canRecord, state, hasWorked, isApple }) {
  if (!canRecord) return NEED.elsewhere;
  if (state === "granted") return NEED.nothing;
  if (state === "denied") return NEED.blocked;
  // Safari puts its question anew at every visit, whatever was answered before, and learners know it by then.
  return hasWorked && (isApple || state === "") ? NEED.nothing : NEED.ask;
}

const APPLE = /iPhone|iPad|iPod|Macintosh/;
const ANDROID = /Android/;
/** A page opened inside another app: Telegram, Instagram and the like. */
const INSIDE_ANDROID = /; wv\)|Telegram|Instagram|FBAN|FBAV/;

export const isAppleBrowser = (userAgent) => APPLE.test(userAgent) && !/Chrome\//.test(userAgent);

/** @param {{ userAgent: string, isInstalled: boolean, isTouch: boolean }} device  isTouch tells an iPad, which calls itself a Mac */
export function placeOf({ userAgent, isInstalled, isTouch }) {
  if (ANDROID.test(userAgent)) return isInstalled ? PLACE.androidApp : INSIDE_ANDROID.test(userAgent) ? PLACE.inside : PLACE.android;
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && isTouch)) {
    if (isInstalled) return PLACE.appleApp;
    return /Safari\//.test(userAgent) && !INSIDE_ANDROID.test(userAgent) ? PLACE.apple : PLACE.insideApple;
  }
  return PLACE.computer;
}

/** The menus are named in Uzbek and, for the many phones set to Russian, in Russian. */
const STEPS = Object.freeze({
  [PLACE.android]: ["Tepada, sayt manzilining chap yonidagi belgini bos.", "«Ruxsatlar» (Разрешения) ga kir.", "«Mikrofon» (Микрофон) ni yoqib, shu yerga qayt."],
  [PLACE.androidApp]: ["Chrome'ni och, uch nuqtani bosib «Sozlamalar» (Настройки) ga kir.", "«Sayt sozlamalari» (Настройки сайтов), keyin «Mikrofon» (Микрофон) ni tanla.", "Bloklanganlar ichidan SAYT ni topib, «Ruxsat berish» (Разрешить) ni tanla."],
  [PLACE.apple]: ["Manzil qatoridagi belgini bosib, sayt sozlamalarini och.", "«Mikrofon» ga «Ruxsat berish» (Разрешить) ni tanla.", "Sahifani yangilab, qayta kir."],
  [PLACE.appleApp]: ["Ilovani butunlay yopib, qayta och.", "Mikrofon so'ralganda «Ruxsat berish» (Разрешить) ni bos.", "So'ramasa: iPhone sozlamalari, Safari, «Mikrofon», «So'rash»."],
  [PLACE.inside]: ["Tepadagi uch nuqtani bos.", "«Brauzerda ochish» (Открыть в браузере) ni tanla.", "Chrome'da kirib, mikrofonga ruxsat ber."],
  [PLACE.insideApple]: ["Pastdagi yoki tepadagi menyuni och.", "«Safari'da ochish» (Открыть в Safari) ni tanla.", "Safari'da kirib, mikrofonga ruxsat ber."],
  [PLACE.computer]: ["Manzil qatorining chap yonidagi belgini bos.", "«Mikrofon» ga ruxsat ber.", "Sahifani yangilab, qayta kir."],
});
/** The site has its yes, but the browser itself was never given the microphone by the phone. */
const PHONE_STEPS = Object.freeze(["Telefon sozlamalarini och.", "«Ilovalar» (Приложения) dan shu brauzerni, masalan Chrome'ni top.", "«Ruxsatlar» (Разрешения), «Mikrofon» (Микрофон), «Ruxsat berish» ni tanla."]);
const COMPUTER_STEPS = Object.freeze(["Kompyuter sozlamalarini och.", "«Maxfiylik» (Privacy) ichidan «Mikrofon» ni top.", "Shu brauzerni yoqib, uni qayta och."]);

/**
 * @param {string} place  one of PLACE
 * @param {{ isSystem: boolean, host: string }} told  isSystem: it was the phone that refused, not the site's own settings
 * @returns {string[]} what to press, in order
 */
export function stepsFor(place, { isSystem, host }) {
  if (isSystem) return [...(place === PLACE.computer ? COMPUTER_STEPS : PHONE_STEPS)];
  return STEPS[place].map((step) => step.replace("SAYT", host));
}

/** The way out of another app's own browser into Chrome. @param {string} address  of the page */
export function chromeLink(address) {
  const { protocol, host, pathname } = new URL(address);
  return `intent://${host}${pathname}#Intent;scheme=${protocol.slice(0, -1)};package=com.android.chrome;end`;
}
