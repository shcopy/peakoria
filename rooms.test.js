import test from "node:test";
import assert from "node:assert/strict";
import { Room, STALE, LISTED, tidy, ranked } from "./server/room.js";
import {
  Party,
  listRooms,
  reasons,
  CAPACITY,
  makeCode,
  PROTOCOL,
} from "./online.js";

const pose = (name = "小山", more = {}) => ({
  name,
  x: 0,
  z: 160,
  a: 0,
  j: 0,
  gait: 0,
  color: 1,
  win: false,
  wave: 0,
  seq: 1,
  ...more,
});
const token = (n) => String(n).padStart(32, "0");
// A room with pretend sockets that record what they receive.
function world() {
  let clock = 1e6,
    ids = 0;
  const w = { listed: undefined, kept: undefined, tick: (ms) => (clock += ms) };
  w.room = new Room({
    now: () => clock,
    id: () => "m" + ++ids,
    send: (ws, m) => ws.got.push(structuredClone(m)),
    close: (ws, code) => (ws.closed = code),
    keep: (meta) => (w.kept = meta && structuredClone(meta)),
    note: (ws, m) => (ws.note = structuredClone(m)),
    list: (info) => (w.listed = info),
  });
  w.join = (n, options = {}, tag = "ip" + n) => {
    const ws = { got: [], closed: 0, tag };
    w.say(ws, {
      t: "hello",
      v: PROTOCOL,
      token: token(n),
      create: n === 1,
      pose: pose("山友" + n),
      ...options,
    });
    ws.id = ws.got.find((m) => m.t === "welcome")?.id;
    return ws;
  };
  w.say = (ws, m) => w.room.message(ws, JSON.stringify(m), ws.tag);
  w.types = (ws) => ws.got.map((m) => m.t);
  w.ended = (ws) => ws.got.find((m) => m.t === "end")?.why;
  return w;
}
test("a room opens only when created, then lets friends in up to eight", () => {
  const w = world();
  assert.equal(w.ended(w.join(2)), "missing");
  const host = w.join(1);
  assert.equal(host.got[0].host, host.id);
  assert.equal(host.got[0].isPublic, false);
  const all = [2, 3, 4, 5, 6, 7, 8].map((n) => w.join(n));
  assert.ok(all.every((ws) => ws.id));
  assert.equal(all.at(-1).got[0].members.length, 7);
  assert.equal(w.ended(w.join(9)), "full");
  assert.equal(w.room.members.size, CAPACITY);
});
test("no message ever carries an address, a token or a fingerprint", () => {
  const w = world(),
    a = w.join(1, { isPublic: true }, "203.0.113.7"),
    b = w.join(2, {}, "198.51.100.4");
  w.say(b, { t: "pose", p: pose("山友2", { seq: 2, x: 3 }) });
  w.say(b, { t: "event", e: { kind: "chat", seq: 1, text: "你好" } });
  const all = JSON.stringify([a.got, b.got, w.listed]);
  for (const secret of ["203.0.113.7", "198.51.100.4", token(1), token(2)])
    assert.ok(!all.includes(secret));
});
test("public rooms are listed with count and stage, and leave the list when private or empty", () => {
  const w = world(),
    a = w.join(1, { isPublic: true });
  assert.deepEqual(w.listed, { host: "山友1", count: 1, stage: 0, route: 2 });
  const b = w.join(2);
  assert.equal(w.listed.count, 2);
  w.say(a, { t: "pose", p: pose("山友1", { seq: 2, z: -400 }) });
  assert.equal(w.listed.stage, 4);
  w.say(b, { t: "public", on: false });
  assert.ok(w.listed, "only the host may change this");
  w.say(a, { t: "public", on: false });
  assert.equal(w.listed, null);
  assert.equal(b.got.at(-1).isPublic, false);
  w.say(a, { t: "public", on: true });
  w.room.left(a);
  w.room.left(b);
  assert.equal(w.listed, null);
  assert.equal(w.kept, null);
});
test("the longest-standing hiker becomes host when the host leaves", () => {
  const w = world(),
    a = w.join(1);
  w.tick(10);
  const b = w.join(2);
  w.tick(10);
  const c = w.join(3);
  w.room.left(a);
  assert.equal(w.kept.host, b.id);
  assert.deepEqual(c.got.at(-1), { t: "room", host: b.id, isPublic: false });
  assert.ok(c.got.some((m) => m.t === "leave" && m.id === a.id));
});
test("only the host can kick, and the kicked hiker cannot come straight back", () => {
  const w = world(),
    a = w.join(1),
    b = w.join(2),
    c = w.join(3);
  w.say(b, { t: "kick", id: c.id });
  assert.equal(w.ended(c), undefined);
  w.say(a, { t: "kick", id: a.id });
  w.say(a, { t: "kick", id: c.id });
  assert.equal(w.ended(c), "kicked");
  assert.equal(w.room.members.size, 2);
  assert.equal(w.ended(w.join(3)), "banned");
  assert.equal(
    w.ended(w.join(30, {}, "ip3")),
    "banned",
    "a new token is not enough",
  );
  assert.ok(w.join(4).id);
});
test("kicking one of two hikers on a shared line keeps the other welcome", () => {
  const w = world(),
    a = w.join(1),
    b = w.join(2, {}, "home"),
    c = w.join(3, {}, "home");
  w.say(a, { t: "kick", id: c.id });
  assert.equal(b.closed, 0);
  w.room.left(b);
  assert.ok(w.join(2, {}, "home").id);
  assert.equal(w.ended(w.join(3, {}, "home")), "banned");
});
test("blocking hides both hikers from each other and nobody else", () => {
  const w = world(),
    [a, b, c] = [1, 2, 3].map((n) => w.join(n));
  w.say(b, { t: "block", id: a.id });
  assert.deepEqual(a.got.at(-1), { t: "leave", id: b.id });
  assert.deepEqual(b.got.at(-1), { t: "leave", id: a.id });
  for (const ws of [a, b, c]) ws.got.length = 0;
  w.tick(1000);
  w.say(a, { t: "event", e: { kind: "chat", seq: 1, text: "嗨" } });
  w.say(a, { t: "pose", p: pose("山友1", { seq: 5 }) });
  assert.deepEqual(w.types(b), []);
  assert.deepEqual(w.types(c), ["event", "pose"]);
  w.say(b, { t: "pose", p: pose("山友2", { seq: 5 }) });
  assert.equal(a.got.length, 0);
});
test("bad, oversized, stale and flooding messages are dropped", () => {
  const w = world(),
    a = w.join(1),
    b = w.join(2);
  a.got.length = 0;
  w.room.message(b, "{oops");
  w.room.message(b, "null");
  w.room.message(b, JSON.stringify({ t: "pose", p: pose("x".repeat(3000)) }));
  w.say(b, { t: "pose", p: pose("山友2", { seq: 9, z: NaN }) });
  w.say(b, { t: "pose", p: pose("山友2", { seq: 1 }) });
  w.say(b, { t: "event", e: { kind: "bogus", seq: 1 } });
  assert.equal(a.got.length, 0);
  for (let i = 0; i < 500; i++)
    w.say(b, { t: "pose", p: pose("山友2", { seq: 10 + i }) });
  assert.ok(a.got.length <= 40, String(a.got.length));
  const odd = w.join(5, { token: "short" });
  assert.equal(odd.closed, 4400);
  assert.equal(w.ended(w.join(6, { v: 99 })), "outdated");
});
test("silent hikers are removed, and a returning one keeps the same identity", () => {
  const w = world(),
    a = w.join(1, { isPublic: true }),
    b = w.join(2);
  const again = w.join(2);
  assert.equal(again.id, b.id);
  assert.equal(w.ended(b), "replaced");
  w.room.left(b);
  assert.equal(w.room.members.size, 2, "the old line closing changes nothing");
  w.tick(STALE - 10);
  w.say(a, { t: "pose", p: pose("山友1", { seq: 4 }) });
  w.tick(20);
  assert.equal(w.room.sweep(), true);
  assert.equal(again.closed, 4408);
  w.tick(STALE + 1);
  assert.equal(w.room.sweep(), false);
  assert.equal(w.listed, null);
});
test("a room that slept restores its members from their notes", () => {
  const w = world(),
    a = w.join(1),
    b = w.join(2);
  w.say(b, { t: "block", id: a.id });
  const next = new Room(w.room.io, w.kept);
  for (const ws of [a, b]) next.restore(ws, ws.note);
  b.got.length = 0;
  next.message(a, JSON.stringify({ t: "pose", p: pose("山友1", { seq: 50 }) }));
  assert.equal(b.got.length, 0);
  assert.equal(next.members.size, 2);
});
test("the entrance drops silent rooms and puts full ones last", () => {
  const room = (count, at) => ({ host: "a", count, stage: 0, at });
  const kept = tidy({ old: room(2, 0), new: room(3, LISTED) }, LISTED + 5);
  assert.deepEqual(Object.keys(kept), ["new"]);
  const order = ranked({ full: room(8, 9), two: room(2, 1), five: room(5, 1) });
  assert.deepEqual(
    order.map((r) => r.code),
    ["five", "two", "full"],
  );
  assert.ok(order.every((r) => !("at" in r)));
});
test("the room list ignores odd entries and reports an unreachable server", async () => {
  const code = makeCode();
  const reply =
    (body, ok = true) =>
    async () => ({ ok, json: async () => body });
  assert.deepEqual(
    await listRooms(
      reply({
        rooms: [
          { code, host: "<b>雲", count: 99, stage: 2 },
          { code: "x", count: 1 },
          null,
        ],
      }),
    ),
    [{ code, host: "b雲", count: 8, stage: 2 }],
  );
  assert.equal(await listRooms(reply({}, false)), null);
  assert.equal(await listRooms(async () => Promise.reject(Error())), null);
});

// Joins two real clients through the real room rules.
function connect() {
  const w = world(),
    sockets = [];
  const open = () => {
    const ws = {
      readyState: 0,
      tag: "ip" + sockets.length,
      got: {
        push: (m) =>
          queueMicrotask(() => ws.onmessage?.({ data: JSON.stringify(m) })),
      },
    };
    ws.send = (text) => w.room.message(ws, text, ws.tag);
    ws.close = () => {
      if (ws.readyState === 3) return;
      ws.readyState = 3;
      w.room.left(ws);
      queueMicrotask(() => ws.onclose?.());
    };
    Object.defineProperty(ws, "closed", { set: () => ws.close() });
    queueMicrotask(() => {
      ws.readyState = 1;
      ws.onopen();
    });
    sockets.push(ws);
    return ws;
  };
  const make = (name) => {
    const log = [];
    const party = new Party({
      read: () => {
        const { seq, wave, ...p } = pose(name);
        return p;
      },
      arrive: (id, p, wave) => log.push((wave ? "wave " : "arrive ") + p.name),
      depart: () => log.push("depart"),
      status: (s) => party && (party.said = s),
      lost: (m) => log.push("lost " + m),
      open,
      // Each pretend browser tab has its own seat.
      seat: () => token(name === "阿明" ? 101 : 102),
    });
    party.onEvent = (e, id, p) => log.push(p.name + ": " + (e.text ?? e.kind));
    return { party, log };
  };
  return { w, make, sockets };
}
const settle = () => new Promise((r) => setTimeout(r, 25));
test("two clients meet, chat, wave, block and part through the server", async () => {
  const { make } = connect(),
    a = make("阿明"),
    b = make("小美"),
    code = makeCode();
  await assert.rejects(b.party.join(code), { message: reasons.missing });
  assert.equal(b.party.code, "");
  await a.party.join(code, { create: true });
  await b.party.join(code);
  await settle();
  assert.ok(a.party.hosting && !b.party.hosting);
  assert.deepEqual([a.log, b.log.at(-1)], [["arrive 小美"], "arrive 阿明"]);
  assert.ok(a.party.publish({ kind: "chat", text: "走吧" }));
  a.party.signal();
  await settle();
  assert.deepEqual(b.log.slice(-2), ["阿明: 走吧", "wave 阿明"]);
  b.party.block(a.party.id);
  await settle();
  assert.equal(a.party.peers.size + b.party.peers.size, 0);
  a.party.leave();
  b.party.leave();
});
test("a kicked client is told why, and a dropped one gets back in", async () => {
  const { make, sockets } = connect(),
    a = make("阿明"),
    b = make("小美"),
    code = makeCode();
  await a.party.join(code, { create: true });
  await b.party.join(code);
  await settle();
  const id = b.party.id;
  sockets.at(-1).close();
  await settle();
  assert.equal(b.party.code, code);
  await new Promise((r) => setTimeout(r, 800));
  assert.equal(b.party.peers.size, 1);
  assert.notEqual(id, "");
  a.party.kick(b.party.id);
  await settle();
  assert.equal(b.log.at(-1), "lost " + reasons.kicked);
  assert.equal(b.party.code, "");
  assert.equal(a.party.peers.size, 0);
  a.party.leave();
});
test("everyone in a room hikes the same mountain", () => {
  const w = world();
  w.join(1, { route: 3, isPublic: true });
  assert.equal(w.listed.route, 3);
  assert.equal(w.ended(w.join(2)), "mountain");
  assert.equal(w.ended(w.join(3, { route: 2 })), "mountain");
  assert.ok(w.join(4, { route: 3 }).id);
  assert.ok(reasons.mountain);
});

test("teammates are drawn where they are now, not a message ago", async () => {
  const { motion, predict, SEND_EVERY } = await import("./online.js");
  assert.ok(SEND_EVERY <= 70);
  const a = { x: 0, z: 100, ...motion(null, { x: 0, z: 100 }, 1000) };
  const b = { x: 0, z: 99.4, ...motion(a, { x: 0, z: 99.4 }, 1066) };
  assert.ok(b.vz < -5, "about 9 m/s down the trail");
  // 100 ms after the last message the hiker has moved on by about a metre.
  const at = predict(b, 1166);
  assert.ok(at.z < 99 && at.z > 98.5, String(at.z));
  // It never guesses more than a quarter second ahead.
  assert.ok(predict(b, 5000).z > 97);
  // A jump of many metres (a transition, a restart) is not taken as speed.
  const c = { x: 0, z: 40, ...motion(b, { x: 0, z: 40 }, 1132) };
  assert.equal(c.vz, 0);
  // A long silence starts from standing still.
  const d = motion(b, { x: 0, z: 99 }, 3000);
  assert.equal(d.vz, 0);
});
