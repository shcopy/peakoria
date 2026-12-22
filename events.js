// Room events are transient. One packet may arrive via both local tabs and WebRTC.
import { SUMMIT, encounters } from "./route.js";
import { SOCIAL, validSocial } from "./social.js";
import { validStart } from "./race.js";
export const RANGE = 14;
export { encounters };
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
  if (SOCIAL.includes(e.kind)) return validSocial(e);
  if (e.kind === "race") return validStart(e);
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
