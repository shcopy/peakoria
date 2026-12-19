// Room events are transient. One packet may arrive via both local tabs and WebRTC.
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
  if (e.kind !== "toss" && e.kind !== "feed") return false;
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
