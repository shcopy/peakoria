import { CAPACITY, PROTOCOL, cleanName, validPose } from "../protocol.js";
import { acceptEvent } from "../events.js";
import { MOUNTAINS } from "../route.js";

// One hiking party. It knows nothing about Cloudflare, so tests can run it directly.
export const STALE = 75000;
const MAX_BANS = 50;
const tokenOk = (t) => typeof t === "string" && /^[0-9a-f]{32}$/.test(t);
const mountainOf = (route) =>
  MOUNTAINS.find((m) => m.route === route) ?? MOUNTAINS[0];
const stageOf = (z, route) =>
  Math.max(
    0,
    mountainOf(route).stages.findLastIndex(([, at]) => z <= at + 2),
  );

export class Room {
  // io: send(ws, message), close(ws, code), keep(meta), note(ws, member),
  //     list(info | null), now(), id()
  constructor(io, meta = null) {
    this.io = io;
    this.meta = meta;
    this.members = new Map();
  }
  // Puts a member back after the server slept. Positions arrive again within seconds.
  restore(ws, m) {
    this.members.set(ws, {
      ...m,
      blocked: new Set(m.blocked),
      pose: null,
      seen: this.io.now(),
      tokens: 40,
      at: this.io.now(),
    });
  }
  save(ws) {
    const { id, token, name, tag, blocked, joined, stage } =
      this.members.get(ws);
    this.io.note(ws, {
      id,
      token,
      name,
      tag,
      blocked: [...blocked],
      joined,
      stage,
    });
  }
  find(id) {
    for (const [ws, m] of this.members) if (m.id === id) return [ws, m];
    return [];
  }
  apart = (a, b) => a.blocked.has(b.id) || b.blocked.has(a.id);
  cast(from, message) {
    for (const [ws, m] of this.members)
      if (m !== from && !this.apart(m, from)) this.io.send(ws, message);
  }
  rules() {
    return { host: this.meta.host, isPublic: this.meta.isPublic };
  }
  announce() {
    for (const ws of this.members.keys())
      this.io.send(ws, { t: "room", ...this.rules() });
  }
  publish() {
    const [, host] = this.meta ? this.find(this.meta.host) : [];
    this.io.list(
      this.meta?.isPublic && host
        ? {
            host: host.name,
            count: this.members.size,
            stage: host.stage,
            route: mountainOf(this.meta.route).route,
          }
        : null,
    );
  }
  end(ws, why, code = 4000) {
    this.io.send(ws, { t: "end", why });
    this.io.close(ws, code);
  }
  hello(ws, m, tag) {
    if (this.members.has(ws)) return;
    if (m.v !== PROTOCOL) return this.end(ws, "outdated");
    if (!tokenOk(m.token) || !validPose(m.pose)) return this.io.close(ws, 4400);
    let id = this.io.id(),
      blocked = [];
    // The same hiker coming back takes over the old place.
    for (const [old, was] of this.members)
      if (was.token === m.token) {
        id = was.id;
        blocked = was.blocked;
        this.members.delete(old);
        this.end(old, "replaced");
      }
    const returning =
      !!this.meta && this.members.size === 0 && id === this.meta.host;
    if (!this.members.size && !returning) {
      if (!m.create) return this.end(ws, "missing");
      this.meta = {
        host: id,
        isPublic: m.isPublic === true,
        banned: [],
        route: mountainOf(m.route).route,
      };
    }
    // Everyone in a room hikes the same mountain.
    if (mountainOf(m.route).route !== mountainOf(this.meta.route).route)
      return this.end(ws, "mountain");
    if (this.meta.banned.some((b) => b === m.token || b === tag))
      return this.end(ws, "banned");
    if (this.members.size >= CAPACITY) return this.end(ws, "full");
    const now = this.io.now(),
      pose = { ...m.pose, name: cleanName(m.pose.name) };
    const me = {
      id,
      token: m.token,
      tag,
      name: pose.name,
      blocked: new Set(blocked),
      joined: now,
      stage: stageOf(pose.z, this.meta.route),
      pose,
      seen: now,
      tokens: 40,
      at: now,
    };
    this.members.set(ws, me);
    this.save(ws);
    this.io.keep(this.meta);
    this.io.send(ws, {
      t: "welcome",
      id,
      ...this.rules(),
      members: [...this.members.values()]
        .filter((o) => o !== me && o.pose)
        .map((o) => [o.id, o.pose]),
    });
    this.cast(me, { t: "pose", id, p: pose });
    this.publish();
  }
  // Allows short bursts, then about 25 messages a second.
  allowed(me, now) {
    me.tokens = Math.min(40, me.tokens + ((now - me.at) / 1000) * 25);
    me.at = now;
    if (me.tokens < 1) return false;
    me.tokens--;
    return true;
  }
  message(ws, text, tag) {
    if (typeof text !== "string" || text.length > 2048) return;
    let m;
    try {
      m = JSON.parse(text);
    } catch {
      return;
    }
    if (!m || typeof m !== "object") return;
    const me = this.members.get(ws);
    if (!me) return m.t === "hello" ? this.hello(ws, m, tag) : undefined;
    const now = this.io.now();
    me.seen = now;
    if (!this.allowed(me, now)) return;
    if (m.t === "pose") {
      if (!validPose(m.p) || (me.pose && m.p.seq <= me.pose.seq)) return;
      const name = cleanName(m.p.name),
        stage = stageOf(m.p.z, this.meta.route);
      me.pose = { ...m.p, name };
      this.cast(me, { t: "pose", id: me.id, p: me.pose });
      if (name !== me.name || stage !== me.stage) {
        me.name = name;
        me.stage = stage;
        this.save(ws);
        if (me.id === this.meta.host) this.publish();
      }
    } else if (m.t === "event") {
      me.events ??= new Map();
      if (acceptEvent(me.events, "me", m.e, now))
        this.cast(me, { t: "event", id: me.id, e: m.e });
    } else if (m.t === "block") {
      const [other, them] = this.find(m.id);
      if (!them || them === me || me.blocked.has(m.id)) return;
      me.blocked.add(m.id);
      this.save(ws);
      this.io.send(ws, { t: "leave", id: them.id });
      this.io.send(other, { t: "leave", id: me.id });
    } else if (me.id !== this.meta.host) return;
    else if (m.t === "public") {
      this.meta.isPublic = m.on === true;
      this.io.keep(this.meta);
      this.announce();
      this.publish();
    } else if (m.t === "kick") {
      const [other, them] = this.find(m.id);
      if (!them || them === me) return;
      const bans = [them.token];
      // Do not shut out others who share the same connection, such as a family.
      const shared = [...this.members.values()].some(
        (o) => o !== them && o.tag === them.tag,
      );
      if (them.tag && !shared) bans.push(them.tag);
      this.meta.banned = [...this.meta.banned, ...bans].slice(-MAX_BANS);
      this.io.keep(this.meta);
      this.end(other, "kicked");
      this.left(other);
    }
  }
  left(ws) {
    const me = this.members.get(ws);
    if (!me) return;
    this.members.delete(ws);
    for (const other of this.members.keys())
      this.io.send(other, { t: "leave", id: me.id });
    if (!this.members.size) {
      this.meta = null;
      this.io.keep(null);
      return this.io.list(null);
    }
    if (this.meta.host === me.id) {
      // The hiker who has been here longest takes over.
      const next = [...this.members.values()].reduce((a, b) =>
        b.joined < a.joined ? b : a,
      );
      this.meta.host = next.id;
      this.io.keep(this.meta);
      this.announce();
    }
    this.publish();
  }
  // Runs every half minute. Returns whether the room still needs it.
  sweep() {
    const now = this.io.now();
    for (const [ws, m] of [...this.members])
      if (now - m.seen > STALE) {
        this.io.close(ws, 4408);
        this.left(ws);
      }
    if (this.members.size) this.publish();
    return this.members.size > 0;
  }
}

export const LISTED = 80000;
// The entrance list. Rooms report in, and silent ones drop off.
export function tidy(rooms, now) {
  return Object.fromEntries(
    Object.entries(rooms).filter(([, r]) => now - r.at < LISTED),
  );
}
export const ranked = (rooms) =>
  Object.entries(rooms)
    .map(([code, { host, count, stage, route, at }]) => ({
      code,
      host,
      count,
      stage,
      route: mountainOf(route).route,
      at,
    }))
    .sort(
      (a, b) =>
        (a.count >= CAPACITY) - (b.count >= CAPACITY) ||
        b.count - a.count ||
        b.at - a.at,
    )
    .slice(0, 40)
    .map(({ at, ...r }) => r);
