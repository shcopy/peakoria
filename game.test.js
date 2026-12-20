import test from "node:test";
import assert from "node:assert/strict";
import { Box3 } from "three";
import {
  makeCode,
  displayCode,
  cleanCode,
  validCode,
  cleanName,
  validPose,
  Party,
} from "./online.js";
import { hiker, colors } from "./hiker.js";

test("invites round-trip in mixed case and reject ambiguous or malformed codes", () => {
  for (let i = 0; i < 128; i++) {
    const code = makeCode();
    assert.ok(validCode(code));
    assert.equal(cleanCode(" " + displayCode(code).toLowerCase() + " "), code);
  }
  for (const code of [
    "",
    "AAAAAAAAAAA1",
    "AAAAAAAAAAAI",
    "000000000000",
    "ABCD2345EFGHX",
  ])
    assert.equal(validCode(code), false);
});
test("invalid room leaves current session intact", async () => {
  const party = new Party({});
  party.code = "ABCD2345EFGH";
  await assert.rejects(party.join("oops"));
  assert.equal(party.code, "ABCD2345EFGH");
});
test("do not render control characters or invalid coordinates", () => {
  assert.equal(cleanName("  雲\u202e杉<>  "), "雲杉");
  const pose = {
    x: 0,
    z: 160,
    j: 0,
    a: 0,
    gait: 0,
    color: 1,
    name: "雲杉",
    seq: 1,
    wave: 0,
    win: false,
  };
  assert.ok(validPose(pose));
  for (const patch of [
    { x: NaN },
    { z: -1400 },
    { a: Infinity },
    { gait: 3 },
    { win: "yes" },
    { j: -1 },
    { seq: -1 },
    { color: colors.length },
    { name: "   " },
    { wave: null },
    { score: -5 },
    { score: "50" },
    { score: 4.5 },
    { score: Infinity },
    { hero: -1 },
    { hero: 1.5 },
    { stance: "1" },
    { time: NaN },
  ]) {
    assert.equal(validPose({ ...pose, ...patch }), false);
  }
});
test("all jackets have independently animated joints and feet at ground level", () => {
  const still = hiker();
  const bounds = () => new Box3().setFromObject(still, true);
  const before = bounds();
  assert.ok(Math.abs(before.min.y) < 0.04);
  assert.ok(before.max.y > 1.8 && before.max.y < 2.1);
  for (const i of colors.keys()) {
    const moving = hiker(i);
    moving.userData.animate(0.04, 2, 0.5, 1);
    const box = new Box3().setFromObject(moving, true);
    assert.ok(Number.isFinite(box.max.y));
    assert.notDeepEqual(box, before);
    assert.deepEqual(bounds(), before);
  }
});

import { replenish, tryTask, completed, stops, QUESTS } from "./adventure.js";
import { CAPACITY } from "./online.js";
import { Vector3 } from "three";
test("eight-player protocol validates synchronized gestures", () => {
  assert.equal(CAPACITY, 8);
  const pose = {
    name: "小山",
    x: 2,
    z: 85,
    a: 0.1,
    j: 0,
    gait: 0,
    color: 1,
    win: false,
    wave: 0,
    seq: 1,
  };
  for (const type of ["drink", "eat"]) {
    assert.ok(validPose({ ...pose, action: { type, progress: 0.5 } }));
    for (const progress of [-1, 2, NaN, "1"])
      assert.equal(validPose({ ...pose, action: { type, progress } }), false);
  }
  assert.equal(
    validPose({ ...pose, action: { type: "unknown", progress: 0.5 } }),
    false,
  );
});
test("sip reaches lips, bite shrinks rice, and hands return to idle", () => {
  const model = hiker();
  const at = (name) => model.getObjectByName(name);
  const pos = (name) => at(name).getWorldPosition(new Vector3());
  const pose = (type, progress) =>
    model.userData.animate(0.03, 0, 0, 0, { type, progress });
  pose("drink", 0.5);
  assert.ok(at("canteen").visible && !at("onigiri").visible);
  assert.ok(pos("spout").distanceTo(pos("mouth")) < 0.001);
  pose("eat", 0.41);
  assert.ok(!at("canteen").visible && at("onigiri").visible);
  assert.ok(pos("onigiri").distanceTo(pos("mouth")) < 0.13);
  const before = at("onigiri").scale.x;
  pose("eat", 0.61);
  assert.ok(at("onigiri").scale.x < before);
  model.userData.animate(0.03, 0, 0);
  assert.ok(!at("canteen").visible && !at("onigiri").visible);
});
test("provisions restore the correct stat, never waste a full or empty supply", () => {
  const s = { water: 100, st: 20, bottles: 2, meals: 1 };
  assert.equal(replenish(s, "drink"), 0);
  assert.equal(s.bottles, 2);
  s.water = 83;
  assert.equal(replenish(s, "drink"), 17);
  assert.equal(s.bottles, 1);
  assert.equal(replenish(s, "eat"), 38);
  assert.equal(replenish(s, "eat"), 0);
  assert.deepEqual(s, { water: 100, st: 58, bottles: 1, meals: 0 });
});
test("patrol timing, interruption, refill and delivery reward are sequential and one-time", () => {
  const s = { elapsed: 0.67, task: 0, meals: 0, bottles: 0, st: 40 };
  const press = () => tryTask(s, true, 0, true);
  press();
  assert.equal(s.task, 0);
  s.elapsed = 0;
  press();
  assert.equal(completed(s), 1);
  press();
  tryTask(s, true, 1.9);
  tryTask(s, false, 0.3);
  assert.equal(s.fill, 0);
  assert.equal(s.bottles, 0);
  press();
  tryTask(s, true, 2);
  assert.equal(s.bottles, 2);
  assert.equal(completed(s), 2);
  press();
  assert.equal(completed(s), 2);
  assert.equal(s.task, 3);
  press();
  press();
  assert.equal(s.task, 4);
  assert.equal(completed(s), 3);
  assert.equal(s.meals, 3);
  assert.equal(s.st, 100);
  press();
  tryTask(s, true, 2);
  assert.equal(completed(s), 4);
  s.elapsed = 0.67;
  press();
  assert.equal(completed(s), 4);
  tryTask(s, true, 2);
  assert.equal(completed(s), 5);
  press();
  assert.equal(completed(s), 5, "outside the green zone");
  s.elapsed = 0;
  press();
  assert.equal(completed(s), 6);
  press();
  assert.equal(s.task, stops.length);
  assert.equal(completed(s), QUESTS);
});
