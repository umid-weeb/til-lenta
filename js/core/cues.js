// The words of an answer that call for a scene of their own, whatever face the
// server sent with it: whoever says hello greets, whoever says "sirim bor"
// whispers. Every living figure has all of these scenes and plays them in its
// own way (core/mehribonscript.js, core/yovuzscript.js).

/** At the beginning of a word. An apostrophe is a letter here ("ta'sirim" is no "sirim"), which \b does not know. */
const word = (words) => new RegExp(`(?:^|[^a-z'])(?:${words})`, "i");
/** Which scene goes with which words; the first that fits is taken. */
export const CUES = Object.freeze([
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
/** A foreign word with what it means, in either order ("«спасибо» degani rahmat", "salom — привет"): it is explained and not said to the learner. */
const FOREIGN = "(?:«[^»]*»|\\p{Script=Cyrillic}+)";
const MEANS = "\\s+(?:—|–|-|=|degani|bu)\\s+";
const TRANSLATED = new RegExp(`${FOREIGN}${MEANS}[^.,!?;]+|[^.,!?;«]+${MEANS}${FOREIGN}`, "giu");
const plain = (text) => text.replace(/[‘’ʻʼ`´′]/g, "'").replace(TRANSLATED, " … ").trim();
/**
 * @param {string} say  what the figure says
 * @param {readonly string[]} unfit  scenes that have no place in this answer
 * @returns {string | null} the scene that the words call for
 */
export const cueOf = (say, unfit = []) => CUES.find(([name, words]) => !unfit.includes(name) && words.test(plain(say)))?.[0] ?? null;
