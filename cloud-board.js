// Sends summit results to the cloud leaderboard and reads it back.
import { ROOMS_URL } from "./online.js";
import { cleanName } from "./protocol.js";
import { makeToken, tokenId } from "./board.js";
import { ROUTE } from "./route.js";

const KEY = "peakoria-board-token",
  SHARE = "peakoria-board-share";
let token = "",
  mine = "",
  cache = null;
try {
  token = localStorage.getItem(KEY) || "";
  if (!/^[0-9a-f]{32}$/.test(token)) {
    token = makeToken();
    localStorage.setItem(KEY, token);
  }
} catch {
  token = makeToken();
}
const ready = tokenId(token).then((id) => (mine = id));

export const sharing = () => {
  try {
    return localStorage.getItem(SHARE) !== "0";
  } catch {
    return true;
  }
};
export function setSharing(on) {
  try {
    localStorage.setItem(SHARE, on ? "1" : "0");
  } catch {}
}
const rows = (list) =>
  (Array.isArray(list) ? list : []).slice(0, 50).map((e) => ({
    name: cleanName(e?.name) || "山友",
    time: Number(e?.time) || 0,
    score: Number(e?.score) || 0,
    hero: e?.hero,
    sex: e?.sex,
    at: Number(e?.at) || 0,
    mine: !!mine && e?.id === mine,
  }));
const keep = (data) =>
  (cache = { fast: rows(data?.fast), high: rows(data?.high), at: Date.now() });

export const cached = () => cache;
// Resolves to the board, or null when the server is out of reach.
export async function loadBoard(get = fetch) {
  try {
    await ready;
    const res = await get(ROOMS_URL + "/board?route=" + ROUTE, {
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    return keep(await res.json());
  } catch {
    return null;
  }
}
// Resolves to true when the server took the result.
export async function sendResult(result, get = fetch) {
  if (!sharing()) return false;
  try {
    await ready;
    const res = await get(ROOMS_URL + "/board", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...result, token }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return false;
    keep(await res.json());
    return true;
  } catch {
    return false;
  }
}
