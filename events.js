// Room events are transient. One packet may arrive via both local tabs and WebRTC.
export const RANGE = 14;
export const ANIMAL_Z = [
  155.5, 142, 125, 107, 90, 73, 57, 36, 19, 1, -17, -35, -52, -70, -88, -106,
  -124, -140,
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
    return Number.isInteger(e.id) && e.id >= 0 && e.id < ANIMAL_Z.length;
  return (
    e.kind === "toss" &&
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
