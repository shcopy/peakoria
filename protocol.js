// Rules shared by the game and the room server. Keep this free of Three.js.
import { validScore } from "./scoring.js";
import { validHero, validSex } from "./heroes.js";
import { validStance } from "./poses.js";
import { SUMMIT } from "./world.js";
export const CAPACITY = 8;
// Raise when older pages can no longer share a room with newer ones.
export const PROTOCOL = 10;
// Newer clients may send title IDs that this version does not know yet.
export const validTitle = (v) =>
  v === undefined || (Number.isInteger(v) && v >= 0 && v < 64);
const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const makeCode = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(12)),
    (n) => alphabet[n % 32],
  ).join("");
export const cleanCode = (s) => s.toUpperCase().replace(/[-\s]/g, "");
export const validCode = (s) =>
  s.length === 12 && [...s].every((ch) => alphabet.includes(ch));
export const displayCode = (s) => s.match(/.{1,4}/g)?.join("-") || "";
export const cleanName = (s) =>
  typeof s === "string"
    ? Array.from(s.replace(/[\p{C}<>]/gu, "").trim())
        .slice(0, 12)
        .join("")
    : "";
export function validPose(p) {
  return (
    !!p &&
    typeof p === "object" &&
    typeof p.name === "string" &&
    p.name.length <= 24 &&
    !!cleanName(p.name) &&
    [p.x, p.z, p.a, p.j].every(Number.isFinite) &&
    Math.abs(p.x) < 48 &&
    p.z >= SUMMIT - 8 &&
    p.z <= 175 &&
    Math.abs(p.a) <= 3.15 &&
    p.j >= 0 &&
    p.j < 2 &&
    [0, 1, 2].includes(p.gait) &&
    Number.isInteger(p.color) &&
    p.color >= 0 &&
    p.color < 5 &&
    typeof p.win === "boolean" &&
    (p.score === undefined || validScore(p.score)) &&
    validTitle(p.title) &&
    validHero(p.hero) &&
    validSex(p.sex) &&
    validStance(p.stance) &&
    (p.time === undefined ||
      (Number.isFinite(p.time) && p.time >= 0 && p.time < 1e6)) &&
    Number.isSafeInteger(p.seq) &&
    p.seq >= 0 &&
    (p.action === undefined ||
      p.action === null ||
      (["eat", "drink"].includes(p.action.type) &&
        Number.isFinite(p.action.progress) &&
        p.action.progress >= 0 &&
        p.action.progress <= 1)) &&
    Number.isSafeInteger(p.wave)
  );
}
