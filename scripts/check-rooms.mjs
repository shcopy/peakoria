// Meets itself in a private room on a running site: node scripts/check-rooms.mjs <url>
import { randomBytes } from "node:crypto";
import { makeCode, PROTOCOL } from "../protocol.js";

const site = new URL(process.argv[2] ?? "http://localhost:8787").origin,
  code = makeCode();
const pose = (name) => ({
  name,
  x: 0,
  z: 160,
  a: 0,
  j: 0,
  gait: 0,
  color: 0,
  win: false,
  wave: 0,
  seq: 1,
});
function join(name, create) {
  const ws = new WebSocket(site.replace(/^http/, "ws") + "/api/room/" + code, {
    headers: { Origin: site },
  });
  const got = [],
    waiting = [];
  const settle = () => {
    for (const w of [...waiting]) {
      const hit = got.find(w.test);
      if (hit) {
        waiting.splice(waiting.indexOf(w), 1);
        w.resolve(hit);
      }
    }
  };
  ws.onmessage = ({ data }) => {
    got.push(JSON.parse(data));
    settle();
  };
  const ready = new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = (e) =>
      reject(Error(name + " could not connect: " + (e.message || "refused")));
  });
  const send = (m) => ws.send(JSON.stringify(m));
  const wait = (test, what) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(Error(name + " did not receive " + what)),
        8000,
      );
      waiting.push({
        test,
        resolve: (m) => {
          clearTimeout(timer);
          resolve(m);
        },
      });
      settle();
    });
  return ready.then(async () => {
    send({
      t: "hello",
      v: PROTOCOL,
      token: randomBytes(16).toString("hex"),
      create,
      isPublic: false,
      pose: pose(name),
    });
    const { id } = await wait((m) => m.t === "welcome", "a welcome");
    return { id, send, wait, got, close: () => ws.close() };
  });
}
try {
  const a = await join("檢查員甲", true),
    b = await join("檢查員乙", false);
  await a.wait((m) => m.t === "pose" && m.id === b.id, "the second hiker");
  b.send({ t: "event", e: { kind: "chat", seq: 1, text: "測試" } });
  await a.wait((m) => m.t === "event" && m.e.text === "測試", "the message");
  const { rooms } = await (await fetch(site + "/api/rooms")).json();
  if (rooms.some((r) => r.code === code))
    throw Error("the private room is listed in public");
  b.close();
  await a.wait((m) => m.t === "leave" && m.id === b.id, "the goodbye");
  a.close();
  console.log("Two hikers met and talked in a private room on " + site);
} catch (e) {
  console.error("::error::Room check failed. " + e.message);
  process.exit(1);
}
