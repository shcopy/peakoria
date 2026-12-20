import { DurableObject } from "cloudflare:workers";
import { validCode } from "../protocol.js";
import { Room, tidy, ranked } from "./room.js";

const allowed = (env, origin) =>
  (env.ALLOWED_ORIGINS ?? "").split(",").some((o) => o.trim() === origin);

export default {
  async fetch(request, env) {
    const url = new URL(request.url),
      origin = request.headers.get("Origin") ?? "";
    if (url.pathname === "/") return new Response("Peakoria rooms are open.\n");
    if (!allowed(env, origin))
      return new Response("Forbidden", { status: 403 });
    const cors = {
      "Access-Control-Allow-Origin": origin,
      Vary: "Origin",
      "Cache-Control": "no-store",
    };
    if (url.pathname === "/rooms") {
      if (request.method !== "GET")
        return new Response(null, { status: 405, headers: cors });
      const rooms = await env.LOBBY.getByName("lobby").list();
      return Response.json({ rooms }, { headers: cors });
    }
    const code = url.pathname.match(/^\/room\/([^/]+)$/)?.[1] ?? "";
    if (!validCode(code)) return new Response("Not found", { status: 404 });
    if (request.headers.get("Upgrade") !== "websocket")
      return new Response("Expected WebSocket", { status: 426 });
    return env.ROOM.getByName(code).fetch(request);
  },
};

export class HikingRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get(["meta", "salt", "code"]);
      this.salt = saved.get("salt");
      this.code = saved.get("code");
      this.room = new Room(
        {
          now: () => Date.now(),
          id: () => crypto.randomUUID().slice(0, 8),
          send(ws, message) {
            try {
              ws.send(JSON.stringify(message));
            } catch {}
          },
          close(ws, code) {
            try {
              ws.close(code);
            } catch {}
          },
          note: (ws, member) =>
            ws.serializeAttachment({ ...ws.deserializeAttachment(), member }),
          keep: (meta) => (meta ? ctx.storage.put("meta", meta) : this.clear()),
          list: (info) => this.report(info),
        },
        saved.get("meta") ?? null,
      );
      this.listed = !!saved.get("meta")?.isPublic;
      for (const ws of ctx.getWebSockets()) {
        const { member } = ws.deserializeAttachment() ?? {};
        if (member) this.room.restore(ws, member);
      }
    });
  }
  clear() {
    this.ctx.storage.delete("meta");
    this.ctx.storage.deleteAlarm();
  }
  // The address itself is never stored or sent on, only a salted fingerprint.
  async tag(ip) {
    if (!this.salt) {
      this.salt = crypto.randomUUID();
      await this.ctx.storage.put("salt", this.salt);
    }
    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(this.salt + ip),
    );
    return [...new Uint8Array(hash).slice(0, 8)]
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("");
  }
  report(info) {
    if (!info && !this.listed) return;
    this.listed = !!info;
    this.ctx.waitUntil(
      this.env.LOBBY.getByName("lobby")
        .update(this.code, info)
        .catch(() => {}),
    );
  }
  async fetch(request) {
    const code = new URL(request.url).pathname.split("/").pop();
    if (this.code !== code) {
      this.code = code;
      await this.ctx.storage.put("code", code);
    }
    const tag = await this.tag(request.headers.get("CF-Connecting-IP") ?? "");
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ tag });
    if ((await this.ctx.storage.getAlarm()) === null)
      await this.ctx.storage.setAlarm(Date.now() + 30000);
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, text) {
    this.room.message(ws, text, ws.deserializeAttachment()?.tag);
  }
  webSocketClose(ws) {
    this.room.left(ws);
  }
  webSocketError(ws) {
    this.room.left(ws);
  }
  async alarm() {
    // Assume listed after a restart, so a closed room is always withdrawn.
    this.listed = true;
    if (this.room.sweep()) await this.ctx.storage.setAlarm(Date.now() + 30000);
    else {
      this.report(null);
      // Connections that never introduced themselves.
      for (const ws of this.ctx.getWebSockets()) ws.close(4408);
    }
  }
}

export class Lobby extends DurableObject {
  async read() {
    return tidy((await this.ctx.storage.get("rooms")) ?? {}, Date.now());
  }
  async update(code, info) {
    const rooms = await this.read();
    if (info) rooms[code] = { ...info, at: Date.now() };
    else delete rooms[code];
    await this.ctx.storage.put("rooms", rooms);
  }
  async list() {
    return ranked(await this.read());
  }
}
