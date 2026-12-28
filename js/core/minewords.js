// What the line under the miner says. He digs because a task was finished, and
// what he digs for is time to talk with the teacher: without these words the
// picture is only a picture.

/** @typedef {{ tasks: { id: string, isDone: boolean }[], share: number, mine: { isCollected: boolean }, reward: number, tomorrow: number }} Today  from mineToday */

/** While he stands and waits. @param {Today} today */
export function waitWords({ tasks, share, mine, reward, tomorrow }) {
  if (mine.isCollected) return share === 1 ? `Bugungi ${reward} olmos seniki. Ertaga ${tomorrow} olmos kutadi` : "Bugungi olmos olingan. Qolgan mashqlar foydasiga";
  const left = tasks.filter(({ isDone }) => !isDone).length;
  if (tasks.length === 0) return "Bugun qaziydigan joy yo'q";
  if (left === tasks.length) return "Vazifa bajarsang, konchi olmosga qaziydi";
  return left === 1 ? "Oxirgi vazifa qoldi, keyin olmos seniki" : `Yana ${left} vazifa, keyin olmos seniki`;
}

/** While he digs. @param {{ from: number, to: number, tasks: object[] }} stretch  the part of the way he digs now */
export function digWords({ from, to, tasks }) {
  if (to === 1) return "Hamma vazifa bajarildi: olmosga yetyapti";
  const finished = Math.max(1, Math.round((to - from) * tasks.length));
  return `${finished === 1 ? "Vazifa" : `${finished} vazifa`} bajarildi: olmosga yaqinlashyapti`;
}

export const foundWords = (reward) => `Topdi! ${reward} olmos = ${reward} daqiqa suhbat`;

/** The explanation behind the picture, step by step. @param {{ reward: number, tomorrow: number }} today @param {string} adverb  "ruscha": in the language learned */
export const helpSteps = ({ reward, tomorrow }, adverb) => [
  { title: "Sen vazifani bajarasan", detail: "So'z, grammatika, dialog: bugungi rejadagi har biri hisobga o'tadi." },
  { title: "Konchi qaziydi", detail: "Har bir tugagan vazifa uni olmosga bir qadam yaqinlashtiradi." },
  { title: `Bugun ${reward} olmos topasan`, detail: `Hamma vazifa tugagach olinadi. Ertaga ham bajarsang, ${tomorrow} olmos. Bir kun qolib ketsa, yana 5 tadan boshlanadi.` },
  { title: "Olmosga suhbat vaqti olasan", detail: `1 olmos = 1 daqiqa AI ustoz bilan ${adverb} suhbat.` },
];
