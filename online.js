import { acceptEvent, validEvent } from "./events.js";
import {
  CAPACITY,
  PROTOCOL,
  validCode,
  cleanName,
  validPose,
} from "./protocol.js";
export * from "./protocol.js";
// How often a moving hiker's position goes out, in milliseconds.
export const SEND_EVERY = 66;
// When a pose arrived and how fast that hiker was moving, so others can be
// drawn where they are now rather than where they were a moment ago.
export function motion(last, p, now = performance.now()) {
  const gap = last ? (now - last.at) / 1000 : Infinity;
  if (!last || gap > 0.6 || gap < 0.015) return { at: now, vx: 0, vz: 0 };
  const vx = (p.x - last.x) / gap,
    vz = (p.z - last.z) / gap;
  // A jump of many metres is a teleport (a transition, a restart), not speed.
  if (Math.hypot(vx, vz) > 20) return { at: now, vx: 0, vz: 0 };
  return {
    at: now,
    vx: last.vx * 0.4 + vx * 0.6,
    vz: last.vz * 0.4 + vz * 0.6,
  };
}
// Where a hiker should be drawn now: the last pose, carried on a little by its speed.
export function predict(p, now = performance.now()) {
  const ahead = Math.min(0.25, Math.max(0, (now - (p.at ?? now)) / 1000));
  return { x: p.x + (p.vx ?? 0) * ahead, z: p.z + (p.vz ?? 0) * ahead };
}
import { ROUTE } from "./route.js";

// Every message passes through this server, so hikers never connect to each other.
export const ROOMS_URL =
  import.meta.env?.VITE_ROOMS_URL ||
  (globalThis.location?.origin ?? "http://localhost:8787") + "/api";
export const reasons = {
  missing: "找不到這個房間，可能已經關閉。可以自己開一間。",
  full: "房間已滿，請換一間。",
  banned: "你已被房主移出這個房間。",
  kicked: "你已被房主移出房間。",
  replaced: "這個房間已在另一個視窗開啟。",
  outdated: "遊戲已更新，請重新整理網頁再加入。",
  mountain: "這間房間在另一座山。請在入口切換山岳後再加入。",
  offline: "連不上多人伺服器，請稍後再試。單人登山不受影響。",
};
// Public rooms for the entrance. Resolves to null when the server is out of reach.
export async function listRooms(get = fetch) {
  try {
    const res = await get(ROOMS_URL + "/rooms", {
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const { rooms } = await res.json();
    if (!Array.isArray(rooms)) return null;
    return rooms
      .filter(
        (r) =>
          typeof r?.code === "string" &&
          validCode(r.code) &&
          Number.isInteger(r.count) &&
          r.count > 0,
      )
      .map((r) => ({
        code: r.code,
        host: cleanName(r.host) || "山友",
        count: Math.min(CAPACITY, r.count),
        stage: Number.isInteger(r.stage) ? r.stage : 0,
      }));
  } catch {
    return null;
  }
}
// One secret per tab. It lets the server recognise a returning hiker, or a kicked one.
function token() {
  try {
    const kept = sessionStorage.getItem("peakoria-seat");
    if (/^[0-9a-f]{32}$/.test(kept)) return kept;
  } catch {}
  const fresh = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  try {
    sessionStorage.setItem("peakoria-seat", fresh);
  } catch {}
  return fresh;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export class Party {
  constructor({ read, arrive, depart, status, room, lost, open, seat }) {
    Object.assign(this, { read, arrive, depart, status, room, lost });
    this.seat = seat ?? token;
    this.open = open ?? ((url) => new WebSocket(url));
    this.peers = new Map();
    this.code = "";
    this.version = 0;
    this.isPublic = false;
    this.host = "";
  }
  get hosting() {
    return !!this.id && this.id === this.host;
  }
  async join(code, { create = false, isPublic = false } = {}) {
    if (!validCode(code)) throw Error("房號格式錯誤");
    this.leave();
    const version = ++this.version;
    this.code = code;
    this.seq = 0;
    this.wave = 0;
    this.tries = 0;
    this.isPublic = isPublic;
    this.token = this.seat();
    this.status("連線中…");
    try {
      await this.connect(version, create);
    } catch (e) {
      if (version === this.version) this.leave();
      throw e;
    }
  }
  connect(version, create) {
    return new Promise((resolve, reject) => {
      const live = () => version === this.version;
      const ws = this.open(
        ROOMS_URL.replace(/^http/, "ws") + "/room/" + this.code,
      );
      this.ws = ws;
      const seen = new Map();
      let welcome = false,
        ended = "";
      const raw = (data) =>
        ws.readyState === 1 && ws.send(JSON.stringify(data));
      const timeout = setTimeout(() => ws.close(), 9000);
      const pose = () => ({ ...this.read(), seq: ++this.seq, wave: this.wave });
      const remove = (id) => {
        if (this.peers.delete(id)) {
          seen.delete(id);
          this.depart(id);
        }
      };
      const report = () =>
        this.status(
          this.peers.size
            ? "已連線 · " + (this.peers.size + 1) + "/" + CAPACITY
            : "等待山友加入",
        );
      const receive = (id, p) => {
        if (id === this.id || !validPose(p)) return;
        const last = this.peers.get(id);
        if (last && last.seq >= p.seq) return;
        if (!last && this.peers.size >= CAPACITY - 1) return;
        const next = { ...p, name: cleanName(p.name), ...motion(last, p) };
        this.peers.set(id, next);
        this.arrive(id, next, !!last && last.wave !== next.wave);
        if (!last) report();
      };
      const rules = (m) => {
        this.host = m.host;
        this.isPublic = m.isPublic === true;
        this.room?.();
      };
      ws.onopen = () => {
        if (!live()) return ws.close();
        raw({
          t: "hello",
          v: PROTOCOL,
          token: this.token,
          create,
          route: ROUTE,
          isPublic: this.isPublic,
          pose: pose(),
        });
      };
      ws.onmessage = ({ data }) => {
        if (!live()) return;
        let m;
        try {
          m = JSON.parse(data);
        } catch {
          return;
        }
        if (m.t === "welcome") {
          welcome = true;
          clearTimeout(timeout);
          this.tries = 0;
          this.id = m.id;
          this.start(raw, pose, live);
          rules(m);
          for (const [id, p] of m.members ?? []) receive(id, p);
          report();
          resolve();
        } else if (m.t === "end") ended = m.why;
        else if (!welcome) return;
        else if (m.t === "pose") receive(m.id, m.p);
        else if (m.t === "event") {
          const member = this.peers.get(m.id);
          if (member && acceptEvent(seen, m.id, m.e, performance.now()))
            this.onEvent?.(m.e, m.id, member);
        } else if (m.t === "leave") {
          remove(m.id);
          report();
        } else if (m.t === "room") rules(m);
      };
      ws.onclose = () => {
        clearTimeout(timeout);
        if (!live()) return reject(Error("closed"));
        this.stop();
        if (!welcome && !this.again)
          return reject(Error(reasons[ended] ?? reasons.offline));
        reject(Error("closed"));
        for (const id of [...this.peers.keys()]) remove(id);
        if (ended) return this.finish(reasons[ended] ?? reasons.offline);
        // The line dropped. Keep the hike going and try to get back in.
        if (++this.tries > 6) return this.finish(reasons.offline);
        this.status("連線中斷，重新連線中…");
        this.again = setTimeout(
          () => this.connect(version, true).catch(() => {}),
          Math.min(8000, 700 * 2 ** (this.tries - 1)),
        );
      };
    });
  }
  // Positions go out fifteen times a second while moving, and rarely when standing.
  start(raw, pose, live) {
    this.stop();
    let eventSeq = Date.now(),
      last = null,
      at = 0;
    const send = (force) => {
      if (!live()) return;
      const p = pose(),
        { seq, ...rest } = p,
        now = Date.now();
      if (!validPose(p)) return;
      if (!force && same(rest, last) && now - at < 2000) return;
      last = rest;
      at = now;
      raw({ t: "pose", p });
    };
    this.send = () => send(true);
    this.raw = raw;
    this.publish = (event) => {
      const e = { ...event, seq: ++eventSeq };
      if (!live() || !this.id || !this.peers.size || !validEvent(e))
        return false;
      raw({ t: "event", e });
      return true;
    };
    this.tx = setInterval(send, SEND_EVERY);
    this.again = null;
  }
  stop() {
    clearInterval(this.tx);
    this.send = this.publish = this.raw = null;
  }
  finish(message) {
    this.leave();
    this.lost?.(message);
  }
  signal() {
    this.wave++;
    this.send?.();
  }
  setPublic(on) {
    if (this.hosting) this.raw?.({ t: "public", on });
  }
  kick(id) {
    if (this.hosting) this.raw?.({ t: "kick", id });
  }
  // Both sides stop seeing and hearing each other.
  block(id) {
    this.raw?.({ t: "block", id });
  }
  leave() {
    ++this.version;
    this.stop();
    clearTimeout(this.again);
    this.again = null;
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onmessage = null;
      ws.close(1000, "bye");
    }
    this.id = this.code = this.host = "";
    this.isPublic = false;
    this.onReset?.();
    for (const id of this.peers.keys()) this.depart(id);
    this.peers.clear();
  }
}
