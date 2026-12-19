import test from "node:test";
import assert from "node:assert/strict";
import { Scene, Vector3 } from "three";
import {
  ANIMAL_Z,
  acceptEvent,
  cleanMessage,
  validEvent,
  RANGE,
} from "./events.js";
import { createWildlife, distance } from "./wildlife.js";
import { hiker } from "./hiker.js";

test("chat trims, strips controls and limits messages without splitting emoji", () => {
  assert.equal(cleanMessage("  你好\u202e\n🦌 "), "你好 🦌");
  assert.equal(cleanMessage("🐿".repeat(120)), "🐿".repeat(120));
  assert.equal(cleanMessage("果".repeat(121)).length, 120);
  for (const text of ["", 123, null, "\n", "茸".repeat(121), "野\u200b莓"])
    assert.equal(validEvent({ kind: "chat", seq: 1, text }), false);
});
test("only known animals can be fed and only pinecones can target peers", () => {
  const event = { kind: "feed", seq: 1, target: "animal", id: 0 };
  assert.ok(validEvent(event));
  for (const id of [-1, 1.6, ANIMAL_Z.length, "2", null, undefined])
    assert.equal(validEvent({ ...event, id }), false);
  const peer = { ...event, target: "peer", id: "foo" };
  assert.equal(validEvent(peer), false);
  assert.ok(validEvent({ ...peer, kind: "toss" }));
  assert.equal(validEvent({ ...event, kind: "bogus" }), false);
});
test("deduplicate tab and network deliveries, throttle by sender and action", () => {
  const cache = new Map(),
    chat = { seq: 1, kind: "chat", text: "你好" };
  assert.ok(acceptEvent(cache, "a", chat, 0));
  assert.equal(acceptEvent(cache, "a", chat, 2000), false);
  assert.equal(acceptEvent(cache, "a", { ...chat, seq: 2 }, 300), false);
  assert.ok(acceptEvent(cache, "b", chat, 300));
  const feed = { seq: 3, kind: "feed", target: "animal", id: 0 };
  assert.ok(acceptEvent(cache, "a", feed, 320));
  assert.ok(acceptEvent(cache, "a", { ...chat, seq: 4 }, 650));
  assert.equal(
    acceptEvent(cache, "a", { ...feed, kind: "toss", seq: 5 }, 800),
    false,
  );
  assert.ok(acceptEvent(cache, "a", { ...feed, kind: "toss", seq: 6 }, 1900));
});
test("spawn has accessible fruit and wildlife, berries regrow and animals react then return", () => {
  const player = { x: 0, z: 160 };
  const wild = createWildlife(
    new Scene(),
    (z) => 17 * Math.sin((160 - z) * 0.028) + 5 * Math.sin((160 - z) * 0.061),
    () => 0,
  );
  const deer = wild.animals[0],
    patch = wild.patches[0];
  assert.equal(new Set(wild.animals.map((a) => a.name)).size, 3);
  assert.ok(distance(patch, player) <= 4 && distance(deer, player) < RANGE);
  patch.ready = 15000;
  deer.kind = "feed";
  deer.until = 2700;
  wild.frame(1200, player);
  assert.ok(deer.head.rotation.x > 0.7);
  assert.equal(patch.fruit.visible, false);
  deer.kind = "toss";
  deer.until = 4800;
  wild.frame(4050, player);
  assert.ok(Math.abs(deer.root.position.x - deer.x) > 1.5);
  wild.frame(15000, player);
  assert.ok(Math.abs(deer.root.position.x - deer.x) < 0.3);
  assert.ok(patch.fruit.visible);
  assert.ok(!wild.animals.at(-1).root.visible);
});
test("throw moves the free hand and a hit reaction resets on the next pose", () => {
  const m = hiker(0),
    palm = () => m.userData.palm.getWorldPosition(new Vector3());
  m.userData.animate(0.02, 0, 0);
  const rest = palm();
  m.userData.toss(0.61);
  assert.ok(palm().distanceTo(rest) > 0.4);
  m.userData.flinch(0.5);
  m.userData.animate(0.02, 0, 0);
  assert.ok(palm().distanceTo(rest) < 1e-5);
});
