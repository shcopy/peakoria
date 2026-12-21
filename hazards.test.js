import test from "node:test";
import assert from "node:assert/strict";
import { hazards, kinds, hurt, FLOOR, createHazardWalk } from "./hazards.js";
import { stops } from "./adventure.js";
import { encounters } from "./events.js";
import { rivalList } from "./battle.js";
import { vents, VENT_RADIUS, START, SUMMIT, onBridge, pathX } from "./world.js";
const path = (z) =>
  17 * Math.sin((160 - z) * 0.028) + 5 * Math.sin((160 - z) * 0.061);
const find = (walk, kind) => walk.spots.find((h) => h.kind === kind);

test("every hazard leaves a way past and keeps clear of tasks, bridges and vents", () => {
  assert.deepEqual(
    new Set(hazards.map((h) => h.kind)),
    new Set(Object.keys(kinds)),
  );
  hazards.forEach((h, i) => {
    const tag = h.kind + " " + h.z;
    assert.ok(h.z < START - 8 && h.z > SUMMIT + 8, tag);
    assert.ok(Math.max(2.9 + h.side, 2.9 - h.side) - h.r > 1, tag);
    for (const s of stops) assert.ok(Math.abs(s.z - h.z) > 4.4, tag + " task");
    for (const v of vents)
      assert.ok(Math.abs(v.z - h.z) > h.r + VENT_RADIUS, tag);
    for (const [, z] of rivalList)
      assert.ok(Math.abs(z - h.z) > 1.5, tag + " rival");
    for (const [a, z] of encounters)
      assert.ok(Math.abs(z - h.z) > h.r, tag + " " + a);
    assert.ok(!onBridge(h.z - 3) && !onBridge(h.z + 3), tag + " bridge");
    if (i) assert.ok(hazards[i - 1].z - h.z > 3.5, tag + " spacing");
  });
});
test("each hazard costs stamina once on entry, and jumping clears it", () => {
  for (const kind of Object.keys(kinds)) {
    const walk = createHazardWalk(path),
      h = find(walk, kind),
      s = { x: h.x, z: h.z, st: 80 };
    assert.equal(walk.step(s, 0.6, 10, 0).entered, null);
    assert.equal(s.st, 80);
    assert.equal(walk.step(s, 0, 11, 0).entered, h);
    assert.equal(s.st, 80 - kinds[kind].loss, kind);
    assert.equal(walk.step(s, 0, 11.1, 0).entered, null);
    assert.equal(s.st, 80 - kinds[kind].loss, kind);
    const away = { x: h.x + 9, z: h.z, st: 50 };
    assert.equal(walk.step(away, 0, 30, 0.1).speed, 1);
    assert.equal(away.st, 50);
  }
});
test("mud and quicksand keep draining, quicksand pulls inward, and none knock out", () => {
  for (const kind of ["mud", "sand"]) {
    const walk = createHazardWalk(path),
      h = find(walk, kind),
      s = { x: h.x + h.r * 0.8, z: h.z, st: 60 };
    for (let t = 0; t < 1; t += 0.05) walk.step(s, 0, t, 0.05);
    assert.ok(s.st < 60 - kinds[kind].loss - kinds[kind].drain * 0.9, kind);
    if (kind === "sand") assert.ok(s.x - h.x < h.r * 0.7);
    for (let t = 1; t < 60; t += 0.05) walk.step(s, 0, t, 0.05);
    assert.equal(s.st, FLOOR);
  }
  assert.equal(hurt(3, 12), 3);
});
test("a trap holds the hiker, releases, and resets later", () => {
  const walk = createHazardWalk(path),
    h = find(walk, "trap"),
    s = { x: h.x, z: h.z, st: 90 };
  assert.equal(walk.step(s, 0, 5, 0.05).speed, 0);
  assert.equal(walk.step(s, 0, 6, 0.05).speed, 0);
  assert.equal(walk.step(s, 0, 6.4, 0.05).speed, 1);
  assert.equal(walk.ready(h, 8), false);
  walk.step({ ...s, x: h.x + 5 }, 0, 8, 0.05);
  assert.equal(walk.step(s, 0, 9, 0.05).entered, null);
  walk.step({ ...s, x: h.x + 5 }, 0, 14, 0.05);
  assert.equal(walk.step(s, 0, 14.5, 0.05).entered, h);
  walk.reset();
  assert.ok(walk.ready(h, 0));
});

test("an exhausted hiker can always walk out of quicksand, in any weather", () => {
  const crawl = 2 * 0.75;
  for (const h of createHazardWalk(path).spots.filter(
    (h) => h.kind === "sand",
  )) {
    const walk = createHazardWalk(path),
      s = { x: h.x, z: h.z, st: 0 };
    let t = 0;
    for (; t < 12 && s.z > h.z - h.r; t += 0.05) {
      const { speed } = walk.step(s, 0, t, 0.05);
      s.z -= crawl * speed * 0.05;
    }
    assert.ok(t < 8, "took " + t);
  }
});
test("walking along the trail aims beside mud, quicksand and traps", () => {
  const walk = createHazardWalk(path);
  for (const h of walk.spots.filter((h) =>
    ["mud", "sand", "trap"].includes(h.kind),
  )) {
    const aim = walk.detour(h.z + 1);
    assert.ok(Math.abs(aim - h.side) > h.r + 0.3, h.kind + h.z);
    assert.ok(Math.abs(aim) < 1.3, h.kind + h.z);
  }
  assert.equal(walk.detour(155), 0);
});

test("loss figures match the stamina taken, and only a full jump counts as cleared", () => {
  const walk = createHazardWalk(path),
    h = find(walk, "mud"),
    s = { x: h.x, z: h.z, st: 70 };
  const first = walk.step(s, 0, 1, 0);
  assert.equal(first.loss, 2);
  for (let t = 1; t < 2; t += 0.1) walk.step(s, 0, t, 0.1);
  const step = walk.step(s, 0, 2, 0);
  assert.ok(Math.abs(step.drained() - (68 - s.st)) < 1e-9);
  assert.equal(walk.step(s, 0, 2, 0).drained(), 0);
  const jumper = createHazardWalk(path),
    j = { x: h.x, z: h.z + 3, st: 70 };
  assert.equal(jumper.step(j, 0, 1, 0).cleared, null);
  j.z = h.z;
  assert.equal(jumper.step(j, 0.9, 1.2, 0).cleared, null);
  j.z = h.z - 3;
  assert.deepEqual(jumper.step(j, 0, 1.6, 0).cleared, h);
  assert.equal(jumper.step(j, 0, 1.7, 0).cleared, null);
  assert.equal(j.st, 70);
  j.z = h.z;
  jumper.step(j, 0.9, 2, 0);
  const fell = jumper.step(j, 0, 2.2, 0);
  assert.equal(fell.cleared, null);
  assert.deepEqual(fell.entered, h);
  // With little stamina left, the figure shows what was really lost.
  const weak = createHazardWalk(path),
    trap = find(weak, "trap");
  assert.equal(weak.step({ x: trap.x, z: trap.z, st: 9 }, 0, 1, 0).loss, 4);
});

test("standing still in mud or caught in a trap gives no rest", () => {
  const walk = createHazardWalk(pathX);
  const mud = walk.spots.find((h) => h.kind === "mud"),
    trap = walk.spots.find((h) => h.kind === "trap");
  const s = { x: mud.x, z: mud.z, st: 60 };
  walk.step(s, 0, 100, 0.016);
  assert.equal(walk.canRest(100.5), false);
  Object.assign(s, { x: trap.x, z: trap.z });
  walk.step(s, 0, 200, 0.016);
  assert.equal(walk.canRest(200.5), false);
  Object.assign(s, { x: trap.x + 30, z: trap.z });
  walk.step(s, 0, 210, 0.016);
  assert.equal(walk.canRest(210), true);
});
