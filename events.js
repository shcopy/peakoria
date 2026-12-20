// Room events are transient. One packet may arrive via both local tabs and WebRTC.
import { SUMMIT } from "./world.js";
export const RANGE = 14;
// The index is the target ID on the network. Keep both clients on the same route.
export const encounters = [
  ["梅花鹿", 155.5],
  ["猴子", 156.95],
  ["老虎", 142],
  ["獅子", 125],
  ["馬", 107],
  ["老鼠", 90],
  ["水牛", 74],
  ["野兔", 57],
  ["東方神龍", 36],
  ["青蛇", 19],
  ["綿羊", 1],
  ["公雞", -17],
  ["山犬", -35],
  ["野豬", -52],
  ["赤腹松鼠", -70],
  ["猴子", -88],
  ["獅子", -106],
  ["老虎", -124],
  ["東方神龍", -140],
  ["熊貓", -157],
  ["狐狸", -171],
  ["企鵝", -190],
  ["北極熊", -208],
  ["無尾熊", -226],
  ["陸龜", -252],
  ["大象", -275],
  ["長頸鹿", -318],
  ["貓頭鷹", -342],
  ["獨角獸", -368],
];
export const zodiac = [
  "老鼠",
  "水牛",
  "老虎",
  "野兔",
  "東方神龍",
  "青蛇",
  "馬",
  "綿羊",
  "猴子",
  "公雞",
  "山犬",
  "野豬",
];
export function cleanMessage(value) {
  if (typeof value !== "string" || value.length > 240) return "";
  return Array.from(
    value
      .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ")
      .replace(/[\p{Cf}]/gu, "")
      .trim(),
  )
    .slice(0, 120)
    .join("");
}
export function validEvent(e) {
  if (!e || !Number.isSafeInteger(e.seq) || e.seq <= 0) return false;
  if (e.kind === "chat")
    return !!cleanMessage(e.text) && cleanMessage(e.text) === e.text;
  if (e.kind === "scatter")
    return (
      Number.isFinite(e.x) &&
      Math.abs(e.x) < 60 &&
      Number.isFinite(e.z) &&
      e.z > SUMMIT - 12 &&
      e.z < 180 &&
      Number.isInteger(e.seed) &&
      e.seed >= 0 &&
      e.seed < 1e6
    );
  if (!["toss", "feed", "smash"].includes(e.kind)) return false;
  if (e.target === "animal")
    return Number.isInteger(e.id) && e.id >= 0 && e.id < encounters.length;
  return (
    e.target === "peer" &&
    typeof e.id === "string" &&
    e.id.length > 0 &&
    e.id.length <= 128
  );
}
export function acceptEvent(cache, sender, event, now) {
  if (!validEvent(event)) return false;
  const last = cache.get(sender) ?? {
    seq: 0,
    chat: -Infinity,
    throw: -Infinity,
  };
  if (event.seq <= last.seq) return false;
  last.seq = event.seq;
  const key = event.kind === "chat" ? "chat" : "throw";
  if (now - last[key] < (key === "chat" ? 400 : 900)) return false;
  last[key] = now;
  cache.set(sender, last);
  return true;
}
