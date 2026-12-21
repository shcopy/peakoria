// Rules for the cloud leaderboard, shared by the game and the server.
import { cleanName } from "./protocol.js";
import { validScore } from "./scoring.js";
import { validHero, validSex } from "./heroes.js";
import { MOUNTAINS } from "./route.js";

export const BOARD_SIZE = 50;
// A runner who skips everything needs about five minutes, so faster is not real.
export const MIN_TIME = 240;
export const MAX_TIME = 4 * 3600;
// Each device may send one result a minute.
export const GAP = 60000;
const tokenOk = (t) => typeof t === "string" && /^[0-9a-f]{32}$/.test(t);

export function makeToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}

// Returns a clean entry, or null when the result cannot be right.
export function cleanEntry(raw) {
  if (!raw || typeof raw !== "object") return null;
  const name = cleanName(raw.name),
    time = Math.round(raw.time);
  if (
    !tokenOk(raw.token) ||
    !name ||
    !MOUNTAINS.some((m) => m.route === raw.route) ||
    !Number.isFinite(raw.time) ||
    time < MIN_TIME ||
    time > MAX_TIME ||
    !validScore(raw.score) ||
    !validHero(raw.hero) ||
    !validSex(raw.sex)
  )
    return null;
  return {
    token: raw.token,
    name,
    time,
    score: raw.score,
    hero: raw.hero,
    sex: raw.sex,
    route: raw.route,
  };
}
// Where each mountain's board is kept.
export const boardKey = (route) =>
  route === MOUNTAINS[0].route ? "board" : "board-" + route;

// Keeps each device's fastest climb and its highest score, at most BOARD_SIZE each.
export function addEntry(board, entry, now) {
  const next = {
    fast: [...(board?.fast ?? [])],
    high: [...(board?.high ?? [])],
  };
  const row = { ...entry, at: now };
  for (const [key, better] of [
    ["fast", (a, b) => a.time - b.time || a.at - b.at],
    ["high", (a, b) => b.score - a.score || a.time - b.time || a.at - b.at],
  ]) {
    const list = next[key],
      i = list.findIndex((e) => e.token === entry.token);
    if (i >= 0) {
      if (better(row, list[i]) >= 0) continue;
      list.splice(i, 1);
    }
    list.push(row);
    list.sort(better);
    list.length = Math.min(list.length, BOARD_SIZE);
  }
  return next;
}

// A short fingerprint of the device token, so a page can find its own rows
// without the token ever being shown to anyone else.
export async function tokenId(token) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode("peakoria-board:" + token),
  );
  return [...new Uint8Array(hash).slice(0, 6)]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
}

// What visitors see: rows carry the fingerprint, never the token.
export const publicBoard = (board) => {
  const strip = (list) => (list ?? []).map(({ token, ...e }) => e);
  return { fast: strip(board?.fast), high: strip(board?.high) };
};
