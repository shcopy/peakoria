import test from "node:test";
import assert from "node:assert/strict";
import { Scene, Vector3 } from "three";
import {
  encounters,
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
test("both actions accept named peers and known animals only", () => {
  const event = { kind: "feed", seq: 1, target: "animal", id: 0 };
  assert.ok(validEvent(event));
  for (const id of [-1, 1.6, encounters.length, "2", null, undefined])
    assert.equal(validEvent({ ...event, id }), false);
  const peer = { ...event, target: "peer", id: "foo" };
  assert.ok(validEvent(peer));
  for (const id of [null, 0, "", "x".repeat(129)])
    assert.equal(validEvent({ ...peer, id }), false);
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
  // 21 that live on the trail, plus four in the rescue station.
  assert.equal(new Set(wild.animals.map((a) => a.name)).size, 25);
  assert.equal(wild.animals.filter((a) => a.pen).length, 4);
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
  assert.ok(!wild.animals.filter((a) => !a.pen).at(-1).root.visible);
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

import {
  counters,
  score,
  resolveImpact,
  standings,
  pointsFor,
  validScore,
  rules,
  earn,
} from "./scoring.js";
test("four successful actions earn 50 in total and do not count twice", () => {
  const state = { interactions: counters(), st: 50 };
  const me = {},
    other = {};
  for (const [kind, target, points] of [
    ["feed", "peer", 20],
    ["feed", "animal", 15],
    ["toss", "peer", 10],
    ["toss", "animal", 5],
  ]) {
    const flight = { source: me, target: other, event: { kind, target } };
    assert.equal(pointsFor(kind, target), points);
    assert.equal(resolveImpact(state, flight, me).points, points);
    assert.equal(resolveImpact(state, flight, me).points, 0);
  }
  assert.equal(score(state.interactions), 50);
  assert.deepEqual(state.interactions.slice(0, 4), [1, 1, 1, 1]);
  assert.equal(state.st, 50);
});
test("only the addressed hiker recovers up to ten stamina, with no points", () => {
  const me = {},
    friend = {},
    observer = {};
  const flight = () => ({
    source: friend,
    target: me,
    event: { kind: "feed", target: "peer" },
  });
  const state = { interactions: counters(), st: 85 };
  assert.equal(resolveImpact(state, flight(), observer).restored, 0);
  assert.equal(
    resolveImpact(
      state,
      { ...flight(), event: { kind: "toss", target: "peer" } },
      me,
    ).restored,
    0,
  );
  const berry = flight();
  assert.equal(resolveImpact(state, berry, me).restored, 10);
  assert.equal(resolveImpact(state, berry, me).restored, 0);
  assert.equal(resolveImpact(state, flight(), me).restored, 5);
  assert.equal(resolveImpact(state, flight(), me).restored, 0);
  assert.equal(score(state.interactions), 0);
  assert.equal(state.st, 100);
});
test("single player save restores only valid counters and old saves start at zero", () => {
  assert.equal(score(counters()), 0);
  assert.equal(score(counters([0, 2, 0, 1])), 35);
  assert.deepEqual(
    counters([-1, 1.2, null, 1e12]),
    rules.map(() => 0),
  );
  assert.equal(validScore(35), true);
  for (const value of [null, 1, -10, NaN, 1e12, "20"])
    assert.equal(validScore(value), false);
});
test("peers share ranks for ties, keep legacy clients unranked", () => {
  const members = [
    { id: "c", score: 5 },
    { id: "b", score: 15 },
    { id: "a", score: 15 },
    { id: "d" },
  ];
  assert.deepEqual(
    standings(members).map((p) => [p.id, p.rank]),
    [
      ["a", 1],
      ["b", 1],
      ["c", 3],
      ["d", null],
    ],
  );
});
test("the received berry reaches the mouth before the hand lowers", () => {
  const model = hiker();
  function pose(t) {
    model.userData.animate(0.016, 0, 0);
    model.userData.catchBerry(t);
    const berry = model.userData.palm.getWorldPosition(new Vector3());
    berry.y += 0.064;
    return berry.distanceTo(
      model.getObjectByName("mouth").getWorldPosition(new Vector3()),
    );
  }
  assert.ok(pose(0) > 0.3);
  assert.ok(pose(0.48) < 0.085);
  assert.ok(pose(1) > 0.6);
});

import { zodiac } from "./events.js";
import { favorites, makeFruit, juice, MEAT, WILD_FOOD } from "./fruit.js";
import { Box3 } from "three";
test("every animal on the trail eats what it eats in the wild", () => {
  const names = new Set(encounters.map(([name]) => name));
  assert.equal(new Set(zodiac).size, 12);
  assert.equal(names.size, 25);
  assert.ok(zodiac.every((n) => names.has(n)));
  // Each one either has a fruit or is a meat eater, never both.
  for (const n of names)
    assert.notEqual(Object.hasOwn(favorites, n), Object.hasOwn(MEAT, n), n);
  for (const n of ["老虎", "青蛇", "企鵝", "貓頭鷹"]) assert.ok(MEAT[n], n);
  assert.equal(favorites["北極熊"], "藍莓");
  assert.equal(favorites["陸龜"], "百香果");
  assert.equal(favorites["猴子"], "香蕉");
  assert.equal(favorites["馬"], "蘋果");
  assert.equal(favorites["東方神龍"], "火龍果");
  const fruitNames = new Set(Object.keys(juice).filter((f) => !WILD_FOOD[f]));
  assert.equal(fruitNames.size, 21);
  for (const f of Object.keys(WILD_FOOD)) assert.equal(makeFruit(f).name, f);
  for (const f of Object.values(favorites)) assert.ok(fruitNames.has(f), f);
  for (const fruit of fruitNames) {
    assert.ok(juice[fruit] !== undefined, fruit);
    const g = makeFruit(fruit);
    assert.equal(g.name, fruit);
    const size = new Box3().setFromObject(g).getSize(new Vector3());
    assert.ok(
      size.toArray().every((d) => d > 0.05 && d < 0.72),
      fruit,
    );
  }
});
test("each animal can be reached from the trail, eats at its own mouth position and dodges", () => {
  const path = (z) =>
    17 * Math.sin((160 - z) * 0.028) + 5 * Math.sin((160 - z) * 0.061);
  const wild = createWildlife(new Scene(), path, () => 0);
  for (const a of wild.animals) {
    const player = { x: path(a.z), z: a.z };
    assert.ok(distance(player, a) < RANGE);
    for (const kind of ["feed", "toss"])
      assert.ok(validEvent({ seq: 1, target: "animal", id: a.id, kind }));
    wild.frame(0, player);
    const initial = a.mouth.getWorldPosition(new Vector3());
    assert.ok(a.root.visible && initial.toArray().every(Number.isFinite));
    a.kind = "feed";
    a.until = 2700;
    wild.frame(1100, player);
    const bite = a.mouth.getWorldPosition(new Vector3());
    assert.ok(bite.y < initial.y, a.name + " lowers its head");
    a.kind = "toss";
    a.until = 4500;
    wild.frame(3750, player);
    assert.ok(Math.abs(a.x - a.root.position.x) > 1.5, a.name + " dodges");
    wild.frame(5000, player);
    assert.ok(Math.abs(a.x - a.root.position.x) < 0.3);
  }
});
