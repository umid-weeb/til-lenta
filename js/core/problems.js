// What can go wrong in a talk, what the learner is told, and what one press
// can do about it.

/** What the button beside a problem does. */
export const RETRY = Object.freeze({
  send: "send", // the words are kept: they go to the teacher once more
  listen: "listen", // the microphone is asked for once more
});

export const PROBLEMS = Object.freeze({
  slow_down: { text: "Shoshilma, bir daqiqa nafas ol. Keyin davom etamiz.", retry: RETRY.send },
  day_limit: { text: "Bugungi suhbat tugadi. Ertaga yana gaplashamiz.", retry: null },
  talk_over: { text: "Vaqting tugadi. Dam ol, keyin yana gaplashamiz.", retry: null },
  no_diamonds: { text: "Olmoslaring tugadi. Bugungi vazifalarni tugat, yana olmos olasan.", retry: null },
  full_today: { text: "Bugun ustoz hammaga ulgurmadi. Ertaga yana gaplashamiz.", retry: null },
  busy: { text: "Ustoz hozir band. Bir daqiqadan keyin qayta urin.", retry: RETRY.send },
  other_course: { text: "Tiling o'zgargan. Suhbatdan chiqsang, yangi darslar ochiladi.", retry: null },
  not_ready: { text: "Ustoz hali ulanmagan. Birozdan keyin kirib ko'r.", retry: null },
  offline: { text: "Internet uzildi. Kelishi bilan gapingni o'zim yuboraman.", retry: RETRY.send },
  timeout: { text: "Javob kelmadi. Gaping saqlangan, qayta yubor.", retry: RETRY.send },
  unavailable: { text: "Ustozga ulanib bo'lmadi. Gaping saqlangan, qayta yubor.", retry: RETRY.send },
  denied: { text: "Mikrofonga ruxsat yo'q. Brauzerda ruxsat berib, qayta urin.", retry: RETRY.listen },
  taken: { text: "Mikrofon band. Boshqa ilovani yopib, qayta urin.", retry: RETRY.listen },
  missing: { text: "Mikrofon ochilmadi. Boshqa ilova band qilmaganini tekshir.", retry: RETRY.listen },
  too_large: { text: "Gap juda uzun chiqdi. Qisqaroq qilib ayt.", retry: null },
  bad_request: { text: "Bu gap yuborilmadi. Tugmani bosib, qaytadan ayt.", retry: null },
  quiet: { text: "Eshitilmadi. Tugmani bosib turib, balandroq gapir.", retry: null },
});

/** Over as soon as the learner speaks again; the others wait for something else, or keep words that have not arrived. */
const SAID_AGAIN = Object.freeze(["denied", "taken", "missing", "too_large", "bad_request", "quiet"]);
/** @param {string} code */
export const isSaidAgain = (code) => SAID_AGAIN.includes(code);

/** @param {string} code  from the server, the microphone or the network */
export const problemOf = (code) => (Object.hasOwn(PROBLEMS, code) ? PROBLEMS[code] : PROBLEMS.unavailable);
