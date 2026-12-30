// Was the English sentence said right? The browser writes down what it hears in
// its own way: "I am" for "I'm", "2" for "two", "there" for "their". None of
// that is a mistake; a missing "am" or "-s" is. Pure functions.

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const TWENTY = 20;
const HUNDRED = 100;

/** After these a short 's is "is"; after anything else it may say whose. */
const IS_AFTER = "he|she|it|that|this|there|here|what|where|who|how|when|why|everything|everyone|somebody|nobody";
const LONG_FORMS = Object.freeze([
  [/\bcan't\b|\bcannot\b/g, "can not"],
  [/\bwon't\b/g, "will not"],
  [/n't\b/g, " not"],
  [/\blet's\b/g, "let us"],
  [/\beveryday\b/g, "every day"],
  [/'m\b/g, " am"],
  [/'re\b/g, " are"],
  [/'ll\b/g, " will"],
  [/'ve\b/g, " have"],
  [/'d\b/g, " would"],
  [new RegExp(`\\b(${IS_AFTER})'s\\b`, "g"), "$1 is"],
  [/\bgonna\b/g, "going to"],
  [/\bwanna\b/g, "want to"],
  [/\bnearby\b/g, "near here"],
  [/\blots of\b/g, "a lot of"],
  [/\bright now\b/g, "now"],
  [/\bthis evening\b/g, "tonight"],
  [/\balright\b/g, "all right"],
  [/\s*\bo'?clock\b/g, ""],
  // "Dad is busy" and "My dad is busy" are said alike.
  [/\bmy (?=(?:mom|mum|dad|mother|father)s?\b)/g, ""],
  [/\bin the (summer|winter|spring|fall)\b/g, "in $1"],
  // Uzbek tells an elder brother from a younger one, English does not have to.
  [/\b(?:older|elder|big|little|younger) (?=(?:brother|sister)s?\b)/g, ""],
]);
/** Words that sound alike, and pairs of which either may be said: each stands for the other. */
const SAME = Object.freeze({
  too: "to", two: "to", four: "for", their: "there", ok: "okay", hear: "here", buy: "by", bye: "by", no: "know", write: "right", meat: "meet", sea: "see", son: "sun", week: "weak", wear: "where", hour: "our", ate: "eight", red: "read", won: "one", new: "knew", through: "threw",
  mom: "mother", mum: "mother", moms: "mothers", mums: "mothers", dad: "father", dads: "fathers", kid: "child", kids: "children", film: "movie", films: "movies", hi: "hello", tv: "television", shop: "store", football: "soccer", so: "very", really: "very", exam: "test", difficult: "hard",
  large: "big", larger: "bigger", largest: "biggest", photo: "picture", photos: "pictures", anybody: "anyone", everybody: "everyone", lesson: "class", lessons: "classes", town: "city", pretty: "beautiful",
});
/** What a listener may write instead of a short form that sounds the same, and what a short form may stand for besides. */
const HEARD_AS = Object.freeze([[/\byour\b/g, "you are"], [/\bits\b/g, "it is"], [/\b(?:their|there)\b/g, "they are"], [/^were\b/g, "we are"], [/\b(what|where|when|why|who|how)'d\b/g, "$1 did"]]);
/** Short forms written without their sign. */
const SIGN_LOST = Object.freeze([
  [/\b(do|does|did|is|are|was|were|has|have|could|should|would|ca|wo)nt\b/g, "$1n't"],
  [/\b(he|she|that|what|where|who|there|here|let)s\b/g, "$1's"],
  [/\bim\b/g, "i'm"],
  [/\b(you|they)re\b/g, "$1're"],
  [/\b(i|you|they)ve\b/g, "$1've"],
]);
/** When something is: it may be said first or last. Not so before a bare "is": in "Today is hot" the day is what is hot, and "Is hot today" has lost its "it". */
const TIME_FIRST = /^((?:(?:right )?now|today|tonight|tomorrow|yesterday|usually|(?:every|last|next|this) (?:day|night|morning|evening|afternoon|week|weekend|month|year|summer|winter|spring|fall)|(?:on|in|at) (?:the )?(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|january|february|march|april|may|june|july|august|september|october|november|december|summer|winter|spring|fall|morning|evening|afternoon|night|weekend|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve))) (?!(?:is|are|was|were)\b)(.+)$/;
const FILLERS = /\b(?:um|uh|hmm|er)\b|^\W*(?:come on|okay|ok|well|oh|hey)\b(?=.*[a-z])/g;

function inWords(number) {
  if (number < TWENTY) return ONES[number];
  if (number >= HUNDRED) return String(number);
  const rest = number % 10;
  return TENS[Math.floor(number / 10)] + (rest > 0 ? ` ${ONES[rest]}` : "");
}

const spellNumbers = (text) => text
  .replace(/\$(\d+)/g, "$1 dollars")
  .replace(/\b(\d{1,2}):00\b/g, "$1")
  .replace(/\b(\d{1,2}):(\d{2})\b/g, "$1 $2")
  .replace(/\d+/g, (digits) => inWords(Number(digits)));

const COMBINING = /[\u0300-\u036f]/g;
const inTurn = (pairs, text) => pairs.reduce((line, [written, meant]) => line.replace(written, meant), text);
/** In small letters, "café" as "cafe" and "U.S." as "us". */
function lower(text) {
  const small = text.normalize("NFD").replace(COMBINING, "").toLowerCase().replaceAll("’", "'").replace(/\b([a-z])\.(?=[a-z]\b)/g, "$1");
  return inTurn(SIGN_LOST, small.replace(FILLERS, " ").trim());
}
const longForms = (text) => inTurn(LONG_FORMS, text);

/** The words alone, each for all that sound like it. A "please" more or less is a matter of manners, not of grammar. */
function plain(text) {
  const words = longForms(spellNumbers(text)).replace(/[^a-z0-9' ]+/g, " ").replaceAll("'", "").split(/\s+/).filter((word) => word !== "" && word !== "please");
  return words.join(" ").replace(TIME_FIRST, "$2 $1").split(" ").map((word) => SAME[word] ?? word).join(" ");
}

/** Everything the written-down words may stand for: "dad's" is "dad is" as well. */
function readings(heard) {
  const line = lower(heard);
  return [line, line.replace(/\b([a-z]+)'s\b/g, "$1 is"), ...HEARD_AS.map(([written, meant]) => line.replace(written, meant))].map(plain);
}

/**
 * @param {string} heard  as the browser wrote it down
 * @param {{ ru: string, also?: string[] }} sentence  also: other wordings that are right
 * @returns {boolean}
 */
export function isSaidRight(heard, { ru, also = [] }) {
  const wanted = [ru, ...also].map((text) => plain(lower(text)));
  return readings(heard).some((reading) => reading !== "" && wanted.includes(reading));
}

const SHORTENED = /\b(?:(?:I)'m|(?:you|we|they)'re|(?:he|she|it|that|what|where|who|there|here)'s|(?:I|you|he|she|it|we|they)'ll|(?:do|does|did|is|are|was|were|has|have|could|should|would)n't|can't|won't|let's)(?![a-z])/gi;

/**
 * What was heard, in the short forms of the right sentence: beside "He doesn't
 * work" a "does not" would look like a mistake.
 * @param {string} heard @param {string} right @returns {string}
 */
export function inStyleOf(heard, right) {
  const shorts = right.replaceAll("’", "'").match(SHORTENED) ?? [];
  return shorts.reduce((line, short) => {
    const long = longForms(short.toLowerCase()).trim();
    return line.replace(new RegExp(`\\b${long.replace("can not", "can ?not")}\\b`, "gi"), short);
  }, heard);
}
