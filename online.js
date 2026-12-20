import { validScore } from "./scoring.js";
import { acceptEvent, validEvent } from "./events.js";
import { validTitle } from "./book.js";
import { validHero, validSex } from "./heroes.js";
import { validStance } from "./poses.js";
import { SUMMIT } from "./world.js";
export const CAPACITY = 8;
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
export class Party {
  constructor({ read, arrive, depart, status }) {
    Object.assign(this, { read, arrive, depart, status });
    this.peers = new Map();
    this.code = "";
    this.version = 0;
  }
  async join(code, config = {}) {
    if (!validCode(code)) throw Error("房號格式錯誤");
    this.leave();
    const version = ++this.version;
    this.code = code;
    this.seq = 0;
    this.wave = 0;
    this.status("連線中…");
    try {
      const { joinRoom, getRelaySockets } = await import("@trystero-p2p/nostr");
      if (version !== this.version) return;
      const room = (this.room = joinRoom(
        {
          appId: "shcopy/peakoria-v3",
          identity: "none",
          password: code,
          maxUsers: CAPACITY,
          maxReceiveBytes: 4096,
          ...config,
        },
        code,
      ));
      const action = room.makeAction("hiker");
      const live = () => version === this.version;
      const events = room.makeAction("forest");
      const seen = new Map();
      let eventSeq = 0;
      const receiveEvent = (e, id) => {
        const member = this.peers.get(id);
        if (live() && member && acceptEvent(seen, id, e, performance.now()))
          this.onEvent?.(e, id, member);
      };
      events.onMessage((e, { peerId }) => receiveEvent(e, peerId));
      this.publish = (event) => {
        const packet = { ...event, seq: ++eventSeq };
        if (!live() || !this.id || !this.peers.size || !validEvent(packet))
          return false;
        const members = [...this.peers.keys()];
        const peers = room.getPeers();
        const target = members.filter((id) => Object.hasOwn(peers, id));
        this.local?.postMessage({ id: this.id, event: packet, members });
        if (target.length) events.send(packet, { target }).catch(() => {});
        return !!this.local || target.length > 0;
      };
      const report = () => {
        if (!live()) return;
        let n = this.peers.size;
        const connected = Object.values(getRelaySockets()).some(
          (s) => s?.readyState === 1,
        );
        if (connected && this.problem === "中繼站連不上，請檢查網路")
          this.problem = "";
        this.status(
          n
            ? "已連線 · " + (n + 1) + "/" + CAPACITY
            : this.problem || (connected ? "等待隊友加入" : "正在尋找中繼站…"),
        );
      };
      room.onError((e) => {
        if (!live()) return;
        if (e.code === "room-full") this.problem = "房間已滿，請換房";
        if (e.code === "peer-connect-failed" && !this.problem)
          this.problem = "無法直連，請換網路再試";
        report();
      });
      const remove = (id) => {
        if (live() && this.peers.delete(id)) {
          seen.delete(id);
          this.depart(id);
          report();
        }
      };
      const receive = (p, id) => {
        if (!live() || id === this.id || !validPose(p)) return;
        const last = this.peers.get(id);
        if (last && last.seq >= p.seq) return;
        if (!last && this.peers.size >= CAPACITY - 1) {
          this.local?.postMessage({ id: this.id, full: id });
          return;
        }
        const pose = { ...p, name: cleanName(p.name), seen: Date.now() };
        this.peers.set(id, pose);
        this.arrive(id, pose, !!last && last.wave !== pose.wave);
        if (!last) {
          this.problem = "";
          report();
        }
      };
      action.onMessage((p, { peerId }) => receive(p, peerId));
      room.onPeerLeave(({ peerId }) => remove(peerId));
      await room.ready;
      if (!live()) return;
      const me = await room.getSelf();
      if (!live()) return;
      this.id = me.peerId;
      // Local tabs use the same peer ID as the direct data channel.
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        const channel = (this.local = new BroadcastChannel(
          "peakoria-v3-" + code,
        ));
        channel.onmessage = ({ data }) => {
          if (!data?.id) return;
          if (data.full === this.id && !this.peers.has(data.id)) {
            this.problem = "房間已滿，請換房";
            report();
            return;
          }
          if (data.full) return;
          if (data.bye) remove(data.id);
          else if (!data.members || data.members.includes(this.id)) {
            if (data.event) receiveEvent(data.event, data.id);
            else receive(data.pose, data.id);
          }
        };
      }
      const send = () => {
        if (!live()) return;
        let pose = { ...this.read(), seq: ++this.seq, wave: this.wave };
        if (!validPose(pose)) return;
        this.local?.postMessage({
          id: this.id,
          pose,
          members:
            this.peers.size === CAPACITY - 1 ? [...this.peers.keys()] : null,
        });
        if (Object.keys(room.getPeers()).length && !this.sending) {
          this.sending = true;
          action
            .send(pose)
            .catch(() => {})
            .finally(() => {
              if (live()) this.sending = false;
            });
        }
      };
      this.send = send;
      room.onPeerJoin(send);
      this.tx = setInterval(send, 100);
      this.check = setInterval(() => {
        for (const [id, p] of this.peers)
          if (Date.now() - p.seen > 15000) remove(id);
        report();
      }, 1500);
      this.timeout = setTimeout(() => {
        if (
          live() &&
          !this.peers.size &&
          !Object.values(getRelaySockets()).some((s) => s?.readyState === 1)
        ) {
          this.status("中繼站連不上，請檢查網路");
          this.problem = "中繼站連不上，請檢查網路";
        }
      }, 14000);
      send();
      report();
    } catch (e) {
      if (version === this.version) {
        this.leave();
        throw e;
      }
    }
  }
  signal() {
    this.wave++;
    this.send?.();
  }
  leave() {
    ++this.version;
    clearInterval(this.tx);
    clearInterval(this.check);
    clearTimeout(this.timeout);
    this.local?.postMessage({ id: this.id, bye: true });
    this.local?.close();
    this.local = null;
    this.room?.leave().catch(() => {});
    this.room = null;
    this.id = "";
    this.code = "";
    this.sending = false;
    this.send = null;
    this.publish = null;
    this.onReset?.();
    this.problem = "";
    for (const id of this.peers.keys()) this.depart(id);
    this.peers.clear();
  }
}
